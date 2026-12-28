-- CR-163 (edu-research W53 G1): class-scope weekly leaderboard.
--
-- Purpose: IOE nests weekly boards class -> school -> xa/phuong ->
-- tinh -> quoc gia, so every child can top SOME board. Our only
-- board is per-grade national (CR-30) - unreachable for the median
-- learner. The class scope gives every enrolled child a winnable
-- cohort they actually know: no matchmaking, no demotion, no new
-- social surface (the class already exists for lantern/trouble).
--
-- Same contract as practice.weekly_leaderboard (0004): aggregate
-- standings only (name + weekly totals + rank), caller's row always
-- included. The caller's class is resolved from their enrollment -
-- students hold at most one (join_class_by_code). Results are
-- filtered to the class's grade_id for metric parity with the
-- grade board. Non-enrolled callers get an empty set.
--
-- Reversible: yes - drop function practice.class_weekly_leaderboard(int).
--
-- Security model: identical to 0004 - SECURITY DEFINER returning
-- aggregates only; the practice schema is not exposed via the Data
-- API; execute granted to authenticated only.

create or replace function practice.class_weekly_leaderboard(
  p_limit int default 10
)
returns table (
  rank bigint,
  display_name text,
  weekly_points bigint,
  weekly_correct bigint,
  is_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with caller as (
    select auth.uid() as uid
  ),
  my_class as (
    select e.class_id
    from practice.enrollments e
    cross join caller c
    where e.student_id = c.uid
    order by e.assigned_at asc
    limit 1
  ),
  members as (
    select e.student_id
    from practice.enrollments e
    join my_class mc on e.class_id = mc.class_id
  ),
  class_grade as (
    select c.grade_id
    from practice.classes c
    join my_class mc on c.id = mc.class_id
  ),
  scoped as (
    select
      r.account_id,
      sum(r.points) as weekly_points,
      sum(r.correct_count) as weekly_correct
    from practice.results r
    join members m on r.account_id = m.student_id
    join class_grade g on r.grade_id = g.grade_id
    where r.created_at >= date_trunc('week', now())
    group by r.account_id
  ),
  ranked as (
    select
      s.account_id,
      s.weekly_points,
      s.weekly_correct,
      dense_rank() over (
        order by s.weekly_points desc, s.weekly_correct desc, s.account_id
      ) as rank
    from scoped s
  )
  select
    ranked.rank,
    a.display_name,
    ranked.weekly_points,
    ranked.weekly_correct,
    (ranked.account_id = caller.uid) as is_me
  from ranked
  join practice.accounts a on a.id = ranked.account_id
  cross join caller
  where caller.uid is not null
    and a.role = 'student'
    and (ranked.rank <= p_limit or ranked.account_id = caller.uid)
  order by ranked.rank, ranked.account_id;
$$;

revoke all on function practice.class_weekly_leaderboard(int) from public, anon;
revoke execute on function practice.class_weekly_leaderboard(int) from service_role;
grant execute on function practice.class_weekly_leaderboard(int) to authenticated;
