-- Phase 1: accounts, profiles, roles, organisations, consent and audit log.
-- Kenya pilot. Participants are 18-35; staff (judges, organisers, admins) 18+.

-- ---------------------------------------------------------------- types
create type public.account_type as enum ('participant', 'staff');
create type public.staff_role as enum ('admin', 'judge');
create type public.org_type as enum ('institution', 'community');
create type public.org_member_role as enum ('member', 'organiser');
create type public.gender as enum ('female', 'male', 'other', 'prefer_not_to_say');
create type public.occupation as enum ('student', 'employed', 'self_employed', 'seeking_work', 'other');

-- ---------------------------------------------------------------- counties
-- The 47 counties. `region` drives the Regional League; it defaults to the
-- former provinces and can be regrouped later.
create table public.counties (
  code smallint primary key,
  name text not null unique,
  region text not null
);

insert into public.counties (code, name, region) values
  (1,'Mombasa','Coast'),(2,'Kwale','Coast'),(3,'Kilifi','Coast'),(4,'Tana River','Coast'),
  (5,'Lamu','Coast'),(6,'Taita-Taveta','Coast'),
  (7,'Garissa','North Eastern'),(8,'Wajir','North Eastern'),(9,'Mandera','North Eastern'),
  (10,'Marsabit','Eastern'),(11,'Isiolo','Eastern'),(12,'Meru','Eastern'),(13,'Tharaka-Nithi','Eastern'),
  (14,'Embu','Eastern'),(15,'Kitui','Eastern'),(16,'Machakos','Eastern'),(17,'Makueni','Eastern'),
  (18,'Nyandarua','Central'),(19,'Nyeri','Central'),(20,'Kirinyaga','Central'),(21,'Murang''a','Central'),
  (22,'Kiambu','Central'),
  (23,'Turkana','Rift Valley'),(24,'West Pokot','Rift Valley'),(25,'Samburu','Rift Valley'),
  (26,'Trans Nzoia','Rift Valley'),(27,'Uasin Gishu','Rift Valley'),(28,'Elgeyo-Marakwet','Rift Valley'),
  (29,'Nandi','Rift Valley'),(30,'Baringo','Rift Valley'),(31,'Laikipia','Rift Valley'),
  (32,'Nakuru','Rift Valley'),(33,'Narok','Rift Valley'),(34,'Kajiado','Rift Valley'),
  (35,'Kericho','Rift Valley'),(36,'Bomet','Rift Valley'),
  (37,'Kakamega','Western'),(38,'Vihiga','Western'),(39,'Bungoma','Western'),(40,'Busia','Western'),
  (41,'Siaya','Nyanza'),(42,'Kisumu','Nyanza'),(43,'Homa Bay','Nyanza'),(44,'Migori','Nyanza'),
  (45,'Kisii','Nyanza'),(46,'Nyamira','Nyanza'),
  (47,'Nairobi','Nairobi');

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 100),
  preferred_name text check (preferred_name is null or char_length(preferred_name) between 1 and 40),
  account_type public.account_type not null default 'participant',
  date_of_birth date,
  county_code smallint references public.counties (code),
  gender public.gender,
  occupation public.occupation,
  interests text[] not null default '{}'
    check (interests <@ array['agriculture','digital','energy']::text[]),
  skills text[] not null default '{}' check (cardinality(skills) <= 12),
  onboarded_at timestamptz,
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- roles
create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.staff_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- ---------------------------------------------------------------- organisations
create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 120),
  type public.org_type not null,
  county_code smallint references public.counties (code),
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kept apart so ordinary members cannot read other organisations' codes.
create table public.organisation_join_codes (
  organisation_id uuid primary key references public.organisations (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  updated_at timestamptz not null default now()
);

create table public.organisation_members (
  organisation_id uuid not null references public.organisations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_member_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (organisation_id, user_id, role)
);
-- A participant belongs to at most one organisation at a time.
create unique index organisation_members_one_membership
  on public.organisation_members (user_id) where role = 'member';
create index organisation_members_user_idx on public.organisation_members (user_id);

-- ---------------------------------------------------------------- consent & audit
create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  document text not null check (document in ('privacy_notice', 'terms')),
  version text not null,
  accepted_at timestamptz not null default now()
);
create index consents_user_idx on public.consents (user_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_user_id uuid references auth.users (id) on delete set null,
  target_organisation_id uuid references public.organisations (id) on delete set null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);

-- ---------------------------------------------------------------- helpers
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.has_staff_role(p_role public.staff_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = p_role
  );
$$;

create or replace function public.is_org_organiser(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organisation_members
    where organisation_id = p_org and user_id = (select auth.uid()) and role = 'organiser'
  );
$$;

-- True when the current user organises an organisation that p_user belongs to.
create or replace function public.organises_member(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.organisation_members o
    join public.organisation_members m
      on m.organisation_id = o.organisation_id and m.role = 'member'
    where o.user_id = (select auth.uid()) and o.role = 'organiser' and m.user_id = p_user
  );
$$;

create or replace function public.write_audit(
  p_action text, p_target_user uuid default null, p_target_org uuid default null,
  p_details jsonb default '{}'
) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, action, target_user_id, target_organisation_id, details)
  values ((select auth.uid()), p_action, p_target_user, p_target_org, coalesce(p_details, '{}'));
$$;

create or replace function public.new_join_code()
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
    exit when not exists (select 1 from public.organisation_join_codes where code = candidate);
  end loop;
  return candidate;
end;
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------- profile rules
create or replace function public.check_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Africa/Nairobi')::date;
  age_years int;
begin
  if tg_op = 'UPDATE' and not public.is_admin() then
    if new.id is distinct from old.id then
      raise exception 'Profile id cannot change';
    end if;
    if new.is_suspended is distinct from old.is_suspended
       or new.account_type is distinct from old.account_type then
      raise exception 'Only an administrator can change this';
    end if;
    if old.date_of_birth is not null and new.date_of_birth is distinct from old.date_of_birth then
      raise exception 'Date of birth can only be changed by an administrator';
    end if;
  end if;

  if new.date_of_birth is not null
     and (tg_op = 'INSERT' or new.date_of_birth is distinct from old.date_of_birth
          or new.account_type is distinct from old.account_type) then
    age_years := extract(year from age(today, new.date_of_birth))::int;
    if age_years < 18 then
      raise exception 'You must be at least 18 to join';
    end if;
    if new.account_type = 'participant' and age_years > 35 then
      raise exception 'The pilot is open to participants aged 18 to 35';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_check before insert or update on public.profiles
  for each row execute function public.check_profile();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger organisations_updated_at before update on public.organisations
  for each row execute function public.set_updated_at();

-- Create the profile (and consent records) when an auth user is created.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}');
  v_type public.account_type :=
    case when meta->>'account_type' = 'staff' then 'staff'::public.account_type
         else 'participant'::public.account_type end;
  v_version text := nullif(meta->>'consent_version', '');
begin
  insert into public.profiles (id, full_name, account_type, date_of_birth)
  values (
    new.id,
    coalesce(nullif(trim(meta->>'full_name'), ''), split_part(new.email, '@', 1)),
    v_type,
    nullif(meta->>'date_of_birth', '')::date
  );

  if v_version is not null then
    insert into public.consents (user_id, document, version)
    values (new.id, 'privacy_notice', v_version), (new.id, 'terms', v_version);
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Every new organisation gets a join code.
create or replace function public.handle_new_organisation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.organisation_join_codes (organisation_id, code)
  values (new.id, public.new_join_code());
  perform public.write_audit('organisation.created', null, new.id,
    jsonb_build_object('name', new.name, 'type', new.type));
  return new;
end;
$$;

create trigger on_organisation_created after insert on public.organisations
  for each row execute function public.handle_new_organisation();

-- ---------------------------------------------------------------- RLS
alter table public.counties enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.organisations enable row level security;
alter table public.organisation_join_codes enable row level security;
alter table public.organisation_members enable row level security;
alter table public.consents enable row level security;
alter table public.audit_log enable row level security;

create policy "counties are public" on public.counties
  for select to anon, authenticated using (true);

create policy "read own, organised or any as admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_admin() or public.organises_member(id));
create policy "update own or any as admin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

create policy "read own roles or all as admin" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy "signed-in users read active organisations" on public.organisations
  for select to authenticated using (is_active or public.is_admin());
create policy "admins create organisations" on public.organisations
  for insert to authenticated with check (public.is_admin());
create policy "admins update organisations" on public.organisations
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "organisers and admins read join codes" on public.organisation_join_codes
  for select to authenticated
  using (public.is_admin() or public.is_org_organiser(organisation_id));

create policy "read own, organised or any membership" on public.organisation_members
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin() or public.is_org_organiser(organisation_id));
create policy "leave, remove member or admin delete" on public.organisation_members
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and role = 'member')
    or public.is_admin()
    or (role = 'member' and public.is_org_organiser(organisation_id))
  );

create policy "read own consents or all as admin" on public.consents
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy "record own consent" on public.consents
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy "admins read audit log" on public.audit_log
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- RPCs
create or replace function public.join_organisation(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_org uuid;
begin
  if v_uid is null then raise exception 'Not signed in'; end if;

  select c.organisation_id into v_org
  from public.organisation_join_codes c
  join public.organisations o on o.id = c.organisation_id and o.is_active
  where c.code = upper(trim(p_code));

  if v_org is null then raise exception 'That join code was not found'; end if;

  delete from public.organisation_members where user_id = v_uid and role = 'member';
  insert into public.organisation_members (organisation_id, user_id, role)
  values (v_org, v_uid, 'member');
  perform public.write_audit('organisation.joined', v_uid, v_org);
  return v_org;
end;
$$;

create or replace function public.leave_organisation()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
begin
  delete from public.organisation_members
  where user_id = (select auth.uid()) and role = 'member'
  returning organisation_id into v_org;
  if v_org is not null then
    perform public.write_audit('organisation.left', (select auth.uid()), v_org);
  end if;
end;
$$;

create or replace function public.regenerate_join_code(p_org uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not (public.is_admin() or public.is_org_organiser(p_org)) then
    raise exception 'Not allowed';
  end if;
  v_code := public.new_join_code();
  update public.organisation_join_codes set code = v_code, updated_at = now()
  where organisation_id = p_org;
  perform public.write_audit('organisation.join_code_regenerated', null, p_org);
  return v_code;
end;
$$;

create or replace function public.admin_list_users(
  p_search text default null, p_limit int default 50, p_offset int default 0
) returns table (
  id uuid, email text, full_name text, account_type public.account_type,
  roles public.staff_role[], organisation_name text, county_name text,
  is_suspended boolean, onboarded boolean, created_at timestamptz,
  last_sign_in_at timestamptz, email_confirmed boolean
) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select p.id, u.email::text, p.full_name, p.account_type,
      coalesce(array(select r.role from public.user_roles r where r.user_id = p.id order by r.role), '{}'),
      (select o.name from public.organisation_members m
         join public.organisations o on o.id = m.organisation_id
         where m.user_id = p.id and m.role = 'member' limit 1),
      c.name, p.is_suspended, p.onboarded_at is not null, p.created_at,
      u.last_sign_in_at, u.email_confirmed_at is not null
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.counties c on c.code = p.county_code
    where p_search is null or p_search = ''
       or p.full_name ilike '%' || p_search || '%'
       or u.email ilike '%' || p_search || '%'
    order by p.created_at desc
    limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

create or replace function public.admin_set_staff_role(
  p_user uuid, p_role public.staff_role, p_grant boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_user = (select auth.uid()) and p_role = 'admin' and not p_grant then
    raise exception 'You cannot remove your own admin role';
  end if;
  if p_grant then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user, p_role, (select auth.uid()))
    on conflict do nothing;
  else
    delete from public.user_roles where user_id = p_user and role = p_role;
  end if;
  perform public.write_audit(
    case when p_grant then 'role.granted' else 'role.revoked' end,
    p_user, null, jsonb_build_object('role', p_role));
end;
$$;

create or replace function public.admin_set_suspended(p_user uuid, p_suspended boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if p_user = (select auth.uid()) then raise exception 'You cannot suspend yourself'; end if;
  update public.profiles set is_suspended = p_suspended where id = p_user;
  perform public.write_audit(
    case when p_suspended then 'user.suspended' else 'user.reinstated' end, p_user);
end;
$$;

create or replace function public.admin_set_account_type(p_user uuid, p_type public.account_type)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  update public.profiles set account_type = p_type where id = p_user;
  perform public.write_audit('user.account_type_changed', p_user, null,
    jsonb_build_object('account_type', p_type));
end;
$$;

create or replace function public.admin_add_organiser(p_org uuid, p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    raise exception 'No account uses that email. Ask them to sign up first.';
  end if;
  insert into public.organisation_members (organisation_id, user_id, role)
  values (p_org, v_user, 'organiser')
  on conflict do nothing;
  perform public.write_audit('organisation.organiser_added', v_user, p_org);
  return v_user;
end;
$$;

create or replace function public.admin_remove_organiser(p_org uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  delete from public.organisation_members
  where organisation_id = p_org and user_id = p_user and role = 'organiser';
  perform public.write_audit('organisation.organiser_removed', p_user, p_org);
end;
$$;

-- ---------------------------------------------------------------- grants
-- Supabase grants EXECUTE to anon by default; lock functions to signed-in users.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_admin(), public.has_staff_role(public.staff_role),
  public.is_org_organiser(uuid), public.organises_member(uuid),
  public.join_organisation(text), public.leave_organisation(),
  public.regenerate_join_code(uuid),
  public.admin_list_users(text, int, int),
  public.admin_set_staff_role(uuid, public.staff_role, boolean),
  public.admin_set_suspended(uuid, boolean),
  public.admin_set_account_type(uuid, public.account_type),
  public.admin_add_organiser(uuid, text),
  public.admin_remove_organiser(uuid, uuid)
to authenticated;
-- Internal helpers are not callable directly.
revoke execute on function public.write_audit(text, uuid, uuid, jsonb) from authenticated;
revoke execute on function public.new_join_code() from authenticated;
