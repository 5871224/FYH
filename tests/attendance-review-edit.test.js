const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { stripTypeScriptTypes } = require("node:module");
const vm = require("node:vm");

const source = readFileSync("supabase/functions/attendance-review-groups/index.ts", "utf8");
const review = vm.createContext({
  validDate: value => value,
  hasGroupPermission: async () => true
});
vm.runInContext(stripTypeScriptTypes(source.replace(/^import .*$/gm, "").split("export default")[0]), review);

const original = {
  updated_at: "2026-12-20T10:00:00.123456+00:00",
  clock_in_at: "2026-12-20T01:01:39.123456+00:00",
  clock_out_at: "2026-12-20T10:02:47.345678+00:00",
  clock_in_location: { departmentId: "store" }
};
const form = {
  userId: "member", workDate: "2026-12-20", expectedUpdatedAt: original.updated_at,
  clockInTime: "09:01", clockOutTime: "18:02", regularHours: 8, note: "修改備註"
};
function save(existing, changes = {}, onWrite = row => row) {
  const db = {
    from(table) {
      return {
        select() { return this; }, eq() { return this; }, is() { return this; },
        async maybeSingle() {
          return { data: table === "set_employee" ? { group_id: "g" } : existing };
        }
      };
    },
    async rpc(name, params) { return { data: [onWrite(params.p_rows[0])] }; }
  };
  return review.reviewSave({ supabaseAdmin: db }, { ...form, ...changes }, { id: "reviewer" });
}

test("僅改備註保留上下班完整時間及地點，原版本送入資料庫", async () => {
  const { record } = await save(original);
  assert.equal(record.updated_at, original.updated_at);
  assert.equal(record.clock_in_at, original.clock_in_at);
  assert.equal(record.clock_out_at, original.clock_out_at);
  assert.equal(record.clock_in_location.departmentId, "store");
  assert.equal(record.note, form.note);
});

test("改動單側按台灣時間寫入，清空時同步清除地點", async () => {
  const { record } = await save(original, { clockOutTime: "18:03" });
  assert.equal(record.clock_in_at, original.clock_in_at);
  assert.equal(record.clock_out_at, "2026-12-20T10:03:00.000Z");
  const cleared = (await save(original, { clockInTime: "" })).record;
  assert.equal(cleared.clock_in_at, null);
  assert.equal(cleared.clock_in_location, null);
  assert.equal(cleared.clock_out_at, original.clock_out_at);
});

test("其他人修改、新增、刪除或舊頁面缺少版本，均不寫入", async () => {
  for (const [row, expectedUpdatedAt] of [
    [original, original.updated_at.replace("456", "455")], [original, null],
    [null, original.updated_at], [null, undefined], [original, undefined]
  ]) {
    await assert.rejects(save(row, { expectedUpdatedAt }, () => assert.fail("不應寫入")), /已異動/);
  }
  assert.equal((await save(null, { expectedUpdatedAt: null })).record.updated_at, null);
});

test("視窗開啟後清單更新仍送出舊版本，衝突時保留視窗和輸入", async () => {
  const row = { id: "day", user_id: form.userId, work_date: form.workDate, updatedAt: original.updated_at };
  const fields = { reviewSaveError: {}, reviewAttendanceNote: { value: form.note } };
  let modal, sent;
  const ui = vm.createContext({
    ensureAttendanceReviewState: () => ({ rows: [row] }),
    openEntityListModal: config => { modal = config; },
    document: { getElementById: id => fields[id] },
    escapeHtml: String,
    window: {
      fyhI18n: { translate: String },
      schedulerApi: { saveAttendanceReviewRecord: async data => { sent = data; throw Error("簽到紀錄已異動，請重新載入"); } }
    }
  });
  vm.runInContext(readFileSync("src/renderer/renderer-records-actions.js", "utf8"), ui);
  const token = form.userId + ":" + form.workDate;
  ui.openAttendanceReviewEditModal(token);
  row.updatedAt = "newer";
  const button = { dataset: { saveAttendanceReview: token, reviewVersion: modal.footerButtons.match(/data-review-version="([^"]*)"/)[1] } };
  await ui.saveAttendanceReviewEdit(button);
  assert.equal(sent.expectedUpdatedAt, original.updated_at);
  assert.equal(sent.note, form.note);
  assert.match(fields.reviewSaveError.textContent, /已異動/);
  assert.equal(fields.reviewAttendanceNote.value, form.note);
  assert.equal(button.disabled, false);
});
