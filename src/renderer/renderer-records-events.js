/* 簽到簿篩選、分頁、員工填寫與批次審核事件。 */

const recordsReloadTimers = new Map();

function scheduleRecordsReload(key, callback) {
  const previous = recordsReloadTimers.get(key);
  if (previous) clearTimeout(previous);
  recordsReloadTimers.set(key, setTimeout(() => {
    recordsReloadTimers.delete(key);
    if (typeof callback === "function") void callback();
  }, 0));
}

function bindRecordsEvents() {
  bindAttachmentEvents();
  document.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    if (target.dataset.personalAttendanceField === undefined) return;
    setPersonalAttendanceDraft(
      target.dataset.personalAttendanceDate || "",
      target.dataset.personalAttendanceField || "",
      target.value
    );
  });

  document.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) return;

    if (target.dataset.personalAttendanceField !== undefined) {
      void savePersonalAttendanceInput(target);
      return;
    }
    if (target.dataset.personalRecordFilter !== undefined) {
      ensureRecordsState().personalFilters[target.dataset.personalRecordFilter] = target.value;
      recordsState.personalPage = 1;
      scheduleRecordsReload("personal", loadRecordsPage);
      return;
    }
    if (target.dataset.mealSettingsGroup !== undefined) {
      void loadMealAdminSettings(true, target.value);
      return;
    }
    if (target.dataset.mealReportFilter !== undefined) {
      recordsState.mealFilters[target.dataset.mealReportFilter] = target.value || "";
      recordsState.mealPage = 1;
      scheduleRecordsReload("meal", loadMealReport);
      return;
    }
    if (target.dataset.mealReportView !== undefined) {
      recordsState.mealReportView = target.value || "detail";
      renderAll();
      return;
    }
    if (target.dataset.attendanceReviewFilter !== undefined) {
      const review = ensureAttendanceReviewState();
      const field = target.dataset.attendanceReviewFilter;
      review.filters[field] = target.value || "";
      if (field === "groupId") review.filters.memberId = "";
      review.page = 1;
      scheduleRecordsReload("attendance-review", loadAttendanceReview);
      return;
    }
    if (target instanceof HTMLInputElement && target.dataset.attendanceReviewCheckAll !== undefined) {
      document.querySelectorAll("[data-attendance-review-check]").forEach((input) => { input.checked = target.checked; });
    }
  });

  document.addEventListener("click", (event) => {
    const openMenu = document.querySelector(".attendance-review-export-menu[open]");
    if (openMenu && !openMenu.contains(event.target)) openMenu.open = false;
    const target = event.target.closest("button");
    if (!target) return;
    const selectedExportMenu = target.closest(".attendance-review-export-menu");
    if (selectedExportMenu) selectedExportMenu.open = false;
    if (target.dataset.recordDateSort === "personal") {
      ensureRecordsState();
      recordsState.personalFilters.sortDirection = recordsState.personalFilters.sortDirection === "asc" ? "desc" : "asc";
      recordsState.personalPage = 1;
      void loadRecordsPage();
      return;
    }
    if (target.dataset.recordDateSort === "review") {
      const review = ensureAttendanceReviewState();
      review.filters.sortDirection = review.filters.sortDirection === "asc" ? "desc" : "asc";
      review.page = 1;
      void loadAttendanceReview();
      return;
    }
    if (target.dataset.personalRecordPage) {
      const page = Number(target.dataset.personalRecordPage || 1);
      if (page > 0) { recordsState.personalPage = page; void loadRecordsPage(); }
      return;
    }
    if (target.dataset.mealReportPage) {
      const page = Number(target.dataset.mealReportPage || 1);
      if (page > 0) { recordsState.mealPage = page; void loadMealReport(); }
      return;
    }
    if (target.dataset.attendanceReviewPage) {
      const review = ensureAttendanceReviewState();
      if (review.loading) return;
      const page = Number(target.dataset.attendanceReviewPage || 1);
      if (page > 0) { review.page = page; void loadAttendanceReview(); }
      return;
    }
    if (target.dataset.attendanceCommonNotes !== undefined) { openAttendanceCommonNotesModal(); return; }
    if (target.dataset.saveAttendanceCommonNotes !== undefined) { void saveAttendanceCommonNotes(); return; }
    if (target.dataset.exportSpecialAttendance !== undefined) { void exportSpecialAttendance(); return; }
    if (target.dataset.exportAttendanceReview !== undefined) { void exportAttendanceReview(); return; }
    if (target.dataset.exportAttendanceLedger !== undefined) { void exportAttendanceLedger(); return; }
    if (target.dataset.printAttendanceReview !== undefined) { void printAttendanceReview(target); return; }
    if (target.dataset.attendanceReviewBatch) { void batchReviewAttendance(target.dataset.attendanceReviewBatch); return; }
    if (target.dataset.cancelRecordMeal) { void cancelMealFromRecords(); }
  });
}
