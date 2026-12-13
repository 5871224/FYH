/* 班表期間切換與正式匯出操作。 */

const SCHEDULE_WEEK_SCROLL_DAYS = 7;

function getRenderedScheduleWeekDistance() {
  const rows = Array.from(document.querySelectorAll("#mainTable tbody tr"));
  for (const row of rows) {
    const dayCells = Array.from(row.querySelectorAll("td[data-date]"));
    if (dayCells.length > SCHEDULE_WEEK_SCROLL_DAYS) {
      const firstRect = dayCells[0].getBoundingClientRect();
      const nextWeekRect = dayCells[SCHEDULE_WEEK_SCROLL_DAYS].getBoundingClientRect();
      const measuredDistance = Math.abs(nextWeekRect.left - firstRect.left);
      if (measuredDistance > 1) {
        return measuredDistance;
      }
    }
    if (dayCells.length) {
      const measuredWidth = dayCells[0].getBoundingClientRect().width;
      if (measuredWidth > 1) {
        return measuredWidth * SCHEDULE_WEEK_SCROLL_DAYS;
      }
    }
  }

  const stickyDayCell = document.querySelector(".table-sticky-cell-day");
  const stickyDayWidth = stickyDayCell?.getBoundingClientRect?.().width || 0;
  if (stickyDayWidth > 1) {
    return stickyDayWidth * SCHEDULE_WEEK_SCROLL_DAYS;
  }

  const rootStyle = getComputedStyle(document.documentElement);
  const fallbackDayWidth = parseFloat(rootStyle.getPropertyValue("--day-col-width")) || 44;
  return fallbackDayWidth * SCHEDULE_WEEK_SCROLL_DAYS;
}

function getScheduleWeekScrollMetrics() {
  const tableWrap = document.getElementById("tableWrap");
  if (!tableWrap) {
    return null;
  }
  return {
    tableWrap,
    weekDistance: getRenderedScheduleWeekDistance(),
    scrollLeft: tableWrap.scrollLeft,
    maxScrollLeft: Math.max(0, tableWrap.scrollWidth - tableWrap.clientWidth)
  };
}

function canScrollScheduleByWeeks(weeks) {
  const direction = Math.sign(Number(weeks) || 0);
  const metrics = getScheduleWeekScrollMetrics();
  if (!direction || !metrics) {
    return false;
  }
  const epsilon = 1;
  return direction < 0
    ? metrics.scrollLeft > epsilon
    : metrics.scrollLeft < metrics.maxScrollLeft - epsilon;
}

function syncScheduleWeekNavigationButtons() {
  const controls = [
    ["prevWeekButton", -1],
    ["tablePrevWeekButton", -1],
    ["nextWeekButton", 1],
    ["tableNextWeekButton", 1]
  ];
  controls.forEach(([id, weeks]) => {
    const button = document.getElementById(id);
    if (button) {
      button.disabled = !canScrollScheduleByWeeks(weeks);
    }
  });
}

function scrollScheduleByWeeks(weeks) {
  const direction = Math.sign(Number(weeks) || 0);
  const metrics = getScheduleWeekScrollMetrics();
  if (!direction || !metrics) {
    return;
  }
  const distance = metrics.weekDistance * direction;
  const target = Math.min(metrics.maxScrollLeft, Math.max(0, metrics.scrollLeft + distance));
  if (Math.abs(target - metrics.scrollLeft) < 1) {
    syncScheduleWeekNavigationButtons();
    return;
  }
  metrics.tableWrap.scrollLeft = target;
  syncStickyHeaderScroll();
  syncScheduleWeekNavigationButtons();
}

let schedulePeriodNavigation = null;

async function changeSchedulePeriodWeeks(weeks) {
  if (Math.abs(Number(weeks) || 0) !== 8) {
    return;
  }
  const startDate = toDateObject(state.scheduleStartDate)
    ? state.scheduleStartDate
    : getEightWeekCycleStartForDate(getTodayDateString());
  const navigation = {
    state,
    startDate: schedulePeriodNavigation?.state === state ? schedulePeriodNavigation.startDate : startDate
  };
  schedulePeriodNavigation = navigation;
  state.scheduleStartDate = addDaysToDateString(startDate, weeks * 7);
  syncVisibleDatePartsFromStart();
  try {
    await ensureVisibleScheduleLoaded();
    if (state !== navigation.state || schedulePeriodNavigation !== navigation) return;
    renderAll();
    schedulePeriodNavigation = null;
    await forceSave();
  } catch (error) {
    if (state === navigation.state && schedulePeriodNavigation === navigation) {
      state.scheduleStartDate = navigation.startDate;
      syncVisibleDatePartsFromStart();
      renderAll();
      showInfoMessage(`讀取班表失敗：${error.message || "未知錯誤"}`);
    }
  } finally {
    if (schedulePeriodNavigation === navigation) schedulePeriodNavigation = null;
  }
}

let scheduleExcelExportRunning = false;

// 匯出名單使用使用者選取的日期區間，保留目前群組、單位篩選及班表排序。
function getScheduleExportGroupsForDates(dates) {
  const startDate = dates[0];
  const endDate = dates[dates.length - 1];
  const groupId = groupFeatureState.currentGroupId;
  const scope = state.tableDeptScopeFilter || "all";
  const members = getCurrentGroupExportMembers().filter((member) => (
    !member.deleted && doesDateRangeOverlapRange(member.hireDate, member.leaveDate, startDate, endDate)
  ));
  const groups = state.departments
    .filter((department) => (
      !department.deleted && isDepartmentVisibleInSchedule(department)
      && (!groupId || !department.groupId || department.groupId === groupId)
      && doesDateRangeOverlapRange(department.startDate, department.endDate, startDate, endDate)
    ))
    .map((department) => ({
      department,
      members: members.filter((member) => (
        getMemberHomeDeptId(member) === department.id
        && (scope === "all" || dates.some((dateString) => {
          if (!isMemberActiveOnDateString(member, dateString)) return false;
          const slot = getDisplayedSlot(member.id, dateString);
          const shift = getItem("shift", slot?.shift);
          return Boolean(shift && shiftAllowsDepartment(shift, scope));
        }))
      ))
    }));
  return scope === "all" ? groups : groups.filter(({ members }) => members.length);
}

async function exportCurrentScheduleWorkbook(startDate, endDate) {
  if (scheduleExcelExportRunning || !requireCommonUiPermission("export", "匯出班表")) return;
  const groupId = groupFeatureState.currentGroupId;
  if (!requireCurrentGroupUiPermission("schedule_view", "匯出班表")) return;
  const button = document.querySelector('[data-run-period-export="schedule"]');
  const originalLabel = button?.textContent || "匯出班表";
  scheduleExcelExportRunning = true;
  if (button) { button.disabled = true; button.textContent = "匯出中…"; }
  try {
    setSaveStatus("正在準備匯出資料...", true);
    const dates = enumerateDateRange(startDate, endDate);
    if (!dates.length) throw new Error("請選擇正確的開始日期與結束日期");
    await ensureVisibleScheduleLoaded({ startDate, endDate });
    if (groupId !== groupFeatureState.currentGroupId || !hasGroupPermission(groupId, "schedule_view")) {
      throw new Error("群組或權限已變更，請重新匯出");
    }
    const view = state.tableView === "shift" ? "shift" : "member";
    const groups = getScheduleExportGroupsForDates(dates).map(({ department, members }) => ({
      department: { ...department, name: getLocalizedName(department) },
      members: members.map((member) => ({ ...member, name: getLocalizedName(member) }))
    }));
    const schedule = {};
    const statsByMember = {};
    if (view === "member") {
      for (const { members } of groups) {
        for (const member of members) {
          const stats = { regular: 0, rest: 0, restWork: 0, unassigned: 0 };
          for (const dateString of dates) {
            if (!isMemberActiveOnDateString(member, dateString) || !isScheduleDatePublished(dateString, groupId)) continue;
            const slot = getDisplayedSlot(member.id, dateString);
            if (slot) schedule[getScheduleKeyForDateString(member.id, dateString)] = slot;
            const leaveCode = getItem("leave", slot?.leave)?.code;
            if (leaveCode === "0036") stats.regular += 1;
            if (leaveCode === "0047") {
              if (slot?.shift) stats.restWork += 1;
              else stats.rest += 1;
            }
            if (!slot?.shift && !slot?.leave) stats.unassigned += 1;
          }
          if (state.tableStatsVisible) statsByMember[member.id] = stats;
        }
      }
    }
    const shiftRows = view === "shift"
      ? getVisibleShiftRows().map((shift) => ({
        shift: { ...shift, name: getLocalizedName(shift) },
        days: dates.map((dateString) => {
          if (!isScheduleDatePublished(dateString, groupId)) {
            return { names: [], isOperating: false, isShortage: false };
          }
          const cell = getShiftViewCellState(shift, dateString);
          return {
            names: cell.members.map((member) => getLocalizedName(member)),
            isOperating: cell.isOperating,
            isShortage: cell.isShortage,
            isSurplus: false
          };
        })
      })) : [];
    const firstDate = parseExportDate(startDate);
    const workbook = await window.schedulerBrowserExporter.createScheduleWorkbook({
      year: firstDate.getFullYear(), month: firstDate.getMonth(), dates, view,
      tableStatsVisible: state.tableStatsVisible,
      groups, shiftRows, statsByMember,
      state: {
        shifts: state.shifts.map((item) => ({ ...item, name: getLocalizedName(item) })),
        leaves: state.leaves.map((item) => ({ ...item, name: getLocalizedName(item) })),
        overtime: state.overtime, schedule
      },
      holidayDates: dates.filter((dateString) => state.holidays.some((holiday) => holiday.date === dateString)),
      meetingDates: [],
      weekStart: getConfiguredWeekStart(),
      monthStartDay: getConfiguredMonthStartDay()
    });
    if (groupId !== groupFeatureState.currentGroupId) throw new Error("群組已變更，請重新匯出");
    const filename = "匯出班表_" + startDate.replaceAll("-", "") + "-" + endDate.replaceAll("-", "") + ".xlsx";
    await downloadScheduleWorkbook(workbook, filename);
    closeModal();
    setSaveStatus("");
  } catch (error) {
    const message = "匯出班表失敗：" + (error?.message || error);
    setSaveStatus(message);
    showInfoMessage(message);
  } finally {
    scheduleExcelExportRunning = false;
    if (button) { button.disabled = false; button.textContent = originalLabel; }
  }
}

function getSettingsExportPayload() {
  return {
    state,
    year: state.year,
    month: state.month
  };
}

async function exportDepartmentsFromSettings() {
  try {
    await window.schedulerApi.exportDepartments(getSettingsExportPayload());
  } catch (error) {
    setSaveStatus(`匯出失敗：${error.message || error}`);
  }
}

async function exportListSettings(category) {
  const methodByCategory = {
    shift: "exportShifts",
    leave: "exportLeaveSettings",
    overtime: "exportOvertimeSettings"
  };
  const method = methodByCategory[category];
  if (!method || typeof window.schedulerApi?.[method] !== "function") {
    setSaveStatus("匯出失敗：不支援的設定類型");
    return;
  }
  try {
    await window.schedulerApi[method](getSettingsExportPayload());
  } catch (error) {
    setSaveStatus(`匯出失敗：${error.message || error}`);
  }
}

function getImportTextColor(color, textColor, autoTextColor) {
  if (autoTextColor || !textColor) {
    return autoLeaveTextColor(color || "#888780");
  }
  return textColor;
}

function showSettingsImportSummary(label, imported, updated, skipped, failed, firstError = "") {
  const parts = [`新增 ${imported} 筆`, `更新 ${updated} 筆`];
  if (skipped) parts.push(`略過 ${skipped} 筆`);
  if (failed) parts.push(`失敗 ${failed} 筆`);
  const suffix = failed && firstError ? `\n第一筆錯誤：${firstError}` : "";
  showInfoMessage(`${label}匯入完成：${parts.join("，")}${suffix}`);
}

async function importDepartmentsFromSettings() {
  const returnTo = captureSettingsReturnContext({ category: "department-settings", view: departmentSettingsView });
  try {
    const result = await window.schedulerApi.importDepartments();
    if (result?.canceled) return;
    const rows = Array.isArray(result?.rows) ? result.rows : [];
    let imported = 0;
    let updated = 0;
    let skipped = 0;
    let failed = 0;
    let firstError = "";

    for (const row of rows) {
      const name = String(row?.name || "").trim();
      const startDate = row?.startDate || "";
      const endDate = row?.endDate || "";
      if (!name || (startDate && endDate && !isValidDateRange(startDate, endDate))) {
        skipped += 1;
        continue;
      }
      const existing = state.departments.find((item) => !item.deleted && String(item.name || "").trim() === name) || null;
      const groupId = existing?.groupId || groupFeatureState.currentGroupId || "";
      if (!groupId) {
        skipped += 1;
        continue;
      }
      const payload = {
        ...(existing || {}),
        id: existing?.id || uid("d"),
        name,
        groupId,
        startDate,
        endDate,
        hiddenFromSchedule: Boolean(row?.hiddenFromSchedule),
        deleted: false,
        address: existing?.address || "",
        latitude: existing?.latitude ?? "",
        longitude: existing?.longitude ?? "",
        publicIp: existing?.publicIp || "",
        attendanceEnabled: Boolean(existing?.attendanceEnabled)
      };
      const sortOrder = existing ? Math.max(0, state.departments.indexOf(existing)) : state.departments.length;
      try {
        await window.schedulerApi.saveDepartmentItem(payload, sortOrder);
        if (existing) {
          state.departments = state.departments.map((item) => item.id === existing.id ? payload : item);
          updated += 1;
        } else {
          state.departments.push(payload);
          imported += 1;
        }
      } catch (error) {
        failed += 1;
        if (!firstError) firstError = error.message || String(error);
      }
    }

    renderAll();
    await reopenSettingsModalPreservingScroll(returnTo);
    showSettingsImportSummary("單位", imported, updated, skipped, failed, firstError);
  } catch (error) {
    setSaveStatus(`匯入失敗：${error.message || error}`);
    showInfoMessage(`單位匯入失敗：${error.message || error}`);
  }
}

async function importShiftSettings() {
  const result = await window.schedulerApi.importShifts();
  if (result?.canceled) return null;
  const rows = Array.isArray(result?.rows) ? result.rows : [];
  const departmentMap = new Map(
    state.departments
      .filter((item) => !item.deleted)
      .map((item) => [String(item.name || "").trim(), item.id])
  );
  let imported = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  let firstError = "";

  for (const row of rows) {
    const name = String(row?.name || "").trim();
    const departmentName = String(row?.departmentName || "").trim();
    const applicableDeptId = departmentMap.get(departmentName) || "";
    const startTime = row?.startTime || "";
    const endTime = row?.endTime || "";
    if (!name || !applicableDeptId || !isValidTimeRange(startTime, endTime)) {
      skipped += 1;
      continue;
    }
    const existing = state.shifts.find((item) => !item.deleted && String(item.name || "").trim() === name) || null;
    const color = String(row?.color || existing?.color || COLORS[0].hex);
    const autoTextColor = Boolean(row?.autoTextColor);
    const payload = {
      ...(existing || {}),
      id: existing?.id || uid("s"),
      name,
      color,
      textColor: getImportTextColor(color, String(row?.textColor || existing?.textColor || ""), autoTextColor),
      autoTextColor,
      startTime,
      endTime,
      hiddenFromToolbar: Boolean(row?.hiddenFromToolbar),
      requiredStaffCount: Math.max(0, Number(row?.requiredStaffCount) || 0),
      applicableDeptId,
      positionRequirements: existing?.positionRequirements || [],
      groupId: existing?.groupId || groupFeatureState.currentGroupId || "",
      deleted: false
    };
    const sortOrder = existing ? Math.max(0, state.shifts.indexOf(existing)) : state.shifts.length;
    try {
      const saved = await window.schedulerApi.saveShiftItem(payload, sortOrder);
      const savedId = String(saved?.id || "").trim();
      const savedItem = savedId && savedId !== payload.id ? { ...payload, id: savedId } : payload;
      if (existing) {
        state.shifts = state.shifts.map((item) => item.id === existing.id ? savedItem : item);
        updated += 1;
      } else {
        state.shifts.push(savedItem);
        imported += 1;
      }
    } catch (error) {
      failed += 1;
      if (!firstError) firstError = error.message || String(error);
    }
  }
  return { imported, updated, skipped, failed, firstError };
}

async function importNamedCatalogSettings(category) {
  const method = category === "leave" ? "importLeaveSettings" : "importOvertimeSettings";
  const result = await window.schedulerApi[method]();
  if (result?.canceled) return null;
  const rows = Array.isArray(result?.result?.items) ? result.result.items : [];
  const list = getItemList(category);
  let imported = 0;
  let updated = 0;
  let skipped = 0;
  let failed = 0;
  let firstError = "";

  for (const row of rows) {
    const name = String(row?.name || "").trim();
    const code = category === "leave" ? String(row?.code || "").trim() : "";
    if (!name || (category === "leave" && (!code || !LEAVE_CATALOG.some((item) => item.code === code)))) {
      skipped += 1;
      continue;
    }
    if (category === "overtime") {
      if (!isValidTimeRange(row?.startTime || "", row?.endTime || "")) {
        skipped += 1;
        continue;
      }
      if (row?.useRest1 && !isValidTimeRange(row?.rest1StartTime || "", row?.rest1EndTime || "")) {
        skipped += 1;
        continue;
      }
      if (row?.useRest2 && !isValidTimeRange(row?.rest2StartTime || "", row?.rest2EndTime || "")) {
        skipped += 1;
        continue;
      }
    }
    const existing = list.find((item) => !item.deleted && (
      category === "leave"
        ? String(item.code || "").trim() === code
        : String(item.name || "").trim() === name
    )) || null;
    const defaultColor = category === "leave" ? "#888780" : "#D85A30";
    const color = String(row?.color || existing?.color || defaultColor);
    const autoTextColor = Boolean(row?.autoTextColor);
    const payload = category === "leave"
      ? {
        ...(existing || {}),
        id: existing?.id || uid("l"),
        code,
        name,
        requiresTime: Boolean(row?.requiresTime),
        requiresReason: Boolean(row?.requiresReason),
        color,
        textColor: getImportTextColor(color, String(row?.textColor || existing?.textColor || ""), autoTextColor),
        autoTextColor,
        hiddenFromToolbar: Boolean(row?.hiddenFromToolbar),
        deleted: false
      }
      : {
        ...(existing || {}),
        id: existing?.id || uid("o"),
        name,
        startTime: row?.startTime || "",
        endTime: row?.endTime || "",
        useRest1: Boolean(row?.useRest1),
        rest1StartTime: row?.useRest1 ? (row?.rest1StartTime || "") : "",
        rest1EndTime: row?.useRest1 ? (row?.rest1EndTime || "") : "",
        useRest2: Boolean(row?.useRest2),
        rest2StartTime: row?.useRest2 ? (row?.rest2StartTime || "") : "",
        rest2EndTime: row?.useRest2 ? (row?.rest2EndTime || "") : "",
        color,
        textColor: getImportTextColor(color, String(row?.textColor || existing?.textColor || ""), autoTextColor),
        autoTextColor,
        hiddenFromToolbar: Boolean(row?.hiddenFromToolbar),
        deleted: false
      };
    const sortOrder = existing ? Math.max(0, list.indexOf(existing)) : list.length;
    try {
      const saved = await window.schedulerApi.saveCatalogItem(category, payload, sortOrder);
      const savedId = String(saved?.id || "").trim();
      const savedItem = savedId && savedId !== payload.id ? { ...payload, id: savedId } : payload;
      if (existing) {
        const next = getItemList(category).map((item) => item.id === existing.id ? savedItem : item);
        if (category === "leave") state.leaves = next;
        else state.overtime = next;
        updated += 1;
      } else {
        if (category === "leave") state.leaves.push(savedItem);
        else state.overtime.push(savedItem);
        imported += 1;
      }
    } catch (error) {
      failed += 1;
      if (!firstError) firstError = error.message || String(error);
    }
  }
  return { imported, updated, skipped, failed, firstError };
}

async function importListSettings(category) {
  const labelByCategory = { shift: "班別", leave: "假別", overtime: "加班" };
  const label = labelByCategory[category];
  if (!label) {
    setSaveStatus("匯入失敗：不支援的設定類型");
    return;
  }
  const returnTo = captureSettingsReturnContext({ category: "list-settings", listCategory: category });
  try {
    const summary = category === "shift"
      ? await importShiftSettings()
      : await importNamedCatalogSettings(category);
    if (!summary) return;
    renderAll();
    await reopenSettingsModalPreservingScroll(returnTo);
    showSettingsImportSummary(label, summary.imported, summary.updated, summary.skipped, summary.failed, summary.firstError);
  } catch (error) {
    setSaveStatus(`匯入失敗：${error.message || error}`);
    showInfoMessage(`${label}匯入失敗：${error.message || error}`);
  }
}

function parseExportDate(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) || formatExportDate(date) !== value ? null : date;
}

function formatExportDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function addExportDays(date, days) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function exportPeriodStartForDate(date, startDay) {
  const createStart = (year, month) => new Date(year, month, Math.min(startDay, daysInMonth(year, month)));
  const currentStart = createStart(date.getFullYear(), date.getMonth());
  return date >= currentStart
    ? currentStart
    : createStart(date.getFullYear(), date.getMonth() - 1);
}

function getDefaultExportPeriod() {
  const visible = getVisibleDateRange();
  if (parseExportDate(visible?.startDate) && parseExportDate(visible?.endDate)) {
    return { startDate: visible.startDate, endDate: visible.endDate };
  }
  const today = parseExportDate(getTodayDateString()) || new Date();
  const rawStartDay = Number(getConfiguredMonthStartDay());
  const startDay = Number.isInteger(rawStartDay) && rawStartDay >= 1 && rawStartDay <= 31 ? rawStartDay : 1;
  const currentStart = exportPeriodStartForDate(today, startDay);
  const previousEnd = addExportDays(currentStart, -1);
  const previousStart = exportPeriodStartForDate(previousEnd, startDay);
  return {
    startDate: formatExportDate(previousStart),
    endDate: formatExportDate(previousEnd)
  };
}

function getCurrentGroupExportMembers() {
  const groupId = String(groupFeatureState?.currentGroupId || state?.currentGroupId || "");
  const hiddenDepartmentIds = new Set((state.departments || []).filter((department) => department.hiddenFromSchedule).map((department) => department.id));
  return (state.members || []).filter((member) => (!groupId || member.groupId === groupId) && !hiddenDepartmentIds.has(member.deptId));
}

function filterExportRowsToCurrentGroup(rows) {
  const memberIds = new Set(getCurrentGroupExportMembers().map((member) => String(member.id || "")).filter(Boolean));
  return (Array.isArray(rows) ? rows : []).filter((row) => memberIds.has(String(row?.member_id || row?.memberId || "")));
}

function isRestLeaveForWorkdayExport(leave) {
  const code = String(leave?.code || "").trim();
  const name = String(leave?.name || "").trim();
  return ["0036", "0047"].includes(code) || ["休息日", "休假", "例假"].includes(name);
}

async function buildWorkdayExportRows(startDate, endDate) {
  const members = getCurrentGroupExportMembers();
  const loaded = await window.schedulerApi.loadScheduleEntries({ startDate, endDate, members });
  const schedule = loaded?.schedule || {};
  const shifts = new Map((state.shifts || []).map((item) => [item.id, item]));
  const departments = new Map((state.departments || []).map((item) => [item.id, item]));
  const leaves = new Map((state.leaves || []).map((item) => [item.id, item]));
  const rows = [];
  const start = parseExportDate(startDate);
  const end = parseExportDate(endDate);

  for (const member of members) {
    for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
      const date = formatExportDate(cursor);
      const key = `${member.id}_${cursor.getFullYear()}_${cursor.getMonth()}_${cursor.getDate()}`;
      const slot = schedule[key];
      if (!slot?.shift) continue;
      const shift = shifts.get(slot.shift);
      if (!shift) continue;
      const department = departments.get(shift.applicableDeptId || member.deptId || "");
      const leave = slot.leave ? leaves.get(slot.leave) : null;
      rows.push({
        memberId: member.id,
        departmentId: department?.id || null,
        values: [department?.name || "", member.name || "", member.code || "", date.replaceAll("-", "")],
        date,
        departmentName: department?.name || "",
        memberName: member.name || "",
        highlight: Boolean(slot.leave && isRestLeaveForWorkdayExport(leave))
      });
    }
  }

  rows.sort((a, b) => a.date.localeCompare(b.date)
    || a.departmentName.localeCompare(b.departmentName, "zh-Hant")
    || a.memberName.localeCompare(b.memberName, "zh-Hant"));
  return rows;
}

async function buildWorkdayStatisticsRows(startDate, endDate) {
  const workdays = await buildWorkdayExportRows(startDate, endDate);
  const groupId = String(groupFeatureState.currentGroupId || state.currentGroupId || "");
  // 沿用單位設定排序，所有單位均顯示為獨立欄位。
  const departments = (state.departments || [])
    .filter((department) => !department.deleted && (!groupId || department.groupId === groupId));
  const departmentIds = new Set(departments.map((department) => department.id));
  const unassignedKey = "__workday_unassigned_department__";
  const hasUnassigned = workdays.some((row) => !departmentIds.has(row.departmentId));
  const unitColumns = departments.map((department) => ({ id: department.id, name: department.name || "" }));
  if (hasUnassigned) unitColumns.push({ id: unassignedKey, name: "未設定單位" });

  // 同一人同一天至多計 1 日，歸類至實際排班班別對應的單位。
  const daysByMember = new Map();
  for (const row of workdays) {
    if (!daysByMember.has(row.memberId)) daysByMember.set(row.memberId, new Map());
    const days = daysByMember.get(row.memberId);
    if (!days.has(row.date)) {
      days.set(row.date, departmentIds.has(row.departmentId) ? row.departmentId : unassignedKey);
    }
  }

  const headers = ["工號", "姓名", ...unitColumns.map((unit) => unit.name), "日數合計"];
  const rows = getCurrentGroupExportMembers()
    .filter((member) => !member.deleted && doesDateRangeOverlapRange(member.hireDate, member.leaveDate, startDate, endDate))
    .map((member) => {
      const counts = new Map();
      for (const unitId of daysByMember.get(member.id)?.values() || []) {
        counts.set(unitId, (counts.get(unitId) || 0) + 1);
      }
      const unitDays = unitColumns.map((unit) => counts.get(unit.id) || 0);
      return [member.code || "", member.name || "", ...unitDays, unitDays.reduce((sum, days) => sum + days, 0)];
    });
  return { headers, rows };
}

function buildHeadcountStatistics(year, month) {
  if (!Number.isInteger(year) || year < 1900 || year > 9999 || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("請選擇有效的年份與月份");
  }
  const day = Math.min(getConfiguredMonthStartDay(), daysInMonth(year, month - 1));
  const date = formatExportDate(new Date(year, month - 1, day));
  const groups = getAllGroups();
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  const groupOrder = new Map(groups.map((group, index) => [group.id, index]));
  const departments = new Map((groupFeatureState.catalog.departments || []).map((item) => [item.id, item]));
  // 使用初始化時取得的跨群組目錄，只統計實際具備班表查看權限的群組。
  const rows = (groupFeatureState.catalog.members || [])
    .filter((member) => !member.deleted
      && hasGroupPermission(member.groupId, "schedule_view")
      && !departments.get(member.deptId)?.hiddenFromSchedule
      && isMemberActiveOnDateString(member, date))
    .sort((a, b) => (groupOrder.get(a.groupId) ?? Infinity) - (groupOrder.get(b.groupId) ?? Infinity))
    .map((member) => [
      groupNames.get(member.groupId) || "",
      departments.get(member.deptId)?.name || "",
      member.name || "",
      member.code || "",
      member.hireDate || "",
      member.leaveDate || ""
    ]);
  return { date, rows };
}

function openHeadcountStatisticsDialog() {
  if (!requireCommonUiPermission("export", "統計人數") || !requireCurrentGroupUiPermission("schedule_view", "統計人數")) return;
  const today = parseExportDate(getTodayDateString());
  openEntityListModal({
    title: "統計人數",
    modalClass: "modal modal-member-form",
    description: "依每月起算日當天的到職日、離職日，統計所有可查看群組的在職人員。",
    body: `<div class="form-grid">
      <div class="form-row"><label for="headcountYear">年份</label><input id="headcountYear" type="number" min="1900" max="9999" step="1" value="${today.getFullYear()}"></div>
      <div class="form-row"><label for="headcountMonth">月份</label><select id="headcountMonth">${Array.from({ length: 12 }, (_, index) => `<option value="${index + 1}" ${index === today.getMonth() ? "selected" : ""}>${index + 1}</option>`).join("")}</select></div>
      <div class="form-row"><label>每月起算日</label><div class="readonly-pill">${getConfiguredMonthStartDay()}</div></div>
    </div>`,
    footerButtons: '<button class="btn-primary" type="button" data-run-headcount-statistics="true">統計人數</button>',
    hideFooterClose: true
  });
}

function runHeadcountStatistics() {
  if (!requireCommonUiPermission("export", "統計人數") || !requireCurrentGroupUiPermission("schedule_view", "統計人數")) return;
  try {
    const year = Number(document.getElementById("headcountYear")?.value);
    const month = Number(document.getElementById("headcountMonth")?.value);
    syncCurrentScopeIntoCatalog();
    const { date, rows } = buildHeadcountStatistics(year, month);
    showScheduleStatisticsResult("統計人數", `統計日期：${date}`, ["所屬群組", "所屬單位", "姓名", "工號", "到職日", "離職日"], rows,
      `統計人數_${date.replaceAll("-", "")}.xlsx`);
  } catch (error) {
    reportValidationError(error.message || String(error));
  }
}

function showScheduleStatisticsResult(title, period, headers, rows, fileName) {
  const groupId = groupFeatureState.currentGroupId;
  const description = `${period}；人員數：${rows.length}`;
  const tableWrapClass = title === "統計上班日"
    ? "records-table-wrap workday-statistics-table-wrap"
    : "records-table-wrap";
  openEntityListModal({
    title,
    description,
    body: `<div class="${tableWrapClass}"><table class="records-table"><thead><tr>${headers.map((header) => `<th scope="col">${escapeHtml(header)}</th>`).join("")}</tr></thead>
      <tbody>${rows.length ? rows.map((row) => `<tr>${row.map((value) => `<td>${escapeHtml(String(value))}</td>`).join("")}</tr>`).join("") : `<tr><td colspan="${headers.length}">目前沒有符合條件的人員</td></tr>`}</tbody></table></div>`,
    headerButtons: '<button id="exportScheduleStatisticsButton" class="btn-primary" type="button">匯出 Excel</button>'
  });
  document.getElementById("exportScheduleStatisticsButton").addEventListener("click", async (event) => {
    if (!requireCommonUiPermission("export", title) || !hasGroupPermission(groupId, "schedule_view")) return;
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const excel = await window.schedulerBrowserExporter.ensureExcelJS();
      const workbook = new excel.Workbook();
      const sheet = workbook.addWorksheet(title, { views: [{ state: "frozen", ySplit: 2, ...(title === "統計上班日" ? { xSplit: 2 } : {}) }] });
      sheet.addRow([description]);
      sheet.addRow(headers);
      rows.forEach((row) => sheet.addRow(row));
      sheet.getRow(2).font = { bold: true };
      sheet.columns = headers.map((_, index) => ({ width: index === 0 ? 24 : 18 }));
      const codeColumn = headers.indexOf("工號") + 1;
      if (codeColumn) sheet.getColumn(codeColumn).numFmt = "@";
      sheet.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: headers.length } };
      await downloadScheduleWorkbook(workbook, fileName);
    } catch (error) {
      showInfoMessage(`匯出失敗：${error.message || error}`);
    } finally {
      button.disabled = false;
    }
  });
}

async function runWorkdayExport(startDate, endDate) {
  if (!hasCommonPermission("export")) {
    showInfoMessage("沒有匯出權限");
    return;
  }
  // Canonical export RPC performs the server-side export permission check.
  await window.schedulerApi.loadScheduleExportRows(startDate, endDate);
  const rows = await buildWorkdayExportRows(startDate, endDate);
  if (!rows.length) {
    showInfoMessage("目前沒有可匯出的上班日資料");
    closeModal();
    setSaveStatus("");
    return;
  }

  const exporter = window.schedulerBrowserExporter;
  await exporter.ensureExcelJS();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("匯出上班日", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.addRow(["上班地點(單位)", "姓名", "工號", "日期(YYYYMMDD)"]);
  rows.forEach((item) => {
    const row = sheet.addRow(item.values);
    if (item.highlight) {
      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
      });
    }
  });
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" } };
  sheet.columns = [{ width: 20 }, { width: 16 }, { width: 16 }, { width: 18 }];
  sheet.getColumn(3).numFmt = "@";
  sheet.getColumn(4).numFmt = "@";
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 4 } };
  sheet.eachRow((row) => {
    row.eachCell((cell) => {
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: "FFD8D2C7" } },
        left: { style: "thin", color: { argb: "FFD8D2C7" } },
        bottom: { style: "thin", color: { argb: "FFD8D2C7" } },
        right: { style: "thin", color: { argb: "FFD8D2C7" } }
      };
    });
  });
  const fileName = `匯出上班日_${startDate.replaceAll("-", "")}-${endDate.replaceAll("-", "")}.xlsx`;
  await downloadScheduleWorkbook(workbook, fileName);
  closeModal();
  setSaveStatus("");
}

async function downloadScheduleWorkbook(workbook, fileName) {
  const blob = await window.schedulerBrowserExporter.workbookToBlob(workbook);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function openExportPeriodDialog(type) {
  if (!requireCommonUiPermission("export", "匯出")) return;
  const defaults = getDefaultExportPeriod();
  const labels = {
    schedule: { title: "匯出班表期間", action: "匯出班表" },
    workday: { title: "匯出上班日期間", action: "匯出上班日" },
    "workday-statistics": { title: "統計上班日", action: "統計上班日" },
    sap: { title: "匯出休例假期間", action: "匯出休例假" },
    leave: { title: "匯出請假期間", action: "匯出請假" },
    overtime: { title: "匯出加班期間", action: "匯出加班" }
  };
  const label = labels[type];
  if (!label) return;
  openDateRangeActionModal({
    title: label.title,
    startDate: defaults.startDate,
    endDate: defaults.endDate,
    startId: "exportPeriodStart",
    endId: "exportPeriodEnd",
    actionButton: `<button class="btn-primary" type="button" data-run-period-export="${type}">${label.action}</button>`
  });
}

async function runPeriodExport(type) {
  if (!requireCommonUiPermission("export", "匯出")) return;
  const startDate = document.getElementById("exportPeriodStart")?.value || "";
  const endDate = document.getElementById("exportPeriodEnd")?.value || "";
  const start = parseExportDate(startDate);
  const end = parseExportDate(endDate);
  if (!start || !end) {
    reportValidationError("請選擇開始日期與結束日期");
    return;
  }
  if (start > end) {
    reportValidationError("開始日期必須早於或等於結束日期");
    return;
  }
  if (type === "schedule") {
    await exportCurrentScheduleWorkbook(startDate, endDate);
    return;
  }
  if (type === "workday-statistics") {
    const groupId = groupFeatureState.currentGroupId;
    if (!requireCurrentGroupUiPermission("schedule_view", "統計上班日")) return;
    try {
      setSaveStatus("正在準備統計資料...", true);
      await window.schedulerApi.loadScheduleExportRows(startDate, endDate);
      const { headers, rows } = await buildWorkdayStatisticsRows(startDate, endDate);
      if (groupId !== groupFeatureState.currentGroupId) throw new Error("群組已變更，請重新統計");
      showScheduleStatisticsResult("統計上班日", `${startDate} ～ ${endDate}`, headers, rows,
        `統計上班日_${startDate.replaceAll("-", "")}-${endDate.replaceAll("-", "")}.xlsx`);
      setSaveStatus("");
    } catch (error) {
      setSaveStatus(`統計失敗：${error.message || error}`);
      showInfoMessage(`統計失敗：${error.message || error}`);
    }
    return;
  }
  if (type === "workday") {
    try {
      setSaveStatus("正在準備匯出資料...", true);
      await runWorkdayExport(startDate, endDate);
    } catch (error) {
      setSaveStatus(`匯出失敗：${error.message || error}`);
    }
    return;
  }
  const method = type === "sap" ? "exportSapCsv" : type === "leave" ? "exportLeave" : "exportOvertime";
  const emptyMessage = type === "sap"
    ? "目前沒有可匯出的休例假資料"
    : type === "leave"
      ? "目前沒有可匯出的請假資料"
      : "目前沒有可匯出的加班資料";
  try {
    setSaveStatus("正在準備匯出資料...", true);
    const groupId = groupFeatureState.currentGroupId;
    const rows = await window.schedulerApi.loadScheduleExportRows(startDate, endDate, groupId);
    if (groupId !== groupFeatureState.currentGroupId) throw new Error("群組已變更，請重新匯出");
    const exportRows = filterExportRowsToCurrentGroup(rows);
    const result = await window.schedulerApi[method]({
      state,
      startDate,
      endDate,
      exportRows
    });
    if (result?.empty) showInfoMessage(emptyMessage);
    closeModal();
    setSaveStatus("");
  } catch (error) {
    setSaveStatus(`匯出失敗：${error.message || error}`);
  }
}
