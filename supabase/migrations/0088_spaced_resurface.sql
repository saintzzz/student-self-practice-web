-- CR-155: spaced missed-item resurfacing ("ôn lại câu sai").
-- Research: docs/research/edu-apps/2026-W50.md G1 - spaced/interleaved
-- retrieval is the strongest measured math-practice effect in the W50
-- survey (Rohrer mixed-vs-blocked 77v38; Barzagar Nazari grade-3).
-- Mechanic: up to ~25% of an authenticated practice draw re-serves
-- variant-groups whose LATEST attempt is a miss aged 1-30 days - a
-- miss has a scheduled second exposure instead of silently re-entering
-- the random pool. Practice mode only; mock/exam draws stay uniform.
-- Rows are flagged resurface:true so the client interleaves + labels
-- them honestly. Everything else (ZPD model, gates, taught exclusion,
-- variant dedup) is the verbatim 0052-era contract.

create or replace function practice.fetch_questions_adaptive__impl(
  p_grade smallint,
  p_subject text,
  p_count int default 20,
  p_skills text[] default null,
  p_min_difficulty smallint default null,
  p_mode text default 'practice'
)
returns setof jsonb
language plpgsql
stable
security definer
set search_path = practice, pg_catalog
as $$
declare
  n int := greatest(1, least(p_count, 200));
  rec record;
begin
  for rec in
    with last_outcomes as (
      select q2.skill, e.is_correct,
             row_number() over (partition by q2.skill
                                order by e.answered_at desc) as rn
      from practice.qb_attempt_events e
      join practice.qb_questions q2 on q2.id = e.question_id
      where e.learner_id = auth.uid()
    ),
    target as (
      select skill,
             case
               when count(*) < 10 then 3
               when avg(is_correct::int) < 0.5 then 2
               when avg(is_correct::int) >= 0.85 then 4
               else 3
             end as zpd_target
      from last_outcomes
      where rn <= 30
      group by skill
    ),
    -- CR-155: latest outcome per variant-group. A group is an "open
    -- miss" when its most recent event is wrong AND 1-30 days old -
    -- same-day misses re-serve through normal flow (spacing needs the
    -- delay); a later correct on ANY row of the group closes it.
    -- p_mode gate keeps mock/exam pools identical to pre-CR-155.
    miss_latest as (
      select distinct on (coalesce(q2.variant_group_id, q2.id))
             coalesce(q2.variant_group_id, q2.id) as grp,
             e.is_correct,
             e.answered_at
      from practice.qb_attempt_events e
      join practice.qb_questions q2 on q2.id = e.question_id
      where e.learner_id = auth.uid()
        and p_mode = 'practice'
      order by coalesce(q2.variant_group_id, q2.id),
               e.answered_at desc
    ),
    eligible as (
      -- Every gate fetch_questions_adaptive__impl has always applied:
      -- grade/subject/canonical, skill + difficulty filters, type and
      -- review bans, publication_policy mode arms, taught exclusion.
      select q.*, coalesce(t.zpd_target, 3) as zpd_target
      from practice.qb_questions q
      left join target t on t.skill = q.skill
      where q.grade = p_grade
        and q.subject = p_subject
        and q.canonical
        and (p_skills is null or q.skill = any(p_skills))
        and (p_min_difficulty is null or q.difficulty >= p_min_difficulty)
        and question_type not in ('constructed-response', 'speaking-prompt')
        and q.review_status not in ('rejected', 'draft')
        and (q.publication_policy->>'commercialReleaseEligible')::boolean
        and (q.publication_policy->>'requiresHumanApprovalForCommercialRelease')::boolean is not true
        and case when p_mode = 'exam'
              then (q.publication_policy->>'examEligible')::boolean
                 and (q.publication_policy->>'requiresHumanApprovalForExam')::boolean is not true
              when p_mode = 'mock'
              then (q.publication_policy->>'mockEligible')::boolean
                 and (q.publication_policy->>'requiresHumanApprovalForExam')::boolean is not true
              else (q.publication_policy->>'practiceEligible')::boolean
            end
        and (auth.uid() is null
             or not exists (select 1 from practice.taught_marks tm
                            where tm.account_id = auth.uid()
                              and tm.question_id = q.id))
    ),
    open_misses as (
      -- r272: gate to groups that actually HAVE an eligible variant
      -- BEFORE ordering/limiting - misses in another subject, grade,
      -- drilled-out skill, or taught row must not burn retry slots.
      select m.grp
      from miss_latest m
      where m.is_correct = false
        and m.answered_at <= now() - interval '1 day'
        and m.answered_at >= now() - interval '30 days'
        and exists (select 1 from eligible e
                    where coalesce(e.variant_group_id, e.id) = m.grp)
      order by m.answered_at desc
      limit least(ceil(n * 0.25)::int, 5)
    ),
    resurfaced as (
      -- One row per open-miss group, closest to that skill's ZPD target
      -- (same variant dedup rule as the main pool). bucket=0 emits these
      -- first so they can never be crowded out of the draw.
      select distinct on (coalesce(e.variant_group_id, e.id))
             e.*, true as resurface, 0 as bucket
      from eligible e
      join open_misses m on m.grp = coalesce(e.variant_group_id, e.id)
      order by coalesce(e.variant_group_id, e.id),
               abs(e.difficulty - e.zpd_target),
               random()
    ),
    pool as (
      -- Per variant-group keep the variant closest to the learner's
      -- target difficulty (random tiebreak), same dedup rule as
      -- fetch_questions__impl. Open-miss groups are excluded - they
      -- already took their slots via `resurfaced`.
      select distinct on (coalesce(e.variant_group_id, e.id))
             e.*, false as resurface, 1 as bucket
      from eligible e
      where coalesce(e.variant_group_id, e.id)
            not in (select grp from open_misses)
      order by coalesce(e.variant_group_id, e.id),
               abs(e.difficulty - e.zpd_target),
               random()
    )
    select * from (
      select * from resurfaced
      union all
      select * from pool
    ) combined
    order by combined.bucket,
             (abs(combined.difficulty - combined.zpd_target) > 1),
             abs(combined.difficulty - combined.zpd_target),
             random()
    limit n
  loop
    -- zpd_target + bucket are internal - strip them; resurface ships
    -- in the payload (client labels + interleaves on it). Asset and
    -- transcript enrichment is identical to fetch_questions__impl.
    return next (to_jsonb(rec) - 'zpd_target' - 'bucket') || jsonb_build_object(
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
  end loop;
  return;
end;
$$;

revoke all on function practice.fetch_questions_adaptive__impl(smallint, text, int, text[], smallint, text)
  from public, anon, authenticated;
