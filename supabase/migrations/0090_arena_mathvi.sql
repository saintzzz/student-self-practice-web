-- CR-143 (edu-research W47/W52): math-vi live arena ("đấu trường toán").
-- The EN race's fairness mechanism is a shared client-side seed - both
-- racers regenerate the identical bundled set. math-vi is bank-only
-- (CR-128 r175-2: createExam throws for it), so the same-set guarantee
-- moves server-side: the room snapshots its question ids at create and
-- every member is served the identical fixed form via
-- arena_live_questions. Bundled programs keep the seed path unchanged.
-- Scoring stays accuracy-primary (correct count ranks, server-measured
-- time_ms tiebreak) - the W47 G5 Kahoot-speed guardrail.

-- 1) Bank programs are legal room programs now.
alter table practice.arena_rooms drop constraint arena_rooms_program_id_check;
alter table practice.arena_rooms add constraint arena_rooms_program_id_check
  check (program_id in ('english', 'math', 'science', 'math-vi'));

-- 2) The fixed question set for bank-only programs. Null for bundled
--    programs (their set is derived from the seed, as before).
alter table practice.arena_rooms add column if not exists question_ids text[];

-- 3) arena_live_create: identical contract + snapshot for bank-only
--    programs. The draw reuses fetch_questions__impl so the snapshot
--    honors the same publication policy + variant-group dedup as every
--    other surface; 'mock' mode = assessment-eligible items only (arena
--    races are scored competition, same trust level as Thi Cup).
create or replace function practice.arena_live_create(
  p_grade_id text,
  p_program_id text,
  p_question_count int default 10
)
returns table (room_id uuid, code text, seed text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_code text;
  v_room uuid;
  v_seed text;
  v_qids text[];
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  select a.display_name into v_name from practice.accounts a where a.id = v_uid;
  if v_name is null then
    raise exception 'no account';
  end if;
  -- One open room per host at a time. The host's own stale leftovers
  -- never block a fresh room: an abandoned waiting lobby is replaced,
  -- and a race stuck >30min (tab closed, network lost) is closed out.
  delete from practice.arena_rooms
    where host_id = v_uid and status = 'waiting';
  update practice.arena_rooms set status = 'done', finished_at = now()
    where host_id = v_uid and status = 'racing'
      and started_at < now() - interval '30 minutes';
  if exists (select 1 from practice.arena_rooms where host_id = v_uid and status = 'racing') then
    raise exception 'already has open room';
  end if;
  if p_program_id = 'math-vi' then
    -- Snapshot the race's question set from the canonical bank. grade_id
    -- is 'grade-N' text; the impl takes the bare smallint.
    select array_agg(t.j->>'id' order by t.rn) into v_qids
      from practice.fetch_questions__impl(
        regexp_replace(p_grade_id, '[^0-9]', '', 'g')::smallint,
        'math-vi',
        coalesce(p_question_count, 10),
        null, null, 'mock') with ordinality as t(j, rn);
    if coalesce(array_length(v_qids, 1), 0) = 0 then
      -- Fail loudly: a room with no questions would strand the lobby.
      raise exception 'no questions available';
    end if;
  end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_seed := 'live-' || v_code || '-' || extract(epoch from now())::bigint::text;
  insert into practice.arena_rooms (code, seed, grade_id, program_id, question_count, host_id, question_ids)
    values (v_code, v_seed, p_grade_id, p_program_id, coalesce(p_question_count, 10), v_uid, v_qids)
    returning id into v_room;
  insert into practice.arena_room_players (room_id, player_id, player_name) values (v_room, v_uid, v_name);
  return query select v_room, v_code, v_seed;
end;
$$;

-- 4) Serve the room's fixed question set to members. Same trust shape
--    as the fetch wrappers (0079): membership check, shared fq_uid_*
--    budget, keyless rows (strip_bank_row), watermark tag, fetch audit.
create or replace function practice.arena_live_questions(p_room_id uuid)
returns setof jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room practice.arena_rooms;
  v_ip text := practice.client_ip();
  v_ip_hash text := case when v_ip is null then null
    else encode(extensions.digest(v_ip::bytea, 'sha256'), 'hex') end;
  v_actor text := coalesce(auth.uid()::text,
    'guest:' || coalesce(left(v_ip_hash, 16), 'unknown'));
  v_secret text;
  v_ids text[] := '{}';
  v_row jsonb;
  rec record;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  -- Members only - the set IS the race; outsiders get nothing (same
  -- posture as arena_live_state's roster).
  if not exists (
    select 1 from practice.arena_room_players p
     where p.room_id = p_room_id and p.player_id = auth.uid()
  ) then
    raise exception 'not a room member';
  end if;
  select * into v_room from practice.arena_rooms r where r.id = p_room_id;
  if v_room.id is null or v_room.question_ids is null then
    return;
  end if;
  -- Charge the shared per-uid fetch budgets - same keys as
  -- fetch_questions so a racer cannot sidestep the 4000-row cap by
  -- opening rooms (0049 anti-splitting design).
  if practice.check_rate_limit('fq_uid_calls:' || auth.uid()::text, 60, 3600) < 0
     or practice.check_rate_limit_weighted(
          'fq_uid_rows:' || auth.uid()::text,
          coalesce(array_length(v_room.question_ids, 1), 0), 4000, 3600) < 0 then
    raise exception 'rate_limited' using errcode = 'PT429';
  end if;
  select decrypted_secret into v_secret
    from vault.decrypted_secrets where name = 'leak_wm_secret' limit 1;
  for rec in
    select q.*
      from unnest(v_room.question_ids) with ordinality as o(id, ord)
      join practice.qb_questions q on q.id = o.id
     order by o.ord
  loop
    v_row := to_jsonb(rec) || jsonb_build_object(
      'asset_paths', coalesce((
        select jsonb_agg(a.file_path order by qa.sort_order)
          from practice.qb_question_assets qa
          join practice.qb_assets a on a.id = qa.asset_id
         where qa.question_id = rec.id), '[]'::jsonb),
      'audio_transcripts', coalesce((
        select jsonb_agg(aa.transcript)
          from practice.qb_question_audio qau
          join practice.qb_audio_assets aa on aa.audio_asset_id = qau.audio_asset_id
         where qau.question_id = rec.id), '[]'::jsonb));
    v_row := practice.strip_bank_row(v_row);
    v_ids := v_ids || (v_row->>'id');
    return next v_row || practice.leak_wm_tag(
      v_row->>'id', v_actor, v_ip_hash, 'arena_live_questions', v_secret);
  end loop;
  perform practice.log_fetch_audit('arena_live_questions', v_ids, v_actor);
end;
$$;

-- 5) Same grant posture as 0040: RPC-only for authenticated, nothing for
--    anon/service_role.
revoke all on function practice.arena_live_questions(uuid) from public, anon;
revoke execute on function practice.arena_live_questions(uuid) from service_role;
grant execute on function practice.arena_live_questions(uuid) to authenticated;
