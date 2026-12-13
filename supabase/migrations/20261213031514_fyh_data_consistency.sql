-- 本次更新只適用於已運作的 FYH 資料庫，保留歷史快照與自訂權限。
create or replace trigger trg_set_shift_group BEFORE INSERT OR UPDATE ON public.set_shift FOR EACH ROW EXECUTE FUNCTION public.set_shift_group_v1();
create or replace trigger trg_schedule_entries_protect_archive BEFORE INSERT OR DELETE OR UPDATE ON public.schedule_entries FOR EACH ROW EXECUTE FUNCTION public.protect_archived_schedule_v1();
create or replace trigger trg_schedule_entries_set_group BEFORE INSERT OR UPDATE ON public.schedule_entries FOR EACH ROW EXECUTE FUNCTION public.set_schedule_entry_group_v1();
create or replace trigger trg_meal_orders_stamp_group BEFORE INSERT OR UPDATE ON public.meal_orders FOR EACH ROW EXECUTE FUNCTION public.stamp_meal_group_v1();
create or replace trigger trg_attendance_days_stamp_group BEFORE INSERT OR UPDATE ON public.attendance_days FOR EACH ROW EXECUTE FUNCTION public.stamp_attendance_group_v1();

create or replace function public.check_employee_transfer_v1()
returns trigger language plpgsql security definer set search_path=public,pg_catalog as $$
begin
  if new.deleted_at is null and new.group_id is distinct from old.group_id
    and coalesce(current_setting('fyh.group_delete',true),'') <> 'on' then
    if not exists (select 1 from public.schedule_groups where id=new.group_id and status='active' and deleted_at is null)
      then raise exception '請選擇有效的目標群組'; end if;
    if exists (select 1 from public.schedule_entries where member_id=old.id and not public.is_schedule_date_archived(group_id,work_date))
      then raise exception '此人員在原群組仍有未封存班表，請先處理後再變更所屬群組'; end if;
  end if;
  return new;
end $$;
revoke all on function public.check_employee_transfer_v1() from public,anon,authenticated;
create or replace trigger trg_employee_transfer before update of group_id on public.set_employee
  for each row execute function public.check_employee_transfer_v1();

-- 驗證來源及目的群組後才寫入，不接受瀏覽器直接指定操作者。
create or replace function public.update_employee_profile_v1(p_actor_id uuid,p_id uuid,p_source_group_id uuid,p_values jsonb)
returns void language plpgsql security invoker set search_path=public,pg_catalog as $$
declare
  employee public.set_employee%rowtype;
  proposed public.set_employee%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended('fyh:settings',0));
  select * into employee from public.set_employee where id=p_id and deleted_at is null for update;
  if not found or employee.group_id is distinct from p_source_group_id then raise exception '人員歸屬已變更，請重新載入'; end if;
  proposed := jsonb_populate_record(employee,p_values);
  if not public.has_group_permission(p_actor_id,employee.group_id,'schedule_manage')
    or not public.has_group_permission(p_actor_id,proposed.group_id,'schedule_manage')
    then raise exception '沒有管理來源或目標群組的權限'; end if;
  if not exists(select 1 from public.set_departments where id=proposed.home_department_id and group_id=proposed.group_id and deleted_at is null)
    then raise exception '所屬單位不在指定群組或已刪除'; end if;
  update public.set_employee set employee_code=proposed.employee_code,full_name=proposed.full_name,full_name_vi=proposed.full_name_vi,
    access_role_id=proposed.access_role_id,group_id=proposed.group_id,hire_date=proposed.hire_date,leave_date=proposed.leave_date,
    pay_by_day=proposed.pay_by_day,fixed_rest_weekday=proposed.fixed_rest_weekday,home_department_id=proposed.home_department_id,
    schedule_shift_ids=proposed.schedule_shift_ids,monthly_rest_days=proposed.monthly_rest_days
    where id=p_id;
  if public.role_has_common_permission(employee.access_role_id,'settings') and not exists(
    select 1 from public.set_employee e join public.access_roles r on e.access_role_id=r.id
    where e.deleted_at is null and 'settings'=any(r.common_permissions) and public.is_effective_user(e.id)
  ) then raise exception '系統必須保留至少一個有效的權限管理帳號'; end if;
end $$;
revoke all on function public.update_employee_profile_v1(uuid,uuid,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.update_employee_profile_v1(uuid,uuid,uuid,jsonb) to service_role;

-- 以單一 JSON 回傳寫入鍵值，避免結果被 REST 列數上限截斷。
drop function if exists public.save_schedule_entries_v3(jsonb);
CREATE OR REPLACE FUNCTION public.save_schedule_entries_v3(entries jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_role_id uuid;
  v_invalid boolean:=false;
  v_fields jsonb;
  v_result jsonb;
begin
  select employee.access_role_id
  into v_role_id
  from public.set_employee employee
  join public.access_roles role on role.id=employee.access_role_id
  where employee.id=(select auth.uid())
    and employee.deleted_at is null
    and public.role_has_any_group_permission(role.id,'schedule_manage')
    and public.is_employee_account_effective(
      employee.hire_date,employee.leave_date,(timezone('Asia/Taipei',now()))::date
    )
  limit 1;

  if v_role_id is null then
    raise exception '沒有班表管理權限' using errcode='42501';
  end if;
  if entries is null or jsonb_typeof(entries)<>'array' then
    raise exception '班表資料格式錯誤' using errcode='22023';
  end if;

  select exists(
    select 1
    from jsonb_to_recordset(entries) as item(
      delete_entry boolean,shift_type_id uuid,leave_type_id uuid,overtime_type_id uuid
    )
    where not coalesce(item.delete_entry,false)
      and item.shift_type_id is null
      and item.leave_type_id is null
      and item.overtime_type_id is null
  ) into v_invalid;
  if v_invalid then
    raise exception '班表儲存內容不可空白' using errcode='22023';
  end if;

  -- 先鎖群組再鎖人員，與封存、刪除及轉組互斥。
  perform 1 from public.schedule_groups g where g.id in (
    select e.group_id from public.set_employee e join jsonb_to_recordset(entries) as t(member_id uuid) on t.member_id=e.id
  ) order by g.id for share;
  perform 1 from public.set_employee e where e.id in (
    select t.member_id from jsonb_to_recordset(entries) as t(member_id uuid)
  ) order by e.id for share;
  select jsonb_object_agg((item->>'member_id')::uuid::text || (item->>'work_date')::date::text,
    jsonb_build_object('support',item ? 'support_department_id','note',item ? 'note'))
    into v_fields from jsonb_array_elements(entries) item;

  with incoming as materialized (
    select *
    from jsonb_to_recordset(entries) as item(
      member_id uuid,work_date date,delete_entry boolean,support_department_id uuid,
      shift_type_id uuid,leave_type_id uuid,leave_all_day boolean,leave_start_time time,leave_end_time time,leave_reason text,
      overtime_type_id uuid,overtime_start_time time,overtime_end_time time,
      overtime_use_rest_1 boolean,overtime_rest_1_start_time time,overtime_rest_1_end_time time,
      overtime_use_rest_2 boolean,overtime_rest_2_start_time time,overtime_rest_2_end_time time,overtime_reason text,note text
    )
  )
  select exists(
    select 1
    from incoming item
    left join public.set_employee member on member.id=item.member_id
    where item.member_id is null
       or item.work_date is null
       or member.id is null
       or member.group_id is null
       or not exists(
         select 1
         from public.access_role_group_permissions allowed
         where allowed.role_id=v_role_id
           and allowed.group_id=member.group_id
           and 'schedule_manage'=any(coalesce(allowed.permissions,'{}'::text[]))
       )
       or exists(
         select 1
         from public.schedule_archives archive
         where archive.group_id=member.group_id
           and item.work_date between archive.start_date and archive.end_date
       )
       or (member.deleted_at is not null and not coalesce(item.delete_entry,false))
  ) into v_invalid;

  if v_invalid then
    raise exception '包含無權管理、已封存或已刪除人員的班表資料' using errcode='42501';
  end if;

  with incoming as materialized (
    select *
    from jsonb_to_recordset(entries) as item(
      member_id uuid,work_date date,delete_entry boolean,support_department_id uuid,
      shift_type_id uuid,leave_type_id uuid,leave_all_day boolean,leave_start_time time,leave_end_time time,leave_reason text,
      overtime_type_id uuid,overtime_start_time time,overtime_end_time time,
      overtime_use_rest_1 boolean,overtime_rest_1_start_time time,overtime_rest_1_end_time time,
      overtime_use_rest_2 boolean,overtime_rest_2_start_time time,overtime_rest_2_end_time time,overtime_reason text,note text
    )
  ), deleted as (
    delete from public.schedule_entries entry
    using incoming item
    where entry.member_id=item.member_id
      and entry.work_date=item.work_date
      and coalesce(item.delete_entry,false)
    returning entry.*
  ), upserted as (
    insert into public.schedule_entries(
      member_id,work_date,support_department_id,shift_type_id,leave_type_id,leave_all_day,leave_start_time,leave_end_time,leave_reason,
      overtime_type_id,overtime_start_time,overtime_end_time,overtime_use_rest_1,overtime_rest_1_start_time,overtime_rest_1_end_time,
      overtime_use_rest_2,overtime_rest_2_start_time,overtime_rest_2_end_time,overtime_reason,note
    )
    select item.member_id,item.work_date,item.support_department_id,item.shift_type_id,item.leave_type_id,coalesce(item.leave_all_day,true),
      case when item.leave_type_id is null then null else item.leave_start_time end,
      case when item.leave_type_id is null then null else item.leave_end_time end,
      case when item.leave_type_id is null then null else item.leave_reason end,
      item.overtime_type_id,
      case when item.overtime_type_id is null then null else item.overtime_start_time end,
      case when item.overtime_type_id is null then null else item.overtime_end_time end,
      case when item.overtime_type_id is null then false else coalesce(item.overtime_use_rest_1,false) end,
      case when item.overtime_type_id is null or not coalesce(item.overtime_use_rest_1,false) then null else item.overtime_rest_1_start_time end,
      case when item.overtime_type_id is null or not coalesce(item.overtime_use_rest_1,false) then null else item.overtime_rest_1_end_time end,
      case when item.overtime_type_id is null then false else coalesce(item.overtime_use_rest_2,false) end,
      case when item.overtime_type_id is null or not coalesce(item.overtime_use_rest_2,false) then null else item.overtime_rest_2_start_time end,
      case when item.overtime_type_id is null or not coalesce(item.overtime_use_rest_2,false) then null else item.overtime_rest_2_end_time end,
      case when item.overtime_type_id is null then null else item.overtime_reason end,
      item.note
    from incoming item
    where not coalesce(item.delete_entry,false)
      and (item.shift_type_id is not null or item.leave_type_id is not null or item.overtime_type_id is not null)
    on conflict(member_id,work_date) do update set
      support_department_id=case when (v_fields->(excluded.member_id::text||excluded.work_date::text)->>'support')::boolean
        then excluded.support_department_id else schedule_entries.support_department_id end,
      shift_type_id=excluded.shift_type_id,
      leave_type_id=excluded.leave_type_id,
      leave_all_day=excluded.leave_all_day,
      leave_start_time=excluded.leave_start_time,
      leave_end_time=excluded.leave_end_time,
      leave_reason=excluded.leave_reason,
      overtime_type_id=excluded.overtime_type_id,
      overtime_start_time=excluded.overtime_start_time,
      overtime_end_time=excluded.overtime_end_time,
      overtime_use_rest_1=excluded.overtime_use_rest_1,
      overtime_rest_1_start_time=excluded.overtime_rest_1_start_time,
      overtime_rest_1_end_time=excluded.overtime_rest_1_end_time,
      overtime_use_rest_2=excluded.overtime_use_rest_2,
      overtime_rest_2_start_time=excluded.overtime_rest_2_start_time,
      overtime_rest_2_end_time=excluded.overtime_rest_2_end_time,
      overtime_reason=excluded.overtime_reason,
      note=case when (v_fields->(excluded.member_id::text||excluded.work_date::text)->>'note')::boolean
        then excluded.note else schedule_entries.note end,
      updated_at=now()
    returning *
  )
  select coalesce(jsonb_agg(jsonb_build_object('member_id',member_id,'work_date',work_date)),'[]')
    into v_result from upserted;
  return v_result;
end
$function$
;
revoke all on function public.save_schedule_entries_v3(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.save_schedule_entries_v3(jsonb) to authenticated, service_role;

drop function if exists public.get_schedule_export_rows_v2(date,date);
CREATE OR REPLACE FUNCTION public.get_schedule_export_rows_v2(p_start_date date, p_end_date date, p_offset integer default 0, p_limit integer default 1000, p_group_id uuid default null)
 RETURNS TABLE(member_id uuid, employee_code text, employee_name text, home_department_id uuid, department_name text, pay_by_day boolean, work_date date, leave_type_id uuid, leave_code text, leave_name text, leave_all_day boolean, leave_start_time time without time zone, leave_end_time time without time zone, leave_reason text, overtime_type_id uuid, overtime_name text, overtime_start_time time without time zone, overtime_end_time time without time zone, overtime_use_rest_1 boolean, overtime_rest_1_start_time time without time zone, overtime_rest_1_end_time time without time zone, overtime_use_rest_2 boolean, overtime_rest_2_start_time time without time zone, overtime_rest_2_end_time time without time zone, overtime_reason text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
 if not public.has_common_permission(auth.uid(),'export') then raise exception '沒有匯出權限' using errcode='42501'; end if;
 if p_start_date is null or p_end_date is null or p_start_date>p_end_date then raise exception '匯出日期範圍不正確'; end if;
 if p_end_date-p_start_date>366 then raise exception '單次匯出期間不可超過 366 天'; end if;
 return query select schedule.member_id,employee.employee_code,employee.full_name,employee.home_department_id,department.name,employee.pay_by_day,schedule.work_date,schedule.leave_type_id,leave_type.code,leave_type.name,schedule.leave_all_day,schedule.leave_start_time,schedule.leave_end_time,schedule.leave_reason,schedule.overtime_type_id,overtime_type.name,schedule.overtime_start_time,schedule.overtime_end_time,schedule.overtime_use_rest_1,schedule.overtime_rest_1_start_time,schedule.overtime_rest_1_end_time,schedule.overtime_use_rest_2,schedule.overtime_rest_2_start_time,schedule.overtime_rest_2_end_time,schedule.overtime_reason
 from public.schedule_entries schedule join public.set_employee employee on employee.id=schedule.member_id left join public.set_departments department on department.id=employee.home_department_id left join public.set_leave leave_type on leave_type.id=schedule.leave_type_id left join public.set_overtime overtime_type on overtime_type.id=schedule.overtime_type_id
 where schedule.work_date between p_start_date and p_end_date and (p_group_id is null or schedule.group_id=p_group_id)
   and public.schedule_date_visible_to_actor_v1(schedule.group_id,schedule.work_date) and (schedule.leave_type_id is not null or schedule.overtime_type_id is not null)
 order by schedule.work_date,employee.sort_order,employee.full_name,employee.id
 limit least(1000,greatest(1,p_limit)) offset greatest(0,p_offset);
end $function$
;
revoke all on function public.get_schedule_export_rows_v2(date,date,integer,integer,uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_schedule_export_rows_v2(date,date,integer,integer,uuid) to authenticated, service_role;

create or replace function public.preview_schedule_impact_v1(p_group_id uuid,p_start_date date default null,p_end_date date default null)
returns jsonb language plpgsql security definer set search_path=public,pg_catalog as $$
declare v_counts jsonb;
begin
  if p_start_date is null and p_end_date is null then
    if not public.has_common_permission(auth.uid(),'settings') then raise exception '沒有刪除此群組的權限'; end if;
  select jsonb_build_object(
    'departments',(select count(*) from public.set_departments where group_id=p_group_id and deleted_at is null),
    'shifts',(select count(*) from public.set_shift where group_id=p_group_id and deleted_at is null),
    'members',(select count(*) from public.set_employee where group_id=p_group_id and deleted_at is null),
    'unarchivedSchedules',(select count(*) from public.schedule_entries where group_id=p_group_id and not public.is_schedule_date_archived(p_group_id,work_date)),
    'archives',(select count(*) from public.schedule_archives where group_id=p_group_id)
  ) into v_counts;
    return v_counts;
  end if;
  if not public.has_group_permission(auth.uid(),p_group_id,'schedule_manage') then raise exception '沒有班表管理權限'; end if;
  if p_start_date is null or p_end_date is null or p_start_date>p_end_date then raise exception '封存日期範圍不正確'; end if;
  select jsonb_build_object('entryCount',count(*),'memberCount',count(distinct member.id)) into v_counts
  from public.set_employee member
  cross join lateral(
    select generated_date::date work_date
    from generate_series(p_start_date,p_end_date,interval '1 day') generated_date
  ) archive_date
  left join public.schedule_entries entry
    on entry.member_id=member.id and entry.work_date=archive_date.work_date and entry.group_id=p_group_id
  where member.group_id=p_group_id
    and (
      (member.deleted_at is null and public.is_employee_employed_on(member.hire_date,member.leave_date,archive_date.work_date))
      or entry.id is not null
    );


  return v_counts;
end $$;
revoke all on function public.preview_schedule_impact_v1(uuid,date,date) from public, anon, authenticated, service_role;
grant execute on function public.preview_schedule_impact_v1(uuid,date,date) to authenticated, service_role;

drop function if exists public.delete_schedule_group_v1(uuid,text);
CREATE OR REPLACE FUNCTION public.delete_schedule_group_v1(p_group_id uuid, p_confirm_name text, p_expected jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_group public.schedule_groups%rowtype;
  v_counts jsonb;
begin
  if not public.has_common_permission((select auth.uid()),'settings') then
    raise exception '沒有刪除此群組的權限' using errcode='42501';
  end if;

  select * into v_group
  from public.schedule_groups
  where id=p_group_id and deleted_at is null
  for update;
  if not found then raise exception '找不到群組'; end if;
  if btrim(coalesce(p_confirm_name,''))<>v_group.name then raise exception '群組名稱確認不符'; end if;

  v_counts := public.preview_schedule_impact_v1(p_group_id);
  if p_expected is distinct from v_counts then raise exception '刪除筆數已變動，請重新確認'; end if;

  delete from public.schedule_entries
  where group_id=p_group_id and not public.is_schedule_date_archived(p_group_id,work_date);
  perform set_config('fyh.group_delete','on',true);
  update public.set_employee
    set group_id=null,home_department_id=null,schedule_shift_ids='{}',updated_at=now()
    where group_id=p_group_id and deleted_at is null;
  update public.set_shift set deleted_at=now(),updated_at=now()
    where group_id=p_group_id and deleted_at is null;
  update public.set_departments set deleted_at=now(),updated_at=now()
    where group_id=p_group_id and deleted_at is null;
  update public.schedule_groups set deleted_at=now(),status='inactive',updated_at=now()
    where id=p_group_id;

  return jsonb_build_object('ok',true,'counts',v_counts);
end
$function$
;
revoke all on function public.delete_schedule_group_v1(uuid,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.delete_schedule_group_v1(uuid,text,jsonb) to authenticated, service_role;

drop function if exists public.archive_schedule_v1(uuid,date,date);
create or replace function public.archive_schedule_v1(p_group_id uuid,p_start_date date,p_end_date date,p_expected jsonb)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_catalog
as $$
declare
  v_group public.schedule_groups%rowtype;
  v_actor_name text;
  v_archive_id uuid;
  v_entry_count integer;
  v_member_count integer;
begin
  if not public.has_group_permission(auth.uid(),p_group_id,'schedule_manage') then
    raise exception '沒有班表管理權限' using errcode='42501';
  end if;
  if p_start_date is null or p_end_date is null or p_start_date>p_end_date then
    raise exception '封存日期範圍不正確';
  end if;
  select * into v_group
  from public.schedule_groups
  where id=p_group_id and deleted_at is null for update;
  if not found then raise exception '找不到群組'; end if;

  if exists(
    select 1 from public.schedule_archives
    where group_id=p_group_id
      and daterange(start_date,end_date,'[]')&&daterange(p_start_date,p_end_date,'[]')
  ) then
    raise exception '封存日期範圍不可重疊';
  end if;

  select full_name into v_actor_name from public.set_employee where id=auth.uid();

  insert into public.schedule_archives(
    group_id,group_code_snapshot,group_name_snapshot,start_date,end_date,archived_by,archived_by_name_snapshot
  ) values(
    p_group_id,v_group.code,v_group.name,p_start_date,p_end_date,auth.uid(),coalesce(v_actor_name,'')
  ) returning id into v_archive_id;

  insert into public.schedule_archive_entries(
    archive_id,source_schedule_entry_id,source_member_id,source_department_id,source_shift_id,source_leave_id,source_overtime_id,
    work_date,employee_code_snapshot,employee_name_snapshot,member_sort_order,department_name_snapshot,department_sort_order,
    shift_name_snapshot,shift_start_time_snapshot,shift_end_time_snapshot,shift_color_snapshot,shift_text_color_snapshot,
    leave_code_snapshot,leave_name_snapshot,leave_color_snapshot,overtime_name_snapshot,overtime_color_snapshot,
    leave_all_day,leave_start_time,leave_end_time,leave_reason,overtime_start_time,overtime_end_time,overtime_reason,note
  )
  select
    v_archive_id,entry.id,member.id,coalesce(entry.support_department_id,member.home_department_id),entry.shift_type_id,entry.leave_type_id,entry.overtime_type_id,
    archive_date.work_date,coalesce(member.employee_code,''),coalesce(member.full_name,''),coalesce(member.sort_order,0),
    coalesce(department.name,''),coalesce(department.sort_order,0),coalesce(shift.name,''),shift.start_time,shift.end_time,shift.color,shift.text_color,
    coalesce(leave_type.code,''),coalesce(leave_type.name,''),leave_type.color,coalesce(overtime_type.name,''),overtime_type.color,
    coalesce(entry.leave_all_day,true),entry.leave_start_time,entry.leave_end_time,entry.leave_reason,
    entry.overtime_start_time,entry.overtime_end_time,entry.overtime_reason,entry.note
  from public.set_employee member
  cross join lateral(
    select generated_date::date work_date
    from generate_series(p_start_date,p_end_date,interval '1 day') generated_date
  ) archive_date
  left join public.schedule_entries entry
    on entry.member_id=member.id and entry.work_date=archive_date.work_date and entry.group_id=p_group_id
  left join public.set_departments department on department.id=coalesce(entry.support_department_id,member.home_department_id)
  left join public.set_shift shift on shift.id=entry.shift_type_id
  left join public.set_leave leave_type on leave_type.id=entry.leave_type_id
  left join public.set_overtime overtime_type on overtime_type.id=entry.overtime_type_id
  where member.group_id=p_group_id
    and (
      (member.deleted_at is null and public.is_employee_employed_on(member.hire_date,member.leave_date,archive_date.work_date))
      or entry.id is not null
    );

  select count(*),count(distinct source_member_id)
  into v_entry_count,v_member_count
  from public.schedule_archive_entries
  where archive_id=v_archive_id;

  if p_expected is distinct from jsonb_build_object('entryCount',v_entry_count,'memberCount',v_member_count) then
    raise exception '封存筆數已變動，請重新確認';
  end if;
  update public.schedule_archives
  set entry_count=v_entry_count,member_count=v_member_count
  where id=v_archive_id;

  return jsonb_build_object('ok',true,'archiveId',v_archive_id,'entryCount',v_entry_count,'memberCount',v_member_count);
end;
$$;
revoke all on function public.archive_schedule_v1(uuid,date,date,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.archive_schedule_v1(uuid,date,date,jsonb) to authenticated, service_role;

create or replace function public.unarchive_schedule_v1(p_archive_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_catalog
as $$
declare
  v_archive public.schedule_archives%rowtype;
begin
  select * into v_archive
  from public.schedule_archives
  where id=p_archive_id
  for update;

  if not found then raise exception '找不到封存班表'; end if;
  if not public.has_group_permission(auth.uid(),v_archive.group_id,'schedule_manage') then
    raise exception '沒有解除封存權限' using errcode='42501';
  end if;
  if not exists(
    select 1 from public.schedule_groups
    where id=v_archive.group_id and deleted_at is null
  ) then
    raise exception '群組已刪除，無法解除封存';
  end if;

  delete from public.schedule_archives where id=p_archive_id;

  return jsonb_build_object(
    'ok',true,
    'groupId',v_archive.group_id,
    'startDate',v_archive.start_date,
    'endDate',v_archive.end_date
  );
end;
$$;

-- 僅由驗證登入身分的 Edge Function 呼叫。鎖定後再判斷審核狀態。
create or replace function public.write_attendance_days_v1(p_actor_id uuid, p_action text, p_rows jsonb, p_reason text default '')
returns jsonb language plpgsql security invoker set search_path = public, pg_catalog as $$
declare
  item jsonb;
  target public.set_employee%rowtype;
  prior public.attendance_days%rowtype;
  saved public.attendance_days%rowtype;
  day_date date;
  personal boolean := p_action in ('employee_note','employee_overtimeHours');
  result jsonb := '[]';
begin
  if not coalesce(public.is_effective_user(p_actor_id),false) or p_action is null
    or p_action not in ('employee_note','employee_overtimeHours','admin_edit','reviewed','returned')
    or jsonb_typeof(p_rows) is distinct from 'array' then raise exception '簽到操作無效'; end if;
  if p_action in ('reviewed','returned') then
    perform 1 from public.set_employee where id in (
      select user_id from jsonb_to_recordset(p_rows) as t(user_id uuid)
    ) order by id for share;
    if exists (
      select 1 from jsonb_to_recordset(p_rows) as t(user_id uuid,work_date date)
      left join public.set_employee e on e.id=t.user_id
      where e.id is null or e.deleted_at is not null or t.work_date is null
        or not public.has_group_permission(p_actor_id,e.group_id,'attendance_review')
    ) then raise exception '此角色不可審核該群組'; end if;
    if p_action='reviewed' then
      insert into public.attendance_days(user_id,work_date)
        select distinct user_id,work_date from jsonb_to_recordset(p_rows) as t(user_id uuid,work_date date)
        order by user_id,work_date on conflict(user_id,work_date) do nothing;
    end if;
    with locked as materialized (
      select d.* from public.attendance_days d
      where (d.user_id,d.work_date) in (
        select user_id,work_date from jsonb_to_recordset(p_rows) as t(user_id uuid,work_date date)
      ) and (d.reviewed_at is null)=(p_action='reviewed')
      order by d.user_id,d.work_date for update
    ), changed as (
      update public.attendance_days d set reviewed_at=case when p_action='reviewed' then now() end,
        reviewed_by=case when p_action='reviewed' then p_actor_id end
      from locked l where d.id=l.id returning d.*,to_jsonb(l) as previous
    ), audited as (
      insert into public.attendance_audit_logs(attendance_day_id,action,changed_by,before_data,after_data,reason)
      select id,p_action,p_actor_id,previous,to_jsonb(c)-'previous',coalesce(p_reason,'') from changed c
    )
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'user_id',user_id,'work_date',work_date,'reviewed_at',reviewed_at)),'[]')
      into result from changed;
    return result;
  end if;
  if jsonb_array_length(p_rows)<>1 then raise exception '簽到編輯僅限單筆'; end if;
  item := p_rows->0;
  day_date := (item->>'work_date')::date;
  select * into target from public.set_employee where id=(item->>'user_id')::uuid and deleted_at is null for share;
  if not found or day_date is null then raise exception '找不到人員或日期'; end if;
  if personal then
    if target.id<>p_actor_id or not public.is_employee_employed_on(target.hire_date,target.leave_date,day_date)
      then raise exception '只能修改任職期間的簽到資料'; end if;
  elsif not coalesce(public.has_group_permission(p_actor_id,target.group_id,'attendance_review'),false)
    or (p_action='admin_edit' and target.group_id is distinct from (item->>'group_id')::uuid)
    then raise exception '此角色不可審核該群組'; end if;

  if personal or item->>'updated_at' is null then
    insert into public.attendance_days(user_id,work_date) values(target.id,day_date)
    on conflict(user_id,work_date) do nothing;
    if p_action='admin_edit' and not found then raise exception '簽到紀錄已異動，請重新載入'; end if;
  end if;
  select * into prior from public.attendance_days where user_id=target.id and work_date=day_date for update;
  if not found or (p_action='admin_edit' and item->>'updated_at' is not null
    and prior.updated_at is distinct from (item->>'updated_at')::timestamptz) then
    raise exception '簽到紀錄已異動，請重新載入';
  end if;
  if personal and prior.reviewed_at is not null then raise exception '此日簽到紀錄已審，無法修改'; end if;
  if personal then
    update public.attendance_days set
      note=case when p_action='employee_note' then item->>'note' else note end,
      overtime_minutes=case when p_action='employee_overtimeHours' then (item->>'overtime_minutes')::int else overtime_minutes end
      where id=prior.id returning * into saved;
    if saved.overtime_minutes>0 and btrim(coalesce(saved.note,''))='' then raise exception '填寫加班時數時，備註為必填'; end if;
  else
    update public.attendance_days set clock_in_at=(item->>'clock_in_at')::timestamptz,
      clock_out_at=(item->>'clock_out_at')::timestamptz, clock_in_location=nullif(item->'clock_in_location','null'::jsonb),
      clock_out_location=nullif(item->'clock_out_location','null'::jsonb), regular_minutes=(item->>'regular_minutes')::int,
      overtime_minutes=(item->>'overtime_minutes')::int,note=item->>'note',reviewed_at=null,reviewed_by=null
      where id=prior.id returning * into saved;
  end if;
  insert into public.attendance_audit_logs(attendance_day_id,action,changed_by,before_data,after_data,reason)
  values(saved.id,p_action,p_actor_id,to_jsonb(prior),to_jsonb(saved),coalesce(p_reason,''));
  return jsonb_build_array(to_jsonb(saved));
end $$;
revoke all on function public.write_attendance_days_v1(uuid,text,jsonb,text) from public, anon, authenticated, service_role;
grant execute on function public.write_attendance_days_v1(uuid,text,jsonb,text) to service_role;

create or replace function public.delete_attendance_attachment_v1(p_actor_id uuid,p_id uuid)
returns void language plpgsql security invoker set search_path=public,pg_catalog as $$
declare
  attachment public.attendance_attachments%rowtype;
  owner_group uuid;
begin
  select * into attachment from public.attendance_attachments where id=p_id and status='ready' for update;
  if not found or not coalesce(public.is_effective_user(p_actor_id),false) then raise exception '找不到附件'; end if;
  select group_id into owner_group from public.set_employee where id=attachment.owner_id and deleted_at is null for share;
  if not coalesce(public.has_group_permission(p_actor_id,owner_group,'attendance_review'),false) then
    if attachment.owner_id<>p_actor_id then raise exception '沒有刪除權限'; end if;
    perform 1 from public.attendance_days where user_id=attachment.owner_id and work_date=attachment.work_date and reviewed_at is not null;
    if found then raise exception '此日簽到紀錄已審，無法修改'; end if;
  end if;
  update public.attendance_attachments set status='deleted',deleted_at=now(),deleted_by=p_actor_id where id=p_id;
  insert into public.attendance_attachment_cleanup_queue(storage_path) values(attachment.storage_path) on conflict do nothing;
end $$;
revoke all on function public.delete_attendance_attachment_v1(uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.delete_attendance_attachment_v1(uuid,uuid) to service_role;

create or replace function public.save_access_role_atomic_v1(p_actor_id uuid,p_role_id uuid,p_name text,p_name_vi text,
  p_common_permissions text[],p_sort_order int,p_rows jsonb)
returns jsonb language plpgsql security invoker set search_path=public,pg_catalog as $$
declare saved public.access_roles%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended('fyh:settings',0));
  if not coalesce(public.has_common_permission(p_actor_id,'settings'),false) then raise exception '沒有設定權限'; end if;
  insert into public.access_roles(id,code,name,name_vi,common_permissions,is_system,sort_order)
    values(p_role_id,'role-'||replace(p_role_id::text,'-',''),p_name,nullif(p_name_vi,''),p_common_permissions,false,coalesce(p_sort_order,1000000))
    on conflict(id) do update set name=excluded.name,name_vi=excluded.name_vi,common_permissions=excluded.common_permissions,
      sort_order=coalesce(p_sort_order,access_roles.sort_order),updated_at=now() returning * into saved;
  perform public.replace_access_role_group_permissions_v1(p_role_id,p_rows);
  if not exists(select 1 from public.set_employee e join public.access_roles r on e.access_role_id=r.id
    where e.deleted_at is null and 'settings'=any(r.common_permissions) and public.is_effective_user(e.id)) then
    raise exception '系統必須保留至少一個有效的權限管理帳號';
  end if;
  return to_jsonb(saved);
end $$;
revoke all on function public.save_access_role_atomic_v1(uuid,uuid,text,text,text[],int,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.save_access_role_atomic_v1(uuid,uuid,text,text,text[],int,jsonb) to service_role;

-- 既有共用商品保留為歷史來源。只在第一次建立各組設定時複製，日後刪除商品不會再補回。
alter table public.meal_products add column if not exists group_id uuid references public.schedule_groups(id);
alter table public.meal_products drop constraint if exists meal_products_name_key;
create unique index if not exists meal_products_group_name_idx on public.meal_products(group_id,name);
create unique index if not exists meal_products_template_name_idx on public.meal_products(name) where group_id is null;
with initialized as (
  insert into public.meal_settings(id,daily_cutoff_time,company_subsidy)
  select g.id::text,s.daily_cutoff_time,s.company_subsidy
  from public.schedule_groups g cross join public.meal_settings s where s.id='default' and g.deleted_at is null
  on conflict(id) do nothing returning id
)
insert into public.meal_products(group_id,name,name_vi,price,is_active,sort_order)
select i.id::uuid,p.name,p.name_vi,p.price,p.is_active,p.sort_order
from initialized i cross join public.meal_products p where p.group_id is null
on conflict(group_id,name) do nothing;

drop function if exists public.save_meal_admin_settings(jsonb,text,integer,uuid);
CREATE OR REPLACE FUNCTION public.save_meal_admin_settings(p_products jsonb, p_daily_cutoff_time text, p_company_subsidy integer, p_operator_user_id uuid, p_group_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  item jsonb;
  v_id uuid;
  v_name text;
  v_name_vi text;
  v_price numeric(10,2);
  v_active boolean;
  v_sort integer := 0;
begin
  perform 1 from public.schedule_groups where id=p_group_id and deleted_at is null for update;
  if not found or not public.has_group_permission(p_operator_user_id,p_group_id,'meal_admin') then
    raise exception '沒有訂餐管理權限' using errcode = '42501';
  end if;
  if p_company_subsidy is null or p_company_subsidy <= 0 then
    raise exception '公司補助只能輸入正整數';
  end if;
  if coalesce(p_daily_cutoff_time, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception '訂餐截止時間格式錯誤';
  end if;

  insert into public.meal_settings(id, daily_cutoff_time, company_subsidy, updated_by, updated_at)
  values (p_group_id::text, p_daily_cutoff_time::time, p_company_subsidy, p_operator_user_id, now())
  on conflict(id) do update
  set daily_cutoff_time = excluded.daily_cutoff_time,
      company_subsidy = excluded.company_subsidy,
      updated_by = excluded.updated_by,
      updated_at = now();

  if jsonb_typeof(coalesce(p_products, '[]'::jsonb)) <> 'array' then
    raise exception '訂餐品項格式錯誤';
  end if;

  for item in select value from jsonb_array_elements(coalesce(p_products, '[]'::jsonb)) loop
    begin
      v_id := nullif(btrim(item->>'id'), '')::uuid;
    exception when invalid_text_representation then
      raise exception '品項識別碼格式錯誤';
    end;
    if v_id is null then v_id := gen_random_uuid(); end if;
    v_name := btrim(coalesce(item->>'name', ''));
    if v_name = '' then raise exception '品項名稱不可空白'; end if;
    v_name_vi := nullif(btrim(coalesce(item->>'nameVi', item->>'name_vi', '')), '');
    v_price := coalesce((item->>'price')::numeric, 0);
    if v_price < 0 then raise exception '品項價格不可小於 0'; end if;
    v_active := coalesce((item->>'is_active')::boolean, (item->>'isActive')::boolean, true);
    v_sort := coalesce((item->>'sort_order')::integer, (item->>'sortOrder')::integer, v_sort);

    insert into public.meal_products(id, group_id, name, name_vi, price, is_active, sort_order, updated_at)
    values(v_id, p_group_id, v_name, v_name_vi, v_price, v_active, v_sort, now())
    on conflict(id) do update
    set name = excluded.name,
        name_vi = excluded.name_vi,
        price = excluded.price,
        is_active = excluded.is_active,
        sort_order = excluded.sort_order,
        updated_at = now()
    where meal_products.group_id=p_group_id;
    if not found then raise exception '品項不屬於指定群組'; end if;
    v_sort := v_sort + 1;
  end loop;

  return jsonb_build_object('ok', true, 'count', jsonb_array_length(coalesce(p_products, '[]'::jsonb)));
end
$function$
;
revoke all on function public.save_meal_admin_settings(jsonb,text,integer,uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.save_meal_admin_settings(jsonb,text,integer,uuid,uuid) to service_role;

drop function if exists public.delete_meal_product_v2(uuid,uuid);
CREATE OR REPLACE FUNCTION public.delete_meal_product_v2(p_product_id uuid, p_operator_user_id uuid, p_group_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_used boolean;
begin
 perform 1 from public.schedule_groups where id=p_group_id and deleted_at is null for update;
 if not found or not public.has_group_permission(p_operator_user_id,p_group_id,'meal_admin') then raise exception '沒有訂餐管理權限' using errcode='42501'; end if;
 if not exists(select 1 from public.meal_products where id=p_product_id and group_id=p_group_id) then return jsonb_build_object('ok',true,'deleted',false); end if;
 select exists(select 1 from public.meal_orders where product_id=p_product_id) into v_used;
 if v_used then update public.meal_products set is_active=false,updated_at=now() where id=p_product_id; return jsonb_build_object('ok',true,'deleted',true,'softDeleted',true); end if;
 delete from public.meal_products where id=p_product_id; return jsonb_build_object('ok',true,'deleted',true,'softDeleted',false);
end $function$
;
revoke all on function public.delete_meal_product_v2(uuid,uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.delete_meal_product_v2(uuid,uuid,uuid) to service_role;

CREATE OR REPLACE FUNCTION public.get_vietnamese_labels_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null or not public.is_effective_user(v_user_id) then
    raise exception '請先登入' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'nameVi', coalesce(g.name_vi, '')) order by g.sort_order, g.name)
      from public.schedule_groups g
      where g.deleted_at is null
        and public.role_applies_to_group(v_user_id, g.id)
    ), '[]'::jsonb),
    'departments', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'nameVi', coalesce(d.name_vi, '')) order by d.sort_order, d.name)
      from public.set_departments d
      where d.deleted_at is null
        and d.group_id is not null
        and public.role_applies_to_group(v_user_id, d.group_id)
    ), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'nameVi', coalesce(e.full_name_vi, '')) order by e.sort_order, e.full_name)
      from public.set_employee e
      where e.deleted_at is null
        and e.group_id is not null
        and public.role_applies_to_group(v_user_id, e.group_id)
    ), '[]'::jsonb),
    'shifts', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'nameVi', coalesce(s.name_vi, '')) order by s.sort_order, s.name)
      from public.set_shift s
      where s.deleted_at is null
        and s.group_id is not null
        and public.role_applies_to_group(v_user_id, s.group_id)
    ), '[]'::jsonb),
    'leaves', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'nameVi', coalesce(l.name_vi, '')) order by l.sort_order, l.name)
      from public.set_leave l
      where l.deleted_at is null
    ), '[]'::jsonb),
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'nameVi', coalesce(r.name_vi, '')) order by r.sort_order, r.name)
      from public.access_roles r
    ), '[]'::jsonb),
    'mealProducts', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nameVi', coalesce(p.name_vi, '')) order by p.sort_order, p.name)
      from public.meal_products p where p.group_id=(select group_id from public.set_employee where id=v_user_id)
        or public.has_group_permission(v_user_id,p.group_id,'meal_admin')
    ), '[]'::jsonb)
  );
end
$function$
;

CREATE OR REPLACE FUNCTION public.save_vietnamese_label_v1(p_entity text, p_id uuid, p_value text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid:=(select auth.uid());
  v_value text:=nullif(btrim(coalesce(p_value,'')),'');
  v_group_id uuid;
begin
  if v_user_id is null or not public.is_effective_user(v_user_id) then
    raise exception '請先登入' using errcode='42501';
  end if;
  if p_id is null then raise exception '缺少資料識別碼'; end if;

  case p_entity
    when 'group' then
      if not public.has_common_permission(v_user_id,'settings') then
        raise exception '沒有群組設定權限' using errcode='42501';
      end if;
      update public.schedule_groups set name_vi=v_value,updated_at=now()
      where id=p_id and deleted_at is null;

    when 'department' then
      select group_id into v_group_id from public.set_departments where id=p_id and deleted_at is null;
      if v_group_id is null or not public.has_group_permission(v_user_id,v_group_id,'department_settings') then
        raise exception '沒有單位設定權限' using errcode='42501';
      end if;
      update public.set_departments set name_vi=v_value,updated_at=now()
      where id=p_id and deleted_at is null;

    when 'member' then
      select group_id into v_group_id from public.set_employee where id=p_id and deleted_at is null;
      if v_group_id is null or not public.has_group_permission(v_user_id,v_group_id,'schedule_manage') then
        raise exception '沒有人員設定權限' using errcode='42501';
      end if;
      update public.set_employee set full_name_vi=v_value,updated_at=now()
      where id=p_id and deleted_at is null;

    when 'shift' then
      select group_id into v_group_id from public.set_shift where id=p_id and deleted_at is null;
      if v_group_id is null or not public.has_group_permission(v_user_id,v_group_id,'schedule_manage') then
        raise exception '沒有班表管理權限' using errcode='42501';
      end if;
      update public.set_shift set name_vi=v_value,updated_at=now()
      where id=p_id and deleted_at is null;

    when 'leave' then
      if not public.has_common_permission(v_user_id,'leave_settings') then
        raise exception '沒有假別設定權限' using errcode='42501';
      end if;
      update public.set_leave set name_vi=v_value,updated_at=now()
      where id=p_id and deleted_at is null;

    when 'role' then
      if not public.has_common_permission(v_user_id,'settings') then
        raise exception '沒有權限設定權限' using errcode='42501';
      end if;
      update public.access_roles set name_vi=v_value,updated_at=now()
      where id=p_id;

    when 'meal_product' then
      select group_id into v_group_id from public.meal_products where id=p_id;
      if not public.has_group_permission(v_user_id,v_group_id,'meal_admin') then
        raise exception '沒有訂餐管理權限' using errcode='42501';
      end if;
      update public.meal_products set name_vi=v_value,updated_at=now()
      where id=p_id;

    else
      raise exception '不支援的越文名稱類型';
  end case;

  if not found then raise exception '找不到要更新的資料'; end if;
end
$function$
;

create or replace function public.save_meal_order(p_user_id uuid,p_items jsonb,p_note text default '')
returns jsonb language plpgsql security invoker set search_path=public,pg_catalog as $$
declare
  employee public.set_employee%rowtype;
  grp public.schedule_groups%rowtype;
  attendance public.attendance_days%rowtype;
  prior public.meal_orders%rowtype;
  product public.meal_products%rowtype;
  order_day date := timezone('Asia/Taipei',now())::date;
  local_now timestamp;
  cutoff time;
  clock_department uuid;
  item record;
  keep_ids uuid[] := '{}';
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception '訂餐品項格式錯誤'; end if;
  -- 同一人同一天的新增、修改與取消共用交易鎖，即使第一張訂單尚不存在也能序列化。
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || order_day::text,0));
  select * into employee from public.set_employee where id=p_user_id for share;
  if not found or not public.is_effective_user(p_user_id) then raise exception '此帳號目前不在有效期間'; end if;
  select * into prior from public.meal_orders where user_id=p_user_id and order_date=order_day order by submitted_at,id limit 1;
  select * into grp from public.schedule_groups where id=coalesce(prior.group_id,employee.group_id) for share;
  select daily_cutoff_time into cutoff from public.meal_settings where id=grp.id::text;
  local_now := timezone('Asia/Taipei',clock_timestamp());
  if local_now::date<>order_day or date_trunc('minute',local_now)::time>coalesce(cutoff,'10:30'::time) then
    raise exception '今日訂餐已超過截止時間';
  end if;
  if jsonb_array_length(p_items)>0 then
    if grp.id is distinct from employee.group_id or grp.deleted_at is not null or grp.status is distinct from 'active'
      or grp.meal_enabled is not true then raise exception '此群組未開放訂餐'; end if;
    select * into attendance from public.attendance_days where user_id=p_user_id and work_date=order_day for share;
    clock_department := nullif(attendance.clock_in_location->>'departmentId','')::uuid;
    if attendance.clock_in_at is null or clock_department is null then raise exception '請先完成上班打卡後再訂餐'; end if;
  end if;
  prior.order_id := coalesce(prior.order_id,gen_random_uuid());
  for item in select * from jsonb_to_recordset(p_items) as t("productId" uuid,quantity int,note text) loop
    if item.quantity is null or item.quantity<0 or item."productId" is null or item."productId"=any(keep_ids)
      then raise exception '訂餐品項或數量錯誤'; end if;
    if item.quantity=0 then continue; end if;
    select * into product from public.meal_products where id=item."productId" and group_id=grp.id for share;
    if not found then raise exception '訂餐品項不存在'; end if;
    if not product.is_active and not exists(select 1 from public.meal_orders o where o.user_id=p_user_id
        and o.order_date=order_day and o.product_id=product.id and o.quantity>=item.quantity)
      then raise exception '停用品項只能減少或取消'; end if;
    keep_ids := array_append(keep_ids,product.id);
    insert into public.meal_orders(order_id,user_id,employee_code_snapshot,employee_name_snapshot,order_date,department_id,
      department_name_snapshot,attendance_department_id,product_id,product_name_snapshot,quantity,unit_price,note,submitted_at,
      group_id,group_name_snapshot)
    values(prior.order_id,p_user_id,coalesce(prior.employee_code_snapshot,employee.employee_code,''),
      coalesce(prior.employee_name_snapshot,employee.full_name,''),order_day,coalesce(prior.department_id,clock_department),
      coalesce(prior.department_name_snapshot,attendance.clock_in_location->>'name',''),coalesce(prior.attendance_department_id,clock_department),
      product.id,product.name,item.quantity,product.price,nullif(btrim(coalesce(item.note,p_note,'')),''),
      coalesce(prior.submitted_at,now()),grp.id,coalesce(prior.group_name_snapshot,grp.name))
    on conflict(user_id,order_date,product_id) do update set quantity=excluded.quantity,note=excluded.note,updated_at=now();
  end loop;
  delete from public.meal_orders where user_id=p_user_id and order_date=order_day and not (product_id=any(keep_ids));
  return jsonb_build_object('ok',true,'orderDate',order_day,'orderId',prior.order_id);
end $$;
revoke all on function public.save_meal_order(uuid,jsonb,text) from public, anon, authenticated, service_role;
grant execute on function public.save_meal_order(uuid,jsonb,text) to service_role;
