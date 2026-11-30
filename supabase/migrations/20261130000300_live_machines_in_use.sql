-- How many washers are really in use right now in my residence, counted from everyone's running
-- timers. Returns only a number, so nobody's private session details are exposed.
-- A timer that finished less than 15 minutes ago still counts (clothes are probably still inside).
create or replace function public.live_washers_in_use()
returns int language sql stable security definer set search_path = '' as $$
  with me as (select (public.current_residence()).id as rid)
  select count(*)::int
  from public.sessions s
  join public.profiles p on p.id = s.user_id
  where s.status = 'active'
    and s.kind in ('wash', 'both')
    and s.ends_at > now() - interval '15 minutes'
    and coalesce(p.residence_id, (select x.id from public.residences x order by x.sort_order limit 1))
        = (select rid from me)
$$;

revoke execute on function public.live_washers_in_use() from public, anon;
grant execute on function public.live_washers_in_use() to authenticated;
