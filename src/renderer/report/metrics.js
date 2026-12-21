function aggregateMonth(month,groups,result){
  if(!result?.ok || !Array.isArray(result.rows) || result.total!==result.rows.length)
    throw Error('簽到審核資料不完整，請重新查詢。')
  const stats=new Map(groups.map(({id,name})=>[id,{month,group:id,name,b:0,c:0,d:0,e:0,people:new Set(),clocked:new Set()}]))
  for(const row of result.rows){
    const s=stats.get(row.groupId)
    if(!s || !row.schedule?.shift_type_id)continue
    if(!row.user_id || !row.work_date.startsWith(month+'-'))throw Error('班表日期或人員資料異常。')
    s.people.add(row.user_id)
    s.b++
    if(!row.reviewed)s.e++
    if(row.clock_in_at || row.clock_out_at){
      s.clocked.add(row.user_id)
      if(!row.clock_in_at || !row.clock_out_at)s.c++
    }else s.d++
  }
  return [...stats.values()].map(({people,clocked,...s})=>({...s,n:people.size,a:clocked.size}))
}
function sum(rows){
  const total={a:0,n:0,b:0,c:0,d:0,e:0}
  for(const row of rows)for(const key of Object.keys(total))total[key]+=row[key]
  const {b,c,d,e}=total
  return {...total,u:b?100*(b-e)/b:null,v:b?100*(b-c-d)/b:null}
}
