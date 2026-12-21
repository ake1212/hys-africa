-- Phase 2: tracks, seasons, stages, challenges (builder with publish rules)
-- and individual registration. Team entries arrive in Phase 3.

-- ---------------------------------------------------------------- types
create type public.challenge_stage as enum ('discovery', 'qualifier', 'regional', 'national', 'continental');
create type public.challenge_status as enum ('draft', 'published', 'cancelled');
create type public.entry_mode as enum ('individual', 'team');
create type public.entry_status as enum ('registered', 'withdrawn');

-- ---------------------------------------------------------------- tracks
-- Descriptions live in the app config; this table anchors foreign keys.
create table public.tracks (
  slug text primary key check (slug ~ '^[a-z]+$'),
  name text not null unique,
  position smallint not null,
  is_active boolean not null default true
);

insert into public.tracks (slug, name, position) values
  ('agriculture', 'Agriculture, Food & Water', 1),
  ('digital', 'Digital Tech, Software & AI', 2),
  ('energy', 'Renewable Energy & Climate', 3);

-- ---------------------------------------------------------------- seasons
create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  starts_on date not null,
  ends_on date not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint seasons_dates check (ends_on >= starts_on)
);

insert into public.seasons (name, starts_on, ends_on)
values ('Kenya Pilot 2027', '2027-01-01', '2027-12-31');

-- ---------------------------------------------------------------- challenges
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  status public.challenge_status not null default 'draft',
  track_slug text not null references public.tracks (slug),
  season_id uuid references public.seasons (id) on delete restrict,
  stage public.challenge_stage not null default 'discovery',
  entry_mode public.entry_mode not null default 'individual',
  team_min smallint,
  team_max smallint,
  -- When set, only members of this organisation may enter (qualifiers).
  organisation_id uuid references public.organisations (id) on delete restrict,

  -- The brief.
  title text not null check (char_length(title) between 4 and 120),
  summary text not null default '' check (char_length(summary) <= 300),
  problem text not null default '' check (char_length(problem) <= 6000),
  community text not null default '' check (char_length(community) <= 3000),
  background text not null default '' check (char_length(background) <= 6000),
  limitations text not null default '' check (char_length(limitations) <= 3000),
  materials text not null default '' check (char_length(materials) <= 3000),
  expected_submission text not null default '' check (char_length(expected_submission) <= 3000),
  time_limit text not null default '' check (char_length(time_limit) <= 500),
  safety text not null default '' check (char_length(safety) <= 3000),
  resources text not null default '' check (char_length(resources) <= 3000),
  opportunities text not null default '' check (char_length(opportunities) <= 3000),

  -- Rules.
  eligibility text not null default '' check (char_length(eligibility) <= 2000),
  min_age smallint not null default 18,
  max_age smallint not null default 35,
  max_entries int check (max_entries is null or max_entries between 1 and 100000),
  advance_quota int check (advance_quota is null or advance_quota between 1 and 10000),
  tie_break text not null default '' check (char_length(tie_break) <= 1000),
  rewards text not null default '' check (char_length(rewards) <= 2000),

  -- Timeline.
  registration_opens_at timestamptz,
  registration_closes_at timestamptz,
  submission_deadline timestamptz,
  results_at timestamptz,

  published_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 500),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint challenges_ages check (min_age between 18 and 35 and max_age between min_age and 35),
  constraint challenges_team_size check (
    (entry_mode = 'individual' and team_min is null and team_max is null)
    or (entry_mode = 'team' and team_min between 2 and 5 and team_max between team_min and 5)
  )
);
create index challenges_track_idx on public.challenges (track_slug);
create index challenges_season_idx on public.challenges (season_id);
create index challenges_org_idx on public.challenges (organisation_id);
create index challenges_created_by_idx on public.challenges (created_by);
create index challenges_status_opens_idx on public.challenges (status, registration_opens_at);

create table public.challenge_criteria (
  id bigint generated always as identity primary key,
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  position smallint not null check (position between 1 and 12),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 400),
  max_points smallint not null check (max_points between 1 and 100),
  unique (challenge_id, position)
);

create table public.challenge_entries (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status public.entry_status not null default 'registered',
  registered_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  unique (challenge_id, user_id)
);
create index challenge_entries_user_idx on public.challenge_entries (user_id);

-- ---------------------------------------------------------------- helpers
create or replace function public.can_manage_challenge(p_challenge uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.challenges c
    where c.id = p_challenge
      and (public.is_admin()
           or (c.organisation_id is not null and public.is_org_organiser(c.organisation_id)))
  );
$$;

create or replace function public.challenge_slug(p_title text)
returns text language plpgsql volatile set search_path = '' as $$
declare
  base text;
  candidate text;
begin
  base := btrim(left(regexp_replace(lower(p_title), '[^a-z0-9]+', '-', 'g'), 48), '-');
  if base = '' then base := 'challenge'; end if;
  loop
    candidate := base || '-' || substr(md5(random()::text), 1, 4);
    exit when not exists (select 1 from public.challenges where slug = candidate);
  end loop;
  return candidate;
end;
$$;

-- Everything that stops a challenge from being published. Empty = ready.
create or replace function public.challenge_problems(c public.challenges)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  p text[] := '{}';
  v_count int;
  v_points int;
begin
  if btrim(c.summary) = '' then p := array_append(p, 'Add a one-line summary'); end if;
  if btrim(c.problem) = '' then p := array_append(p, 'Describe the problem to solve'); end if;
  if btrim(c.community) = '' then p := array_append(p, 'Say who is affected by the problem'); end if;
  if btrim(c.expected_submission) = '' then p := array_append(p, 'Say what participants must submit'); end if;
  if c.season_id is null then p := array_append(p, 'Choose a season'); end if;

  if c.stage = 'continental' then
    p := array_append(p, 'The Continental stage is not open yet');
  end if;
  if c.stage = 'qualifier' and c.organisation_id is null then
    p := array_append(p, 'A qualifier must belong to an organisation');
  end if;
  if c.stage = 'discovery' and c.entry_mode = 'team' then
    p := array_append(p, 'Discovery challenges are for individuals');
  end if;
  if c.stage in ('regional', 'national') and c.entry_mode = 'individual' then
    p := array_append(p, 'Regional and National challenges are for teams');
  end if;

  if btrim(c.eligibility) = '' then p := array_append(p, 'Write who is eligible'); end if;
  if c.advance_quota is null then p := array_append(p, 'Set how many places advance or win'); end if;
  if btrim(c.tie_break) = '' then p := array_append(p, 'Write the tie-break rule'); end if;
  if btrim(c.rewards) = '' then p := array_append(p, 'Describe the rewards'); end if;

  if c.registration_opens_at is null or c.registration_closes_at is null
     or c.submission_deadline is null or c.results_at is null then
    p := array_append(p, 'Set all four timeline dates');
  else
    if c.registration_opens_at >= c.registration_closes_at then
      p := array_append(p, 'Registration must open before it closes');
    end if;
    if c.registration_closes_at > c.submission_deadline then
      p := array_append(p, 'Registration must close on or before the submission deadline');
    end if;
    if c.submission_deadline >= c.results_at then
      p := array_append(p, 'Results must come after the submission deadline');
    end if;
  end if;

  select count(*), coalesce(sum(max_points), 0) into v_count, v_points
  from public.challenge_criteria where challenge_id = c.id;
  if v_count = 0 then
    p := array_append(p, 'Add judging criteria');
  elsif v_points <> 100 then
    p := array_append(p, format('Judging criteria must add up to 100 points (now %s)', v_points));
  end if;

  return p;
end;
$$;

-- ---------------------------------------------------------------- triggers
create or replace function public.check_challenge()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_problems text[];
begin
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.slug := public.challenge_slug(new.title);
    new.status := 'draft';
    new.published_at := null;
    new.cancelled_at := null;
    new.cancel_reason := null;
  else
    new.id := old.id;
    new.slug := old.slug;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    if old.status = 'cancelled' then
      raise exception 'A cancelled challenge can''t be edited';
    end if;
    if (new.track_slug, new.stage, new.entry_mode, new.organisation_id)
         is distinct from (old.track_slug, old.stage, old.entry_mode, old.organisation_id)
       and exists (select 1 from public.challenge_entries e
                   where e.challenge_id = old.id and e.status = 'registered') then
      raise exception 'Track, stage, entry type and organisation can''t change once people have registered';
    end if;
    new.updated_at := now();
  end if;

  if new.entry_mode = 'individual' then
    new.team_min := null;
    new.team_max := null;
  else
    new.team_min := coalesce(new.team_min, 3);
    new.team_max := coalesce(new.team_max, 5);
  end if;

  if new.status = 'published' then
    v_problems := public.challenge_problems(new);
    if cardinality(v_problems) > 0 then
      raise exception 'Not ready to publish: %', array_to_string(v_problems, '; ');
    end if;
  end if;
  return new;
end;
$$;

create trigger challenges_check
  before insert or update on public.challenges
  for each row execute function public.check_challenge();

-- New challenges start with the league's default 100-point rubric.
create or replace function public.add_default_criteria()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.challenge_criteria (challenge_id, position, name, description, max_points) values
    (new.id, 1, 'Practical execution & technical quality', 'Does it work, and is it well made and tested?', 25),
    (new.id, 2, 'Understanding of the problem', 'Shows a clear grasp of the problem and the people it affects.', 15),
    (new.id, 3, 'Creativity & originality', 'Fresh ideas, or a smart new twist on existing ones.', 15),
    (new.id, 4, 'Feasibility & sustainability', 'Could it really be built, afforded and kept going locally?', 15),
    (new.id, 5, 'Potential value or impact', 'How much would it help the people affected?', 15),
    (new.id, 6, 'Communication & teamwork', 'Explains the work clearly; in teams, everyone contributes.', 10),
    (new.id, 7, 'Process, documentation & integrity', 'Shows the steps taken, credits sources, and the work is their own.', 5);
  return null;
end;
$$;

create trigger challenges_default_criteria
  after insert on public.challenges
  for each row execute function public.add_default_criteria();

-- Judging criteria can only change while a challenge is a draft.
create or replace function public.check_criteria()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_status public.challenge_status;
begin
  select status into v_status from public.challenges
  where id = coalesce(new.challenge_id, old.challenge_id);
  if v_status is not null and v_status <> 'draft' then
    raise exception 'Judging criteria are locked once a challenge is published';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger challenge_criteria_check
  before insert or update or delete on public.challenge_criteria
  for each row execute function public.check_criteria();

-- ---------------------------------------------------------------- RLS
alter table public.tracks enable row level security;
alter table public.seasons enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_criteria enable row level security;
alter table public.challenge_entries enable row level security;

create policy "tracks are public" on public.tracks
  for select to anon, authenticated using (true);

create policy "seasons are public" on public.seasons
  for select to anon, authenticated using (true);
create policy "admins add seasons" on public.seasons
  for insert to authenticated with check ((select public.is_admin()));
create policy "admins edit seasons" on public.seasons
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete seasons" on public.seasons
  for delete to authenticated using ((select public.is_admin()));

create policy "anyone reads published challenges" on public.challenges
  for select to anon using (status <> 'draft');
create policy "read published or managed challenges" on public.challenges
  for select to authenticated
  using (
    status <> 'draft'
    or (select public.is_admin())
    or (organisation_id is not null and public.is_org_organiser(organisation_id))
  );
create policy "admins or organisers create challenges" on public.challenges
  for insert to authenticated
  with check (
    (select public.is_admin())
    or (stage = 'qualifier' and organisation_id is not null and public.is_org_organiser(organisation_id))
  );
create policy "admins or organisers edit challenges" on public.challenges
  for update to authenticated
  using (
    (select public.is_admin())
    or (organisation_id is not null and public.is_org_organiser(organisation_id))
  )
  with check (
    (select public.is_admin())
    or (stage = 'qualifier' and organisation_id is not null and public.is_org_organiser(organisation_id))
  );
create policy "admins or organisers delete drafts" on public.challenges
  for delete to authenticated
  using (
    status = 'draft'
    and ((select public.is_admin())
         or (organisation_id is not null and public.is_org_organiser(organisation_id)))
  );

create policy "criteria follow their challenge" on public.challenge_criteria
  for select to anon, authenticated
  using (exists (select 1 from public.challenges c where c.id = challenge_id));

create policy "read own entries or managed challenges' entries" on public.challenge_entries
  for select to authenticated
  using (user_id = (select auth.uid()) or public.can_manage_challenge(challenge_id));

-- Status, slug and authorship only change through the functions below.
revoke insert, update on public.challenges from anon, authenticated;
grant insert (
  track_slug, season_id, stage, entry_mode, team_min, team_max, organisation_id,
  title, summary, problem, community, background, limitations, materials,
  expected_submission, time_limit, safety, resources, opportunities,
  eligibility, min_age, max_age, max_entries, advance_quota, tie_break, rewards,
  registration_opens_at, registration_closes_at, submission_deadline, results_at
) on public.challenges to authenticated;
grant update (
  track_slug, season_id, stage, entry_mode, team_min, team_max, organisation_id,
  title, summary, problem, community, background, limitations, materials,
  expected_submission, time_limit, safety, resources, opportunities,
  eligibility, min_age, max_age, max_entries, advance_quota, tie_break, rewards,
  registration_opens_at, registration_closes_at, submission_deadline, results_at
) on public.challenges to authenticated;
revoke delete on public.challenges from anon;
revoke insert, update, delete on public.challenge_criteria from anon, authenticated;
revoke insert, update, delete on public.challenge_entries from anon, authenticated;
revoke insert, update, delete on public.tracks from anon, authenticated;
revoke insert, update, delete on public.seasons from anon;

-- ---------------------------------------------------------------- RPCs
create or replace function public.challenge_publish_checklist(p_challenge uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  select * into c from public.challenges where id = p_challenge;
  return public.challenge_problems(c);
end;
$$;

create or replace function public.set_challenge_criteria(p_challenge uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 12 then
    raise exception 'Add between 1 and 12 criteria';
  end if;
  delete from public.challenge_criteria where challenge_id = p_challenge;
  insert into public.challenge_criteria (challenge_id, position, name, description, max_points)
  select p_challenge, t.ord::smallint, btrim(t.x ->> 'name'),
         coalesce(btrim(t.x ->> 'description'), ''), (t.x ->> 'max_points')::smallint
  from jsonb_array_elements(p_items) with ordinality as t (x, ord);
end;
$$;

create or replace function public.publish_challenge(p_challenge uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  select * into c from public.challenges where id = p_challenge for update;
  if c.status <> 'draft' then raise exception 'Only drafts can be published'; end if;
  if c.registration_closes_at is not null and c.registration_closes_at <= now() then
    raise exception 'Registration would already be closed. Move the dates forward first.';
  end if;
  update public.challenges set status = 'published', published_at = now() where id = p_challenge;
  perform public.write_audit('challenge.published', null, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'title', c.title));
end;
$$;

create or replace function public.unpublish_challenge(p_challenge uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  select * into c from public.challenges where id = p_challenge for update;
  if c.status <> 'published' then raise exception 'Only published challenges can go back to draft'; end if;
  if exists (select 1 from public.challenge_entries
             where challenge_id = p_challenge and status = 'registered') then
    raise exception 'People have registered, so it can''t go back to draft. Cancel it instead.';
  end if;
  update public.challenges set status = 'draft', published_at = null where id = p_challenge;
  perform public.write_audit('challenge.unpublished', null, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'title', c.title));
end;
$$;

create or replace function public.cancel_challenge(p_challenge uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  if not public.can_manage_challenge(p_challenge) then raise exception 'Not allowed'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 5 and 500 then
    raise exception 'Give a short reason (5 to 500 characters)';
  end if;
  select * into c from public.challenges where id = p_challenge for update;
  if c.status <> 'published' then raise exception 'Only published challenges can be cancelled'; end if;
  update public.challenges
  set status = 'cancelled', cancelled_at = now(), cancel_reason = btrim(p_reason)
  where id = p_challenge;
  perform public.write_audit('challenge.cancelled', null, c.organisation_id,
    jsonb_build_object('challenge_id', c.id, 'title', c.title, 'reason', btrim(p_reason)));
end;
$$;

-- Copies a challenge as a new draft, without dates. Organisers copy into one
-- of their organisations as a qualifier.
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
    eligibility, min_age, max_age, max_entries, advance_quota, tie_break, rewards
  ) values (
    src.track_slug, src.season_id, v_stage, src.entry_mode, src.team_min, src.team_max, v_org,
    left('Copy of ' || src.title, 120), src.summary, src.problem, src.community, src.background,
    src.limitations, src.materials, src.expected_submission, src.time_limit, src.safety,
    src.resources, src.opportunities, src.eligibility, src.min_age, src.max_age,
    src.max_entries, src.advance_quota, src.tie_break, src.rewards
  ) returning id into v_new;

  delete from public.challenge_criteria where challenge_id = v_new;
  insert into public.challenge_criteria (challenge_id, position, name, description, max_points)
  select v_new, position, name, description, max_points
  from public.challenge_criteria where challenge_id = p_challenge;

  return v_new;
end;
$$;

create or replace function public.register_for_challenge(p_challenge uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_today date := (now() at time zone 'Africa/Nairobi')::date;
  p public.profiles;
  c public.challenges;
  v_age int;
  v_count int;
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
  if c.entry_mode = 'team' then raise exception 'This is a team challenge. Team entries open soon.'; end if;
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
  if c.max_entries is not null then
    select count(*) into v_count from public.challenge_entries
    where challenge_id = p_challenge and status = 'registered' and user_id <> v_uid;
    if v_count >= c.max_entries then raise exception 'This challenge is full'; end if;
  end if;

  insert into public.challenge_entries (challenge_id, user_id)
  values (p_challenge, v_uid)
  on conflict (challenge_id, user_id)
  do update set status = 'registered', registered_at = now(), withdrawn_at = null;
end;
$$;

create or replace function public.withdraw_from_challenge(p_challenge uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_deadline timestamptz;
begin
  select submission_deadline into v_deadline from public.challenges where id = p_challenge;
  if v_deadline is not null and now() >= v_deadline then
    raise exception 'The deadline has passed';
  end if;
  update public.challenge_entries
  set status = 'withdrawn', withdrawn_at = now()
  where challenge_id = p_challenge and user_id = (select auth.uid()) and status = 'registered';
end;
$$;

-- Registered counts for challenges the caller can see.
create or replace function public.challenge_entry_counts(p_challenges uuid[])
returns table (challenge_id uuid, registered bigint)
language sql stable security definer set search_path = '' as $$
  select c.id, count(e.id) filter (where e.status = 'registered')
  from public.challenges c
  left join public.challenge_entries e on e.challenge_id = c.id
  where c.id = any (p_challenges)
    and (c.status <> 'draft' or public.can_manage_challenge(c.id))
  group by c.id;
$$;

-- Entrant list for the challenge's admins and organisers.
create or replace function public.challenge_entrants(p_challenge uuid)
returns table (
  user_id uuid, full_name text, age int, county_name text, organisation_name text,
  status public.entry_status, registered_at timestamptz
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
      e.status, e.registered_at
    from public.challenge_entries e
    join public.profiles p on p.id = e.user_id
    left join public.counties ct on ct.code = p.county_code
    where e.challenge_id = p_challenge
    order by e.status, e.registered_at;
end;
$$;

-- ---------------------------------------------------------------- grants
revoke execute on function
  public.can_manage_challenge(uuid),
  public.challenge_slug(text),
  public.challenge_problems(public.challenges),
  public.check_challenge(),
  public.add_default_criteria(),
  public.check_criteria(),
  public.challenge_publish_checklist(uuid),
  public.set_challenge_criteria(uuid, jsonb),
  public.publish_challenge(uuid),
  public.unpublish_challenge(uuid),
  public.cancel_challenge(uuid, text),
  public.copy_challenge(uuid, uuid),
  public.register_for_challenge(uuid),
  public.withdraw_from_challenge(uuid),
  public.challenge_entry_counts(uuid[]),
  public.challenge_entrants(uuid)
from public, anon, authenticated;

grant execute on function
  public.can_manage_challenge(uuid),
  public.challenge_publish_checklist(uuid),
  public.set_challenge_criteria(uuid, jsonb),
  public.publish_challenge(uuid),
  public.unpublish_challenge(uuid),
  public.cancel_challenge(uuid, text),
  public.copy_challenge(uuid, uuid),
  public.register_for_challenge(uuid),
  public.withdraw_from_challenge(uuid),
  public.challenge_entry_counts(uuid[]),
  public.challenge_entrants(uuid)
to authenticated;
