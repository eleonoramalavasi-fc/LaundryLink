-- Remove a timer that was started by mistake (running or finished, not yet collected).
-- It leaves no trace, so it does not count towards the crowding history.
create or replace function public.cancel_timer(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := public._require_user();
begin
  delete from public.sessions s where s.id = p_id and s.user_id = u and s.status = 'active';
  if not found then raise exception 'Active timer not found.'; end if;
end $$;

revoke execute on function public.cancel_timer(uuid) from public, anon;
grant execute on function public.cancel_timer(uuid) to authenticated;
