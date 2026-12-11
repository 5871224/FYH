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
  assert.equal(vi("匯出班表"), "Xuất lịch");
  assert.equal(vi("匯出班表期間"), "Kỳ xuất lịch");
});

test("跨頁固定標籤與驗證訊息使用越文，繁中及資料名稱保留", () => {
  const vi = translator("vi-VN"), zh = translator("zh-TW");
  const labels = [
  "藍色",
  "深藍",
  "海軍藍",
  "鋼藍",
  "綠色",
  "墨綠",
  "青綠",
  "森林綠",
  "紅色",
  "深紅",
  "磚紅",
  "橘紅",
  "橙色",
  "土橘",
  "琥珀",
  "草綠",
  "紫色",
  "深紫",
  "莓紫",
  "灰紫",
  "粉紅",
  "薄荷",
  "石灰",
  "目前沒有符合範圍的班別",
  "可將人員拖曳到此單位",
  "目前沒有所屬人員",
  "雙擊修改人員",
  "休息1",
  "休息2",
  "目前還沒有資料",
  "休息1開始",
  "休息1結束",
  "休息2開始",
  "休息2結束",
  "拖曳人員到這裡",
  "目前還沒有單位",
  "打卡地點地址",
  "例如 25.033964",
  "例如 121.564468",
  "可用逗號或空白分隔多組 IP",
  "目前還沒有人員",
  "沒有符合篩選條件的人員",
  "讀取人員資料中…",
  "此功能",
  "開啟功能",
  "請輸入工號",
  "密碼",
  "請輸入密碼",
  "新密碼",
  "請輸入新密碼",
  "確認新密碼",
  "請再次輸入新密碼",
  "帳號選單",
  "訂餐頁分頁",
  "訂餐統計",
  "商品",
  "此品項備註",
  "儲存訂餐",
  "目前沒有可訂購的商品",
  "簽到簿分頁",
  "沒有訂餐資料",
  "訂餐日數",
  "金額",
  "自付額",
  "報表內容",
  "明細",
  "總數量",
  "總金額",
  "截止時間",
  "尚無商品",
  "編輯簽到紀錄",
  "上班地點",
  "下班地點",
  "本次異動原因",
  "選填，會保存於修改歷程",
  "每個備註請用換行分隔",
  "每行一個常用備註",
  "時間",
  "時數",
  "簽到審核列印預覽",
  "讀取中，請稍候...",
  "休假明細",
  "開始時間",
  "結束時間",
  "原因內容",
  "請輸入原因",
  "修改加班",
  "加班開始",
  "加班結束",
  "檢查範圍",
  "檢查結果",
  "檢查說明",
  "目前檢查畫面顯示的 8 週，每 7 天為一週。",
  "到職日或離職日落在該週時，每週例假／休息日檢查會略過，改檢查「未在職日＋例假＋休息日」是否至少 2 天。",
  "這版只檢查系統內已標記的「例假 0036」；空白未排班不自動視為例假。",
  "檢查完成",
  "目前依系統標記，顯示的 8 週未發現例假缺漏。",
  "人員管理",
  "啟用班表編輯",
  "編輯中，點擊切回檢視",
  "班表操作歷程",
  "加班設定",
  "班表檢視",
  "班表顯示範圍",
  "排班預覽操作",
  "沒有管理目前群組班表的權限",
  "至少選擇 2 位人員",
  "限額必須大於等於 1，且小於選取人數",
  "請先啟用班表編輯",
  "請確認自動補班期間",
  "自動補班預覽沒有需要套用的變更",
  "已取消自動補班預覽",
  "請確認自動排班期間",
  "目前沒有自動排班預覽",
  "自動排班預覽沒有需要套用的變更",
  "已套用自動排班預覽",
  "已取消自動排班預覽",
  "上班時間必須早於下班時間",
  "請選擇適用單位",
  "休息1開始時間必須早於結束時間",
  "休息2開始時間必須早於結束時間",
  "目前班表沒有可使用的群組",
  "開始日期必須早於結束日期",
  "緯度必須介於 -90 到 90",
  "經度必須介於 -180 到 180",
  "這個單位還有人員，請先將人員移轉到其他單位後再刪除。",
  "沒有權限開啟人員設定",
  "沒有權限刪除此帳號",
  "未輸入目前密碼，已取消刪除",
  "只有管理員可以重設管理員密碼",
  "沒有班表管理權限",
  "請填寫群組代碼與群組名稱",
  "角色排序儲存中...",
  "角色排序已儲存",
  "請填寫角色名稱",
  "封存日期範圍不正確",
  "沒有權限修改此帳號",
  "到職日必須早於離職日",
  "請填寫人員編號與姓名",
  "請選擇所屬群組",
  "請選擇所屬單位",
  "密碼至少需要 4 碼",
  "兩次輸入的密碼不一致",
  "密碼已修改",
  "請選擇正確的開始日期與結束日期",
  "列印結束日期不可超過班表公開日期",
  "簽到資料已更新，狀態已回到未審",
  "常用備註已儲存",
  "請先勾選簽到紀錄",
  "請確認特殊出勤匯出的開始日期及結束日期",
  "正在準備特殊出勤資料...",
  "所選期間沒有可匯出的特殊出勤班別",
  "簽到審核資料仍在載入中",
  "匯出簽到簿失敗：",
  "正在準備加班資料...",
  "所選期間沒有可匯出的加班資料",
  "今日訂餐已取消",
  "品項已刪除",
  "訂餐設定已儲存",
  "目前篩選條件沒有可列印資料",
  "開始時間必須早於結束時間",
  "請確認加班資料",
  "加班開始時間必須早於加班結束時間",
  "例休檢查模組尚未載入",
  "正在準備匯出資料...",
  "匯出失敗：不支援的設定類型",
  "匯入失敗：不支援的設定類型",
  "沒有匯出權限",
  "目前沒有可匯出的上班日資料",
  "請選擇開始日期與結束日期",
  "開始日期必須早於或等於結束日期",
  "目前沒有可匯出的訂餐資料"
];
  for (const label of labels) {
    assert.notEqual(vi(label), label, label);
    assert.doesNotMatch(vi(label), /[\u3400-\u9fff]/u, label);
    assert.equal(zh(label), label);
  }
  assert.equal(vi("人員 3"), "Nhân viên 3");
  assert.equal(vi("缺漏：2 筆"), "Thiếu: 2");
  assert.equal(vi("匯出班表失敗：未知錯誤"), "Xuất lịch thất bại: Lỗi không xác định");
  assert.equal(vi("未設定越文的門市甲"), "未設定越文的門市甲");
});
test("越文布局依語系調整", () => {
  const css = read("css/localization.css");
  assert.match(css, /html\[lang="vi"\] #coreActionsMenu/);
  assert.match(css, /html\[lang="vi"\] \.modal-header h3 \{[^}]*white-space: normal/);
  assert.match(css, /html\[lang="vi"\] \.core-actions-submenu \.ops-btn \{[^}]*white-space: normal/);
  assert.doesNotMatch(css, /!important/);
});
