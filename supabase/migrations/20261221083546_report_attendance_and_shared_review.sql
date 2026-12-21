create table public.report_review_hours(
  period date primary key check(period>=date '2026-10-01' and extract(day from period)=1),
  review_before numeric(8,2) check(review_before>=0 and mod(review_before,0.5)=0),
  review_after numeric(8,2) check(review_after>=0 and mod(review_after,0.5)=0),
  check((review_before is null)=(review_after is null)),
  revision integer not null default 1, updated_by uuid not null, updated_at timestamptz not null default now()
);
alter table public.report_review_hours enable row level security;
revoke all on public.report_review_hours from public,anon,authenticated;

create or replace function public.read_report_months(p_period date) returns jsonb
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
    ), days as (
      select e.group_id, a.regular_minutes,a.overtime_minutes,a.note,
        a.clock_in_at ci,a.clock_out_at co,
        a.clock_in_location->>'source' src_in,a.clock_out_location->>'source' src_out,
        a.clock_in_location->>'departmentId' dep_in,a.clock_out_location->>'departmentId' dep_out,
        t.id shift_id,t.applicable_department_id::text dep,
        floor(extract(epoch from t.start_time)/60) start_min,floor(extract(epoch from t.end_time)/60) end_min,
        floor(extract(epoch from (a.clock_in_at at time zone 'Asia/Taipei')::time)/60) in_min,
        floor(extract(epoch from (a.clock_out_at at time zone 'Asia/Taipei')::time)/60) out_min,
        case when l.id is null or l.code in ('0036','0047') then 0
          when s.leave_all_day then 480
          when s.leave_start_time is not null and s.leave_end_time is not null then
            mod(extract(epoch from (s.leave_end_time-s.leave_start_time))+86400,86400)/60
        end leave_min
      from (select * from public.schedule_entries where work_date between p_period and least(last_day,(p_period+interval '1 month')::date-1)) s
      full join (select * from public.attendance_days where work_date between p_period and least(last_day,(p_period+interval '1 month')::date-1)) a
        on a.user_id=s.member_id and a.work_date=s.work_date
      join public.set_employee e on e.id=coalesce(s.member_id,a.user_id) and e.deleted_at is null
      join permitted g on g.id=e.group_id
      left join public.set_departments d on d.id=e.home_department_id
      left join public.set_shift t on t.id=s.shift_type_id
      left join public.set_leave l on l.id=s.leave_type_id
      where d.hidden_from_schedule is not true
        and (e.hire_date is null or e.hire_date<=coalesce(s.work_date,a.work_date))
        and (e.leave_date is null or e.leave_date>=coalesce(s.work_date,a.work_date))
    ), totals as (
      select group_id,sum(regular_minutes) regular,sum(overtime_minutes) overtime,sum(leave_min) leave_total,
        count(*) filter(where leave_min is null) incomplete,
        count(ci)+count(co) punches,
        count(ci) filter(where src_in='GPS')+count(co) filter(where src_out='GPS') gps,
        count(ci) filter(where src_in='IP')+count(co) filter(where src_out='IP') ip,
        jsonb_build_object(
          '加班不完整',count(*) filter(where (coalesce(overtime_minutes,0)>0)<>(coalesce(note,'') ~ '[^[:space:]]')),
          '無排班但有打卡',count(*) filter(where shift_id is null and (ci is not null or co is not null)),
          '班別缺少完整上下班時間',count(*) filter(where shift_id is not null and (start_min is null or end_min is null)),
          '未打上班',count(*) filter(where valid and ci is null),
          '未打下班',count(*) filter(where valid and co is null),
          '遲到',count(*) filter(where valid and in_min>=start_min+6),
          '早退',count(*) filter(where valid and out_min<end_min-30),
          '上班晚於下班',count(*) filter(where valid and ci>co),
          '上班地點不符',count(*) filter(where valid and ci is not null and nullif(dep_in,'')<>dep),
          '下班地點不符',count(*) filter(where valid and co is not null and nullif(dep_out,'')<>dep)
        ) issues
      from (select *,start_min is not null and end_min is not null as valid from days) q group by group_id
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
      'stats',case when m.period=p_period then jsonb_build_object(
        'regular',coalesce(x.regular,0),'overtime',coalesce(x.overtime,0),'leave',coalesce(x.leave_total,0),
        'incomplete',coalesce(x.incomplete,0),'gps',coalesce(x.gps,0),'ip',coalesce(x.ip,0),
        'unknown',coalesce(x.punches-x.gps-x.ip,0),'issues',coalesce(x.issues,'{}'::jsonb)) end,
      'review',jsonb_build_array(r.review_before,r.review_after),'reviewRevision',coalesce(r.revision,0),
      'hours',jsonb_build_array(h.schedule_before,h.schedule_after,h.payroll_before,h.payroll_after),
      'revision',coalesce(h.revision,0)) order by m.period,g.sort_order,g.id),'[]'::jsonb)
    from permitted g cross join months m
    left join totals x on x.group_id=g.id and m.period=p_period
    left join public.report_review_hours r on r.period=m.period
    left join shifts s on s.group_id=g.id and s.period=m.period
    left join public.report_work_hours h on h.group_id=g.id and h.period=m.period
  );
end $$;

create or replace function public.save_report_work_hours(p_group uuid,p_period date,p_hours numeric[],p_revision integer)
returns integer language plpgsql security definer set search_path='' as $$
declare rev integer;
begin
  if auth.uid() is null or not public.has_common_permission(auth.uid(),'settings')
    or not exists(select 1 from public.schedule_groups where (p_group is null or id=p_group)
      and deleted_at is null and status='active' and public.has_group_permission(auth.uid(),id,'attendance_review'))
  then raise exception '沒有填報權限'; end if;
  if p_period is null or p_period<date '2026-10-01' or extract(day from p_period)<>1
    or p_period >= (now() at time zone 'Asia/Taipei')::date
    or array_dims(p_hours) is distinct from (case when p_group is null then '[1:2]' else '[1:4]' end) or exists(select 1 from unnest(p_hours) x where x<0 or x>999999.99 or mod(x,0.5)<>0)
  then raise exception '月份或工時無效'; end if;
  if p_group is null then
    if p_revision=0 then
      insert into public.report_review_hours(period,review_before,review_after,updated_by)
      values(p_period,p_hours[1],p_hours[2],auth.uid()) on conflict do nothing returning revision into rev;
    else
      update public.report_review_hours set review_before=p_hours[1],review_after=p_hours[2],
        updated_by=auth.uid(),updated_at=now(),revision=revision+1
      where period=p_period and revision=p_revision returning revision into rev;
    end if;
  elsif p_revision=0 then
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
