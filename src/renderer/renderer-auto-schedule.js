function buildAutoSchedulePreview(dates = getVisibleDates()) {
  const startDate = dates[0] || getTodayDateString();
  const regularLeave = getLeaveByCode("0036");
  const restLeave = getLeaveByCode("0047");
  const preview = {
    startDate,
    dates,
    slots: {},
    warnings: [],
    memberTargets: {}
  };
  const scheduleMap = deepClone(state.schedule || {});
  if (!regularLeave || !restLeave) {
    preview.warnings.push("找不到例假 0036 或休息日 0047，無法完整自動排班");
    return preview;
  }

  state.members.forEach((member) => {
    const activeDays = countMemberActiveDays(member, dates);
    if (!activeDays) {
      return;
    }
    dates.forEach((dateString) => {
      if (!isMemberActiveOnDateString(member, dateString)) {
        return;
      }
      if (toDateObject(dateString)?.getDay() === normalizeRestWeekday(member.fixedRestWeekday)) {
        if (hasAnyLeaveOnDate(scheduleMap, member.id, dateString)) {
          const slot = scheduleMap[getScheduleKeyForDateString(member.id, dateString)];
          if (slot?.leave !== regularLeave.id) preview.warnings.push(`${member.name} ${dateString} 已有假別，保留原假別及原因`);
          return;
        }
        const hadShift = hasAnyShiftOnDate(scheduleMap, member.id, dateString);
        const placed = markAutoLeave(scheduleMap, member, dateString, regularLeave, preview, hadShift ? "例假加班" : "固定例假");
        if (placed && hadShift) {
          preview.warnings.push(`${member.name} ${dateString} 已有班別，預排為例假加班`);
        }
      }
    });
  });

  state.members.forEach((member) => {
    const target = getMemberAutoRestTarget(member, scheduleMap, dates);
    if (!target.activeDays) {
      return;
    }
    preview.memberTargets[member.id] = target;
  });

  dates.forEach((dateString) => {
    findBestDailyShiftAssignments(scheduleMap, dateString, preview);
    placeDailySurplusRestDays(scheduleMap, dateString, dates, startDate, restLeave, preview);
  });

  state.members.forEach((member) => {
    const target = preview.memberTargets[member.id]?.restTarget ?? 0;
    let restCount = countMemberLeaveByPredicate(scheduleMap, member.id, dates, isRestLeaveId);
    while (restCount < target) {
      const weekCount = Math.max(1, Math.ceil(dates.length / 7));
      const weekIndexes = Array.from({ length: weekCount }, (_, index) => index);
      const targetWeek = weekIndexes.find((weekIndex) => !memberHasRestInWeek(scheduleMap, member.id, dates, weekIndex, startDate));
      const candidateDate = dates.find((dateString) => (
        getWeekBucketIndex(dateString, startDate) === targetWeek
        && isMemberActiveOnDateString(member, dateString)
        && !hasAnyLeaveOnDate(scheduleMap, member.id, dateString)
        && canAutoPlaceLeaveByScheduleConditions(scheduleMap, member.id, dateString)
      ));
      if (!candidateDate) {
        preview.warnings.push(`${member.name} 休息日不足 ${target - restCount} 天`);
        break;
      }
      const placed = markAutoLeave(scheduleMap, member, candidateDate, restLeave, preview, hasAnyShiftOnDate(scheduleMap, member.id, candidateDate) ? "休息日加班" : "補足休息日");
      if (!placed) {
        preview.warnings.push(`${member.name} 休息日不足 ${target - restCount} 天`);
        break;
      }
      if (hasAnyShiftOnDate(scheduleMap, member.id, candidateDate)) {
        preview.warnings.push(`${member.name} ${candidateDate} 預排為休息日加班`);
      }
      restCount += 1;
    }
  });

  Object.entries(scheduleMap).forEach(([key, slot]) => {
    const original = state.schedule[key] || null;
    if (JSON.stringify(original || null) !== JSON.stringify(slot || null)) {
      preview.slots[key] = slot;
    }
  });
  return preview;
}

function getMissingAutoScheduleLeaveLabels() {
  return [
    { code: "0036", name: "例假" },
    { code: "0047", name: "休息日" }
  ]
    .filter((leave) => !getLeaveByCode(leave.code))
    .map((leave) => `${leave.name} ${leave.code}`);
}

async function previewAutoSchedule() {
  if (!canEditSchedule()) { showInfoMessage("請先啟用班表編輯"); return; }
  if (!requireCurrentGroupUiPermission("schedule_manage", "自動排班")) {
    return;
  }
  const { startDate, endDate } = getVisibleDateRange();
  modalContext = { category: "auto-schedule-period" };
  openEntityListModal({
    title: "自動排班期間",
    modalClass: "modal modal-member-form",
    body: `
      <div class="form-grid">
        <div class="form-row">
          <label for="autoScheduleStartDate">開始日期</label>
          <input id="autoScheduleStartDate" type="date" value="${escapeHtml(startDate)}" lang="zh-TW">
        </div>
        <div class="form-row">
          <label for="autoScheduleEndDate">結束日期</label>
          <input id="autoScheduleEndDate" type="date" value="${escapeHtml(endDate)}" lang="zh-TW">
        </div>
      </div>
    `,
    footerButtons: '<button class="btn-primary" type="button" data-generate-auto-schedule="true">產生預覽</button>'
  });
}

async function generateAutoSchedulePreviewFromModal() {
  const startDate = document.getElementById("autoScheduleStartDate")?.value || "";
  const endDate = document.getElementById("autoScheduleEndDate")?.value || "";
  if (!startDate || !endDate || (!isValidDateRange(startDate, endDate) && startDate !== endDate)) {
    reportValidationError("請確認自動排班期間");
    return;
  }
  const dates = enumerateDateRange(startDate, endDate);
  if (!dates.length) {
    reportValidationError("請確認自動排班期間");
    return;
  }
  const missingLeaveLabels = getMissingAutoScheduleLeaveLabels();
  if (missingLeaveLabels.length) {
    reportValidationError(`自動排班需要先在假別設定新增：${missingLeaveLabels.join("、")}`);
    return;
  }
  const loadingState = state;
  const groupId = groupFeatureState.currentGroupId;
  try {
    await Promise.all([ensureVisibleScheduleLoaded({ startDate, endDate }), loadScheduleConditions(groupId, true)]);
    if (state !== loadingState || groupFeatureState.currentGroupId !== groupId) return;
  } catch (error) {
    reportValidationError(`讀取班表或排班條件失敗：${error.message || error}`);
    return;
  }
  closeModal();
  autoSchedulePreview = buildAutoSchedulePreview(dates);
  renderAll();
  const changeCount = Object.keys(autoSchedulePreview.slots || {}).length;
  const warningCount = autoSchedulePreview.warnings.length;
  showInfoMessage(`已產生自動排班預覽：${startDate} ～ ${endDate}，${changeCount} 格預排${warningCount ? `，${warningCount} 則提醒` : ""}`);
}

function positionSchedulePreviewActions() {
  const actions = document.getElementById("schedulePreviewActions");
  const toolbar = document.querySelector(".toolbar-floating-card");
  const card = document.getElementById("scheduleCard");
  if (!actions || actions.hidden || !toolbar || !card) return;
  actions.style.bottom = `${Math.max(10, Math.ceil(window.innerHeight - toolbar.getBoundingClientRect().top) + 8)}px`;
  actions.style.right = `${Math.max(0, document.documentElement.clientWidth - card.getBoundingClientRect().right)}px`;
}
function bindSchedulePreviewActions() {
  const toolbar = document.querySelector(".toolbar-floating-card");
  if (toolbar && window.ResizeObserver) new window.ResizeObserver(positionSchedulePreviewActions).observe(toolbar);
  window.addEventListener("resize", positionSchedulePreviewActions);
}
function syncSchedulePreviewActions() {
  const actions = document.getElementById("schedulePreviewActions");
  if (!actions) return;
  actions.hidden = appView !== "schedule" || !canEditSchedule() || !Object.keys(autoSchedulePreview?.slots || {}).length;
  positionSchedulePreviewActions();
}
async function applyAutoSchedulePreview() {
  if (!canEditSchedule()) return;
  if (isAutoFillSchedulePreview()) {
    await applyAutoFillSchedulePreview();
    return;
  }
  if (!requireCurrentGroupUiPermission("schedule_manage", "套用自動排班")) {
    return;
  }
  if (!autoSchedulePreview) {
    showInfoMessage("目前沒有自動排班預覽");
    return;
  }
  if (!await confirmAction("確定要套用目前綠色預排結果嗎？套用後會寫入班表。")) {
    return;
  }
  const changedCount = await applySchedulePreviewSlots(autoSchedulePreview.slots || {});
  if (!changedCount) {
    showInfoMessage("自動排班預覽沒有需要套用的變更");
    return;
  }
  showInfoMessage("已套用自動排班預覽");
}

function cancelAutoSchedulePreview() {
  if (isAutoFillSchedulePreview()) {
    cancelAutoFillSchedulePreview();
    return;
  }
  if (!autoSchedulePreview) {
    return;
  }
  autoSchedulePreview = null;
  renderAll();
  showInfoMessage("已取消自動排班預覽");
}
