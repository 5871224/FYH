const api=window.schedulerApi,view=document.getElementById('view'),message=document.getElementById('message'),actions=document.getElementById('actions')
let data=[],cutoff='',revision=0
function clearReport(){
  revision++
  data=[]
  document.getElementById('info').close()
  actions.replaceChildren()
  view.replaceChildren()
}
function login(note=''){
  clearReport()
  message.textContent=note
  view.innerHTML='<article id="gate"><h2>登入排班系統成效月報</h2><p class="muted">使用福圓號工號，限有簽到審核權限的群組。</p><form><label>工號<input required autocomplete="username"></label><label>密碼<input type="password" required autocomplete="current-password"></label><button class="primary">登入查看</button></form></article>'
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
function shiftMonth(m,i){
  return new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+i,1)).toISOString().slice(0,7)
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
    if(!allowed.length){message.textContent='目前帳號沒有啟用群組的簽到審核權限。';return}
    for(let i=0;i<6;i++){
      const key=shiftMonth(m,-i)
      const end=new Date(Date.parse(shiftMonth(key,1)+'-01')-86400000).toISOString().slice(0,10)
      const toDate=end>until?until:end
      const result=await api.getAttendanceReviewList({fromDate:key+'-01',toDate,status:'all',includeAllRows:true,page:1})
      if(ticket!==revision)return
      data.push(...aggregateMonth(key,allowed,result))
      if(!i){
        cutoff=toDate
        view.replaceChildren(document.getElementById('dashboard').content.cloneNode(true))
        const month=view.querySelector('#month'),team=view.querySelector('#team')
        month.replaceChildren(...Array.from({length:36},(_,j)=>{const k=shiftMonth(until.slice(0,7),-j);return new Option(k.replace('-',' 年 ')+' 月',k)}))
        month.value=m
        team.replaceChildren(new Option('全部授權群組',''),...allowed.map(g=>new Option(g.name,g.id)))
        team.value=allowed.some(g=>g.id===filter)?filter:''
        team.onchange=render
        month.onchange=()=>loadReport(month.value,team.value)
        actions.replaceChildren(...['指標說明','重新整理','列印 / 存成 PDF'].map((label,index)=>{
          const button=document.createElement('button')
          button.textContent=label
          button.onclick=[()=>document.getElementById('info').showModal(),()=>loadReport(month.value,team.value),()=>window.print()][index]
          return button
        }),document.getElementById("logout"))
      }
      render()
      message.textContent=i===5?'':'正在載入近六個月趨勢（'+(i+1)+' / 6）'
    }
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
