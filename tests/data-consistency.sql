-- 在隔離的測試庫套用增量更新後，以資料庫擁有者執行。測試資料一律回滾。
begin;
create function pg_temp.reject_test_audit() returns trigger language plpgsql as $$
begin
  if new.reason='reject_test_audit' then raise exception '測試稽核失敗'; end if;
  return new;
end $$;
create trigger reject_test_audit before insert on public.attendance_audit_logs for each row execute function pg_temp.reject_test_audit();
do $$
declare
  actor uuid := gen_random_uuid();
  team uuid := gen_random_uuid();
  other_team uuid := gen_random_uuid();
  role_id_test uuid := gen_random_uuid();
  department uuid := gen_random_uuid();
  leave_id uuid := gen_random_uuid();
  product uuid;
  today date := timezone('Asia/Taipei',now())::date;
  cell jsonb;
  target jsonb;
  counts jsonb;
  saved jsonb;
  failed boolean;
begin
  insert into public.schedule_groups(id,code,name,meal_enabled) values(team,'TEST1','測試甲',true),(other_team,'TEST2','測試乙',true);
  insert into public.access_roles(id,code,name,common_permissions) values(role_id_test,'testrole','測試角色','{settings,export}');
  insert into public.access_role_group_permissions(role_id,group_id,permissions)
    values(role_id_test,team,'{schedule_manage,schedule_view,meal_admin,attendance_review}');
  insert into public.set_departments(id,name,group_id) values(department,'測試單位',team);
  insert into public.set_employee(id,employee_code,full_name,home_department_id,group_id,access_role_id)
    values(actor,'TEST999','測試人員',department,team,role_id_test);
  perform set_config('request.jwt.claim.sub',actor::text,true);
  insert into public.set_leave(id,code,name) values(leave_id,'T999','測試假別');
  cell := jsonb_build_object('member_id',actor,'work_date',today,'leave_type_id',leave_id);
  perform public.save_schedule_entries_v3(jsonb_build_array(cell||jsonb_build_object('support_department_id',department,'note','保留')));
  perform public.save_schedule_entries_v3(jsonb_build_array(cell));
  assert exists(select 1 from public.schedule_entries where member_id=actor and group_id=team and note='保留' and support_department_id=department);
  assert exists(select 1 from public.get_schedule_entries_v3(today,today,0,1000) where member_id=actor);
  failed := false;
  begin
    update public.set_employee set group_id=other_team where id=actor;
  exception when raise_exception then failed := sqlerrm like '%未封存%'; end;
  assert failed;
  assert exists(select 1 from public.get_schedule_export_rows_v2(today,today,0,1000,team) where member_id=actor);
  assert not exists(select 1 from public.get_schedule_export_rows_v2(today,today,0,1000,other_team) where member_id=actor);
  perform public.update_employee_profile_v1(actor,actor,team,'{"full_name":"測試更新"}');
  assert exists(select 1 from public.set_employee where id=actor and full_name='測試更新');
  counts := public.preview_schedule_impact_v1(team,today,today);
  assert counts=jsonb_build_object('entryCount',1,'memberCount',1);
  saved := public.archive_schedule_v1(team,today,today,counts);
  failed := false;
  begin
    perform public.archive_schedule_v1(team,today,today,counts);
  exception when raise_exception then failed := sqlerrm like '%重疊%'; end;
  assert failed;
  assert exists(select 1 from public.schedule_archive_entries where source_member_id=actor and note='保留');
  perform public.unarchive_schedule_v1((saved->>'archiveId')::uuid);
  target := jsonb_build_object('user_id',actor,'work_date',today);
  failed := false;
  begin
    perform public.write_attendance_days_v1(actor,'employee_overtimeHours',jsonb_build_array(target||'{"overtime_minutes":30}'));
  exception when raise_exception then failed := sqlerrm like '%備註%'; end;
  assert failed and not exists(select 1 from public.attendance_days where user_id=actor);
  perform public.write_attendance_days_v1(actor,'employee_note',jsonb_build_array(target||'{"note":"測試"}'));
  perform public.write_attendance_days_v1(actor,'employee_overtimeHours',jsonb_build_array(target||'{"overtime_minutes":30}'));
  failed := false;
  begin
    perform public.write_attendance_days_v1(actor,'reviewed',jsonb_build_array(target),'reject_test_audit');
  exception when raise_exception then failed := sqlerrm='測試稽核失敗'; end;
  assert failed and not exists(select 1 from public.attendance_days where user_id=actor and reviewed_at is not null);
  saved := public.write_attendance_days_v1(actor,'reviewed',jsonb_build_array(target,target));
  assert jsonb_array_length(saved)=1;
  assert public.write_attendance_days_v1(actor,'reviewed',jsonb_build_array(target))='[]'::jsonb;
  failed := false;
  begin
    perform public.write_attendance_days_v1(actor,'employee_note',jsonb_build_array(target||'{"note":"覆寫"}'));
  exception when raise_exception then failed := sqlerrm like '%已審%'; end;
  assert failed and (select count(*) from public.attendance_audit_logs where changed_by=actor)=3;
  perform public.write_attendance_days_v1(actor,'returned',jsonb_build_array(target));
  assert exists(select 1 from public.attendance_days where user_id=actor and group_id=team and reviewed_at is null and note='測試');
  failed := false;
  begin
    perform public.save_access_role_atomic_v1(actor,role_id_test,'錯誤角色','','{settings}',1,'[{"groupId":null,"permissions":[]}]');
  exception when invalid_parameter_value then failed := true; end;
  assert failed and exists(select 1 from public.access_roles where id=role_id_test and name='測試角色');
  perform public.save_meal_admin_settings('[{"name":"測試商品","price":80}]','23:59',50,actor,team);
  select id into strict product from public.meal_products where group_id=team;
  failed := false;
  begin
    perform public.save_meal_admin_settings('[]','09:00',55,actor,other_team);
  exception when insufficient_privilege then failed := true; end;
  assert failed and not exists(select 1 from public.meal_settings where id=other_team::text);
  update public.attendance_days set clock_in_at=now(),clock_in_location=jsonb_build_object('departmentId',department) where user_id=actor;
  cell := jsonb_build_array(jsonb_build_object('productId',product,'quantity',1));
  saved := public.save_meal_order(actor,cell);
  assert public.save_meal_order(actor,cell)->>'orderId'=saved->>'orderId';
  assert (select count(*) from public.meal_orders where user_id=actor and group_id=team)=1;
  insert into public.attendance_attachments(owner_id,work_date,storage_path,original_name,mime_type,size_bytes,status)
    values(actor,today,'test-attachment','test.pdf','application/pdf',100,'ready');
  perform public.delete_attendance_attachment_v1(actor,(select id from public.attendance_attachments where owner_id=actor));
  assert exists(select 1 from public.attendance_attachments where owner_id=actor and status='deleted');
  assert exists(select 1 from public.attendance_attachment_cleanup_queue where storage_path='test-attachment');
  perform public.save_meal_order(actor,'[]');
  assert not exists(select 1 from public.meal_orders where user_id=actor);
  assert not has_function_privilege('authenticated','public.write_attendance_days_v1(uuid,text,jsonb,text)','EXECUTE');
  assert not has_function_privilege('authenticated','public.save_access_role_atomic_v1(uuid,uuid,text,text,text[],int,jsonb)','EXECUTE');
end $$;
rollback;
