-- Certificate lookups accept codes as people type them: any case, with or
-- without the dash or spaces.
create or replace function public.certificate_code_clean(p_code text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g');
$$;
revoke execute on function public.certificate_code_clean(text) from public, anon, authenticated;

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
  where k.code = public.certificate_code_clean(p_code);
$$;

create or replace function public.revoke_certificate(p_code text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  k public.certificates;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'Only an administrator can revoke a certificate'; end if;
  select * into k from public.certificates where code = public.certificate_code_clean(p_code) for update;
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
