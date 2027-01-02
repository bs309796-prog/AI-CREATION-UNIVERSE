-- Immediately reject access tokens whose Supabase Auth session was revoked by sign-out.
-- Only authenticated callers can invoke this boolean check; no session data is exposed.
create or replace function public.acu_is_current_auth_session()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from auth.sessions as session_row
    where session_row.id = (select auth.jwt() ->> 'session_id')::uuid
      and session_row.user_id = (select auth.uid())
  );
$function$;

revoke all on function public.acu_is_current_auth_session() from public;
revoke all on function public.acu_is_current_auth_session() from anon;
grant execute on function public.acu_is_current_auth_session() to authenticated;
