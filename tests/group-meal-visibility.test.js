const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = (name) => fs.readFileSync("src/renderer/" + name, "utf8");
test("首頁訂餐入口只在本人群組啟用訂餐時建立", () => {
  const render = read("renderer-main-pages.js").split("function renderMealPage(")[0];
  const card = {};
  const ctx = {document:{getElementById:()=>card},isLoggedIn:()=>true,getActorGroup:()=>null,hasAnyGroupPermission:()=>true,renderLanguageControl:()=>"",escapeHtml:String,getCurrentProfileName:()=>"員工"};
  vm.createContext(ctx);
  vm.runInContext(render,ctx);
  for (const [group,expected] of [[null,false],[{mealEnabled:false,status:"active"},false],[{mealEnabled:true,status:"inactive"},false],[{mealEnabled:true,status:"active"},true]]) {
    ctx.getActorGroup=()=>group;
    ctx.renderHomeDashboard();
    assert.equal(card.innerHTML.includes('data-home-action="meal"'),expected);
  }
});
test("群組列表直接切換訂餐並保留群組資料", async () => {
  const src = read("renderer-groups-permissions-archive.js");
  const extract = (start,end) => src.slice(src.indexOf(start),src.indexOf(end));
  const group = {id:"g",code:"STORE",name:"門市",mealEnabled:false,status:"active",sortOrder:0,unitNames:["新莊"]};
  const calls=[];
  const ctx={getAllGroups:()=>[group],escapeHtml:String,hasCommonPermission:()=>true,window:{schedulerApi:{saveScheduleGroup:async value=>calls.push(value)}},reloadGroupApplicationState:async()=>{},modalContext:{category:"group-settings"},openGroupSettings:()=>{}};
  vm.createContext(ctx);
  vm.runInContext(extract("function groupUnitNames(","function openSchedulePublicationModal(")+extract("async function setScheduleGroupMealEnabled(","async function toggleScheduleGroup("),ctx);
  const rows=ctx.renderGroupSettingsRows();
  assert.match(rows,/data-group-meal-enabled="g"/);
  assert.doesNotMatch(rows,/<input[^>]*disabled/);
  assert.match(rows,/<td class="group-actions-col"><div class="group-actions-cell">/);
  await ctx.setScheduleGroupMealEnabled("g",true);
  assert.equal(calls.length,1);
  assert.equal(calls[0].mealEnabled,true);
  assert.equal(calls[0].status,"active");
  assert.equal(calls[0].name,"門市");
  ctx.hasCommonPermission=()=>false;
  await ctx.setScheduleGroupMealEnabled("g",true);
  assert.equal(calls.length,1);
});
