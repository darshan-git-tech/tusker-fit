-- Newer Supabase projects do not auto-grant table access to the API roles.
-- RLS policies (see 0001) still decide which rows each user can see or change.

grant usage on schema public to anon, authenticated, service_role;

-- logged-in app users (members, trainers, admins)
grant select, insert, update, delete on all tables in schema public to authenticated;

-- server-side code (Edge Functions) uses service_role
grant all on all tables in schema public to service_role;

-- the RLS policies call these helpers
grant execute on function is_admin(), is_staff(), is_active_member() to authenticated, service_role;

-- tables created by later migrations get the same grants automatically
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant all on tables to service_role;
