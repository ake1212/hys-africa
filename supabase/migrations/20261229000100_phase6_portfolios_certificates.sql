-- Phase 6: portfolios, public share links and certificates with verification.
--
-- Certificates are issued automatically to every member of every judged entry
-- when results are released, and upgraded when the advancement list is
-- published:
--   winner        placed 1st
--   qualifier     on the published advancement list
--   participation everyone else with a judged entry
-- Each has a 10-character code that anyone can check at /verify/<code>.
--
-- Portfolios are private. A participant can turn on a share link
-- (/p/<token>), choose whether scores and feedback show, and hide entries.

-- ---------------------------------------------------------------- random codes
-- Letters and digits that can't be confused (no I, O, 0 or 1), from a strong
-- random source.
create or replace function public.random_code(p_len int, p_alphabet text)
returns text language plpgsql volatile set search_path = '' as $$
declare
  v text := '';
  v_bytes bytea;
  i int;
begin
  while char_length(v) < p_len loop
    v_bytes := uuid_send(gen_random_uuid());
    for i in 0..15 loop
      -- byte 6 and 8 carry uuid version/variant bits; skip them
      continue when i in (6, 8);
      exit when char_length(v) >= p_len;
      v := v || substr(p_alphabet, (get_byte(v_bytes, i) % char_length(p_alphabet)) + 1, 1);
    end loop;
  end loop;
  return v;
end;
$$;

-- ---------------------------------------------------------------- certificates
create type public.certificate_kind as enum ('participation', 'qualifier', 'winner');

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{10}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  submission_id uuid references public.submissions (id) on delete set null,
  kind public.certificate_kind not null,
  recipient_name text not null,
  challenge_title text not null,
  track_slug text not null,
  stage public.challenge_stage not null,
  season_name text,
  organisation_name text,
  team_name text,
  place int,
  entries int,
  total numeric,
  issued_at timestamptz not null default now(),
  updated_at timestamptz,
  revoked_at timestamptz,
  revoke_reason text check (revoke_reason is null or char_length(revoke_reason) between 10 and 500),
  revoked_by uuid references auth.users (id) on delete set null,
  unique (challenge_id, user_id)
);
create index certificates_user_idx on public.certificates (user_id);
create index certificates_submission_idx on public.certificates (submission_id);
create index certificates_revoked_by_idx on public.certificates (revoked_by);

create or replace function public.new_certificate_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  v text;
begin
  loop
    v := public.random_code(10, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
    exit when not exists (select 1 from public.certificates where code = v);
  end loop;
  return v;
end;
$$;

-- Issues or upgrades certificates for a challenge with released results.
create or replace function public.issue_certificates(p_challenge uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
  v_count int;
begin
  select * into c from public.challenges where id = p_challenge;
  if c.id is null or c.status <> 'published' or c.results_released_at is null then return 0; end if;

  insert into public.certificates (code, user_id, challenge_id, submission_id, kind, recipient_name,
    challenge_title, track_slug, stage, season_name, organisation_name, team_name, place, entries, total, issued_at)
  select public.new_certificate_code(), m.user_id, c.id, r.submission_id,
    case when r.place = 1 then 'winner'::public.certificate_kind
         when c.advancement_published_at is not null and exists (
           select 1 from public.advancement a where a.challenge_id = c.id and a.submission_id = r.submission_id)
           then 'qualifier'::public.certificate_kind
         else 'participation'::public.certificate_kind end,
    p.full_name, c.title, c.track_slug, c.stage,
    (select s.name from public.seasons s where s.id = c.season_id),
    coalesce((select o.name from public.organisations o where o.id = c.organisation_id),
             public.member_org_name(m.user_id)),
    case when r.is_team then r.entrant_name end,
    r.place, (select count(*)::int from public.challenge_results x where x.challenge_id = c.id), r.total,
    c.results_released_at
  from public.challenge_results r
  cross join lateral unnest(r.member_ids) as m(user_id)
  join public.profiles p on p.id = m.user_id
  where r.challenge_id = c.id
  on conflict (challenge_id, user_id) do update
    set kind = excluded.kind, place = excluded.place, entries = excluded.entries, total = excluded.total,
        updated_at = now()
    where public.certificates.revoked_at is null
      and (public.certificates.kind, public.certificates.place) is distinct from (excluded.kind, excluded.place);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Issue when results are released and again when the list is published.
create or replace function public.challenges_issue_certificates()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (old.results_released_at is null and new.results_released_at is not null)
     or (old.advancement_published_at is null and new.advancement_published_at is not null) then
    perform public.issue_certificates(new.id);
  end if;
  return null;
end;
$$;

create trigger challenges_issue_certificates after update of results_released_at, advancement_published_at
  on public.challenges for each row execute function public.challenges_issue_certificates();

-- ---------------------------------------------------------------- portfolios
create table public.portfolios (
  user_id uuid primary key references auth.users (id) on delete cascade,
  is_public boolean not null default false,
  share_token text not null unique check (share_token ~ '^[a-hj-km-np-z2-9]{12}$'),
  bio text not null default '' check (char_length(bio) <= 300),
  show_scores boolean not null default true,
  show_feedback boolean not null default false,
  hidden_challenges uuid[] not null default '{}',
  updated_at timestamptz not null default now()
);

create or replace function public.new_share_token()
returns text language plpgsql volatile set search_path = '' as $$
declare
  v text;
begin
  loop
    v := public.random_code(12, 'abcdefghjkmnpqrstuvwxyz23456789');
    exit when not exists (select 1 from public.portfolios where share_token = v);
  end loop;
  return v;
end;
$$;

-- The caller's portfolio settings row, created on first use.
create or replace function public.ensure_portfolio()
returns public.portfolios language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  r public.portfolios;
begin
  if v_uid is null then raise exception 'Sign in first'; end if;
  select * into r from public.portfolios where user_id = v_uid;
  if r.user_id is null then
    insert into public.portfolios (user_id, share_token) values (v_uid, public.new_share_token())
    on conflict (user_id) do nothing;
    select * into r from public.portfolios where user_id = v_uid;
  end if;
  return r;
end;
$$;

create or replace function public.my_portfolio_settings()
returns table (is_public boolean, share_token text, bio text, show_scores boolean, show_feedback boolean,
               hidden_challenges uuid[])
language plpgsql security definer set search_path = '' as $$
declare
  r public.portfolios := public.ensure_portfolio();
begin
  return query select r.is_public, r.share_token, r.bio, r.show_scores, r.show_feedback, r.hidden_challenges;
end;
$$;

create or replace function public.update_portfolio(p_public boolean, p_bio text, p_show_scores boolean, p_show_feedback boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.portfolios := public.ensure_portfolio();
  v_bio text := btrim(coalesce(p_bio, ''));
begin
  if char_length(v_bio) > 300 then raise exception 'Keep your introduction to 300 characters'; end if;
  update public.portfolios
  set is_public = coalesce(p_public, false), bio = v_bio, show_scores = coalesce(p_show_scores, true),
      show_feedback = coalesce(p_show_feedback, false), updated_at = now()
  where user_id = r.user_id;
  if r.is_public is distinct from coalesce(p_public, false) then
    perform public.write_audit(case when p_public then 'portfolio.shared' else 'portfolio.unshared' end,
      r.user_id, null, '{}'::jsonb);
  end if;
end;
$$;

-- A new link; the old one stops working.
create or replace function public.reset_portfolio_link()
returns text language plpgsql security definer set search_path = '' as $$
declare
  r public.portfolios := public.ensure_portfolio();
  v text := public.new_share_token();
begin
  update public.portfolios set share_token = v, updated_at = now() where user_id = r.user_id;
  return v;
end;
$$;

create or replace function public.set_portfolio_hidden(p_challenge uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.portfolios := public.ensure_portfolio();
begin
  update public.portfolios
  set hidden_challenges = case
        when p_hidden then array(select distinct x from unnest(hidden_challenges || p_challenge) x)
        else array_remove(hidden_challenges, p_challenge) end,
      updated_at = now()
  where user_id = r.user_id;
end;
$$;

-- Every challenge with released results that the person entered.
create or replace function public.portfolio_items(p_user uuid)
returns table (
  challenge_id uuid, slug text, title text, track_slug text, stage public.challenge_stage, season_name text,
  released_at timestamptz, place int, entries int, total numeric, is_team boolean, team_name text,
  advanced boolean, peoples_choice boolean, feedback text[], certificate_code text,
  certificate_kind public.certificate_kind, certificate_revoked boolean
) language sql stable security definer set search_path = '' as $$
  select c.id, c.slug, c.title, c.track_slug, c.stage, (select s.name from public.seasons s where s.id = c.season_id),
    c.results_released_at, r.place,
    (select count(*)::int from public.challenge_results x where x.challenge_id = c.id),
    r.total, r.is_team, case when r.is_team then r.entrant_name end,
    c.advancement_published_at is not null
      and exists (select 1 from public.advancement a where a.challenge_id = c.id and a.submission_id = r.submission_id),
    c.peoples_choice and exists (
      select 1 from (
        select pv.submission_id, count(*) as n, rank() over (order by count(*) desc) as rk
        from public.peoples_choice_votes pv where pv.challenge_id = c.id group by pv.submission_id
      ) v where v.submission_id = r.submission_id and v.rk = 1),
    coalesce((select array_agg(a.feedback order by a.scored_at) from public.judge_assignments a
              where a.submission_id = r.submission_id and a.status = 'scored' and btrim(a.feedback) <> ''), '{}'),
    k.code, k.kind, k.revoked_at is not null
  from public.challenge_results r
  join public.challenges c on c.id = r.challenge_id
  left join public.certificates k on k.challenge_id = c.id and k.user_id = p_user
  where p_user = any (r.member_ids) and c.status = 'published' and c.results_released_at is not null
  order by c.results_released_at desc;
$$;

create or replace function public.my_portfolio_items()
returns table (
  challenge_id uuid, slug text, title text, track_slug text, stage public.challenge_stage, season_name text,
  released_at timestamptz, place int, entries int, total numeric, is_team boolean, team_name text,
  advanced boolean, peoples_choice boolean, feedback text[], certificate_code text,
  certificate_kind public.certificate_kind, certificate_revoked boolean
) language sql stable security definer set search_path = '' as $$
  select * from public.portfolio_items((select auth.uid()));
$$;

-- The public side of a shared portfolio. Returns nothing unless sharing is on.
create or replace function public.public_portfolio(p_token text)
returns table (
  full_name text, county text, organisation_name text, skills text[], interests text[], bio text,
  show_scores boolean, member_since timestamptz
) language sql stable security definer set search_path = '' as $$
  select pr.full_name, co.name, public.member_org_name(pr.id), pr.skills, pr.interests, p.bio,
    p.show_scores, pr.created_at
  from public.portfolios p
  join public.profiles pr on pr.id = p.user_id
  left join public.counties co on co.code = pr.county_code
  where p.share_token = p_token and p.is_public and not pr.is_suspended;
$$;

create or replace function public.public_portfolio_items(p_token text)
returns table (
  slug text, title text, track_slug text, stage public.challenge_stage, season_name text,
  released_at timestamptz, place int, entries int, total numeric, team_name text,
  advanced boolean, peoples_choice boolean, feedback text[], certificate_code text,
  certificate_kind public.certificate_kind
) language sql stable security definer set search_path = '' as $$
  select i.slug, i.title, i.track_slug, i.stage, i.season_name, i.released_at,
    case when p.show_scores then i.place end, case when p.show_scores then i.entries end,
    case when p.show_scores then i.total end, i.team_name, i.advanced, i.peoples_choice,
    case when p.show_feedback then i.feedback else '{}'::text[] end,
    case when i.certificate_revoked then null else i.certificate_code end,
    case when i.certificate_revoked then null else i.certificate_kind end
  from public.portfolios p
  join public.profiles pr on pr.id = p.user_id
  cross join lateral public.portfolio_items(p.user_id) i
  where p.share_token = p_token and p.is_public and not pr.is_suspended
    and not (i.challenge_id = any (p.hidden_challenges));
$$;

-- ---------------------------------------------------------------- verification
create or replace function public.verify_certificate(p_code text)
returns table (
  code text, kind public.certificate_kind, recipient_name text, challenge_title text, challenge_slug text,
  track_slug text, stage public.challenge_stage, season_name text, organisation_name text, team_name text,
  place int, entries int, issued_at timestamptz, updated_at timestamptz, revoked_at timestamptz,
  revoke_reason text, is_mine boolean
) language sql stable security definer set search_path = '' as $$
  select k.code, k.kind, k.recipient_name, k.challenge_title, c.slug, k.track_slug, k.stage, k.season_name,
    k.organisation_name, k.team_name, k.place, k.entries, k.issued_at, k.updated_at, k.revoked_at,
    k.revoke_reason, k.user_id = (select auth.uid())
  from public.certificates k
  left join public.challenges c on c.id = k.challenge_id
  where k.code = upper(btrim(coalesce(p_code, '')));
$$;

create or replace function public.revoke_certificate(p_code text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  k public.certificates;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'Only an administrator can revoke a certificate'; end if;
  select * into k from public.certificates where code = upper(btrim(coalesce(p_code, ''))) for update;
  if k.id is null then raise exception 'Certificate not found'; end if;
  if k.revoked_at is not null then raise exception 'This certificate is already revoked'; end if;
  if char_length(v_reason) not between 10 and 500 then
    raise exception 'Give a reason (10 to 500 characters)';
  end if;
  update public.certificates
  set revoked_at = now(), revoke_reason = v_reason, revoked_by = (select auth.uid())
  where id = k.id;
  perform public.write_audit('certificate.revoked', k.user_id, null,
    jsonb_build_object('code', k.code, 'challenge_id', k.challenge_id, 'reason', v_reason));
end;
$$;

-- ---------------------------------------------------------------- RLS and grants
alter table public.certificates enable row level security;
alter table public.portfolios enable row level security;

create policy "people read own certificates, admins read all" on public.certificates
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "people read own portfolio settings" on public.portfolios
  for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.certificates, public.portfolios from anon;
revoke insert, update, delete on public.certificates, public.portfolios from authenticated;

revoke execute on function public.random_code(int, text) from public, anon, authenticated;
revoke execute on function public.new_certificate_code() from public, anon, authenticated;
revoke execute on function public.new_share_token() from public, anon, authenticated;
revoke execute on function public.issue_certificates(uuid) from public, anon, authenticated;
revoke execute on function public.challenges_issue_certificates() from public, anon, authenticated;
revoke execute on function public.ensure_portfolio() from public, anon, authenticated;
revoke execute on function public.portfolio_items(uuid) from public, anon, authenticated;

revoke execute on function public.my_portfolio_settings() from public, anon;
revoke execute on function public.update_portfolio(boolean, text, boolean, boolean) from public, anon;
revoke execute on function public.reset_portfolio_link() from public, anon;
revoke execute on function public.set_portfolio_hidden(uuid, boolean) from public, anon;
revoke execute on function public.my_portfolio_items() from public, anon;
revoke execute on function public.revoke_certificate(text, text) from public, anon;
grant execute on function public.my_portfolio_settings() to authenticated;
grant execute on function public.update_portfolio(boolean, text, boolean, boolean) to authenticated;
grant execute on function public.reset_portfolio_link() to authenticated;
grant execute on function public.set_portfolio_hidden(uuid, boolean) to authenticated;
grant execute on function public.my_portfolio_items() to authenticated;
grant execute on function public.revoke_certificate(text, text) to authenticated;

-- Anyone with the link or the code may look these up.
revoke execute on function public.public_portfolio(text) from public;
revoke execute on function public.public_portfolio_items(text) from public;
revoke execute on function public.verify_certificate(text) from public;
grant execute on function public.public_portfolio(text) to anon, authenticated;
grant execute on function public.public_portfolio_items(text) to anon, authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- ---------------------------------------------------------------- backfill
select public.issue_certificates(id) from public.challenges
where status = 'published' and results_released_at is not null;
