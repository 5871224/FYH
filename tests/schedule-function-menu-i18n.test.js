const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = (file) => fs.readFileSync(path.join(__dirname, "../src/renderer", file), "utf8");
const source = read("renderer-i18n.js");
function translator(language) {
  const context = { window: {}, localStorage: { getItem: () => language }, console };
  vm.runInNewContext(source, context, { timeout: 2000 });
  return context.window.fyhI18n.translate;
}

test("班表功能選單與各匯出期間視窗標題皆有越文翻譯", () => {
  const menu = read("renderer-groups-permissions-archive.js").split("function getFunctionMenuSections()")[1].split("function hasFunctionMenuAccess()")[0];
  const exportDialog = read("renderer-export-actions.js").split("function openExportPeriodDialog(type)")[1].split("async function runPeriodExport")[0];
  const labels = [
    ...Array.from(menu.matchAll(/label: "([^"]+)"/g), (match) => match[1]),
    ...Array.from(exportDialog.matchAll(/(?:title|action): "([^"]+)"/g), (match) => match[1]),
    "自動排班期間", "自動補班期間", "開始日期", "結束日期", "預覽列印", "關閉"
  ];
  assert.ok(labels.includes("匯出班表"));
  assert.ok(labels.includes("匯出班表期間"));
  const vi = translator("vi-VN");
  const zh = translator("zh-TW");
  for (const label of labels) {
    assert.notEqual(vi(label), label, label);
    assert.doesNotMatch(vi(label), /[\u3400-\u9fff]/u, label);
    assert.equal(zh(label), label);
  }
  assert.equal(vi("匯出班表"), "Xuất lịch làm việc");
  assert.equal(vi("匯出班表期間"), "Khoảng thời gian xuất lịch làm việc");
});
