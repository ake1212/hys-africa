-- Phase 4: judging panels, assignments, conflict-of-interest declarations,
-- rubric scores and feedback, result release and leaderboards.

alter table public.challenges add column results_released_at timestamptz;

create type public.assignment_status as enum ('assigned', 'conflict', 'scored');

-- Judges available to a challenge.
create table public.challenge_judges (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  judge_id uuid not null references auth.users (id) on delete cascade,
  added_by uuid references auth.users (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (challenge_id, judge_id)
);
create index challenge_judges_judge_idx on public.challenge_judges (judge_id);
create index challenge_judges_added_by_idx on public.challenge_judges (added_by);

-- One judge scoring one submitted version.
create table public.judge_assignments (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  submission_id uuid not null references public.submissions (id) on delete cascade,
  judge_id uuid not null references auth.users (id) on delete cascade,
  version int not null check (version >= 1),
  status public.assignment_status not null default 'assigned',
  no_conflict_at timestamptz,
  conflict_reason text check (conflict_reason is null or char_length(conflict_reason) <= 500),
  feedback text not null default '' check (char_length(feedback) <= 4000),
  flag text check (flag is null or flag in ('plagiarism', 'misrepresentation', 'safety', 'other')),
  flag_note text not null default '' check (char_length(flag_note) <= 1000),
  scored_at timestamptz,
  assigned_by uuid references auth.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (submission_id, judge_id)
);
create index judge_assignments_challenge_idx on public.judge_assignments (challenge_id);
create index judge_assignments_judge_idx on public.judge_assignments (judge_id);
create index judge_assignments_assigned_by_idx on public.judge_assignments (assigned_by);

create table public.judge_scores (
  assignment_id uuid not null references public.judge_assignments (id) on delete cascade,
  criterion_id bigint not null references public.challenge_criteria (id) on delete cascade,
  points smallint not null check (points >= 0),
  primary key (assignment_id, criterion_id)
);
create index judge_scores_criterion_idx on public.judge_scores (criterion_id);

-- Frozen when results are released.
create table public.challenge_results (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  submission_id uuid not null references public.submissions (id) on delete cascade,
  place int not null,
  total numeric(6,2) not null,
  judges int not null,
  criteria jsonb not null,
  member_ids uuid[] not null,
  entrant_name text not null,
  is_team boolean not null,
  primary key (challenge_id, submission_id)
);
create index challenge_results_submission_idx on public.challenge_results (submission_id);
create index challenge_results_members_idx on public.challenge_results using gin (member_ids);

-- ---------------------------------------------------------------- helpers
-- Entered work that still counts: the person is registered, or the team has members.
create or replace function public.submission_is_active(p_submission uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.submissions s
    where s.id = p_submission and s.status = 'submitted'
      and exists (
        select 1 from public.challenge_entries e
        where e.status = 'registered'
          and ((s.team_id is not null and e.team_id = s.team_id)
               or (s.team_id is null and e.challenge_id = s.challenge_id and e.user_id = s.user_id))
      )
  );
$$;

-- The people behind a submission right now.
create or replace function public.submission_members(p_submission uuid)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(e.user_id order by e.registered_at), '{}')
  from public.submissions s
  join public.challenge_entries e
    on e.status = 'registered'
   and ((s.team_id is not null and e.team_id = s.team_id)
        or (s.team_id is null and e.challenge_id = s.challenge_id and e.user_id = s.user_id))
  where s.id = p_submission;
$$;

create or replace function public.submission_entrant_name(p_submission uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(t.name, p.full_name, 'Deleted account')
  from public.submissions s
  left join public.teams t on t.id = s.team_id
  left join public.profiles p on p.id = s.user_id
  where s.id = p_submission;
$$;

create or replace function public.member_org_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select o.name from public.organisation_members m
  join public.organisations o on o.id = m.organisation_id
  where m.user_id = p_user and m.role = 'member' limit 1;
$$;

-- True when the caller judges this submission's version (and has no conflict).
create or replace function public.judges_version(p_submission uuid, p_version int)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.judge_assignments
    where submission_id = p_submission and version = p_version
      and judge_id = (select auth.uid()) and status <> 'conflict'
  );
$$;

create or replace function public.judges_file(p_file uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.submission_files f
    join public.judge_assignments a on a.submission_id = f.submission_id
    join public.submission_versions v on v.submission_id = a.submission_id and v.version = a.version
    where f.id = p_file and a.judge_id = (select auth.uid()) and a.status <> 'conflict'
      and f.id = any (v.file_ids)
  );
$$;

-- Judging runs after the submission deadline and until results are released.
create or replace function public.assert_judging_open(p_challenge uuid)
returns public.challenges language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or c.status <> 'published' then raise exception 'This challenge is not open for judging'; end if;
  if now() < c.submission_deadline then raise exception 'Judging starts after the submission deadline'; end if;
  if c.results_released_at is not null then raise exception 'Results are already released, so scores are locked'; end if;
  return c;
end;
$$;

-- ---------------------------------------------------------------- panel
create or replace function public.list_judges()
returns table (user_id uuid, full_name text, organises text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not (public.is_admin() or exists (select 1 from public.organisation_members
          where user_id = (select auth.uid()) and role = 'organiser')) then
    raise exception 'Not allowed';
  end if;
  return query
    select r.user_id, p.full_name,
      (select string_agg(o.name, ', ' order by o.name) from public.organisation_members m
         join public.organisations o on o.id = m.organisation_id
         where m.user_id = r.user_id and m.role = 'organiser')
    from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.role = 'judge' and not p.is_suspended
    order by p.full_name;
end;
$$;

create or replace function public.add_challenge_judge(p_challenge uuid, p_judge uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  select * into c from public.challenges where id = p_challenge;
  if c.status = 'cancelled' then raise exception 'This challenge was cancelled'; end if;
  if c.results_released_at is not null then raise exception 'Results are already released'; end if;
  if not exists (select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
                 where r.user_id = p_judge and r.role = 'judge' and not p.is_suspended) then
    raise exception 'That person is not an active judge';
  end if;
  insert into public.challenge_judges (challenge_id, judge_id, added_by)
  values (p_challenge, p_judge, (select auth.uid()))
  on conflict do nothing;
end;
$$;

-- Removes a judge and their unfinished assignments; finished scores stay.
create or replace function public.remove_challenge_judge(p_challenge uuid, p_judge uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  if (select results_released_at from public.challenges where id = p_challenge) is not null then
    raise exception 'Results are already released';
  end if;
  delete from public.judge_assignments
  where challenge_id = p_challenge and judge_id = p_judge and status <> 'scored';
  delete from public.challenge_judges where challenge_id = p_challenge and judge_id = p_judge;
end;
$$;

-- Gives every active entry up to p_per_entry judges, spreading the load.
-- Returns how many assignments were added.
create or replace function public.assign_judges(p_challenge uuid, p_per_entry int)
returns int language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
  s record;
  v_need int;
  v_judge uuid;
  v_added int := 0;
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  c := public.assert_judging_open(p_challenge);
  if p_per_entry is null or p_per_entry not between 1 and 5 then raise exception 'Choose 1 to 5 judges per entry'; end if;
  if not exists (select 1 from public.challenge_judges where challenge_id = p_challenge) then
    raise exception 'Add judges to the panel first';
  end if;
  perform 1 from public.challenges where id = p_challenge for update;

  for s in
    select sub.id, sub.version from public.submissions sub
    where sub.challenge_id = p_challenge and sub.status = 'submitted' and public.submission_is_active(sub.id)
    order by random()
  loop
    v_need := p_per_entry - (select count(*) from public.judge_assignments
                             where submission_id = s.id and status <> 'conflict');
    while v_need > 0 loop
      select cj.judge_id into v_judge
      from public.challenge_judges cj
      where cj.challenge_id = p_challenge
        and not exists (select 1 from public.judge_assignments a
                        where a.submission_id = s.id and a.judge_id = cj.judge_id)
      order by (select count(*) from public.judge_assignments a2
                where a2.challenge_id = p_challenge and a2.judge_id = cj.judge_id and a2.status <> 'conflict'),
               random()
      limit 1;
      exit when v_judge is null;
      insert into public.judge_assignments (challenge_id, submission_id, judge_id, version, assigned_by)
      values (p_challenge, s.id, v_judge, s.version, (select auth.uid()));
      v_added := v_added + 1;
      v_need := v_need - 1;
      v_judge := null;
    end loop;
  end loop;
  return v_added;
end;
$$;

create or replace function public.remove_assignment(p_assignment uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a public.judge_assignments;
begin
  select * into a from public.judge_assignments where id = p_assignment;
  if a.id is null or not public.can_manage_challenge(a.challenge_id) then raise exception 'Not allowed'; end if;
  perform public.assert_judging_open(a.challenge_id);
  delete from public.judge_assignments where id = p_assignment;
end;
$$;

-- ---------------------------------------------------------------- judges
create or replace function public.declare_conflict(p_assignment uuid, p_conflict boolean, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a public.judge_assignments;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  select * into a from public.judge_assignments where id = p_assignment for update;
  if a.id is null or a.judge_id <> (select auth.uid()) then raise exception 'This is not your assignment'; end if;
  perform public.assert_judging_open(a.challenge_id);
  if p_conflict then
    if char_length(v_reason) not between 5 and 500 then
      raise exception 'Say briefly why (5 to 500 characters)';
    end if;
    delete from public.judge_scores where assignment_id = p_assignment;
    update public.judge_assignments
    set status = 'conflict', conflict_reason = v_reason, no_conflict_at = null, feedback = '',
        flag = null, flag_note = '', scored_at = null, updated_at = now()
    where id = p_assignment;
  else
    if a.status = 'conflict' then raise exception 'You declared a conflict for this entry'; end if;
    update public.judge_assignments set no_conflict_at = now(), updated_at = now() where id = p_assignment;
  end if;
end;
$$;

-- Saves a judge's scores. p_submit marks the scoring complete (all criteria
-- and feedback required); otherwise it stays a draft.
create or replace function public.save_scores(
  p_assignment uuid, p_scores jsonb, p_feedback text, p_flag text, p_flag_note text, p_submit boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare
  a public.judge_assignments;
  v_item jsonb;
  v_crit public.challenge_criteria;
  v_points int;
  v_feedback text := btrim(coalesce(p_feedback, ''));
  v_flag text := nullif(btrim(coalesce(p_flag, '')), '');
  v_note text := btrim(coalesce(p_flag_note, ''));
  v_missing int;
begin
  select * into a from public.judge_assignments where id = p_assignment for update;
  if a.id is null or a.judge_id <> (select auth.uid()) then raise exception 'This is not your assignment'; end if;
  perform public.assert_judging_open(a.challenge_id);
  if a.status = 'conflict' then raise exception 'You declared a conflict for this entry'; end if;
  if a.no_conflict_at is null then raise exception 'Confirm you have no conflict of interest first'; end if;
  if char_length(v_feedback) > 4000 then raise exception 'Keep feedback under 4,000 characters'; end if;
  if v_flag is not null and v_flag not in ('plagiarism', 'misrepresentation', 'safety', 'other') then
    raise exception 'Choose a valid concern';
  end if;
  if v_flag is not null and char_length(v_note) not between 10 and 1000 then
    raise exception 'Explain the concern for the league team (10 to 1,000 characters)';
  end if;
  if v_flag is null then v_note := ''; end if;
  if p_scores is null or jsonb_typeof(p_scores) <> 'array' then raise exception 'Scores are not in the right format'; end if;

  for v_item in select * from jsonb_array_elements(p_scores) loop
    select * into v_crit from public.challenge_criteria
    where id = (v_item ->> 'criterion_id')::bigint and challenge_id = a.challenge_id;
    if v_crit.id is null then raise exception 'Unknown criterion'; end if;
    if v_item ->> 'points' is null or v_item ->> 'points' = '' then
      delete from public.judge_scores where assignment_id = a.id and criterion_id = v_crit.id;
      continue;
    end if;
    if (v_item ->> 'points') !~ '^\d{1,3}$' then
      raise exception '%: use a whole number', v_crit.name;
    end if;
    v_points := (v_item ->> 'points')::int;
    if v_points > v_crit.max_points then
      raise exception '%: the most is % points', v_crit.name, v_crit.max_points;
    end if;
    insert into public.judge_scores (assignment_id, criterion_id, points)
    values (a.id, v_crit.id, v_points)
    on conflict (assignment_id, criterion_id) do update set points = excluded.points;
  end loop;

  if p_submit then
    select count(*) into v_missing from public.challenge_criteria c
    where c.challenge_id = a.challenge_id
      and not exists (select 1 from public.judge_scores s where s.assignment_id = a.id and s.criterion_id = c.id);
    if v_missing > 0 then raise exception 'Score every criterion before finishing (% left)', v_missing; end if;
    if char_length(v_feedback) < 30 then
      raise exception 'Write feedback for the participant (at least 30 characters)';
    end if;
  end if;

  update public.judge_assignments
  set feedback = v_feedback, flag = v_flag, flag_note = v_note,
      status = case when p_submit then 'scored'::public.assignment_status else 'assigned'::public.assignment_status end,
      scored_at = case when p_submit then now() else null end,
      updated_at = now()
  where id = a.id;
end;
$$;

create or replace function public.my_assignments()
returns table (
  assignment_id uuid, challenge_id uuid, challenge_title text, challenge_slug text, track_slug text,
  entrant_name text, is_team boolean, submission_title text, status public.assignment_status,
  no_conflict boolean, scored_at timestamptz, total int, results_released boolean, results_at timestamptz
) language sql stable security definer set search_path = '' as $$
  select a.id, c.id, c.title, c.slug, c.track_slug,
    public.submission_entrant_name(a.submission_id), s.team_id is not null, v.title, a.status,
    a.no_conflict_at is not null, a.scored_at,
    (select sum(points)::int from public.judge_scores js where js.assignment_id = a.id),
    c.results_released_at is not null, c.results_at
  from public.judge_assignments a
  join public.challenges c on c.id = a.challenge_id
  join public.submissions s on s.id = a.submission_id
  join public.submission_versions v on v.submission_id = a.submission_id and v.version = a.version
  where a.judge_id = (select auth.uid())
  order by c.results_released_at nulls first, c.results_at, a.assigned_at;
$$;

-- Who the entry is from, so a judge can spot a conflict of interest.
create or replace function public.assignment_context(p_assignment uuid)
returns table (
  challenge_id uuid, challenge_title text, challenge_slug text, submission_id uuid, version int,
  entrant_name text, is_team boolean, members text, organisations text, results_released boolean
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  a public.judge_assignments;
begin
  select * into a from public.judge_assignments where id = p_assignment;
  if a.id is null or not (a.judge_id = (select auth.uid()) or public.can_manage_challenge(a.challenge_id)) then
    raise exception 'Not allowed';
  end if;
  return query
    select c.id, c.title, c.slug, a.submission_id, a.version,
      public.submission_entrant_name(a.submission_id), s.team_id is not null,
      (select string_agg(p.full_name, ', ' order by p.full_name) from unnest(public.submission_members(a.submission_id)) u(id)
         join public.profiles p on p.id = u.id),
      (select string_agg(distinct public.member_org_name(u.id), ', ') from unnest(public.submission_members(a.submission_id)) u(id)),
      c.results_released_at is not null
    from public.challenges c
    join public.submissions s on s.id = a.submission_id
    where c.id = a.challenge_id;
end;
$$;

-- ---------------------------------------------------------------- managers
create or replace function public.judging_overview(p_challenge uuid)
returns table (
  assignment_id uuid, submission_id uuid, entrant_name text, judge_id uuid, judge_name text,
  status public.assignment_status, no_conflict boolean, total int, conflict_reason text,
  flag text, flag_note text, feedback text, scored_at timestamptz
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  return query
    select a.id, a.submission_id, public.submission_entrant_name(a.submission_id), a.judge_id, p.full_name,
      a.status, a.no_conflict_at is not null,
      (select sum(points)::int from public.judge_scores js where js.assignment_id = a.id),
      a.conflict_reason, a.flag, a.flag_note, a.feedback, a.scored_at
    from public.judge_assignments a
    join public.profiles p on p.id = a.judge_id
    where a.challenge_id = p_challenge
    order by 3, p.full_name;
end;
$$;

-- Live ranking from finished scores. Ties on the total are broken by the
-- criteria averages in criterion order; fully equal entries share a place.
create or replace function public.compute_ranking(p_challenge uuid)
returns table (
  submission_id uuid, entrant_name text, is_team boolean, total numeric, judges int, spread numeric,
  criteria jsonb, place int, tied boolean
) language sql stable security definer set search_path = '' as $$
  with active as (
    select s.id, s.team_id from public.submissions s
    where s.challenge_id = p_challenge and s.status = 'submitted' and public.submission_is_active(s.id)
  ), per_judge as (
    select a.submission_id, a.id, (select sum(points) from public.judge_scores js where js.assignment_id = a.id) as pts
    from public.judge_assignments a
    join active on active.id = a.submission_id
    where a.status = 'scored'
  ), per_crit as (
    select a.submission_id, c.position, c.name, c.max_points, c.id as criterion_id, round(avg(js.points), 2) as avg_points
    from public.judge_assignments a
    join active on active.id = a.submission_id
    join public.judge_scores js on js.assignment_id = a.id
    join public.challenge_criteria c on c.id = js.criterion_id
    where a.status = 'scored'
    group by a.submission_id, c.id, c.position, c.name, c.max_points
  ), totals as (
    select pc.submission_id,
      sum(pc.avg_points) as total,
      jsonb_agg(jsonb_build_object('criterion_id', pc.criterion_id, 'name', pc.name,
        'max_points', pc.max_points, 'average', pc.avg_points) order by pc.position) as criteria,
      array_agg(pc.avg_points order by pc.position) as tiebreak
    from per_crit pc group by pc.submission_id
  ), ranked as (
    select t.*, rank() over (order by t.total desc, t.tiebreak desc)::int as place
    from totals t
  )
  select r.submission_id, public.submission_entrant_name(r.submission_id), act.team_id is not null,
    r.total, (select count(*)::int from per_judge pj where pj.submission_id = r.submission_id),
    (select max(pts) - min(pts) from per_judge pj where pj.submission_id = r.submission_id),
    r.criteria, r.place,
    (select count(*) from ranked r2 where r2.place = r.place) > 1
  from ranked r join active act on act.id = r.submission_id
  order by r.place, 2;
$$;

create or replace function public.challenge_ranking(p_challenge uuid)
returns table (
  submission_id uuid, entrant_name text, is_team boolean, total numeric, judges int, spread numeric,
  criteria jsonb, place int, tied boolean
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  return query select * from public.compute_ranking(p_challenge);
end;
$$;

create or replace function public.release_results(p_challenge uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
  v_unscored int;
  v_pending int;
  v_count int;
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  c := public.assert_judging_open(p_challenge);
  perform 1 from public.challenges where id = p_challenge for update;

  select count(*) into v_pending from public.judge_assignments a
  where a.challenge_id = p_challenge and a.status = 'assigned' and public.submission_is_active(a.submission_id);
  if v_pending > 0 then
    raise exception '% judge score(s) are unfinished. Wait for them, or remove those assignments.', v_pending;
  end if;
  select count(*) into v_unscored from public.submissions s
  where s.challenge_id = p_challenge and s.status = 'submitted' and public.submission_is_active(s.id)
    and not exists (select 1 from public.judge_assignments a where a.submission_id = s.id and a.status = 'scored');
  if v_unscored > 0 then
    raise exception '% entr% no finished score yet. Every entry needs at least one.', v_unscored,
      case when v_unscored = 1 then 'y has' else 'ies have' end;
  end if;

  insert into public.challenge_results
    (challenge_id, submission_id, place, total, judges, criteria, member_ids, entrant_name, is_team)
  select p_challenge, r.submission_id, r.place, r.total, r.judges, r.criteria,
    public.submission_members(r.submission_id), r.entrant_name, r.is_team
  from public.compute_ranking(p_challenge) r;
  get diagnostics v_count = row_count;

  update public.challenges set results_released_at = now() where id = p_challenge;
  perform public.write_audit('challenge.results_released', null, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'title', c.title, 'entries', v_count));
  return v_count;
end;
$$;

-- ---------------------------------------------------------------- results for everyone
create or replace function public.challenge_leaderboard(p_challenge uuid)
returns table (
  place int, entrant_name text, is_team boolean, organisation_name text, total numeric, is_me boolean
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  c public.challenges;
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or c.status = 'draft' then raise exception 'Challenge not found'; end if;
  if c.results_released_at is null then return; end if;
  return query
    select r.place, r.entrant_name, r.is_team,
      case when r.is_team then c_org.name else public.member_org_name(r.member_ids[1]) end,
      r.total, (select auth.uid()) = any (r.member_ids)
    from public.challenge_results r
    left join public.organisations c_org on c_org.id = c.organisation_id
    where r.challenge_id = p_challenge
    order by r.place, r.entrant_name;
end;
$$;

-- The caller's own result with every judge's feedback (judges stay anonymous).
create or replace function public.my_result(p_challenge uuid)
returns table (
  place int, entries int, total numeric, judges int, criteria jsonb, feedback jsonb, entrant_name text
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  r public.challenge_results;
begin
  select * into r from public.challenge_results
  where challenge_id = p_challenge and (select auth.uid()) = any (member_ids)
  limit 1;
  if r.submission_id is null then return; end if;
  return query
    select r.place,
      (select count(*)::int from public.challenge_results x where x.challenge_id = p_challenge),
      r.total, r.judges, r.criteria,
      coalesce((select jsonb_agg(a.feedback order by a.scored_at) from public.judge_assignments a
                where a.submission_id = r.submission_id and a.status = 'scored'), '[]'::jsonb),
      r.entrant_name;
end;
$$;

-- People ranked by the sum of their released scores in a track and season.
create or replace function public.track_leaderboard(p_track text, p_season uuid)
returns table (
  place int, full_name text, organisation_name text, points numeric, challenges int, best numeric, is_me boolean
) language sql stable security definer set search_path = '' as $$
  with entry_rows as (
    select u.id as user_id, r.total
    from public.challenge_results r
    join public.challenges c on c.id = r.challenge_id
    cross join lateral unnest(r.member_ids) as u(id)
    where c.track_slug = p_track and c.season_id = p_season
      and c.status = 'published' and c.results_released_at is not null
  ), agg as (
    select user_id, sum(total) as points, count(*)::int as challenges, max(total) as best
    from entry_rows group by user_id
  )
  select (rank() over (order by a.points desc, a.best desc))::int, p.full_name,
    public.member_org_name(a.user_id), a.points, a.challenges, a.best,
    a.user_id = (select auth.uid())
  from agg a join public.profiles p on p.id = a.user_id
  order by 1, 2
  limit 100;
$$;

-- Organisations ranked by their members' average released score.
create or replace function public.organisation_leaderboard(p_season uuid)
returns table (
  place int, organisation_id uuid, organisation_name text, members int, entries int, average numeric, best numeric,
  is_mine boolean
) language sql stable security definer set search_path = '' as $$
  with entry_rows as (
    select m.organisation_id, u.id as user_id, r.total
    from public.challenge_results r
    join public.challenges c on c.id = r.challenge_id
    cross join lateral unnest(r.member_ids) as u(id)
    join public.organisation_members m on m.user_id = u.id and m.role = 'member'
    where c.season_id = p_season and c.status = 'published' and c.results_released_at is not null
  ), agg as (
    select organisation_id, count(distinct user_id)::int as members, count(*)::int as entries,
      round(avg(total), 2) as average, max(total) as best
    from entry_rows group by organisation_id
  )
  select (rank() over (order by a.average desc, a.best desc))::int, a.organisation_id, o.name,
    a.members, a.entries, a.average, a.best,
    exists (select 1 from public.organisation_members x
            where x.organisation_id = a.organisation_id and x.user_id = (select auth.uid()))
  from agg a join public.organisations o on o.id = a.organisation_id
  order by 1, 3
  limit 100;
$$;

-- ---------------------------------------------------------------- RLS
alter table public.challenge_judges enable row level security;
alter table public.judge_assignments enable row level security;
alter table public.judge_scores enable row level security;
alter table public.challenge_results enable row level security;

create policy "managers and panel judges read panels" on public.challenge_judges
  for select to authenticated
  using (judge_id = (select auth.uid()) or public.can_manage_challenge(challenge_id));

create policy "judges read own, managers read all assignments" on public.judge_assignments
  for select to authenticated
  using (judge_id = (select auth.uid()) or public.can_manage_challenge(challenge_id));

create policy "scores follow their assignment" on public.judge_scores
  for select to authenticated
  using (exists (select 1 from public.judge_assignments a where a.id = assignment_id));

create policy "managers read results" on public.challenge_results
  for select to authenticated
  using (public.can_manage_challenge(challenge_id));

-- Judges read the version they were assigned, and its files.
create policy "judges read assigned versions" on public.submission_versions
  for select to authenticated
  using (public.judges_version(submission_id, version));

create policy "judges read assigned files" on public.submission_files
  for select to authenticated
  using (public.judges_file(id));

revoke insert, update, delete on public.challenge_judges, public.judge_assignments,
  public.judge_scores, public.challenge_results from anon, authenticated;
revoke select on public.challenge_judges, public.judge_assignments,
  public.judge_scores, public.challenge_results from anon;

-- Storage: judges may also open files of the version they judge.
create or replace function public.can_read_submission_object(p_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  s public.submissions := public.submission_of_object(p_name);
  v_file uuid;
begin
  if s.id is null then return false; end if;
  if s.user_id = (select auth.uid()) or public.is_team_member(s.team_id) then return true; end if;
  select id into v_file from public.submission_files where path = p_name;
  if v_file is null then return false; end if;
  if public.judges_file(v_file) then return true; end if;
  return public.can_manage_challenge(s.challenge_id) and exists (
    select 1 from public.submission_versions v
    where v.submission_id = s.id and v_file = any (v.file_ids)
  );
end;
$$;

-- ---------------------------------------------------------------- grants
revoke execute on function
  public.submission_is_active(uuid),
  public.submission_members(uuid),
  public.submission_entrant_name(uuid),
  public.member_org_name(uuid),
  public.judges_version(uuid, int),
  public.judges_file(uuid),
  public.assert_judging_open(uuid),
  public.list_judges(),
  public.add_challenge_judge(uuid, uuid),
  public.remove_challenge_judge(uuid, uuid),
  public.assign_judges(uuid, int),
  public.remove_assignment(uuid),
  public.declare_conflict(uuid, boolean, text),
  public.save_scores(uuid, jsonb, text, text, text, boolean),
  public.my_assignments(),
  public.assignment_context(uuid),
  public.judging_overview(uuid),
  public.compute_ranking(uuid),
  public.challenge_ranking(uuid),
  public.release_results(uuid),
  public.challenge_leaderboard(uuid),
  public.my_result(uuid),
  public.track_leaderboard(text, uuid),
  public.organisation_leaderboard(uuid),
  public.can_read_submission_object(text)
from public, anon, authenticated;

grant execute on function
  public.judges_version(uuid, int),
  public.judges_file(uuid),
  public.list_judges(),
  public.add_challenge_judge(uuid, uuid),
  public.remove_challenge_judge(uuid, uuid),
  public.assign_judges(uuid, int),
  public.remove_assignment(uuid),
  public.declare_conflict(uuid, boolean, text),
  public.save_scores(uuid, jsonb, text, text, text, boolean),
  public.my_assignments(),
  public.assignment_context(uuid),
  public.judging_overview(uuid),
  public.challenge_ranking(uuid),
  public.release_results(uuid),
  public.challenge_leaderboard(uuid),
  public.my_result(uuid),
  public.track_leaderboard(text, uuid),
  public.organisation_leaderboard(uuid),
  public.can_read_submission_object(text)
to authenticated;
