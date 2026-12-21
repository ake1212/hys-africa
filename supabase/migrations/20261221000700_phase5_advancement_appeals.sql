-- Phase 5: advancement lists, Development League, appeals and People's Choice.

-- ---------------------------------------------------------------- challenge settings
alter table public.challenges
  add column appeal_days smallint not null default 7 check (appeal_days between 0 and 30),
  add column requires_advancement boolean not null default false,
  add column peoples_choice boolean not null default false,
  add column advancement_published_at timestamptz;

grant insert (appeal_days, requires_advancement, peoples_choice) on public.challenges to authenticated;
grant update (appeal_days, requires_advancement, peoples_choice) on public.challenges to authenticated;

-- Entrants agreed to the rules they registered under, so these stay put once
-- anyone has registered. (advancement_published_at has no column grant, so
-- only the functions below set it.)
create or replace function public.check_challenge_rules()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.requires_advancement, new.peoples_choice, new.appeal_days)
       is distinct from (old.requires_advancement, old.peoples_choice, old.appeal_days)
     and exists (select 1 from public.challenge_entries e
                 where e.challenge_id = old.id and e.status = 'registered') then
    raise exception 'Entry rules, People''s Choice and the appeal window can''t change once people have registered';
  end if;
  return new;
end;
$$;

create trigger challenges_check_rules
  before update on public.challenges
  for each row execute function public.check_challenge_rules();

-- ---------------------------------------------------------------- tables
create type public.advancement_source as enum ('quota', 'tie', 'added');
create type public.appeal_reason as enum ('scoring', 'conflict', 'process', 'other');
create type public.appeal_status as enum ('open', 'upheld', 'dismissed');

create table public.advancement (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  submission_id uuid not null references public.submissions (id) on delete cascade,
  place int,
  entrant_name text not null,
  member_ids uuid[] not null,
  source public.advancement_source not null,
  note text not null default '' check (char_length(note) <= 500),
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (challenge_id, submission_id)
);
create index advancement_submission_idx on public.advancement (submission_id);
create index advancement_added_by_idx on public.advancement (added_by);
create index advancement_members_idx on public.advancement using gin (member_ids);

create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  submission_id uuid not null unique references public.submissions (id) on delete cascade,
  filed_by uuid references public.profiles (id) on delete set null,
  reason public.appeal_reason not null,
  details text not null check (char_length(details) between 30 and 2000),
  status public.appeal_status not null default 'open',
  response text not null default '' check (char_length(response) <= 2000),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index appeals_challenge_idx on public.appeals (challenge_id, status);
create index appeals_filed_by_idx on public.appeals (filed_by);
create index appeals_decided_by_idx on public.appeals (decided_by);

create table public.peoples_choice_votes (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  submission_id uuid not null references public.submissions (id) on delete cascade,
  voted_at timestamptz not null default now(),
  primary key (challenge_id, voter_id)
);
create index peoples_choice_votes_submission_idx on public.peoples_choice_votes (submission_id);
create index peoples_choice_votes_voter_idx on public.peoples_choice_votes (voter_id);

alter table public.advancement enable row level security;
alter table public.appeals enable row level security;
alter table public.peoples_choice_votes enable row level security;

-- ---------------------------------------------------------------- helpers
-- True when p_user advanced from an earlier stage of this track and season.
create or replace function public.has_advanced(p_user uuid, p_track text, p_season uuid, p_stage public.challenge_stage)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.advancement a
    join public.challenges c on c.id = a.challenge_id
    where p_user = any (a.member_ids)
      and c.track_slug = p_track and c.season_id is not distinct from p_season
      and c.stage < p_stage and c.status = 'published' and c.advancement_published_at is not null
  );
$$;

create or replace function public.appeal_window_ends(c public.challenges)
returns timestamptz language sql immutable set search_path = '' as $$
  select case when c.results_released_at is null then null
              else c.results_released_at + make_interval(days => c.appeal_days) end;
$$;

-- People's Choice entries are shown to voters from the deadline on.
create or replace function public.pc_open(c public.challenges)
returns boolean language sql stable set search_path = '' as $$
  select c.peoples_choice and c.status = 'published' and now() >= c.submission_deadline;
$$;

-- The latest submitted version of an active People's Choice entry.
create or replace function public.pc_version(p_submission uuid, p_version int)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.submissions s
    join public.challenges c on c.id = s.challenge_id
    where s.id = p_submission and s.status = 'submitted' and s.version = p_version
      and public.pc_open(c) and public.submission_is_active(s.id)
      and (select auth.uid()) is not null
  );
$$;

create or replace function public.pc_file(p_file uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.submission_files f
    join public.submission_versions v on v.submission_id = f.submission_id
    where f.id = p_file and f.id = any (v.file_ids) and public.pc_version(v.submission_id, v.version)
  );
$$;

-- Judges and People's Choice voters read the same way, in one policy each.
drop policy "judges read assigned versions" on public.submission_versions;
drop policy "judges read assigned files" on public.submission_files;
create policy "judges and voters read versions" on public.submission_versions
  for select to authenticated
  using (public.judges_version(submission_id, version) or public.pc_version(submission_id, version));
create policy "judges and voters read files" on public.submission_files
  for select to authenticated
  using (public.judges_file(id) or public.pc_file(id));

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
  if public.judges_file(v_file) or public.pc_file(v_file) then return true; end if;
  return public.can_manage_challenge(s.challenge_id) and exists (
    select 1 from public.submission_versions v
    where v.submission_id = s.id and v_file = any (v.file_ids)
  );
end;
$$;

-- ---------------------------------------------------------------- entry rule
create or replace function public.assert_can_enter(p_challenge uuid)
returns public.challenges language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone 'Africa/Nairobi')::date;
  p public.profiles;
  c public.challenges;
  v_age int;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  select * into p from public.profiles where id = v_uid;
  if p.id is null or p.account_type <> 'participant' then
    raise exception 'Only participant accounts can enter challenges';
  end if;
  if p.is_suspended then raise exception 'Your account is paused'; end if;
  if p.onboarded_at is null or p.date_of_birth is null then
    raise exception 'Finish setting up your profile first';
  end if;

  select * into c from public.challenges where id = p_challenge for update;
  if c.id is null or c.status <> 'published' then raise exception 'This challenge is not open'; end if;
  if now() < c.registration_opens_at then raise exception 'Registration has not opened yet'; end if;
  if now() >= c.registration_closes_at then raise exception 'Registration has closed'; end if;

  v_age := extract(year from age(v_today, p.date_of_birth))::int;
  if v_age < c.min_age or v_age > c.max_age then
    raise exception 'This challenge is for ages % to %', c.min_age, c.max_age;
  end if;
  if c.organisation_id is not null and not exists (
    select 1 from public.organisation_members
    where organisation_id = c.organisation_id and user_id = v_uid and role = 'member'
  ) then
    raise exception 'This qualifier is only for members of its organisation';
  end if;
  if c.requires_advancement and not public.has_advanced(v_uid, c.track_slug, c.season_id, c.stage) then
    raise exception 'This challenge is for people who advanced from an earlier stage of this track this season';
  end if;
  return c;
end;
$$;

-- Copies keep the new settings too.
create or replace function public.copy_challenge(p_challenge uuid, p_org uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  src public.challenges;
  v_admin boolean := public.is_admin();
  v_org uuid;
  v_stage public.challenge_stage;
  v_new uuid;
begin
  select * into src from public.challenges where id = p_challenge;
  if src.id is null or not (src.status <> 'draft' or public.can_manage_challenge(p_challenge)) then
    raise exception 'Challenge not found';
  end if;

  if v_admin then
    v_org := coalesce(p_org, src.organisation_id);
    v_stage := case when p_org is not null then 'qualifier' else src.stage end;
  else
    if p_org is null or not public.is_org_organiser(p_org) then raise exception 'Not allowed'; end if;
    v_org := p_org;
    v_stage := 'qualifier';
  end if;

  insert into public.challenges (
    track_slug, season_id, stage, entry_mode, team_min, team_max, organisation_id,
    title, summary, problem, community, background, limitations, materials,
    expected_submission, time_limit, safety, resources, opportunities,
    eligibility, min_age, max_age, max_entries, advance_quota, tie_break, rewards,
    appeal_days, requires_advancement, peoples_choice
  ) values (
    src.track_slug, src.season_id, v_stage, src.entry_mode, src.team_min, src.team_max, v_org,
    left('Copy of ' || src.title, 120), src.summary, src.problem, src.community, src.background,
    src.limitations, src.materials, src.expected_submission, src.time_limit, src.safety,
    src.resources, src.opportunities, src.eligibility, src.min_age, src.max_age,
    src.max_entries, src.advance_quota, src.tie_break, src.rewards,
    src.appeal_days, src.requires_advancement, src.peoples_choice
  ) returning id into v_new;

  delete from public.challenge_criteria where challenge_id = v_new;
  insert into public.challenge_criteria (challenge_id, position, name, description, max_points)
  select v_new, position, name, description, max_points
  from public.challenge_criteria where challenge_id = p_challenge;

  return v_new;
end;
$$;

-- ---------------------------------------------------------------- advancement
create or replace function public.assert_advancement_editable(p_challenge uuid)
returns public.challenges language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  select * into c from public.challenges where id = p_challenge for update;
  if c.results_released_at is null then raise exception 'Release the results first'; end if;
  if c.advancement_published_at is not null then raise exception 'The advancement list is already published'; end if;
  if c.advance_quota is null then raise exception 'This challenge has no advancement quota'; end if;
  return c;
end;
$$;

-- Fills the list from the results: everyone placed within the quota. Entries
-- tied at the cut-off all go through and are marked as ties. Manual additions
-- are kept. Returns the size of the list.
create or replace function public.prepare_advancement(p_challenge uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges := public.assert_advancement_editable(p_challenge);
  v_count int;
begin
  delete from public.advancement where challenge_id = p_challenge and source <> 'added';
  insert into public.advancement (challenge_id, submission_id, place, entrant_name, member_ids, source, added_by)
  select r.challenge_id, r.submission_id, r.place, r.entrant_name, r.member_ids,
    case when (select count(*) from public.challenge_results x
               where x.challenge_id = r.challenge_id and x.place <= r.place) > c.advance_quota
         then 'tie'::public.advancement_source else 'quota'::public.advancement_source end,
    (select auth.uid())
  from public.challenge_results r
  where r.challenge_id = p_challenge and r.place <= c.advance_quota
  on conflict (challenge_id, submission_id) do nothing;
  select count(*) into v_count from public.advancement where challenge_id = p_challenge;
  perform public.write_audit('advancement.prepared', null, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'title', c.title, 'size', v_count));
  return v_count;
end;
$$;

create or replace function public.add_to_advancement(p_challenge uuid, p_submission uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges := public.assert_advancement_editable(p_challenge);
  r public.challenge_results;
  v_note text := btrim(coalesce(p_note, ''));
begin
  if char_length(v_note) not between 10 and 500 then raise exception 'Give a reason (10 to 500 characters)'; end if;
  select * into r from public.challenge_results where challenge_id = p_challenge and submission_id = p_submission;
  if r.submission_id is null then raise exception 'That entry has no result in this challenge'; end if;
  insert into public.advancement (challenge_id, submission_id, place, entrant_name, member_ids, source, note, added_by)
  values (p_challenge, p_submission, r.place, r.entrant_name, r.member_ids, 'added', v_note, (select auth.uid()))
  on conflict (challenge_id, submission_id) do nothing;
  perform public.write_audit('advancement.added', null, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'entrant', r.entrant_name, 'place', r.place, 'note', v_note));
end;
$$;

create or replace function public.remove_from_advancement(p_challenge uuid, p_submission uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges := public.assert_advancement_editable(p_challenge);
  a public.advancement;
  v_note text := btrim(coalesce(p_note, ''));
begin
  select * into a from public.advancement where challenge_id = p_challenge and submission_id = p_submission;
  if a.submission_id is null then raise exception 'That entry is not on the list'; end if;
  if a.source <> 'added' and char_length(v_note) not between 10 and 500 then
    raise exception 'Give a reason for removing an entry that earned its place (10 to 500 characters)';
  end if;
  delete from public.advancement where challenge_id = p_challenge and submission_id = p_submission;
  perform public.write_audit('advancement.removed', null, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'entrant', a.entrant_name, 'place', a.place,
                       'source', a.source, 'note', v_note));
end;
$$;

-- Admins publish the list once the appeal window has closed and every appeal
-- is decided.
create or replace function public.publish_advancement(p_challenge uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
  v_count int;
begin
  if not public.is_admin() then raise exception 'Only league admins publish advancement lists'; end if;
  c := public.assert_advancement_editable(p_challenge);
  if now() < public.appeal_window_ends(c) then
    raise exception 'The appeal window is open until %',
      to_char(public.appeal_window_ends(c) at time zone 'Africa/Nairobi', 'FMDD Mon YYYY, FMHH12:MI AM');
  end if;
  if exists (select 1 from public.appeals where challenge_id = p_challenge and status = 'open') then
    raise exception 'Decide every open appeal first';
  end if;
  select count(*) into v_count from public.advancement where challenge_id = p_challenge;
  update public.challenges set advancement_published_at = now() where id = p_challenge;
  perform public.write_audit('advancement.published', null, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'title', c.title, 'size', v_count));
  return v_count;
end;
$$;

-- The list for managers (draft or published) and, once published, for anyone.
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
    select a.submission_id, a.place, a.entrant_name, a.source,
      case when v_manager then a.note else '' end, a.added_at,
      (select auth.uid()) = any (a.member_ids)
    from public.advancement a
    where a.challenge_id = p_challenge
    order by a.place nulls last, a.entrant_name;
end;
$$;

-- Every released result of the caller, with advancement and appeal state.
create or replace function public.my_results()
returns table (
  challenge_id uuid, slug text, title text, track_slug text, stage public.challenge_stage, season_id uuid,
  place int, entries int, total numeric, released_at timestamptz, advance_quota int,
  advancement_published boolean, advanced boolean, appeal_status public.appeal_status
) language sql stable security definer set search_path = '' as $$
  select c.id, c.slug, c.title, c.track_slug, c.stage, c.season_id,
    r.place, (select count(*)::int from public.challenge_results x where x.challenge_id = c.id),
    r.total, c.results_released_at, c.advance_quota,
    c.advancement_published_at is not null,
    case when c.advancement_published_at is null then null
         else exists (select 1 from public.advancement a where a.challenge_id = c.id and a.submission_id = r.submission_id) end,
    (select ap.status from public.appeals ap where ap.submission_id = r.submission_id)
  from public.challenge_results r
  join public.challenges c on c.id = r.challenge_id
  where (select auth.uid()) = any (r.member_ids) and c.status = 'published'
  order by c.results_released_at desc;
$$;

-- Where the caller may go next: track, season and stage they advanced from.
create or replace function public.my_advancements()
returns table (challenge_id uuid, track_slug text, season_id uuid, stage public.challenge_stage)
language sql stable security definer set search_path = '' as $$
  select c.id, c.track_slug, c.season_id, c.stage
  from public.advancement a
  join public.challenges c on c.id = a.challenge_id
  where (select auth.uid()) = any (a.member_ids)
    and c.status = 'published' and c.advancement_published_at is not null;
$$;

-- ---------------------------------------------------------------- appeals
create or replace function public.file_appeal(p_challenge uuid, p_reason text, p_details text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
  r public.challenge_results;
  v_details text := btrim(coalesce(p_details, ''));
  v_id uuid;
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or c.status <> 'published' or c.results_released_at is null then
    raise exception 'Results for this challenge are not out';
  end if;
  select * into r from public.challenge_results
  where challenge_id = p_challenge and (select auth.uid()) = any (member_ids);
  if r.submission_id is null then raise exception 'Only entrants can appeal their result'; end if;
  if c.appeal_days = 0 then raise exception 'This challenge does not take appeals'; end if;
  if now() >= public.appeal_window_ends(c) then raise exception 'The appeal window has closed'; end if;
  if p_reason is null or p_reason not in ('scoring', 'conflict', 'process', 'other') then
    raise exception 'Choose a reason';
  end if;
  if char_length(v_details) not between 30 and 2000 then
    raise exception 'Explain your appeal (30 to 2,000 characters)';
  end if;
  if exists (select 1 from public.appeals where submission_id = r.submission_id) then
    raise exception 'An appeal was already filed for this entry';
  end if;
  insert into public.appeals (challenge_id, submission_id, filed_by, reason, details)
  values (p_challenge, r.submission_id, (select auth.uid()), p_reason::public.appeal_reason, v_details)
  returning id into v_id;
  perform public.write_audit('appeal.filed', (select auth.uid()), c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'appeal_id', v_id, 'reason', p_reason));
  return v_id;
end;
$$;

create or replace function public.decide_appeal(p_appeal uuid, p_upheld boolean, p_response text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a public.appeals;
  c public.challenges;
  v_response text := btrim(coalesce(p_response, ''));
begin
  if not public.is_admin() then raise exception 'Only league admins decide appeals'; end if;
  select * into a from public.appeals where id = p_appeal for update;
  if a.id is null then raise exception 'Appeal not found'; end if;
  if a.status <> 'open' then raise exception 'This appeal is already decided'; end if;
  if char_length(v_response) not between 20 and 2000 then
    raise exception 'Write a reply to the entrant (20 to 2,000 characters)';
  end if;
  select * into c from public.challenges where id = a.challenge_id;
  update public.appeals
  set status = case when p_upheld then 'upheld'::public.appeal_status else 'dismissed'::public.appeal_status end,
      response = v_response, decided_by = (select auth.uid()), decided_at = now()
  where id = p_appeal;
  perform public.write_audit('appeal.decided', a.filed_by, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'appeal_id', a.id, 'upheld', p_upheld));
end;
$$;

-- Appeals of one challenge, for its managers.
create or replace function public.challenge_appeals(p_challenge uuid)
returns table (
  appeal_id uuid, submission_id uuid, entrant_name text, place int, total numeric, filed_by_name text,
  reason public.appeal_reason, details text, status public.appeal_status, response text,
  decided_by_name text, decided_at timestamptz, created_at timestamptz, on_list boolean
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  return query
    select ap.id, ap.submission_id, r.entrant_name, r.place, r.total, pf.full_name,
      ap.reason, ap.details, ap.status, ap.response, pd.full_name, ap.decided_at, ap.created_at,
      exists (select 1 from public.advancement a where a.challenge_id = ap.challenge_id and a.submission_id = ap.submission_id)
    from public.appeals ap
    left join public.challenge_results r on r.challenge_id = ap.challenge_id and r.submission_id = ap.submission_id
    left join public.profiles pf on pf.id = ap.filed_by
    left join public.profiles pd on pd.id = ap.decided_by
    where ap.challenge_id = p_challenge
    order by ap.status = 'open' desc, ap.created_at;
end;
$$;

-- Open appeals across the league, for the admin inbox.
create or replace function public.open_appeals()
returns table (appeal_id uuid, challenge_id uuid, challenge_title text, entrant_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select ap.id, c.id, c.title, public.submission_entrant_name(ap.submission_id), ap.created_at
    from public.appeals ap join public.challenges c on c.id = ap.challenge_id
    where ap.status = 'open'
    order by ap.created_at;
end;
$$;

-- The caller's appeal for a challenge, if any.
create or replace function public.my_appeal(p_challenge uuid)
returns table (
  appeal_id uuid, reason public.appeal_reason, details text, status public.appeal_status, response text,
  created_at timestamptz, decided_at timestamptz, window_ends timestamptz, can_appeal boolean
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  c public.challenges;
  r public.challenge_results;
  ap public.appeals;
begin
  select * into c from public.challenges where id = p_challenge;
  select * into r from public.challenge_results
  where challenge_id = p_challenge and (select auth.uid()) = any (member_ids);
  if c.id is null or r.submission_id is null then return; end if;
  select * into ap from public.appeals where submission_id = r.submission_id;
  return query select ap.id, ap.reason, ap.details, ap.status, ap.response, ap.created_at, ap.decided_at,
    public.appeal_window_ends(c),
    ap.id is null and c.appeal_days > 0 and now() < public.appeal_window_ends(c);
end;
$$;

-- ---------------------------------------------------------------- People's Choice
-- Entries open for voting, with the caller's vote. Vote counts stay hidden
-- until results are released.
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
    select s.id, s.version, public.submission_entrant_name(s.id), s.team_id is not null, v.title,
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

create or replace function public.cast_vote(p_challenge uuid, p_submission uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  c public.challenges;
  p public.profiles;
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or not public.pc_open(c) then raise exception 'Voting is not open for this challenge'; end if;
  if c.results_released_at is not null then raise exception 'Voting has closed'; end if;
  select * into p from public.profiles where id = v_uid;
  if p.id is null or p.account_type <> 'participant' or p.is_suspended or p.onboarded_at is null then
    raise exception 'Only participants with a finished profile can vote';
  end if;
  if not exists (select 1 from auth.users u where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'Confirm your email address before voting';
  end if;
  if c.organisation_id is not null and not exists (
    select 1 from public.organisation_members m
    where m.organisation_id = c.organisation_id and m.user_id = v_uid and m.role = 'member'
  ) then
    raise exception 'Only members of this organisation can vote in its qualifier';
  end if;
  if not exists (select 1 from public.submissions s
                 where s.id = p_submission and s.challenge_id = p_challenge and s.status = 'submitted'
                   and public.submission_is_active(s.id)) then
    raise exception 'That entry is not in the vote';
  end if;
  if v_uid = any (public.submission_members(p_submission)) then raise exception 'You can''t vote for your own entry'; end if;
  insert into public.peoples_choice_votes (challenge_id, voter_id, submission_id)
  values (p_challenge, v_uid, p_submission)
  on conflict (challenge_id, voter_id) do update set submission_id = excluded.submission_id, voted_at = now();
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
    select (rank() over (order by t.n desc))::int, public.submission_entrant_name(t.id),
      exists (select 1 from public.submissions s where s.id = t.id and s.team_id is not null),
      t.n, (select auth.uid()) = any (public.submission_members(t.id))
    from t where t.n > 0
    order by 1, 2
    limit 10;
end;
$$;

-- ---------------------------------------------------------------- RLS
-- True when the caller entered this submission (alone or in its team).
create or replace function public.is_entrant(p_submission uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) = any (public.submission_members(p_submission));
$$;

create policy "advancement follows its list" on public.advancement
  for select to authenticated
  using (public.can_manage_challenge(challenge_id)
         or ((select auth.uid()) = any (member_ids)
             and exists (select 1 from public.challenges c
                         where c.id = challenge_id and c.advancement_published_at is not null)));

create policy "entrants and managers read appeals" on public.appeals
  for select to authenticated
  using (public.is_entrant(submission_id) or public.can_manage_challenge(challenge_id));

create policy "voters read own votes" on public.peoples_choice_votes
  for select to authenticated
  using (voter_id = (select auth.uid()));

revoke insert, update, delete on public.advancement, public.appeals, public.peoples_choice_votes from anon, authenticated;
revoke select on public.advancement, public.appeals, public.peoples_choice_votes from anon;

-- ---------------------------------------------------------------- grants
revoke execute on function
  public.check_challenge_rules(),
  public.is_entrant(uuid),
  public.has_advanced(uuid, text, uuid, public.challenge_stage),
  public.appeal_window_ends(public.challenges),
  public.pc_open(public.challenges),
  public.pc_version(uuid, int),
  public.pc_file(uuid),
  public.can_read_submission_object(text),
  public.assert_can_enter(uuid),
  public.copy_challenge(uuid, uuid),
  public.assert_advancement_editable(uuid),
  public.prepare_advancement(uuid),
  public.add_to_advancement(uuid, uuid, text),
  public.remove_from_advancement(uuid, uuid, text),
  public.publish_advancement(uuid),
  public.advancement_list(uuid),
  public.my_results(),
  public.my_advancements(),
  public.file_appeal(uuid, text, text),
  public.decide_appeal(uuid, boolean, text),
  public.challenge_appeals(uuid),
  public.open_appeals(),
  public.my_appeal(uuid),
  public.peoples_choice_entries(uuid),
  public.cast_vote(uuid, uuid),
  public.peoples_choice_results(uuid)
from public, anon, authenticated;

grant execute on function
  public.is_entrant(uuid),
  public.pc_version(uuid, int),
  public.pc_file(uuid),
  public.can_read_submission_object(text),
  public.copy_challenge(uuid, uuid),
  public.prepare_advancement(uuid),
  public.add_to_advancement(uuid, uuid, text),
  public.remove_from_advancement(uuid, uuid, text),
  public.publish_advancement(uuid),
  public.advancement_list(uuid),
  public.my_results(),
  public.my_advancements(),
  public.file_appeal(uuid, text, text),
  public.decide_appeal(uuid, boolean, text),
  public.challenge_appeals(uuid),
  public.open_appeals(),
  public.my_appeal(uuid),
  public.peoples_choice_entries(uuid),
  public.cast_vote(uuid, uuid),
  public.peoples_choice_results(uuid)
to authenticated;
