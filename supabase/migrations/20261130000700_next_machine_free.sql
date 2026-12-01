-- Seconds until the soonest running timer in my residence ends (0 if one has just finished).
-- Washers or dryers. Returns only a number: no names, no machine labels. NULL = no timers.
create or replace function public.next_free_in_seconds(p_dryer boolean default false)
returns int language sql stable security definer set search_path = '' as $$
  with me as (select (public.current_residence()).id as rid)
  select min(greatest(0, extract(epoch from s.ends_at - now())))::int
  from public.sessions s
  join public.profiles p on p.id = s.user_id
  where s.status = 'active'
    and (case when p_dryer then s.kind = 'dry' else s.kind in ('wash', 'both') end)
    and s.ends_at > now() - interval '15 minutes'
    and coalesce(p.residence_id, (select x.id from public.residences x order by x.sort_order limit 1))
        = (select rid from me)
$$;

revoke execute on function public.next_free_in_seconds(boolean) from public, anon;
grant execute on function public.next_free_in_seconds(boolean) to authenticated;
