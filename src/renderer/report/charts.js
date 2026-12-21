const fmt=n=>n.toLocaleString('zh-TW',{maximumFractionDigits:2}),pct=n=>n==null?'—':n.toFixed(1)+'%',esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const orange='#bf5a24',green='#23786c'
const icons=['M15 21v-2a6 6 0 0 0-12 0v2M9 3a4 4 0 1 0 .01 0M16 4q6 3 0 7M18 14q4 1 4 7','M3 5h18v16H3zM3 10h18M7 3v4m10-4v4M7 14h2m4 0h3M7 17h2','M21 12a9 9 0 1 1-9-9q3 0 5 1M8 11l4 4 9-10']
function render(){
const {month,team,scope,summary,cards,ring,work,detail,foot}=Object.fromEntries([...view.querySelectorAll('[id]')].map(el=>[el.id,el]))
const m=month.value,t=team.value,list=k=>data.filter(r=>r.month===k&&(!t||r.group===t)),rows=list(m),s=sum(rows),{a,n,b,c,d,v}=s
scope.textContent=m+' · '+team.selectedOptions[0].text
summary.textContent=m+'-01 至 '+cutoff+' ｜ '+fmt(a)+' 人有打卡紀錄，'+fmt(b-c-d)+' 班打卡完整。'
cards.innerHTML=[['有打卡紀錄',fmt(a)+'<em>人</em>','共 '+fmt(n)+' 人有排班'],['排班班次',fmt(b)+'<em>班</em>',rows.length+' 個群組'],['打卡完整率',pct(v),fmt(c+d)+' 班打卡不完整']].map(([name,num,sub],i)=>'<article class="metric"><div class="row">'+name+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg></div><strong>'+num+'</strong><small>'+sub+'</small></article>').join('')
const totals=attendanceTotals(rows)
const punchRing=(title,total,ok)=>{
  const bad=total-ok
  const arc=total?'<circle cx="80" cy="80" r="66" fill="none" stroke="'+orange+'" stroke-width="14"/><circle cx="80" cy="80" r="66" fill="none" stroke="'+green+'" stroke-width="14" pathLength="100" stroke-dasharray="'+(100*ok/total)+' 100" transform="rotate(-90 80 80)"/>':''
  return '<div class="punch"><svg viewBox="0 0 160 160" role="img" aria-label="'+title+'打卡 '+fmt(total)+' 次"><circle cx="80" cy="80" r="66" fill="none" stroke="#eee9df" stroke-width="14"/>'+arc+
    '<text x="80" y="79" text-anchor="middle" font-size="28" font-weight="700" fill="#382b24">'+fmt(total)+'</text><text x="80" y="101" text-anchor="middle" font-size="14" fill="#786b60">'+title+'打卡（次）</text></svg>'+
    '<div class="row"><span class="legend"><i class="dot" style="--c:'+green+'"></i>正常</span><b>'+fmt(ok)+'</b></div>'+
    '<div class="row"><span class="legend"><i class="dot" style="--c:'+orange+'"></i>異常</span><b>'+fmt(bad)+'</b></div></div>'
}
ring.innerHTML=punchRing('上班',totals.inTotal,totals.inOk)+punchRing('下班',totals.outTotal,totals.outOk)
view.querySelector('#punchCount').textContent='共 '+fmt(totals.inTotal+totals.outTotal)+' 次'
view.querySelector('#punchIssues').innerHTML=Object.entries(totals.issues).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).map(([label,n])=>'<span>'+esc(label)+' '+fmt(n)+' 次</span>').join('')
const statLine=(title,value)=>'<div class="row"><span>'+esc(title)+'</span><b>'+fmt(value)+'</b></div>'
const fullNames=new Map([['特','特休'],['事','事假'],['病','病假'],['喪','喪假'],['公','公假'],['生理','生理假'],['國定','國定假日'],['颱風','颱風假'],['曠','曠職']])
const breakdown=totals.leaveTypes.map(item=>statLine(fullNames.get(item.name)??item.name,item.minutes/60)).join('')
view.querySelector('#durations').innerHTML=statLine('上班',totals.regular/60)+statLine('加班',totals.overtime/60)+statLine('請假合計',totals.leave/60)+
  (breakdown?'<div class="leave-detail">'+breakdown+'</div>':'')+
  (totals.incomplete?'<small>另有 '+fmt(totals.incomplete)+' 筆請假缺少起訖時間，未計入。</small>':'')
view.querySelector('#methods').innerHTML=statLine('GPS',totals.gps)+statLine('IP',totals.ip)+statLine('人工／未記錄',totals.unknown)
work.innerHTML=['排班','算薪','審核'].map((label,i)=>{
  const h=compareHours([rows[0].company],i*2)
  if(!h)return '<div class="effort"><b>'+label+'</b>　尚未填報</div>'
  const {before,after,saved,rate}=h
  const bars=[['導入前',before,'#cbb5a0'],['導入後',after,green]].map(([title,hours,color])=>
    '<span>'+title+'</span><div class="track"><div style="width:'+hours*100/Math.max(before,after,0.01)+'%;background:'+color+'"></div></div><b>'+fmt(hours)+'</b>').join('')
  const effect=saved===0?'工時持平':(saved>0?'節省 ':'增加 ')+fmt(Math.abs(saved))+' 小時'+(rate==null?'':'（'+pct(Math.abs(rate))+'）')
  return '<div class="effort"><div class="row"><b>'+label+'</b><strong>'+effect+'</strong></div><div class="hours">'+bars+'</div></div>'
}).join('')
detail.innerHTML=rows.map(r=>{let o=sum([r]);return '<tr><td>'+esc(r.name)+'</td><td>'+fmt(o.a)+' / '+fmt(o.n)+'</td><td>'+fmt(o.b)+'</td><td>'+pct(o.v)+'</td></tr>'}).join('')
foot.textContent='來源：福圓號班表與打卡 ｜ 統計至 '+cutoff+' ｜ 含補登，按目前人員歸屬統計。導入前後工時由管理員填報。'
}
