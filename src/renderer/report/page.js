const api=window.schedulerApi,view=document.getElementById('view'),message=document.getElementById('message'),actions=document.getElementById('actions')
let data=[],cutoff='',revision=0
function clearReport(){
  revision++
  const editor=document.getElementById("editor")
  editor.close()
  editor.replaceChildren()
  data=[]
  document.getElementById('info').close()
  actions.replaceChildren()
  view.replaceChildren()
}
function login(note=''){
  clearReport()
  message.textContent=note
  view.innerHTML='<article id="gate"><h2>登入排班系統成效月報</h2><p class="muted">使用福圓號工號，限有報表權限的群組。</p><form><label>工號<input required autocomplete="username"></label><label>密碼<input type="password" required autocomplete="current-password"></label><button class="primary">登入查看</button></form></article>'
  const form=view.querySelector('form'),ticket=revision
  form.onsubmit=async event=>{
    event.preventDefault()
    const [user,password,button]=form.elements
    button.disabled=true
    try{
      await api.signIn(user.value,password.value)
      if(ticket===revision)await loadReport()
    }catch{
      if(ticket===revision)message.textContent='登入失敗，請確認工號、密碼及網路連線。'
    }finally{password.value='';button.disabled=false}
  }
}
function yesterday(){
  return new Date(Math.floor((Date.now()+8*3600000)/86400000)*86400000-86400000).toISOString().slice(0,10)
}
async function loadReport(selected='',filter=''){
  clearReport()
  const ticket=revision,until=yesterday(),m=selected||until.slice(0,7)
  message.textContent='正在核對權限並讀取班表…'
  try{
    const {actor,groups}=await api.getGroupAccessBundle()
    if(ticket!==revision)return
    actions.innerHTML='<button id="logout">登出</button>'
    document.getElementById('logout').onclick=async()=>{clearReport();try{await api.signOut()}finally{login()}}
    const allowed=groups.filter(g=>g.status==='active'&&actor.groupPermissions?.[g.id]?.includes('attendance_review'))
    if(!allowed.length){message.textContent='目前帳號沒有啟用群組的報表權限。';return}
    const months=reportMonths(until.slice(0,7))
    if(!months.includes(m)){message.textContent='報表自 2026 年 10 月開始。';return}
    const results=await api.readReportMonths(m+'-01')
    if(ticket!==revision)return
    data=results.filter(row=>allowed.some(g=>g.id===row.group))
    const current=data.filter(r=>r.month===m)
    if(!current.length)throw Error('資料讀取失敗')
    const sharedReview={group:null,name:'全公司共用',month:m,hours:current[0].review,revision:current[0].reviewRevision}
    for(const row of current)row.sharedReview=sharedReview
    cutoff=m===months[0]?until:new Date(Date.parse(shiftMonth(m,1)+'-01')-86400000).toISOString().slice(0,10)
    view.replaceChildren(document.getElementById('dashboard').content.cloneNode(true))
    const month=view.querySelector('#month'),team=view.querySelector('#team')
    month.replaceChildren(...months.map(k=>new Option(k.replace('-',' 年 ')+' 月',k)))
    month.value=m
    team.replaceChildren(new Option('全部授權群組',''),...current.map(g=>new Option(g.name,g.group)))
    team.value=current.some(g=>g.group===filter)?filter:''
    team.onchange=render
    month.onchange=()=>loadReport(month.value,team.value)
    const controls=[
      ['指標說明',()=>document.getElementById('info').showModal()],
      ['重新整理',()=>loadReport(m,team.value)],
      ['列印 / 存成 PDF',()=>window.print()]
    ]
    if(actor.commonPermissions?.includes('settings')){
      controls.unshift(['填報工時',()=>editHours(current.filter(r=>!team.value||r.group===team.value),ticket)])
    }
    actions.replaceChildren(...controls.map(([label,handler])=>{
      const button=document.createElement('button')
      button.textContent=label
      if(label==='填報工時')button.className='primary'
      button.onclick=handler
      return button
    }),document.getElementById('logout'))
    render()
    message.textContent=''
  }catch(err){
    if(ticket!==revision)return
    clearReport()
    message.textContent='報告讀取失敗，請確認登入狀態、群組權限或網路後重試。'
    view.innerHTML='<button onclick="location.reload()">重新載入</button>'
  }
}
window.addEventListener('scheduler-session-expired',()=>login('登入已逾時，請重新登入。'))
window.addEventListener('pagehide',clearReport)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('scheduler.supabase.session.')&&!e.newValue)location.reload()})
api.initializeAuth().then(({profile})=>profile?loadReport():login()).catch(()=>login('請重新登入。'))

function editHours(rows,ticket){
  rows=[...rows,rows[0].sharedReview]
  const dialog=document.getElementById('editor')
  dialog.innerHTML='<div class="row"><h2>'+rows[0].month+'　填報工時</h2><button type="button" aria-label="關閉">✕</button></div>'+
    '<p>每月工時以 0.5 小時為單位，未統計時兩欄留空。審核工時由所有群組共用。</p>'
  dialog.querySelector('button').onclick=()=>dialog.close()
  const form=document.createElement('form')
  form.innerHTML=rows.map(r=>'<fieldset><legend>'+esc(r.name)+'</legend>'+
    (r.group===null?['審核']:['排班','算薪']).map((task,i)=>'<div class="pair"><b>'+task+'</b>'+['導入前','導入後'].map((title,j)=>
      '<label>'+title+'<input type="number" inputmode="decimal" min="0" max="999999.5" step="0.5" value="'+(r.hours[2*i+j]??'')+'"></label>').join('')+'</div>').join('')+'</fieldset>').join('')+
    '<p role="alert"></p><button class="primary">儲存</button>'
  dialog.append(form)
  const save=form.querySelector('button'),note=form.querySelector('p')
  form.onsubmit=async event=>{
    event.preventDefault()
    const updates=rows.map((r,i)=>({r,hours:[...form.querySelectorAll('fieldset')[i].querySelectorAll('input')].map(el=>el.value===''?null:el.valueAsNumber)}))
    if(updates.some(({hours:h})=>h.some((v,i)=>i%2===0&&(v==null)!==(h[i+1]==null)))){
      note.textContent='請成對填寫導入前與導入後工時。';return
    }
    save.disabled=true
    note.textContent='儲存中…'
    try{
      for(const {r,hours} of updates){
        if(ticket!==revision)return
        if(hours.every((v,i)=>v===r.hours[i]))continue
        const next=await api.saveReportWorkHours(r.group,r.month+'-01',hours,r.revision)
        if(ticket!==revision)return
        if(!Number.isInteger(next))throw Error()
        r.hours=hours
        r.revision=next
        render()
      }
      if(dialog.contains(form))dialog.close()
    }catch{
      note.textContent='部分工時未儲存，請確認權限及連線，重新整理後核對各群組。'
    }finally{save.disabled=false}
  }
  dialog.showModal()
}
