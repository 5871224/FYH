const fmt=n=>n.toLocaleString('zh-TW',{maximumFractionDigits:2}),pct=n=>n==null?'—':n.toFixed(1)+'%',esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const orange='#bf5a24',green='#23786c',gold='#eba745'
const icons=['M15 21v-2a6 6 0 0 0-12 0v2M9 3a4 4 0 1 0 .01 0M16 4q6 3 0 7M18 14q4 1 4 7','M3 5h18v16H3zM3 10h18M7 3v4m10-4v4M7 14h2m4 0h3M7 17h2','M21 12a9 9 0 1 1-9-9q3 0 5 1M8 11l4 4 9-10','M12 3a9 9 0 1 0 .01 0M12 7v6l4 2']
function render(){
const {month,team,scope,summary,cards,trend,ring,work,detail,foot}=Object.fromEntries([...view.querySelectorAll('[id]')].map(el=>[el.id,el]))
const m=month.value,t=team.value,list=k=>data.filter(r=>r.month===k&&(!t||r.group===t)),rows=list(m),s=sum(rows),{a,n,b,c,d,u,v}=s
scope.textContent=m+' · '+team.selectedOptions[0].text
summary.textContent=m+'-01 至 '+cutoff+' ｜ '+fmt(a)+' 人有打卡紀錄，'+fmt(b-c-d)+' 班打卡完整。'
cards.innerHTML=[['有打卡紀錄',fmt(a)+'<em>人</em>','共 '+fmt(n)+' 人有排班'],['排班班次',fmt(b)+'<em>班</em>',rows.length+' 個群組'],['打卡完整率',pct(v),fmt(c+d)+' 班打卡不完整'],['打卡人數占比',pct(u),'有打卡紀錄／排班人數']].map(([name,num,sub],i)=>'<article class="metric"><div class="row">'+name+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg></div><strong>'+num+'</strong><small>'+sub+'</small></article>').join('')
let dates=reportMonths(m).slice(0,6).reverse(),series=dates.map(k=>sum(list(k)))
let low=Math.max(0,Math.min(80,Math.floor((Math.min(...series.map(o=>o.v??100))-2)/10)*10)),x=i=>dates.length===1?320:56+i*530/(dates.length-1),y=z=>26+(100-z)*150/(100-low)
let svg='<svg class="chart" viewBox="0 0 638 225" role="img" aria-label="打卡完整率趨勢" font-size="13" fill="#736457">'
for(let i=0;i<=4;i++){let z=low+i*(100-low)/4;svg+='<path d="M47 '+y(z)+'H618" stroke="#e8e1d7" stroke-dasharray="4 4"/><text x="41" y="'+(y(z)+5)+'" text-anchor="end">'+z+'%</text>'}
dates.forEach((k,i)=>svg+='<text x="'+x(i)+'" y="219" text-anchor="middle">'+k.slice(5)+' 月</text>')
let path='',dots=''
series.forEach((o,i)=>{
  if(o.v==null)return
  const X=x(i),Y=y(o.v)
  path+=(series[i-1]?.v!=null?'L':'M')+X+' '+Y
  dots+='<circle cx="'+X+'" cy="'+Y+'" r="5" stroke="white" stroke-width="2" fill="'+green+'"/><text text-anchor="middle" x="'+X+'" y="'+(Y-11)+'" fill="'+green+'" font-weight="600">'+pct(o.v)+'</text>'
})
svg+='<path d="'+path+'" fill="none" stroke="'+green+'" stroke-width="3" stroke-linejoin="round"/>'+dots
trend.innerHTML=svg+'</svg>'
const totals=attendanceTotals(rows)
const colors=[orange,green,gold,'#546794','#925083','#548fa2','#89582c','#749348','#bf6b83','#68605b']
const parts=Object.entries(totals.issues).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).map(([label,n],i)=>[label,n,colors[i]])
let offset=0
ring.innerHTML='<svg viewBox="0 0 180 180" role="img" aria-label="打卡異常項目分布"><circle cx="90" cy="90" r="73" fill="none" stroke="#eee9df" stroke-width="19"/>'+parts.map(([l,k,col])=>{let p=k*100/totals.issueCount;offset+=p;return '<circle cx="90" cy="90" r="73" fill="none" stroke="'+col+'" stroke-width="19" pathLength="100" stroke-dasharray="'+p+' 100" stroke-dashoffset="'+(p-offset)+'" transform="rotate(-90 90 90)"/>'}).join('')+'<text x="90" y="91" text-anchor="middle" font-size="30" font-weight="700" fill="#382b24">'+fmt(totals.issueCount)+'</text><text x="90" y="114" text-anchor="middle" font-size="14" fill="#786b60">異常次數</text></svg><div class="keys">'+parts.map(([l,k,col])=>'<div class="row"><span class="legend"><i class="dot" style="--c:'+col+'"></i>'+esc(l)+'</span><b>'+fmt(k)+'</b></div>').join('')+'</div>'
const statLine=(title,value)=>'<div class="row"><span>'+esc(title)+'</span><b>'+fmt(value)+'</b></div>'
const fullNames=new Map([['特','特休'],['事','事假'],['病','病假'],['喪','喪假'],['公','公假'],['生理','生理假'],['國定','國定假日'],['颱風','颱風假'],['曠','曠職']])
const breakdown=totals.leaveTypes.map(item=>statLine(fullNames.get(item.name)??item.name,item.minutes/60)).join('')
view.querySelector('#durations').innerHTML=statLine('上班',totals.regular/60)+statLine('加班',totals.overtime/60)+statLine('請假合計',totals.leave/60)+
  (breakdown?'<div class="leave-detail">'+breakdown+'</div>':'')+
  (totals.incomplete?'<small>另有 '+fmt(totals.incomplete)+' 筆請假缺少起訖時間，未計入。</small>':'')
view.querySelector('#methods').innerHTML=statLine('GPS',totals.gps)+statLine('IP',totals.ip)+statLine('人工／未記錄',totals.unknown)
view.querySelector('#issueCount').textContent=fmt(totals.issueCount)+' 次'
view.querySelector('#issues').innerHTML=parts.map(([k,n])=>statLine(k,n)).join('')||'<small>無異常</small>'
work.innerHTML=['排班','算薪','審核'].map((label,i)=>{
  const h=compareHours([rows[0].company],i*2)
  if(!h)return '<div class="effort"><b>'+label+'</b>　尚未填報</div>'
  const {before,after,saved,rate}=h
  const bars=[['導入前',before,'#cbb5a0'],['導入後',after,green]].map(([title,hours,color])=>
    '<span>'+title+'</span><div class="track"><div style="width:'+hours*100/Math.max(before,after,0.01)+'%;background:'+color+'"></div></div><b>'+fmt(hours)+'</b>').join('')
  const effect=saved===0?'工時持平':(saved>0?'節省 ':'增加 ')+fmt(Math.abs(saved))+' 小時'+(rate==null?'':'（'+pct(Math.abs(rate))+'）')
  return '<div class="effort"><div class="row"><b>'+label+'</b><strong>'+effect+'</strong></div><div class="hours">'+bars+'</div></div>'
}).join('')
detail.innerHTML=rows.map(r=>{let o=sum([r]);return '<tr><td>'+esc(r.name)+'</td><td>'+fmt(o.a)+' / '+fmt(o.n)+'</td><td>'+fmt(o.b)+'</td><td>'+pct(o.v)+'</td><td>'+fmt(o.c)+'</td><td>'+fmt(o.d)+'</td></tr>'}).join('')
foot.textContent='來源：福圓號班表與打卡 ｜ 統計至 '+cutoff+' ｜ 含補登，按目前人員歸屬統計。導入前後工時由管理員填報。'
}
