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
      select e.group_id,l.code leave_code,l.name leave_name,l.sort_order leave_order, a.regular_minutes,a.overtime_minutes,a.note,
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
    ), leave_breakdown as (
      select group_id,jsonb_agg(jsonb_build_object('code',leave_code,'name',leave_name,'minutes',minutes,'position',leave_order)
        order by leave_order,leave_code) items
      from (
        select group_id,leave_code,leave_name,leave_order,sum(leave_min) minutes
        from days where leave_min>0
        group by group_id,leave_code,leave_name,leave_order
      ) entries group by group_id
    ), classified as (
      select q.*,array_remove(array[
        case when (coalesce(overtime_minutes,0)>0)<>(coalesce(note,'') ~ '[^[:space:]]') then '加班不完整' end,
        case when shift_id is null and (ci is not null or co is not null) then '無排班但有打卡' end,
        case when shift_id is not null and (start_min is null or end_min is null) then '班別缺少完整上下班時間' end,
        case when valid and ci is null then '未打上班' end,
        case when valid and co is null then '未打下班' end,
        case when valid and in_min>=start_min+6 then '遲到' end,
        case when valid and out_min<end_min-30 then '早退' end,
        case when valid and ci>co then '上班晚於下班' end,
        case when valid and ci is not null and nullif(dep_in,'')<>dep then '上班地點不符' end,
        case when valid and co is not null and nullif(dep_out,'')<>dep then '下班地點不符' end
      ],null) as flags
      from (select *,start_min is not null and end_min is not null as valid from days) q
    ), punch_groups as (
      select group_id,jsonb_object_agg(label,n) as distribution
      from (
        select group_id,coalesce(nullif(array_to_string(array(
          select flag from unnest(flags) flag where flag=any(p.relevant)
        ),'＋'),''),'正常') label,count(*) n
        from classified cross join lateral (values
          (ci,array['遲到','上班地點不符','上班晚於下班','班別缺少完整上下班時間','無排班但有打卡']),
          (co,array['早退','下班地點不符','上班晚於下班','班別缺少完整上下班時間','無排班但有打卡'])
        ) p(stamp,relevant)
        where p.stamp is not null group by 1,2
      ) counts group by group_id
    ), totals as (
      select group_id,sum(regular_minutes) regular,sum(overtime_minutes) overtime,sum(leave_min) leave_total,
        count(*) filter(where leave_min is null) incomplete,
        count(ci)+count(co) punches,
        count(ci) filter(where src_in='GPS')+count(co) filter(where src_out='GPS') gps,
        count(ci) filter(where src_in='IP')+count(co) filter(where src_out='IP') ip,
        count(ci) in_total,count(co) out_total,
        count(ci) filter(where shift_id is not null and not (flags && array['遲到','上班地點不符','上班晚於下班','班別缺少完整上下班時間'])) in_ok,
        count(co) filter(where shift_id is not null and not (flags && array['早退','下班地點不符','上班晚於下班','班別缺少完整上下班時間'])) out_ok,
        jsonb_build_object(
          '加班不完整',count(*) filter(where '加班不完整'=any(flags)),
          '無排班但有打卡',count(*) filter(where '無排班但有打卡'=any(flags)),
          '班別缺少完整上下班時間',count(*) filter(where '班別缺少完整上下班時間'=any(flags)),
          '未打上班',count(*) filter(where '未打上班'=any(flags)),
          '未打下班',count(*) filter(where '未打下班'=any(flags)),
          '遲到',count(*) filter(where '遲到'=any(flags)),
          '早退',count(*) filter(where '早退'=any(flags)),
          '上班晚於下班',count(*) filter(where '上班晚於下班'=any(flags)),
          '上班地點不符',count(*) filter(where '上班地點不符'=any(flags)),
          '下班地點不符',count(*) filter(where '下班地點不符'=any(flags))
        ) issues
      from classified group by group_id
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
        'leaveTypes',coalesce(lb.items,'[]'::jsonb),'incomplete',coalesce(x.incomplete,0),'gps',coalesce(x.gps,0),'ip',coalesce(x.ip,0),
        'unknown',coalesce(x.punches-x.gps-x.ip,0),'distribution',coalesce(pg.distribution,'{}'::jsonb),'inTotal',coalesce(x.in_total,0),'outTotal',coalesce(x.out_total,0),
        'inOk',coalesce(x.in_ok,0),'outOk',coalesce(x.out_ok,0),'issues',coalesce(x.issues,'{}'::jsonb)) end,
      'hours',jsonb_build_array(h.schedule_before,h.schedule_after,h.payroll_before,h.payroll_after,h.review_before,h.review_after),
      'revision',coalesce(h.revision,0)) order by m.period,g.sort_order,g.id),'[]'::jsonb)
    from permitted g cross join months m
    left join leave_breakdown lb on lb.group_id=g.id and m.period=p_period
    left join punch_groups pg on pg.group_id=g.id and m.period=p_period
    left join totals x on x.group_id=g.id and m.period=p_period
    left join shifts s on s.group_id=g.id and s.period=m.period
    left join public.report_work_hours h on h.period=m.period
  );
end $$;

