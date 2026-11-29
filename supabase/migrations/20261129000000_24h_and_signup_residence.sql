-- 1. Forecast for all 24 hours (was 07:00-23:00), 2. allow planning at any hour,
-- 3. let people choose their residence when they create an account.

-- Night-time estimates (hours 0-6), a little busier at weekends
insert into public.usage_estimates (weekday, hour_of_day, crowd)
select d, v.h, round((v.base * case when d >= 5 then 1.3 else 1 end)::numeric, 3)
from generate_series(0, 6) d,
     (values (0, 0.120), (1, 0.060), (2, 0.040), (3, 0.030), (4, 0.030), (5, 0.035), (6, 0.045)) v(h, base)
on conflict (weekday, hour_of_day) do nothing;

create or replace function public._slot_start(p_day date, p_hour int)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare v timestamptz;
begin
  if p_hour not between 0 and 23 then raise exception 'Pick an hour between 00:00 and 23:00.'; end if;
  v := make_timestamptz(extract(year from p_day)::int, extract(month from p_day)::int,
                        extract(day from p_day)::int, p_hour, 0, 0, public.user_tz());
  if v <= now() then raise exception 'That time has already started. Pick a later slot.'; end if;
  return v;
end $$;

-- "Quietest" is only recommended between 08:00 and 21:59, so the app never suggests 03:00.
create or replace function public.forecast_day(p_day date default null)
returns table (hour smallint, crowd numeric, level smallint, level_name text, wait_minutes int,
               is_past boolean, is_recommended boolean, is_best boolean)
language sql stable set search_path = '' as $$
  with ctx as (
    select (now() at time zone public.user_tz()) as local_now
  ), d as (
    select coalesce(p_day, c.local_now::date) as day, c.local_now from ctx c
  ), base as (
    select e.hour_of_day as hr, e.crowd as cr, public.level_of(e.crowd) as lv,
           (e.hour_of_day between 8 and 21) as awake,
           (d.day < d.local_now::date
            or (d.day = d.local_now::date and e.hour_of_day <= extract(hour from d.local_now))) as past
    from public.usage_estimates e cross join d
    where e.weekday = extract(isodow from d.day)::int - 1
  ), ranked as (
    select b.*, row_number() over (partition by b.past, b.awake order by b.cr, b.hr) as rn from base b
  )
  select r.hr, r.cr, r.lv, public.level_name(r.lv), (array[0, 5, 15, 25])[r.lv + 1], r.past,
         (not r.past and r.awake and r.rn <= 3 and r.lv <= 1),
         (not r.past and r.awake and r.rn = 1 and r.lv <= 1)
  from ranked r order by r.hr
$$;

-- New users get the residence they picked at signup (else the default one)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, residence_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    coalesce(
      (select r.id from public.residences r where r.id::text = new.raw_user_meta_data ->> 'residence_id'),
      (select r.id from public.residences r order by r.sort_order limit 1))
  );
  return new;
end $$;
