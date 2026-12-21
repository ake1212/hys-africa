-- Phase 3: teams (create, join by code, captain), submissions with server-side
-- drafts, frozen versions and files (photos, PDFs) in private storage.

-- ---------------------------------------------------------------- teams
-- A team is formed for one team challenge. Its members are the challenge
-- entries that point at it.
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  captain_id uuid references auth.users (id) on delete set null,
  invite_code text not null unique check (invite_code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index teams_name_per_challenge on public.teams (challenge_id, lower(name));
create index teams_captain_idx on public.teams (captain_id);

alter table public.challenge_entries
  add column team_id uuid references public.teams (id) on delete set null;
create index challenge_entries_team_idx on public.challenge_entries (team_id);

-- ---------------------------------------------------------------- submissions
create type public.submission_status as enum ('draft', 'submitted');

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  team_id uuid references public.teams (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 10000),
  links jsonb not null default '[]'
    check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 10),
  status public.submission_status not null default 'draft',
  version int not null default 0,          -- latest submitted version, 0 = none
  submitted_at timestamptz,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint submissions_one_owner check ((user_id is null) <> (team_id is null)),
  unique (challenge_id, user_id),
  unique (team_id)
);
create index submissions_updated_by_idx on public.submissions (updated_by);

create table public.submission_files (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  path text not null unique,
  kind text not null check (kind in ('photo', 'pdf')),
  name text not null check (char_length(name) between 1 and 200),
  size_bytes int not null check (size_bytes > 0),
  uploaded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  removed_at timestamptz                   -- kept when an earlier version uses it
);
create index submission_files_submission_idx on public.submission_files (submission_id);
create index submission_files_uploaded_by_idx on public.submission_files (uploaded_by);

-- What was handed in each time "Submit" was pressed. Never changed.
create table public.submission_versions (
  id bigint generated always as identity primary key,
  submission_id uuid not null references public.submissions (id) on delete cascade,
  version int not null check (version >= 1),
  title text not null,
  body text not null,
  links jsonb not null,
  file_ids uuid[] not null default '{}',
  submitted_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz not null default now(),
  unique (submission_id, version)
);
create index submission_versions_submitted_by_idx on public.submission_versions (submitted_by);

-- ---------------------------------------------------------------- helpers
create or replace function public.team_invite_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
begin
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.teams where invite_code = candidate);
  end loop;
  return candidate;
end;
$$;

create or replace function public.is_team_member(p_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_team is not null and exists (
    select 1 from public.challenge_entries
    where team_id = p_team and user_id = (select auth.uid()) and status = 'registered'
  );
$$;

-- The participant (or their team) may still change this submission.
create or replace function public.can_edit_submission(p_submission uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.submissions s
    where s.id = p_submission
      and (
        (s.user_id = (select auth.uid()) and exists (
           select 1 from public.challenge_entries e
           where e.challenge_id = s.challenge_id and e.user_id = s.user_id and e.status = 'registered'))
        or public.is_team_member(s.team_id)
      )
  );
$$;

-- Raises the reason when the caller can't enter; returns the locked challenge.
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
  return c;
end;
$$;

-- Locks a submission the caller may edit while its challenge is open.
create or replace function public.assert_submission_open(p_submission uuid)
returns public.submissions language plpgsql security definer set search_path = '' as $$
declare
  s public.submissions;
  c public.challenges;
begin
  select * into s from public.submissions where id = p_submission for update;
  if s.id is null or not public.can_edit_submission(p_submission) then
    raise exception 'You can''t change this submission';
  end if;
  select * into c from public.challenges where id = s.challenge_id;
  if c.status <> 'published' then raise exception 'This challenge is not open'; end if;
  if now() >= c.submission_deadline then raise exception 'The submission deadline has passed'; end if;
  return s;
end;
$$;

-- ---------------------------------------------------------------- registration
create or replace function public.register_for_challenge(p_challenge uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  c public.challenges;
  v_count int;
begin
  c := public.assert_can_enter(p_challenge);
  if c.entry_mode = 'team' then
    raise exception 'This is a team challenge. Create a team or join one with a code.';
  end if;
  if c.max_entries is not null then
    select count(*) into v_count from public.challenge_entries
    where challenge_id = p_challenge and status = 'registered' and user_id <> v_uid;
    if v_count >= c.max_entries then raise exception 'This challenge is full'; end if;
  end if;

  insert into public.challenge_entries (challenge_id, user_id)
  values (p_challenge, v_uid)
  on conflict (challenge_id, user_id)
  do update set status = 'registered', registered_at = now(), withdrawn_at = null, team_id = null;
end;
$$;

-- ---------------------------------------------------------------- teams RPCs
create or replace function public.create_team(p_challenge uuid, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  c public.challenges;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_team uuid;
begin
  c := public.assert_can_enter(p_challenge);
  if c.entry_mode <> 'team' then raise exception 'This challenge is for individuals'; end if;
  if char_length(v_name) not between 2 and 60 then
    raise exception 'Give your team a name (2 to 60 characters)';
  end if;
  if exists (select 1 from public.challenge_entries
             where challenge_id = c.id and user_id = v_uid and status = 'registered') then
    raise exception 'You''re already in a team for this challenge';
  end if;
  if c.max_entries is not null
     and (select count(*) from public.teams where challenge_id = c.id) >= c.max_entries then
    raise exception 'This challenge is full';
  end if;
  if exists (select 1 from public.teams where challenge_id = c.id and lower(name) = lower(v_name)) then
    raise exception 'Another team already uses that name';
  end if;

  insert into public.teams (challenge_id, name, captain_id, invite_code)
  values (c.id, v_name, v_uid, public.team_invite_code())
  returning id into v_team;

  insert into public.challenge_entries (challenge_id, user_id, team_id)
  values (c.id, v_uid, v_team)
  on conflict (challenge_id, user_id)
  do update set status = 'registered', registered_at = now(), withdrawn_at = null, team_id = v_team;
  return v_team;
end;
$$;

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
  return t.id;
end;
$$;

-- Returns 'left', or 'deleted' when the last member left.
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
    delete from public.teams where id = p_team;
    return 'deleted';
  end if;
  if t.captain_id is null or t.captain_id = v_uid then
    update public.teams set captain_id = v_next, updated_at = now() where id = p_team;
  end if;
  return 'left';
end;
$$;

-- Locks a team for a change by its captain before the deadline.
create or replace function public.assert_team_captain(p_team uuid)
returns public.teams language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  v_deadline timestamptz;
begin
  select * into t from public.teams where id = p_team for update;
  if t.id is null or t.captain_id is distinct from (select auth.uid()) or not public.is_team_member(p_team) then
    raise exception 'Only the team captain can do this';
  end if;
  select submission_deadline into v_deadline from public.challenges where id = t.challenge_id;
  if now() >= v_deadline then raise exception 'Teams are locked after the submission deadline'; end if;
  return t;
end;
$$;

create or replace function public.remove_team_member(p_team uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
begin
  t := public.assert_team_captain(p_team);
  if p_user = t.captain_id then raise exception 'You can''t remove yourself. Leave the team instead.'; end if;
  update public.challenge_entries
  set status = 'withdrawn', withdrawn_at = now(), team_id = null
  where team_id = p_team and user_id = p_user and status = 'registered';
  if not found then raise exception 'That person is not in this team'; end if;
end;
$$;

create or replace function public.make_team_captain(p_team uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
begin
  t := public.assert_team_captain(p_team);
  if not exists (select 1 from public.challenge_entries
                 where team_id = p_team and user_id = p_user and status = 'registered') then
    raise exception 'That person is not in this team';
  end if;
  update public.teams set captain_id = p_user, updated_at = now() where id = p_team;
end;
$$;

create or replace function public.rename_team(p_team uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  t := public.assert_team_captain(p_team);
  if char_length(v_name) not between 2 and 60 then
    raise exception 'Give your team a name (2 to 60 characters)';
  end if;
  if exists (select 1 from public.teams
             where challenge_id = t.challenge_id and id <> p_team and lower(name) = lower(v_name)) then
    raise exception 'Another team already uses that name';
  end if;
  update public.teams set name = v_name, updated_at = now() where id = p_team;
end;
$$;

create or replace function public.new_team_code(p_team uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  v_code text := public.team_invite_code();
begin
  t := public.assert_team_captain(p_team);
  update public.teams set invite_code = v_code, updated_at = now() where id = p_team;
  return v_code;
end;
$$;

-- Team challenges: withdrawing means leaving the team.
create or replace function public.withdraw_from_challenge(p_challenge uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_deadline timestamptz;
  v_team uuid;
begin
  select team_id into v_team from public.challenge_entries
  where challenge_id = p_challenge and user_id = (select auth.uid()) and status = 'registered';
  if v_team is not null then
    perform public.leave_team(v_team);
    return;
  end if;
  select submission_deadline into v_deadline from public.challenges where id = p_challenge;
  if v_deadline is not null and now() >= v_deadline then
    raise exception 'The deadline has passed';
  end if;
  update public.challenge_entries
  set status = 'withdrawn', withdrawn_at = now()
  where challenge_id = p_challenge and user_id = (select auth.uid()) and status = 'registered';
end;
$$;

-- The caller's current teams.
create or replace function public.my_teams()
returns table (
  team_id uuid, name text, invite_code text, is_captain boolean, members bigint,
  challenge_id uuid, challenge_slug text, challenge_title text, track_slug text,
  team_min smallint, team_max smallint,
  registration_closes_at timestamptz, submission_deadline timestamptz
) language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.invite_code, t.captain_id = e.user_id,
    (select count(*) from public.challenge_entries m where m.team_id = t.id and m.status = 'registered'),
    c.id, c.slug, c.title, c.track_slug, c.team_min, c.team_max,
    c.registration_closes_at, c.submission_deadline
  from public.challenge_entries e
  join public.teams t on t.id = e.team_id
  join public.challenges c on c.id = t.challenge_id
  where e.user_id = (select auth.uid()) and e.status = 'registered'
  order by c.submission_deadline desc nulls last, t.name;
$$;

-- Members of a team, for its members and the challenge's managers.
create or replace function public.team_roster(p_team uuid)
returns table (user_id uuid, full_name text, is_captain boolean, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_challenge uuid;
begin
  select challenge_id into v_challenge from public.teams where id = p_team;
  if v_challenge is null or not (public.is_team_member(p_team) or public.can_manage_challenge(v_challenge)) then
    raise exception 'Not allowed';
  end if;
  return query
    select e.user_id, p.full_name, t.captain_id = e.user_id, e.registered_at
    from public.challenge_entries e
    join public.teams t on t.id = e.team_id
    join public.profiles p on p.id = e.user_id
    where e.team_id = p_team and e.status = 'registered'
    order by (t.captain_id = e.user_id) desc, e.registered_at;
end;
$$;

-- ---------------------------------------------------------------- submission RPCs
-- Gets or creates the caller's (or their team's) submission.
create or replace function public.start_submission(p_challenge uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  c public.challenges;
  e public.challenge_entries;
  v_id uuid;
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or c.status <> 'published' then raise exception 'This challenge is not open'; end if;
  select * into e from public.challenge_entries
  where challenge_id = p_challenge and user_id = v_uid and status = 'registered';
  if e.id is null then raise exception 'Register for this challenge first'; end if;

  if c.entry_mode = 'team' then
    if e.team_id is null then raise exception 'Join a team first'; end if;
    select id into v_id from public.submissions where team_id = e.team_id;
    if v_id is null then
      if now() >= c.submission_deadline then raise exception 'The submission deadline has passed'; end if;
      insert into public.submissions (challenge_id, team_id, updated_by)
      values (c.id, e.team_id, v_uid)
      on conflict (team_id) do nothing;
      select id into v_id from public.submissions where team_id = e.team_id;
    end if;
  else
    select id into v_id from public.submissions where challenge_id = c.id and user_id = v_uid;
    if v_id is null then
      if now() >= c.submission_deadline then raise exception 'The submission deadline has passed'; end if;
      insert into public.submissions (challenge_id, user_id, updated_by)
      values (c.id, v_uid, v_uid)
      on conflict (challenge_id, user_id) do nothing;
      select id into v_id from public.submissions where challenge_id = c.id and user_id = v_uid;
    end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.save_submission(
  p_submission uuid, p_title text, p_body text, p_links jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_links jsonb := '[]';
  v_item jsonb;
  v_url text;
  v_label text;
begin
  perform public.assert_submission_open(p_submission);
  if char_length(v_title) > 120 then raise exception 'Keep the title under 120 characters'; end if;
  if char_length(v_body) > 10000 then raise exception 'Keep the description under 10,000 characters'; end if;
  if p_links is not null then
    if jsonb_typeof(p_links) <> 'array' then raise exception 'Links are not in the right format'; end if;
    if jsonb_array_length(p_links) > 10 then raise exception 'Add up to 10 links'; end if;
    for v_item in select * from jsonb_array_elements(p_links) loop
      v_url := btrim(coalesce(v_item ->> 'url', ''));
      v_label := btrim(coalesce(v_item ->> 'label', ''));
      if v_url = '' then continue; end if;
      if v_url !~* '^https?://[^\s/]+\.[^\s]+$' or char_length(v_url) > 500 then
        raise exception 'This link doesn''t look right: %', left(v_url, 80);
      end if;
      v_links := v_links || jsonb_build_array(jsonb_build_object('url', v_url, 'label', left(v_label, 80)));
    end loop;
  end if;

  update public.submissions
  set title = v_title, body = v_body, links = v_links,
      updated_at = now(), updated_by = (select auth.uid())
  where id = p_submission;
end;
$$;

-- Registers an uploaded object as a file of the submission.
create or replace function public.add_submission_file(p_submission uuid, p_path text, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  s public.submissions;
  v_meta jsonb;
  v_size bigint;
  v_mime text;
  v_kind text;
  v_id uuid;
begin
  s := public.assert_submission_open(p_submission);
  if p_path is null
     or p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'
     or split_part(p_path, '/', 1) <> s.challenge_id::text
     or split_part(p_path, '/', 2) <> s.id::text then
    raise exception 'The upload didn''t work. Try again.';
  end if;
  select metadata into v_meta from storage.objects where bucket_id = 'submissions' and name = p_path;
  if v_meta is null then raise exception 'The upload didn''t work. Try again.'; end if;
  v_size := coalesce((v_meta ->> 'size')::bigint, 0);
  v_mime := coalesce(v_meta ->> 'mimetype', '');
  v_kind := case when v_mime = 'application/pdf' and p_path like '%.pdf' then 'pdf'
                 when v_mime in ('image/jpeg', 'image/png', 'image/webp') and p_path !~ '\.pdf$' then 'photo' end;
  if v_kind is null then raise exception 'Only photos (JPG, PNG, WebP) and PDFs can be added'; end if;
  if v_size <= 0 then raise exception 'That file is empty'; end if;
  if v_kind = 'photo' and v_size > 3 * 1024 * 1024 then raise exception 'Photos must be under 3 MB'; end if;
  if v_kind = 'pdf' and v_size > 10 * 1024 * 1024 then raise exception 'PDFs must be under 10 MB'; end if;
  if v_kind = 'photo' and (select count(*) from public.submission_files
      where submission_id = s.id and kind = 'photo' and removed_at is null) >= 10 then
    raise exception 'You can add up to 10 photos';
  end if;
  if v_kind = 'pdf' and (select count(*) from public.submission_files
      where submission_id = s.id and kind = 'pdf' and removed_at is null) >= 3 then
    raise exception 'You can add up to 3 PDFs';
  end if;

  insert into public.submission_files (submission_id, path, kind, name, size_bytes, uploaded_by)
  values (s.id, p_path, v_kind,
          coalesce(nullif(left(btrim(coalesce(p_name, '')), 200), ''), 'file'),
          v_size, (select auth.uid()))
  returning id into v_id;
  update public.submissions set updated_at = now(), updated_by = (select auth.uid()) where id = s.id;
  return v_id;
end;
$$;

-- Returns true when the stored object is no longer needed and can be deleted.
create or replace function public.remove_submission_file(p_file uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  f public.submission_files;
  v_delete boolean;
begin
  select * into f from public.submission_files where id = p_file;
  if f.id is null then raise exception 'File not found'; end if;
  perform public.assert_submission_open(f.submission_id);
  if f.removed_at is not null then return false; end if;
  if exists (select 1 from public.submission_versions v
             where v.submission_id = f.submission_id and f.id = any (v.file_ids)) then
    update public.submission_files set removed_at = now() where id = p_file;
    v_delete := false;
  else
    delete from public.submission_files where id = p_file;
    v_delete := true;
  end if;
  update public.submissions set updated_at = now(), updated_by = (select auth.uid())
  where id = f.submission_id;
  return v_delete;
end;
$$;

-- Freezes the current draft as a new version. Returns the version number.
create or replace function public.submit_submission(p_submission uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  s public.submissions;
  c public.challenges;
  v_size int;
  v_files uuid[];
  v_version int;
begin
  s := public.assert_submission_open(p_submission);
  select * into c from public.challenges where id = s.challenge_id;
  if s.team_id is not null then
    if (select captain_id from public.teams where id = s.team_id) is distinct from v_uid then
      raise exception 'Only the team captain can submit';
    end if;
    select count(*) into v_size from public.challenge_entries
    where team_id = s.team_id and status = 'registered';
    if v_size < c.team_min then
      raise exception 'Your team needs at least % members to submit (you have %)', c.team_min, v_size;
    end if;
  end if;
  if char_length(btrim(s.title)) < 3 then raise exception 'Give your submission a title'; end if;
  if char_length(btrim(s.body)) < 20 then
    raise exception 'Describe your work (at least 20 characters)';
  end if;

  select coalesce(array_agg(id order by created_at), '{}') into v_files
  from public.submission_files where submission_id = s.id and removed_at is null;
  v_version := s.version + 1;
  insert into public.submission_versions (submission_id, version, title, body, links, file_ids, submitted_by)
  values (s.id, v_version, s.title, s.body, s.links, v_files, v_uid);
  update public.submissions
  set status = 'submitted', version = v_version, submitted_at = now()
  where id = s.id;
  return v_version;
end;
$$;

-- Submitted work for a challenge's admins and organisers (never drafts).
create or replace function public.challenge_submissions(p_challenge uuid)
returns table (
  submission_id uuid, entrant_name text, team_id uuid, active boolean,
  version int, submitted_at timestamptz, photos int, pdfs int, links int
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  return query
    select s.id,
      coalesce(t.name, p.full_name, 'Deleted account'),
      s.team_id,
      case when s.team_id is not null then
             exists (select 1 from public.challenge_entries e where e.team_id = s.team_id and e.status = 'registered')
           else exists (select 1 from public.challenge_entries e
                        where e.challenge_id = s.challenge_id and e.user_id = s.user_id and e.status = 'registered') end,
      v.version, v.submitted_at,
      (select count(*)::int from public.submission_files f where f.id = any (v.file_ids) and f.kind = 'photo'),
      (select count(*)::int from public.submission_files f where f.id = any (v.file_ids) and f.kind = 'pdf'),
      jsonb_array_length(v.links)
    from public.submissions s
    join public.submission_versions v on v.submission_id = s.id and v.version = s.version
    left join public.teams t on t.id = s.team_id
    left join public.profiles p on p.id = s.user_id
    where s.challenge_id = p_challenge and s.status = 'submitted'
    order by v.submitted_at;
end;
$$;

-- Counts now include teams.
drop function public.challenge_entry_counts(uuid[]);
create function public.challenge_entry_counts(p_challenges uuid[])
returns table (challenge_id uuid, registered bigint, teams bigint)
language sql stable security definer set search_path = '' as $$
  select c.id,
    count(e.id) filter (where e.status = 'registered'),
    count(distinct e.team_id) filter (where e.status = 'registered')
  from public.challenges c
  left join public.challenge_entries e on e.challenge_id = c.id
  where c.id = any (p_challenges)
    and (c.status <> 'draft' or public.can_manage_challenge(c.id))
  group by c.id;
$$;

-- Entrants now show their team and whether they've submitted.
drop function public.challenge_entrants(uuid);
create function public.challenge_entrants(p_challenge uuid)
returns table (
  user_id uuid, full_name text, age int, county_name text, organisation_name text,
  status public.entry_status, registered_at timestamptz,
  team_name text, submitted_version int
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  return query
    select e.user_id, p.full_name,
      case when p.date_of_birth is null then null
           else extract(year from age((now() at time zone 'Africa/Nairobi')::date, p.date_of_birth))::int end,
      ct.name,
      (select o.name from public.organisation_members m
         join public.organisations o on o.id = m.organisation_id
         where m.user_id = e.user_id and m.role = 'member' limit 1),
      e.status, e.registered_at,
      t.name,
      (select nullif(s.version, 0) from public.submissions s
         where s.challenge_id = e.challenge_id
           and ((e.team_id is not null and s.team_id = e.team_id)
                or (e.team_id is null and s.user_id = e.user_id)))
    from public.challenge_entries e
    join public.profiles p on p.id = e.user_id
    left join public.counties ct on ct.code = p.county_code
    left join public.teams t on t.id = e.team_id
    where e.challenge_id = p_challenge
    order by e.status, t.name nulls last, e.registered_at;
end;
$$;

-- ---------------------------------------------------------------- RLS
alter table public.teams enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_files enable row level security;
alter table public.submission_versions enable row level security;

create policy "members and managers read teams" on public.teams
  for select to authenticated
  using (public.is_team_member(id) or public.can_manage_challenge(challenge_id));

create policy "owners read, managers read submitted" on public.submissions
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_team_member(team_id)
    or (status = 'submitted' and public.can_manage_challenge(challenge_id))
  );

create policy "versions follow their submission" on public.submission_versions
  for select to authenticated
  using (exists (select 1 from public.submissions s where s.id = submission_id));

create policy "owners read files, managers read submitted files" on public.submission_files
  for select to authenticated
  using (
    exists (select 1 from public.submissions s
            where s.id = submission_id
              and (s.user_id = (select auth.uid()) or public.is_team_member(s.team_id)))
    or exists (select 1 from public.submission_versions v
               where v.submission_id = submission_files.submission_id and submission_files.id = any (v.file_ids))
  );

-- All writes go through the functions above.
revoke insert, update, delete on public.teams, public.submissions,
  public.submission_files, public.submission_versions from anon, authenticated;
revoke select on public.teams, public.submissions,
  public.submission_files, public.submission_versions from anon;

-- ---------------------------------------------------------------- storage
-- Private bucket; paths are {challenge_id}/{submission_id}/{file_id}.{ext}.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('submissions', 'submissions', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.submission_of_object(p_name text)
returns public.submissions language plpgsql stable security definer set search_path = '' as $$
declare
  s public.submissions;
begin
  if p_name is null or p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$' then
    return null;
  end if;
  select * into s from public.submissions
  where id = split_part(p_name, '/', 2)::uuid and challenge_id::text = split_part(p_name, '/', 1);
  return s;
end;
$$;

create or replace function public.can_upload_submission_object(p_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  s public.submissions := public.submission_of_object(p_name);
  c public.challenges;
begin
  if s.id is null or not public.can_edit_submission(s.id) then return false; end if;
  select * into c from public.challenges where id = s.challenge_id;
  if c.status <> 'published' or now() >= c.submission_deadline then return false; end if;
  -- Generous cap on stored objects per submission (includes replaced files).
  return (select count(*) from storage.objects
          where bucket_id = 'submissions' and name like s.challenge_id || '/' || s.id || '/%') < 60;
end;
$$;

create or replace function public.can_read_submission_object(p_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  s public.submissions := public.submission_of_object(p_name);
begin
  if s.id is null then return false; end if;
  if s.user_id = (select auth.uid()) or public.is_team_member(s.team_id) then return true; end if;
  return public.can_manage_challenge(s.challenge_id) and exists (
    select 1 from public.submission_files f
    join public.submission_versions v on v.submission_id = f.submission_id and f.id = any (v.file_ids)
    where f.path = p_name
  );
end;
$$;

-- Only objects no longer listed as a file (see remove_submission_file).
create or replace function public.can_delete_submission_object(p_name text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  s public.submissions := public.submission_of_object(p_name);
begin
  return s.id is not null
    and public.can_edit_submission(s.id)
    and not exists (select 1 from public.submission_files where path = p_name);
end;
$$;

create policy "participants upload submission files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'submissions' and public.can_upload_submission_object(name));
create policy "owners and managers read submission files" on storage.objects
  for select to authenticated
  using (bucket_id = 'submissions' and public.can_read_submission_object(name));
create policy "participants delete unused submission files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'submissions' and public.can_delete_submission_object(name));

-- ---------------------------------------------------------------- grants
revoke execute on function
  public.team_invite_code(),
  public.is_team_member(uuid),
  public.can_edit_submission(uuid),
  public.assert_can_enter(uuid),
  public.assert_submission_open(uuid),
  public.assert_team_captain(uuid),
  public.register_for_challenge(uuid),
  public.create_team(uuid, text),
  public.join_team(text),
  public.leave_team(uuid),
  public.remove_team_member(uuid, uuid),
  public.make_team_captain(uuid, uuid),
  public.rename_team(uuid, text),
  public.new_team_code(uuid),
  public.withdraw_from_challenge(uuid),
  public.my_teams(),
  public.team_roster(uuid),
  public.start_submission(uuid),
  public.save_submission(uuid, text, text, jsonb),
  public.add_submission_file(uuid, text, text),
  public.remove_submission_file(uuid),
  public.submit_submission(uuid),
  public.challenge_submissions(uuid),
  public.challenge_entry_counts(uuid[]),
  public.challenge_entrants(uuid),
  public.submission_of_object(text),
  public.can_upload_submission_object(text),
  public.can_read_submission_object(text),
  public.can_delete_submission_object(text)
from public, anon, authenticated;

grant execute on function
  public.is_team_member(uuid),
  public.can_edit_submission(uuid),
  public.register_for_challenge(uuid),
  public.create_team(uuid, text),
  public.join_team(text),
  public.leave_team(uuid),
  public.remove_team_member(uuid, uuid),
  public.make_team_captain(uuid, uuid),
  public.rename_team(uuid, text),
  public.new_team_code(uuid),
  public.withdraw_from_challenge(uuid),
  public.my_teams(),
  public.team_roster(uuid),
  public.start_submission(uuid),
  public.save_submission(uuid, text, text, jsonb),
  public.add_submission_file(uuid, text, text),
  public.remove_submission_file(uuid),
  public.submit_submission(uuid),
  public.challenge_submissions(uuid),
  public.challenge_entry_counts(uuid[]),
  public.challenge_entrants(uuid),
  public.can_upload_submission_object(text),
  public.can_read_submission_object(text),
  public.can_delete_submission_object(text)
to authenticated;
