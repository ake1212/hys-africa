-- A refreshed notification the person no longer wants by email or WhatsApp
-- (they changed their settings) stops a message still waiting to go.
create or replace function public.notify(
  p_user uuid, p_kind text, p_title text, p_body text, p_link text, p_dedupe text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  s public.notification_settings;
  v_cat text := public.notification_category(p_kind);
  v_email boolean;
  v_whatsapp boolean;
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
  v_whatsapp := coalesce(s.whatsapp_opt_in, false) and s.whatsapp_number is not null
    and v_cat in ('results', 'reminders');

  if v_email then
    insert into public.notification_deliveries (notification_id, channel) values (v_id, 'email')
    on conflict (notification_id, channel) do update
      set status = 'pending', attempts = 0, last_error = null, locked_at = null, sent_at = null, created_at = now()
      where public.notification_deliveries.status not in ('pending', 'sending');
  end if;
  if v_whatsapp then
    insert into public.notification_deliveries (notification_id, channel) values (v_id, 'whatsapp')
    on conflict (notification_id, channel) do update
      set status = 'pending', attempts = 0, last_error = null, locked_at = null, sent_at = null, created_at = now()
      where public.notification_deliveries.status not in ('pending', 'sending');
  end if;
  update public.notification_deliveries d set status = 'skipped', last_error = 'Turned off in settings'
  where d.notification_id = v_id and d.status = 'pending'
    and ((d.channel = 'email' and not v_email) or (d.channel = 'whatsapp' and not v_whatsapp));
  return v_id;
end;
$$;

revoke execute on function public.notify(uuid, text, text, text, text, text) from public, anon, authenticated;
