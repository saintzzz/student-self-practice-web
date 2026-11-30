-- CR-152 external review r266 (minor): CR-152's spec is a top-five
-- most-missed report; 0085/0086 capped the questions subquery at 8 and
-- the client renders every returned row, so wide classes showed extra
-- rows. Replace the function with LIMIT 5. New migration rather than an
-- 0086 edit (r267): a tracking applier must not skip the change on
-- databases that already ran 0086.
--
-- Reversible: yes - restore the 0086 body (LIMIT 8) of the function.

create or replace function practice.class_practice_trouble(
  p_class_id uuid,
  p_days int default 30
)
returns jsonb
language plpgsql
stable
security definer
set search_path = practice, pg_catalog
as $$
declare
  v_days int;
  v_roster int;
  v_active int;
  v_events int;
  v_skills jsonb;
  v_questions jsonb;
begin
  if not (practice.is_admin()
          or (practice.is_teacher() and practice.owns_class(p_class_id))) then
    raise exception 'forbidden';
  end if;

  -- Clamp the window: below 7 days the sample is noise, above 90 the
  -- signal is stale and the scan gets heavy.
  v_days := greatest(7, least(coalesce(p_days, 30), 90));

  select count(*) into v_roster
  from practice.enrollments e
  where e.class_id = p_class_id;

  select count(distinct ev.learner_id), count(*)
    into v_active, v_events
  from practice.qb_attempt_events ev
  join practice.enrollments en on en.student_id = ev.learner_id
  where en.class_id = p_class_id
    and ev.answered_at >= now() - make_interval(days => v_days);

  with ev as (
    select e.learner_id, e.question_id, e.is_correct,
           q.skill, q.subject
    from practice.qb_attempt_events e
    join practice.enrollments en on en.student_id = e.learner_id
    join practice.qb_questions q on q.id = e.question_id
    where en.class_id = p_class_id
      and e.answered_at >= now() - make_interval(days => v_days)
  ), by_skill as (
    select skill, subject,
           count(*)::int as attempts,
           count(*) filter (where not is_correct)::int as wrong
    from ev
    group by skill, subject
    -- Min-attempts floor: below 5 answers a skill row is noise, not signal.
    having count(*) >= 5
  ), by_learner_skill as (
    select skill, learner_id,
           count(*)::int as att,
           count(*) filter (where is_correct)::int as cor
    from ev
    group by skill, learner_id
    having count(*) >= 3
  )
  select coalesce(jsonb_agg(row_to_json(t) order by t.accuracy asc, t.attempts desc), '[]'::jsonb)
    into v_skills
  from (
    select s.skill, s.subject, s.attempts, s.wrong,
           round((s.attempts - s.wrong)::numeric * 100 / s.attempts)::int as accuracy,
           (select count(*)::int from by_learner_skill ls
             where ls.skill = s.skill
               and ls.cor::numeric / ls.att < 0.6) as learners_weak
    from by_skill s
  ) t;

  with ev as (
    select e.learner_id, e.question_id, e.is_correct,
           q.skill, q.prompt_text
    from practice.qb_attempt_events e
    join practice.enrollments en on en.student_id = e.learner_id
    join practice.qb_questions q on q.id = e.question_id
    where en.class_id = p_class_id
      and e.answered_at >= now() - make_interval(days => v_days)
  )
  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
    into v_questions
  from (
    select question_id,
           left(prompt_text, 160) as prompt,
           skill,
           count(*)::int as attempts,
           count(*) filter (where not is_correct)::int as wrong,
           count(distinct learner_id) filter (where not is_correct)::int as learners_missed
    from ev
    group by question_id, prompt_text, skill
    -- Floor: a question missed once by one learner is not a class
    -- trouble spot.
    having count(*) filter (where not is_correct) >= 2
       and count(distinct learner_id) filter (where not is_correct) >= 2
    -- Rank INSIDE the limit (r265): "most learners blocked" first.
    -- CR-152 top-five report (r266).
    order by learners_missed desc, wrong desc, question_id
    limit 5
  ) t;

  return jsonb_build_object(
    'days', v_days,
    'roster', v_roster,
    'learnersWithEvents', v_active,
    'events', v_events,
    'skills', coalesce(v_skills, '[]'::jsonb),
    'questions', coalesce(v_questions, '[]'::jsonb)
  );
end;
$$;

-- Grants unchanged from 0085 (revoked public/anon, granted authenticated);
-- create or replace preserves them - restated here so a fresh replay is
-- identical to the upgraded one.
revoke all on function practice.class_practice_trouble(uuid, int)
  from public, anon;
grant execute on function practice.class_practice_trouble(uuid, int)
  to authenticated;
