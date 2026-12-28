-- Phase 5 follow-up: short public names and keeping submitted team history.
--
-- Lists other participants can see (challenge results, season leaderboards,
-- People's Choice and the advancement list) show "First L." for people
-- entering alone. Teams keep their team name. People always see their own full
-- name, and organisers, judges and admins who run the challenge see full names.

-- "Amina W." from preferred name (or first name) and the last name's initial.
create or replace function public.short_name(p_user uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when p.id is null then 'Deleted account'
    else split_part(trim(coalesce(nullif(trim(p.preferred_name), ''), p.full_name)), ' ', 1)
      || case when array_length(regexp_split_to_array(trim(p.full_name), '\s+'), 1) > 1
              then ' ' || upper(left((regexp_split_to_array(trim(p.full_name), '\s+'))[
                     array_length(regexp_split_to_array(trim(p.full_name), '\s+'), 1)], 1)) || '.'
              else '' end
  end
  from (select 1) one
  left join public.profiles p on p.id = p_user;
$$;

-- The entrant's name as the caller may see it.
create or replace function public.public_entrant_name(p_submission uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when s.team_id is not null then coalesce(t.name, 'Team')
    when s.user_id = (select auth.uid()) or public.can_manage_challenge(s.challenge_id)
      then coalesce(p.full_name, 'Deleted account')
    else public.short_name(s.user_id)
  end
  from public.submissions s
  left join public.teams t on t.id = s.team_id
  left join public.profiles p on p.id = s.user_id
  where s.id = p_submission;
$$;

revoke execute on function public.short_name(uuid) from public, anon, authenticated;
revoke execute on function public.public_entrant_name(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- results table
create or replace function public.challenge_leaderboard(p_challenge uuid)
returns table (
  place int, entrant_name text, is_team boolean, organisation_name text, total numeric, is_me boolean
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  c public.challenges;
  v_full boolean := public.can_manage_challenge(p_challenge);
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or c.status = 'draft' then raise exception 'Challenge not found'; end if;
  if c.results_released_at is null then return; end if;
  return query
    select r.place,
      case when r.is_team or v_full or (select auth.uid()) = any (r.member_ids) then r.entrant_name
           else public.short_name(r.member_ids[1]) end,
      r.is_team,
      case when r.is_team then c_org.name else public.member_org_name(r.member_ids[1]) end,
      r.total, (select auth.uid()) = any (r.member_ids)
    from public.challenge_results r
    left join public.organisations c_org on c_org.id = c.organisation_id
    where r.challenge_id = p_challenge
    order by r.place, r.entrant_name;
end;
$$;

-- ---------------------------------------------------------------- season leaderboard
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
  ), ranked as (
    select (rank() over (order by a.points desc, a.best desc))::int as place,
      case when a.user_id = (select auth.uid()) then p.full_name else public.short_name(a.user_id) end as name,
      public.member_org_name(a.user_id) as org, a.points, a.challenges, a.best,
      a.user_id = (select auth.uid()) as is_me
    from agg a join public.profiles p on p.id = a.user_id
  )
  select place, name, org, points, challenges, best, is_me
  from ranked
  order by place, name
  limit 100;
$$;

-- ---------------------------------------------------------------- advancement list
create or replace function public.advancement_list(p_challenge uuid)
returns table (
  submission_id uuid, place int, entrant_name text, source public.advancement_source, note text,
  added_at timestamptz, is_me boolean
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  c public.challenges;
  v_manager boolean := public.can_manage_challenge(p_challenge);
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or (c.status = 'draft' and not v_manager) then raise exception 'Challenge not found'; end if;
  if c.advancement_published_at is null and not v_manager then return; end if;
  return query
    select a.submission_id, a.place,
      case when v_manager or s.team_id is not null or (select auth.uid()) = any (a.member_ids) then a.entrant_name
           else public.short_name(a.member_ids[1]) end,
      a.source,
      case when v_manager then a.note else '' end, a.added_at,
      (select auth.uid()) = any (a.member_ids)
    from public.advancement a
    left join public.submissions s on s.id = a.submission_id
    where a.challenge_id = p_challenge
    order by a.place nulls last, a.entrant_name;
end;
$$;

-- ---------------------------------------------------------------- People's Choice
create or replace function public.peoples_choice_entries(p_challenge uuid)
returns table (
  submission_id uuid, version int, entrant_name text, is_team boolean, title text, is_mine boolean,
  my_vote boolean, votes int
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  c public.challenges;
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or not public.pc_open(c) then return; end if;
  return query
    select s.id, s.version, public.public_entrant_name(s.id), s.team_id is not null, v.title,
      (select auth.uid()) = any (public.submission_members(s.id)),
      exists (select 1 from public.peoples_choice_votes pv
              where pv.challenge_id = p_challenge and pv.voter_id = (select auth.uid()) and pv.submission_id = s.id),
      case when c.results_released_at is null then null
           else (select count(*)::int from public.peoples_choice_votes pv where pv.submission_id = s.id) end
    from public.submissions s
    join public.submission_versions v on v.submission_id = s.id and v.version = s.version
    where s.challenge_id = p_challenge and s.status = 'submitted' and public.submission_is_active(s.id)
    order by case when c.results_released_at is null then 0
                  else -(select count(*) from public.peoples_choice_votes pv where pv.submission_id = s.id) end,
             md5(s.id::text || coalesce((select auth.uid())::text, ''));
end;
$$;

create or replace function public.peoples_choice_results(p_challenge uuid)
returns table (place int, entrant_name text, is_team boolean, votes int, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  c public.challenges;
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or not public.pc_open(c) or c.results_released_at is null then return; end if;
  return query
    with t as (
      select s.id, (select count(*)::int from public.peoples_choice_votes pv where pv.submission_id = s.id) as n
      from public.submissions s
      where s.challenge_id = p_challenge and s.status = 'submitted' and public.submission_is_active(s.id)
    )
    select (rank() over (order by t.n desc))::int, public.public_entrant_name(t.id),
      exists (select 1 from public.submissions s where s.id = t.id and s.team_id is not null),
      t.n, (select auth.uid()) = any (public.submission_members(t.id))
    from t where t.n > 0
    order by 1, 2
    limit 10;
end;
$$;

-- ---------------------------------------------------------------- leaving a team
-- Returns 'left', or 'deleted' when the last member left a team that never
-- submitted. A team that submitted at least once is kept (with no members, so
-- it is not judged) to keep the history of its submitted versions.
create or replace function public.leave_team(p_team uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  t public.teams;
  v_deadline timestamptz;
  v_next uuid;
begin
  select * into t from public.teams where id = p_team for update;
  if t.id is null or not public.is_team_member(p_team) then raise exception 'You''re not in this team'; end if;
  select submission_deadline into v_deadline from public.challenges where id = t.challenge_id;
  if now() >= v_deadline then raise exception 'Teams are locked after the submission deadline'; end if;

  update public.challenge_entries
  set status = 'withdrawn', withdrawn_at = now(), team_id = null
  where team_id = p_team and user_id = v_uid;

  select user_id into v_next from public.challenge_entries
  where team_id = p_team and status = 'registered'
  order by registered_at limit 1;

  if v_next is null then
    if exists (select 1 from public.submissions where team_id = p_team and version > 0) then
      update public.teams set captain_id = null, updated_at = now() where id = p_team;
      return 'left';
    end if;
    delete from public.teams where id = p_team;
    return 'deleted';
  end if;
  if t.captain_id is null or t.captain_id = v_uid then
    update public.teams set captain_id = v_next, updated_at = now() where id = p_team;
  end if;
  return 'left';
end;
$$;

-- Someone rejoining a kept team with no members becomes its captain.
create or replace function public.join_team(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  t public.teams;
  c public.challenges;
  v_current uuid;
  v_size int;
begin
  select * into t from public.teams where invite_code = upper(btrim(coalesce(p_code, '')));
  if t.id is null then raise exception 'That team code was not found'; end if;
  c := public.assert_can_enter(t.challenge_id);
  perform 1 from public.teams where id = t.id for update;

  select team_id into v_current from public.challenge_entries
  where challenge_id = c.id and user_id = v_uid and status = 'registered';
  if found then
    if v_current = t.id then raise exception 'You''re already in this team'; end if;
    raise exception 'You''re already in a team for this challenge. Leave it first.';
  end if;

  select count(*) into v_size from public.challenge_entries
  where team_id = t.id and status = 'registered';
  if v_size >= c.team_max then raise exception 'This team is full (% people)', c.team_max; end if;

  insert into public.challenge_entries (challenge_id, user_id, team_id)
  values (c.id, v_uid, t.id)
  on conflict (challenge_id, user_id)
  do update set status = 'registered', registered_at = now(), withdrawn_at = null, team_id = t.id;
  update public.teams set captain_id = v_uid, updated_at = now() where id = t.id and captain_id is null;
  return t.id;
end;
$$;
