const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const context = vm.createContext({})
vm.runInContext(fs.readFileSync('src/renderer/report/metrics.js','utf8'),context)
test('月報起點及跨年',()=>{
  assert.deepEqual([...context.reportMonths('2027-01')],['2027-01','2026-12','2026-11','2026-10'])
  assert.equal(context.reportMonths('2026-09').length,0)
})
test('依班次和人數各自加權，無分母不計算',()=>{
  const result=context.sum([{a:3,n:4,b:10,c:1,d:2},{a:1,n:1,b:2,c:0,d:0}])
  assert.equal(result.u,80)
  assert.equal(result.v,75)
  assert.equal(context.sum([]).v,null)
})
test('工時加總、未填、零基準及增加工時',()=>{
  const rows=[{hours:[12,6.5,null,null]},{hours:[8,3.5,0,3]}]
  const h=context.compareHours(rows,0)
  assert.equal(h.saved,10)
  assert.equal(h.rate,50)
  const p=context.compareHours(rows,2)
  assert.equal(p.rate,null)
  assert.equal(p.count,1)
  assert.equal(p.saved,-3)
  assert.equal(context.compareHours(rows.slice(0,1),2),null)
})

test('跨群組逐項累計異常，區分打卡來源並保留請假分鐘',()=>{
  const a={regular:480,overtime:30,leave:70,incomplete:0,gps:1,ip:1,unknown:0,inTotal:1,outTotal:1,inOk:0,outOk:0,distribution:{遲到:1,早退:1},issues:{遲到:1,早退:1}}
  const b={regular:0,overtime:0,leave:480,incomplete:0,gps:0,ip:0,unknown:1,inTotal:1,outTotal:0,inOk:0,outOk:0,distribution:{遲到:1},issues:{遲到:1}}
  const t=context.attendanceTotals([{stats:a},{stats:b}])
  assert.deepEqual([t.regular,t.overtime,t.leave,t.gps,t.ip,t.unknown],[480,30,550,1,1,1])
  assert.deepEqual([t.distribution.遲到,t.distribution.早退],[2,1])
  assert.equal(t.inTotal+t.outTotal,t.gps+t.ip+t.unknown)
  assert.deepEqual([t.issueCount,t.issues.遲到,t.issues.早退],[3,2,1])
})

test('請假分項跨群組按代碼累計，切回單一群組不重複加總',()=>{
  const row=leaveTypes=>({stats:{regular:0,overtime:0,leave:leaveTypes.reduce((n,t)=>n+t.minutes,0),incomplete:0,gps:0,ip:0,unknown:0,inTotal:1,outTotal:1,inOk:0,outOk:0,distribution:{},issues:{},leaveTypes}})
  const first=row([{code:'0010',name:'事',position:2,minutes:70}])
  const second=row([{code:'0017',name:'特',position:1,minutes:480},{code:'0010',name:'事',position:2,minutes:20}])
  const t=context.attendanceTotals([first,second])
  assert.deepEqual(Array.from(t.leaveTypes,v=>v.minutes),[480,90])
  assert.equal(t.leave,570)
  assert.equal(context.attendanceTotals([first]).leaveTypes[0].minutes,70)
  assert.equal(context.attendanceTotals([row([])]).leaveTypes.length,0)
})
