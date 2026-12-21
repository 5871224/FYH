create table public.report_work_hours(
  group_id uuid not null references public.schedule_groups(id),
  period date not null check(period >= date '2026-10-01' and extract(day from period)=1),
  schedule_before numeric(8,2), schedule_after numeric(8,2),
  payroll_before numeric(8,2), payroll_after numeric(8,2),
  revision integer not null default 1, updated_by uuid not null, updated_at timestamptz not null default now(),
  primary key(group_id,period),
  check((schedule_before is null)=(schedule_after is null) and (payroll_before is null)=(payroll_after is null)),
  check(schedule_before>=0 and schedule_after>=0 and payroll_before>=0 and payroll_after>=0)
);
alter table public.report_work_hours enable row level security;
revoke all on public.report_work_hours from public,anon,authenticated;

create function public.read_report_months(p_period date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare last_day date := (now() at time zone 'Asia/Taipei')::date - 1;
begin
  if auth.uid() is null or p_period is null or p_period<date '2026-10-01' or p_period>last_day or extract(day from p_period)<>1 then
    raise exception '查詢月份或身分無效';
  end if;
  return (
    with permitted as (
      select id,name,sort_order from public.schedule_groups
      where status='active' and deleted_at is null and public.has_group_permission(auth.uid(),id,'attendance_review')
    ), months as (
      select generate_series(greatest(date '2026-10-01',p_period-interval '5 months'),p_period::timestamp,interval '1 month')::date as period
    ), shifts as (
      select e.group_id,date_trunc('month',s.work_date)::date as period,
        count(distinct e.id) n, count(distinct e.id) filter(where a.clock_in_at is not null or a.clock_out_at is not null) a,
        count(*) b, count(*) filter(where (a.clock_in_at is null)<>(a.clock_out_at is null)) c,
        count(*) filter(where a.clock_in_at is null and a.clock_out_at is null) d
      from public.schedule_entries s
      join public.set_employee e on e.id=s.member_id and e.deleted_at is null
      join permitted g on g.id=e.group_id
      left join public.set_departments dep on dep.id=e.home_department_id
      left join public.attendance_days a on a.user_id=e.id and a.work_date=s.work_date
      where s.work_date >= (select min(period) from months)
        and s.work_date <= least(last_day,(p_period+interval '1 month')::date-1)
        and s.shift_type_id is not null and dep.hidden_from_schedule is not true
        and (e.hire_date is null or e.hire_date<=s.work_date) and (e.leave_date is null or e.leave_date>=s.work_date)
      group by 1,2
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'month',to_char(m.period,'YYYY-MM'),'group',g.id,'name',g.name,
      'n',coalesce(s.n,0),'a',coalesce(s.a,0),'b',coalesce(s.b,0),'c',coalesce(s.c,0),'d',coalesce(s.d,0),
      'hours',jsonb_build_array(h.schedule_before,h.schedule_after,h.payroll_before,h.payroll_after),
      'revision',coalesce(h.revision,0)) order by m.period,g.sort_order,g.id),'[]'::jsonb)
    from permitted g cross join months m
    left join shifts s on s.group_id=g.id and s.period=m.period
    left join public.report_work_hours h on h.group_id=g.id and h.period=m.period
  );
end $$;

create function public.save_report_work_hours(p_group uuid,p_period date,p_hours numeric[],p_revision integer)
returns integer language plpgsql security definer set search_path='' as $$
declare rev integer;
begin
  if auth.uid() is null or not public.has_common_permission(auth.uid(),'settings')
    or not public.has_group_permission(auth.uid(),p_group,'attendance_review')
    or not exists(select 1 from public.schedule_groups where id=p_group and deleted_at is null and status='active')
  then raise exception '沒有填報權限'; end if;
  if p_period is null or p_period<date '2026-10-01' or extract(day from p_period)<>1
    or p_period >= (now() at time zone 'Asia/Taipei')::date
    or array_dims(p_hours) is distinct from '[1:4]' or exists(select 1 from unnest(p_hours) x where x<0 or x>999999.99 or x<>round(x,2))
  then raise exception '月份或工時無效'; end if;
  if p_revision=0 then
    insert into public.report_work_hours(group_id,period,schedule_before,schedule_after,payroll_before,payroll_after,updated_by)
    values(p_group,p_period,p_hours[1],p_hours[2],p_hours[3],p_hours[4],auth.uid())
    on conflict do nothing returning revision into rev;
  else
    update public.report_work_hours set schedule_before=p_hours[1],schedule_after=p_hours[2],payroll_before=p_hours[3],payroll_after=p_hours[4],
      updated_by=auth.uid(),updated_at=now(),revision=revision+1
    where group_id=p_group and period=p_period and revision=p_revision returning revision into rev;
  end if;
  if rev is null then raise exception '資料已更新，請重新整理後再填寫'; end if;
  return rev;
end $$;
revoke all on function public.read_report_months(date),public.save_report_work_hours(uuid,date,numeric[],integer) from public,anon;
grant execute on function public.read_report_months(date),public.save_report_work_hours(uuid,date,numeric[],integer) to authenticated;
