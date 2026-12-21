const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const context = vm.createContext({})
vm.runInContext(fs.readFileSync('src/renderer/report/metrics.js','utf8'),context)
test('月報只計授權班次，去重人員並分開計算缺卡與審核',()=>{
  const base={groupId:'1',user_id:'a',work_date:'2026-01-02',schedule:{shift_type_id:'s'}}
  const rows=[base,{...base,work_date:'2026-01-03',clock_in_at:'08:00',reviewed:true},
    {...base,user_id:'b',clock_in_at:'08:00',clock_out_at:'17:00'},
    {...base,user_id:'c',schedule:null},{...base,groupId:'2'}]
  const result={ok:true,rows,total:rows.length}
  const data=context.aggregateMonth('2026-01',[{id:'1'}],result)
  const s=context.sum(data)
  assert.deepEqual([s.n,s.a,s.b,s.c,s.d,s.e,s.u,s.v],[2,2,3,1,1,2,100/3,100/3])
  assert.equal(context.sum([]).v,null)
  assert.throws(()=>context.aggregateMonth('2026-01',[],{...result,total:8}))
})
