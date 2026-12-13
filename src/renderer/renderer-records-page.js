/* 簽到簿、訂餐統計及訂餐設定資料讀取控制。 */

function ensureRecordsState() {
  const today = getTodayDateString();
  recordsState.personalFilters = recordsState.personalFilters || {
    fromDate: addDaysToDateString(today, -49),
    toDate: today,
    sortDirection: "desc"
  };
  recordsState.personalFilters.sortDirection = recordsState.personalFilters.sortDirection === "asc" ? "asc" : "desc";
  recordsState.personalPage = Number(recordsState.personalPage || 1);
  recordsState.personalTotal = Number(recordsState.personalTotal || 0);
  recordsState.personalPageSize = Number(recordsState.personalPageSize || 50);
  recordsState.personalDrafts = recordsState.personalDrafts || {};
  recordsState.commonAttendanceNotes = Array.isArray(recordsState.commonAttendanceNotes) ? recordsState.commonAttendanceNotes : [];
  recordsState.mealPage = Number(recordsState.mealPage || 1);
  recordsState.mealReportView = recordsState.mealReportView || "detail";
  recordsState.attendanceReview = recordsState.attendanceReview || createRecordsState().attendanceReview;
  return recordsState;
}

function personalAttendanceDraftKey(workDate, field) {
  return `${workDate}|${field}`;
}

function setPersonalAttendanceDraft(workDate, field, value) {
  if (!workDate || !field) return;
  const current = ensureRecordsState();
  current.personalDrafts[personalAttendanceDraftKey(workDate, field)] = value;
}

function getPersonalAttendanceValue(record, field) {
  const current = ensureRecordsState();
  const key = personalAttendanceDraftKey(record?.date || "", field);
  return Object.prototype.hasOwnProperty.call(current.personalDrafts, key)
    ? current.personalDrafts[key]
    : record?.[field];
}

function clearPersonalAttendanceDraft(workDate, field, expectedValue) {
  const current = ensureRecordsState();
  const key = personalAttendanceDraftKey(workDate, field);
  if (!Object.prototype.hasOwnProperty.call(current.personalDrafts, key)) return;
  if (arguments.length >= 3 && current.personalDrafts[key] !== expectedValue) return;
  delete current.personalDrafts[key];
}

function captureRecordsScrollPosition() {
  return {
    windowX: window.scrollX,
    windowY: window.scrollY,
    tableWraps: Array.from(document.querySelectorAll("#recordsCard .records-table-wrap"))
      .filter((element) => element instanceof HTMLElement)
      .map((element, index) => ({
        index,
        top: element.scrollTop,
        left: element.scrollLeft
      }))
  };
}

function restoreRecordsScrollPosition(snapshot) {
  if (!snapshot) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.scrollTo(snapshot.windowX, snapshot.windowY);
    const tableWraps = Array.from(document.querySelectorAll("#recordsCard .records-table-wrap"))
      .filter((element) => element instanceof HTMLElement);
    snapshot.tableWraps.forEach((entry) => {
      const element = tableWraps[entry.index];
      if (!element) return;
      element.scrollTop = entry.top;
      element.scrollLeft = entry.left;
    });
  }));
}

function ensureAttendanceReviewState() {
  ensureRecordsState();
  const current = recordsState.attendanceReview || {};
  const filters = current.filters || {};
  recordsState.attendanceReview = {
    loading: Boolean(current.loading),
    loaded: Boolean(current.loaded),
    rows: current.rows || [],
    members: current.members || [],
    departments: current.departments || [],
    issueTypes: current.issueTypes || [],
    total: Number(current.total || 0),
    page: Number(current.page || 1),
    pageSize: Number(current.pageSize || 50),
    requestId: Number(current.requestId || 0),
    filters: {
      status: filters.status || "unreviewed",
      fromDate: filters.fromDate || addDaysToDateString(getTodayDateString(), -30),
      toDate: filters.toDate || getTodayDateString(),
      memberId: filters.memberId || "",
      issueType: filters.issueType || "",
      groupId: filters.groupId || "",
      sortDirection: filters.sortDirection === "asc" ? "asc" : "desc"
    },
    error: current.error || ""
  };
  return recordsState.attendanceReview;
}

async function loadRecordsPage(shouldRender = true) {
  if (!isLoggedIn()) return;
  ensureRecordsState();
  recordsState = { ...recordsState, loading: true, error: "" };
  if (shouldRender) renderAll();
  try {
    const result = await window.schedulerApi.getPersonalRecords({
      ...recordsState.personalFilters,
      page: recordsState.personalPage
    });
    // Personal attachment counts arrive in the same authenticated personal_list response.
    recordsState = {
      ...recordsState,
      loading: false,
      personal: result.records || [],
      commonAttendanceNotes: Array.isArray(result.commonNotes) ? result.commonNotes : recordsState.commonAttendanceNotes,
      personalTotal: Number(result.total || 0),
      personalPage: Number(result.page || 1),
      personalPageSize: Number(result.pageSize || 50),
      error: ""
    };
  } catch (error) {
    recordsState = { ...recordsState, loading: false, personal: [], error: error.message || "讀取簽到簿失敗" };
  }
  if (shouldRender) renderAll();
}

async function loadAttendanceReview(shouldRender = true) {
  if (!hasAnyGroupPermission("attendance_review")) return false;
  const review = ensureAttendanceReviewState();
  const requestId = Number(review.requestId || 0) + 1;
  const requestFilters = { ...review.filters };
  const requestPage = Math.max(1, Number(review.page || 1));
  recordsState = {
    ...recordsState,
    attendanceReview: { ...review, loading: true, error: "", requestId }
  };
  if (shouldRender) renderAll();
  try {
    const result = await window.schedulerApi.getAttendanceReviewList({
      ...requestFilters,
      page: requestPage
    });
    const current = ensureAttendanceReviewState();
    if (Number(current.requestId || 0) !== requestId) return false;
    recordsState = {
      ...recordsState,
      commonAttendanceNotes: Array.isArray(result.commonNotes) ? result.commonNotes : recordsState.commonAttendanceNotes,
      attendanceReview: {
        ...current,
        loading: false,
        loaded: true,
        rows: result.rows || [],
        members: result.members || [],
        departments: result.departments || [],
        issueTypes: result.issueTypes || [],
        total: Number(result.total || 0),
        page: Number(result.page || requestPage),
        pageSize: Number(result.pageSize || 50),
        error: ""
      }
    };
    // Attachment metadata is supplemental: don't block page changes on it.
    void refreshAttachmentCounts(result.rows || [], false).then((changed) => {
      if (changed && Number(ensureAttendanceReviewState().requestId || 0) === requestId) renderAll();
    });
  } catch (error) {
    const current = ensureAttendanceReviewState();
    if (Number(current.requestId || 0) !== requestId) return false;
    recordsState = {
      ...recordsState,
      attendanceReview: {
        ...current,
        loading: false,
        error: error.message || "讀取簽到審核失敗"
      }
    };
  }
  if (shouldRender) renderAll();
  return !recordsState.attendanceReview.error;
}

async function loadMealReport(shouldRender = true) {
  if (!hasAnyGroupPermission("meal_admin")) return;
  ensureRecordsState();
  recordsState = { ...recordsState, mealStats: { ...(recordsState.mealStats || {}), loading: true, error: "" } };
  if (shouldRender) renderAll();
  try {
    const result = await window.schedulerApi.getMealReport({
      ...recordsState.mealFilters,
      page: recordsState.mealPage
    });
    recordsState = { ...recordsState, mealStats: result, mealPage: Number(result.page || 1) };
  } catch (error) {
    recordsState = { ...recordsState, mealStats: { error: error.message || "讀取訂餐統計失敗" } };
  }
  if (shouldRender) renderAll();
}

async function loadMealAdminSettings(shouldRender = true, selectedId = recordsState.mealAdmin.groupId) {
  const groups = getAllGroups().filter((group) => hasGroupPermission(group.id, "meal_admin"));
  const groupId = groups.find((group) => group.id === selectedId)?.id || groups[0]?.id;
  if (!groupId) return;
  const pending = { loading: true, groupId, products: [], error: "" };
  recordsState.mealAdmin = pending;
  if (shouldRender) renderAll();
  try {
    const result = await window.schedulerApi.getMealAdminSettings(groupId);
    if (recordsState.mealAdmin !== pending) return;
    recordsState = {
      ...recordsState,
      mealAdmin: { groupId, loading: false, products: result.products || [], settings: result.settings || { daily_cutoff_time: "10:30" }, error: "" }
    };
  } catch (error) {
    if (recordsState.mealAdmin !== pending) return;
    recordsState = {
      ...recordsState,
      mealAdmin: { ...recordsState.mealAdmin, loading: false, error: error.message || "讀取訂餐設定失敗" }
    };
  }
  if (shouldRender) renderAll();
}
