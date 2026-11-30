-- CR-152 external review r265 #1 (major): the 0085 questions subquery
-- applied `limit 8` BEFORE the outer jsonb_agg ORDER BY, so the eight
-- most-missed questions were chosen arbitrarily - a class's actual top
-- misses could be dropped entirely. Fix: ORDER BY inside the subquery
-- before the LIMIT (learners_missed desc = "most students blocked on
-- the same item" first, then raw wrong count, then id for stability).
-- No other change vs 0085.
--
-- Reversible: yes - restore the 0085 body of class_practice_trouble.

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
    -- r265: rank INSIDE the limit - "most learners blocked" first.
    -- r266: CR-152 specifies a top-five report - cap at 5.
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
