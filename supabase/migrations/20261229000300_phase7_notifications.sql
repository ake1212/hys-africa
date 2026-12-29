-- Phase 7: notifications.
--
-- Events in the database create in-app notifications (so nothing is missed,
-- whichever screen caused them). Each notification may queue an email and,
-- when switched on, a WhatsApp message in public.notification_deliveries.
-- A scheduled job calls the app's dispatch endpoint while anything is
-- waiting; the endpoint claims deliveries with a shared secret and sends them.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Settings the API must never see.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.settings (
  key text primary key,
  value text not null
);
revoke all on private.settings from public, anon, authenticated;

-- ---------------------------------------------------------------- tables
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in (
    'results_released', 'advanced', 'development_league', 'appeal_filed', 'appeal_decided',
    'judging_assigned', 'team_joined', 'team_removed', 'deadline_soon')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 600),
  link text check (link is null or link ~ '^/[^/]'),
  dedupe_key text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, dedupe_key)
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.notification_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email_results boolean not null default true,
  email_judging boolean not null default true,
  email_teams boolean not null default true,
  email_reminders boolean not null default true,
  whatsapp_opt_in boolean not null default false,
  whatsapp_number text check (whatsapp_number is null or whatsapp_number ~ '^\+254[17][0-9]{8}$'),
  updated_at timestamptz not null default now()
);

create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  channel text not null check (channel in ('email', 'whatsapp')),
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  attempts int not null default 0,
  last_error text check (last_error is null or char_length(last_error) <= 500),
  locked_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (notification_id, channel)
);
create index notification_deliveries_waiting_idx on public.notification_deliveries (created_at)
  where status in ('pending', 'sending');

-- ---------------------------------------------------------------- creating notifications
create or replace function public.notification_category(p_kind text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_kind in ('results_released', 'advanced', 'development_league', 'appeal_decided') then 'results'
    when p_kind in ('judging_assigned', 'appeal_filed') then 'judging'
    when p_kind in ('team_joined', 'team_removed') then 'teams'
    when p_kind = 'deadline_soon' then 'reminders'
    else 'other' end;
$$;

create or replace function public.ordinal(n int)
returns text language sql immutable set search_path = '' as $$
  select n || case
    when n % 100 between 11 and 13 then 'th'
    when n % 10 = 1 then 'st' when n % 10 = 2 then 'nd' when n % 10 = 3 then 'rd'
    else 'th' end;
$$;

-- Adds (or refreshes, with the same dedupe key) a notification and queues
-- its messages according to the person's settings.
create or replace function public.notify(
  p_user uuid, p_kind text, p_title text, p_body text, p_link text, p_dedupe text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  s public.notification_settings;
  v_cat text := public.notification_category(p_kind);
  v_email boolean;
begin
  if p_user is null then return null; end if;
  insert into public.notifications (user_id, kind, title, body, link, dedupe_key)
  values (p_user, p_kind, left(p_title, 160), left(coalesce(p_body, ''), 600), p_link, p_dedupe)
  on conflict (user_id, dedupe_key) do update
    set kind = excluded.kind, title = excluded.title, body = excluded.body, link = excluded.link,
        created_at = now(), read_at = null
  returning id into v_id;

  select * into s from public.notification_settings where user_id = p_user;
  v_email := case v_cat
    when 'results' then coalesce(s.email_results, true)
    when 'judging' then coalesce(s.email_judging, true)
    when 'teams' then coalesce(s.email_teams, true)
    when 'reminders' then coalesce(s.email_reminders, true)
    else true end;

  if v_email then
    insert into public.notification_deliveries (notification_id, channel) values (v_id, 'email')
    on conflict (notification_id, channel) do update
      set status = 'pending', attempts = 0, last_error = null, locked_at = null, sent_at = null, created_at = now()
      where public.notification_deliveries.status not in ('pending', 'sending');
  end if;
  if coalesce(s.whatsapp_opt_in, false) and s.whatsapp_number is not null and v_cat in ('results', 'reminders') then
    insert into public.notification_deliveries (notification_id, channel) values (v_id, 'whatsapp')
    on conflict (notification_id, channel) do update
      set status = 'pending', attempts = 0, last_error = null, locked_at = null, sent_at = null, created_at = now()
      where public.notification_deliveries.status not in ('pending', 'sending');
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- event triggers
-- Results released, and the advancement list published.
create or replace function public.challenges_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_entries int;
  v_link text := '/challenges/' || new.slug || '/result';
begin
  if old.results_released_at is null and new.results_released_at is not null then
    select count(*) into v_entries from public.challenge_results where challenge_id = new.id;
    for r in
      select m.user_id, cr.place, cr.total
      from public.challenge_results cr cross join lateral unnest(cr.member_ids) as m(user_id)
      where cr.challenge_id = new.id
    loop
      perform public.notify(r.user_id, 'results_released', 'Results are out: ' || new.title,
        format('You placed %s of %s with %s / 100 points. See the judges'' feedback and download your certificate.',
               public.ordinal(r.place), v_entries, to_char(r.total, 'FM990.0')),
        v_link, 'results:' || new.id);
    end loop;
  end if;

  if old.advancement_published_at is null and new.advancement_published_at is not null and new.advance_quota is not null then
    for r in
      select m.user_id,
        exists (select 1 from public.advancement a where a.challenge_id = new.id and a.submission_id = cr.submission_id) as advanced
      from public.challenge_results cr cross join lateral unnest(cr.member_ids) as m(user_id)
      where cr.challenge_id = new.id
    loop
      if r.advanced then
        perform public.notify(r.user_id, 'advanced',
          case when new.stage = 'national' then 'You''re a winner: ' else 'You''re through: ' end || new.title,
          case when new.stage = 'national' then 'Congratulations! You''re one of the winners of the National Championship.'
               else 'Congratulations! You''ve advanced to the next stage. Your certificate has been updated.' end,
          v_link, 'advancement:' || new.id);
      else
        perform public.notify(r.user_id, 'development_league', 'Keep going: ' || new.title,
          'You didn''t advance this time, but nobody is knocked out for good. Read your feedback and try a recommended challenge.',
          v_link, 'advancement:' || new.id);
      end if;
    end loop;
  end if;
  return null;
end;
$$;

create trigger challenges_notify after update of results_released_at, advancement_published_at
  on public.challenges for each row execute function public.challenges_notify();

-- Appeals: admins hear about new ones; entrants hear the decision.
create or replace function public.appeals_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
  v_user uuid;
begin
  select * into c from public.challenges where id = new.challenge_id;
  if tg_op = 'INSERT' then
    for v_user in select user_id from public.user_roles where role = 'admin' loop
      perform public.notify(v_user, 'appeal_filed', 'New appeal: ' || c.title,
        'An entrant has appealed their result. The advancement list can''t be published until it''s decided.',
        '/studio/' || c.id || '/results', 'appeal:' || new.id);
    end loop;
  elsif old.status = 'open' and new.status <> 'open' then
    foreach v_user in array public.submission_members(new.submission_id) loop
      perform public.notify(v_user, 'appeal_decided',
        case when new.status = 'upheld' then 'Appeal upheld: ' else 'Appeal decided: ' end || c.title,
        coalesce(left(new.response, 300), ''), '/challenges/' || c.slug || '/result', 'appeal-decided:' || new.id);
    end loop;
  end if;
  return null;
end;
$$;

create trigger appeals_notify after insert or update of status on public.appeals
  for each row execute function public.appeals_notify();

-- Judges: one notification per challenge, kept up to date with the count.
create or replace function public.judge_assignments_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
  v_waiting int;
begin
  if new.status <> 'assigned' then return null; end if;
  select * into c from public.challenges where id = new.challenge_id;
  select count(*) into v_waiting from public.judge_assignments
  where judge_id = new.judge_id and challenge_id = new.challenge_id and status = 'assigned';
  perform public.notify(new.judge_id, 'judging_assigned', 'Entries to judge: ' || c.title,
    format('You have %s entr%s waiting for your scores.', v_waiting, case when v_waiting = 1 then 'y' else 'ies' end),
    '/judging', 'judging:' || c.id);
  return null;
end;
$$;

create trigger judge_assignments_notify after insert on public.judge_assignments
  for each row execute function public.judge_assignments_notify();

-- Teams: the captain hears when someone joins; a member hears if removed.
create or replace function public.challenge_entries_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  t public.teams;
  v_name text;
  v_size int;
  v_slug text;
begin
  if new.team_id is not null and new.status = 'registered'
     and (tg_op = 'INSERT' or old.team_id is distinct from new.team_id or old.status <> 'registered') then
    select * into t from public.teams where id = new.team_id;
    if t.captain_id is not null and t.captain_id <> new.user_id then
      select coalesce(nullif(preferred_name, ''), full_name) into v_name from public.profiles where id = new.user_id;
      select count(*) into v_size from public.challenge_entries where team_id = t.id and status = 'registered';
      perform public.notify(t.captain_id, 'team_joined', coalesce(v_name, 'Someone') || ' joined ' || t.name,
        format('Your team now has %s member%s.', v_size, case when v_size = 1 then '' else 's' end),
        '/teams/' || t.id, null);
    end if;
  end if;

  if tg_op = 'UPDATE' and old.team_id is not null and old.status = 'registered' and new.status = 'withdrawn'
     and (select auth.uid()) is distinct from new.user_id then
    select * into t from public.teams where id = old.team_id;
    select slug into v_slug from public.challenges where id = new.challenge_id;
    perform public.notify(new.user_id, 'team_removed', 'You were removed from ' || coalesce(t.name, 'a team'),
      'You can join another team with its code, or start your own, before the deadline.',
      '/challenges/' || v_slug, null);
  end if;
  return null;
end;
$$;

create trigger challenge_entries_notify after insert or update of team_id, status on public.challenge_entries
  for each row execute function public.challenge_entries_notify();

-- ---------------------------------------------------------------- deadline reminders
-- Once per challenge: people registered but not yet submitted, 24 hours out.
create or replace function public.send_deadline_reminders()
returns int language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select e.user_id, c.id, c.title, c.slug, c.submission_deadline
    from public.challenges c
    join public.challenge_entries e on e.challenge_id = c.id and e.status = 'registered'
    where c.status = 'published'
      and c.submission_deadline > now() and c.submission_deadline <= now() + interval '24 hours'
      and not exists (
        select 1 from public.submissions s
        where s.challenge_id = c.id and s.status = 'submitted'
          and ((e.team_id is not null and s.team_id = e.team_id) or (e.team_id is null and s.user_id = e.user_id)))
      and not exists (
        select 1 from public.notifications n where n.user_id = e.user_id and n.dedupe_key = 'deadline:' || c.id)
  loop
    perform public.notify(r.user_id, 'deadline_soon', 'Less than a day left: ' || r.title,
      'Entries close ' || to_char(r.submission_deadline at time zone 'Africa/Nairobi', 'FMDay FMDD Mon "at" FMHH12:MI AM')
        || ' (Kenya time). Submit your entry before then. You can keep improving it until the deadline.',
      '/challenges/' || r.slug || '/submit', 'deadline:' || r.id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------- in-app reading
create or replace function public.mark_notifications_read(p_id uuid default null)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  update public.notifications set read_at = now()
  where user_id = (select auth.uid()) and read_at is null and (p_id is null or id = p_id);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Returns the link to follow (and marks the notification read).
create or replace function public.open_notification(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_link text;
begin
  update public.notifications set read_at = coalesce(read_at, now())
  where id = p_id and user_id = (select auth.uid())
  returning link into v_link;
  return v_link;
end;
$$;

create or replace function public.update_notification_settings(
  p_results boolean, p_judging boolean, p_teams boolean, p_reminders boolean,
  p_whatsapp boolean, p_whatsapp_number text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_number text := nullif(btrim(coalesce(p_whatsapp_number, '')), '');
begin
  if v_uid is null then raise exception 'Sign in first'; end if;
  if v_number is not null and v_number !~ '^\+254[17][0-9]{8}$' then
    raise exception 'Enter a Kenyan mobile number, for example 0712 345 678';
  end if;
  if coalesce(p_whatsapp, false) and v_number is null then
    raise exception 'Add your WhatsApp number to get WhatsApp messages';
  end if;
  insert into public.notification_settings as s
    (user_id, email_results, email_judging, email_teams, email_reminders, whatsapp_opt_in, whatsapp_number, updated_at)
  values (v_uid, coalesce(p_results, true), coalesce(p_judging, true), coalesce(p_teams, true),
          coalesce(p_reminders, true), coalesce(p_whatsapp, false), v_number, now())
  on conflict (user_id) do update set
    email_results = excluded.email_results, email_judging = excluded.email_judging,
    email_teams = excluded.email_teams, email_reminders = excluded.email_reminders,
    whatsapp_opt_in = excluded.whatsapp_opt_in, whatsapp_number = excluded.whatsapp_number, updated_at = now();
end;
$$;

-- Admin overview of message delivery over the last week.
create or replace function public.delivery_stats()
returns table (channel text, status text, n int, last_error text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  return query
    select d.channel, d.status, count(*)::int,
      (select d2.last_error from public.notification_deliveries d2
       where d2.channel = d.channel and d2.status = d.status and d2.last_error is not null
       order by d2.created_at desc limit 1)
    from public.notification_deliveries d
    where d.created_at > now() - interval '7 days'
    group by d.channel, d.status
    order by d.channel, d.status;
end;
$$;

-- ---------------------------------------------------------------- dispatch (secret-protected)
create or replace function public.dispatch_allowed(p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_secret is not null and char_length(p_secret) >= 32
    and encode(extensions.digest(p_secret, 'sha256'), 'hex')
        = (select value from private.settings where key = 'dispatch_secret_sha256');
$$;

-- Takes up to p_limit waiting messages to send. A message stuck "sending"
-- for ten minutes is offered again.
create or replace function public.claim_deliveries(p_secret text, p_limit int default 25)
returns table (
  delivery_id uuid, channel text, attempts int, email text, full_name text, whatsapp_number text,
  kind text, title text, body text, link text
) language plpgsql security definer set search_path = '' as $$
begin
  if not public.dispatch_allowed(p_secret) then raise exception 'Not allowed'; end if;
  return query
    with picked as (
      select d.id from public.notification_deliveries d
      where d.status = 'pending' or (d.status = 'sending' and d.locked_at < now() - interval '10 minutes')
      order by d.created_at
      limit least(greatest(coalesce(p_limit, 25), 1), 100)
      for update skip locked
    ), upd as (
      update public.notification_deliveries d
      set status = 'sending', locked_at = now(), attempts = d.attempts + 1
      from picked where d.id = picked.id
      returning d.id, d.channel, d.attempts, d.notification_id
    )
    select upd.id, upd.channel, upd.attempts, u.email::text, p.full_name, s.whatsapp_number,
      n.kind, n.title, n.body, n.link
    from upd
    join public.notifications n on n.id = upd.notification_id
    join auth.users u on u.id = n.user_id
    left join public.profiles p on p.id = n.user_id
    left join public.notification_settings s on s.user_id = n.user_id;
end;
$$;

-- Records the outcome. A failure is retried up to five attempts.
create or replace function public.complete_delivery(p_secret text, p_id uuid, p_status text, p_error text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.dispatch_allowed(p_secret) then raise exception 'Not allowed'; end if;
  if p_status not in ('sent', 'failed', 'skipped') then raise exception 'Unknown status'; end if;
  update public.notification_deliveries
  set status = case when p_status = 'failed' and attempts < 5 then 'pending' else p_status end,
      last_error = left(p_error, 500),
      sent_at = case when p_status = 'sent' then now() end,
      locked_at = null
  where id = p_id and status = 'sending';
end;
$$;

-- Called by the scheduler: wakes the app's dispatcher if anything is waiting.
create or replace function public.kick_dispatch()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select value from private.settings where key = 'dispatch_url');
begin
  if v_url is null then return; end if;
  if exists (select 1 from public.notification_deliveries
             where status = 'pending' or (status = 'sending' and locked_at < now() - interval '10 minutes')) then
    perform net.http_get(url := v_url, timeout_milliseconds := 20000);
  end if;
end;
$$;

-- ---------------------------------------------------------------- RLS and grants
alter table public.notifications enable row level security;
alter table public.notification_settings enable row level security;
alter table public.notification_deliveries enable row level security;

create policy "people read own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "people read own notification settings" on public.notification_settings
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.notifications, public.notification_settings, public.notification_deliveries from anon;
revoke insert, update, delete on public.notifications, public.notification_settings from authenticated;
revoke all on public.notification_deliveries from authenticated;

revoke execute on function public.notification_category(text) from public, anon, authenticated;
revoke execute on function public.ordinal(int) from public, anon, authenticated;
revoke execute on function public.notify(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.challenges_notify() from public, anon, authenticated;
revoke execute on function public.appeals_notify() from public, anon, authenticated;
revoke execute on function public.judge_assignments_notify() from public, anon, authenticated;
revoke execute on function public.challenge_entries_notify() from public, anon, authenticated;
revoke execute on function public.send_deadline_reminders() from public, anon, authenticated;
revoke execute on function public.dispatch_allowed(text) from public, anon, authenticated;
revoke execute on function public.kick_dispatch() from public, anon, authenticated;

revoke execute on function public.mark_notifications_read(uuid) from public, anon;
revoke execute on function public.open_notification(uuid) from public, anon;
revoke execute on function public.update_notification_settings(boolean, boolean, boolean, boolean, boolean, text) from public, anon;
revoke execute on function public.delivery_stats() from public, anon;
grant execute on function public.mark_notifications_read(uuid) to authenticated;
grant execute on function public.open_notification(uuid) to authenticated;
grant execute on function public.update_notification_settings(boolean, boolean, boolean, boolean, boolean, text) to authenticated;
grant execute on function public.delivery_stats() to authenticated;

-- The dispatcher calls these without a session; the secret protects them.
revoke execute on function public.claim_deliveries(text, int) from public;
revoke execute on function public.complete_delivery(text, uuid, text, text) from public;
grant execute on function public.claim_deliveries(text, int) to anon, authenticated;
grant execute on function public.complete_delivery(text, uuid, text, text) to anon, authenticated;

-- ---------------------------------------------------------------- schedules
select cron.schedule('notifications-deadline-reminders', '5 * * * *', 'select public.send_deadline_reminders()');
select cron.schedule('notifications-dispatch', '*/2 * * * *', 'select public.kick_dispatch()');
