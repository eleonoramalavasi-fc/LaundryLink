-- Plan any start time (not just full hours), e.g. 14:25. Minutes are 0-59.
create or replace function public._slot_start(p_day date, p_hour int, p_minute int)
returns timestamptz language plpgsql stable set search_path = '' as $$
declare v timestamptz;
begin
  if p_hour not between 7 and 23 then raise exception 'Pick a time between 07:00 and 23:59.'; end if;
  if p_minute not between 0 and 59 then raise exception 'Minutes must be between 0 and 59.'; end if;
  v := make_timestamptz(extract(year from p_day)::int, extract(month from p_day)::int,
                        extract(day from p_day)::int, p_hour, p_minute, 0, public.user_tz());
  if v <= now() then raise exception 'That time has already started. Pick a later time.'; end if;
  return v;
end $$;

drop function public.plan_session(date, int, public.session_kind, text, int, int[], int[]);
drop function public.update_planned_session(uuid, date, int, public.session_kind, text, int, int[], int[]);

create function public.plan_session(
  p_day date, p_hour int, p_kind public.session_kind, p_cycle text, p_minutes int,
  p_lead_minutes int[] default null, p_remind_minutes int[] default null, p_minute int default 0)
returns public.sessions language plpgsql security definer set search_path = '' as $$
declare u uuid := public._require_user(); r public.sessions; pr public.profiles;
begin
  if p_minutes not between 10 and 180 then raise exception 'Duration must be between 10 and 180 minutes.'; end if;
  select p.* into pr from public.profiles p where p.id = u;
  insert into public.sessions (user_id, status, kind, cycle_label, planned_start, duration_minutes,
                               lead_minutes, remind_minutes, remind_end, remind_collect)
  values (u, 'planned', p_kind, p_cycle, public._slot_start(p_day, p_hour, p_minute), p_minutes,
          coalesce(public._clean_offsets(p_lead_minutes, 5, 1440), pr.default_lead_minutes),
          coalesce(public._clean_offsets(p_remind_minutes, 1, 60), pr.default_remind_minutes),
          pr.reminders_default, pr.reminders_default)
  returning * into r;
  return r;
end $$;

create function public.update_planned_session(
  p_id uuid, p_day date, p_hour int, p_kind public.session_kind, p_cycle text, p_minutes int,
  p_lead_minutes int[] default null, p_remind_minutes int[] default null, p_minute int default 0)
returns public.sessions language plpgsql security definer set search_path = '' as $$
declare u uuid := public._require_user(); r public.sessions;
begin
  if p_minutes not between 10 and 180 then raise exception 'Duration must be between 10 and 180 minutes.'; end if;
  update public.sessions s
     set planned_start = public._slot_start(p_day, p_hour, p_minute), kind = p_kind, cycle_label = p_cycle,
         duration_minutes = p_minutes,
         lead_minutes = coalesce(public._clean_offsets(p_lead_minutes, 5, 1440), s.lead_minutes),
         remind_minutes = coalesce(public._clean_offsets(p_remind_minutes, 1, 60), s.remind_minutes),
         fired_lead_minutes = '{}'
   where s.id = p_id and s.user_id = u and s.status = 'planned'
  returning * into r;
  if not found then raise exception 'Planned session not found.'; end if;
  return r;
end $$;

revoke execute on function public._slot_start(date, int, int) from public, anon, authenticated;
revoke execute on function
  public.plan_session(date, int, public.session_kind, text, int, int[], int[], int),
  public.update_planned_session(uuid, date, int, public.session_kind, text, int, int[], int[], int)
  from public, anon;
grant execute on function
  public.plan_session(date, int, public.session_kind, text, int, int[], int[], int),
  public.update_planned_session(uuid, date, int, public.session_kind, text, int, int[], int[], int)
  to authenticated;
