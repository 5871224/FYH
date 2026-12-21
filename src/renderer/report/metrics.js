function shiftMonth(m,i){
  return new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+i,1)).toISOString().slice(0,7)
}
const firstMonth='2026-10'
function reportMonths(end){
  const months=[]
  for(let k=end;k>=firstMonth;k=shiftMonth(k,-1)) months.push(k)
  return months
}
function sum(rows){
  const total={a:0,n:0,b:0,c:0,d:0}
  for(const row of rows)for(const key of Object.keys(total))total[key]+=row[key]
  const {a,n,b,c,d}=total
  return {...total,u:n?100*a/n:null,v:b?100*(b-c-d)/b:null}
}
function compareHours(rows,offset){
  const pairs=rows.map(r=>r.hours.slice(offset,offset+2)).filter(pair=>pair.length===2&&pair.every(Number.isFinite))
  if(!pairs.length)return null
  const total=i=>pairs.reduce((s,p)=>s+Math.round(100*p[i]),0)
  const before=total(0),after=total(1)
  return {count:pairs.length,before:before/100,after:after/100,saved:(before-after)/100,rate:before?100*(before-after)/before:null}
}

function attendanceTotals(rows){
  const totals={regular:0,overtime:0,leave:0,incomplete:0,gps:0,ip:0,unknown:0,inTotal:0,outTotal:0,inOk:0,outOk:0}
  const issues={},distribution={正常:0},byCode=new Map()
  for(const {stats} of rows){
    for(const key of Object.keys(totals))totals[key]+=stats[key]
    for(const item of stats.leaveTypes??[]){
      const current=byCode.get(item.code)
      if(current)current.minutes+=item.minutes
      else byCode.set(item.code,{...item})
    }
    for(const [label,n] of Object.entries(stats.distribution))distribution[label]=(distribution[label]??0)+n
    for(const [name,count] of Object.entries(stats.issues))issues[name]=(issues[name]??0)+count
  }
  const leaveTypes=[...byCode.values()].sort((a,b)=>a.position-b.position||a.code.localeCompare(b.code))
  return {...totals,distribution,leaveTypes,issues,issueCount:Object.values(issues).reduce((a,b)=>a+b,0)}
}
