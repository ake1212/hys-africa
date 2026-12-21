-- Trigger functions are never called directly.
revoke execute on function public.check_profile() from authenticated;
revoke execute on function public.handle_new_user() from authenticated;
revoke execute on function public.handle_new_organisation() from authenticated;
revoke execute on function public.set_updated_at() from authenticated;

-- Indexes for foreign keys.
create index audit_log_actor_idx on public.audit_log (actor_id);
create index audit_log_target_user_idx on public.audit_log (target_user_id);
create index audit_log_target_org_idx on public.audit_log (target_organisation_id);
create index organisations_county_idx on public.organisations (county_code);
create index organisations_created_by_idx on public.organisations (created_by);
create index profiles_county_idx on public.profiles (county_code);
create index user_roles_granted_by_idx on public.user_roles (granted_by);
