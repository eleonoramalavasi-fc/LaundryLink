-- Make the "machines in use" estimate agree with the Quiet / Moderate / Busy label.
-- Before, small rooms (2 washers) showed "1 of 2 free" almost all day, because rounding
-- put every crowd level between 25% and 75% at 1. Now:
--   Quiet      -> round down   (a 2-washer room shows 0 busy, "2 of 2 free")
--   Moderate   -> round to the nearest
--   Busy+      -> round up     (a 2-washer room shows 2 busy, "0 of 2 free")
create or replace function public.estimate_in_use(p_weekday smallint, p_hour smallint)
returns int language sql stable set search_path = '' as $$
  select least(r.washer_count,
           case public.level_of(e.crowd)
             when 0 then floor(r.washer_count * e.crowd)
             when 1 then round(r.washer_count * e.crowd)
             else ceil(r.washer_count * least(1, e.crowd))
           end)::int
  from public.usage_estimates e, (select (public.current_residence()).washer_count as washer_count) r
  where e.weekday = p_weekday and e.hour_of_day = p_hour
$$;
