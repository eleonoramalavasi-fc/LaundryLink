-- "Add time" for a running or finished timer (dryers often need an extra 10-15 minutes).
-- Moves the end time later, and lets the end / collect reminders and the "N min left"
-- reminders fire again for the new end time.
create or replace function public.extend_timer(p_id uuid, p_minutes int)
returns public.sessions language plpgsql security definer set search_path = '' as $$
declare
  u uuid := public._require_user();
  r public.sessions;
begin
  if p_minutes not between 1 and 60 then raise exception 'You can add between 1 and 60 minutes.'; end if;
  update public.sessions s
     set ends_at = s.ends_at + make_interval(secs => greatest(1, round(p_minutes * 60.0 / s.time_scale))::int),
         duration_minutes = s.duration_minutes + p_minutes,
         notified_end = false,
         notified_collect = false,
         -- reminders whose moment is still ahead of the new end time can fire again
         fired_remind_minutes = array(
           select o from unnest(s.fired_remind_minutes) o
            where (s.ends_at + make_interval(secs => greatest(1, round(p_minutes * 60.0 / s.time_scale))::int)) - now() <= o * interval '1 minute')
   where s.id = p_id and s.user_id = u and s.status = 'active' and s.duration_minutes + p_minutes <= 300
  returning * into r;
  if not found then raise exception 'Active timer not found, or it would run longer than 5 hours.'; end if;
  return r;
end $$;

revoke execute on function public.extend_timer(uuid, int) from public, anon;
grant execute on function public.extend_timer(uuid, int) to authenticated;
