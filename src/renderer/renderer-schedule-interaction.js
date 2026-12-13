/* 班表儲存格選取、複製貼上、儲存與復原
 * 由 renderer.js 第三階段拆分；維持既有全域 bundle 執行方式。
 */

function getSlot(memberId, day) {
  const key = getScheduleKeyForDateString(memberId, normalizeScheduleDateInput(day));
  return key ? state.schedule[key] || null : null;
}

function getPreviewSlotByKey(key) {
  return autoSchedulePreview?.slots?.[key] || null;
}

function getDisplayedSlot(memberId, day) {
  const dateString = normalizeScheduleDateInput(day);
  const key = getScheduleKeyForDateString(memberId, dateString);
  return key ? (getPreviewSlotByKey(key) || state.schedule[key] || null) : null;
}

function getScheduleCellFromEvent(event) {
  const target = event.target;
  const cell = target instanceof Element ? target.closest("#mainTable .cell") : null;
  if (!(cell instanceof HTMLElement)) {
    return null;
  }
  if (!canEditSchedule() || state.tableView !== "member" || state.selected.type || cell.dataset.readonly) {
    return null;
  }
  if (!cell.dataset.memberId || !cell.dataset.date) {
    return null;
  }
  return cell;
}

function getScheduleCellPoint(cell) {
  return {
    row: Number(cell.dataset.rowIndex),
    col: Number(cell.dataset.colIndex),
    memberId: cell.dataset.memberId || "",
    date: cell.dataset.date || ""
  };
}

function getSchedulePointByRowCol(row, col) {
  const cell = document.querySelector(`#mainTable .cell[data-row-index="${row}"][data-col-index="${col}"]`);
  return cell instanceof HTMLElement ? getScheduleCellPoint(cell) : null;
}

function getScheduleGridMaxRow() {
  return Array.from(document.querySelectorAll("#mainTable .cell[data-row-index]"))
    .reduce((max, cell) => Math.max(max, Number(cell.dataset.rowIndex)), -1);
}

function getScheduleGridMaxCol() {
  return Array.from(document.querySelectorAll("#mainTable .cell[data-col-index]"))
    .reduce((max, cell) => Math.max(max, Number(cell.dataset.colIndex)), -1);
}

function isValidScheduleCellPoint(point) {
  return point
    && Number.isInteger(point.row)
    && Number.isInteger(point.col)
    && point.memberId
    && toDateObject(point.date);
}

function getScheduleSelectionBounds() {
  if (!scheduleRangeSelection || !isValidScheduleCellPoint(scheduleRangeSelection.anchor) || !isValidScheduleCellPoint(scheduleRangeSelection.focus)) {
    return null;
  }
  return {
    rowMin: Math.min(scheduleRangeSelection.anchor.row, scheduleRangeSelection.focus.row),
    rowMax: Math.max(scheduleRangeSelection.anchor.row, scheduleRangeSelection.focus.row),
    colMin: Math.min(scheduleRangeSelection.anchor.col, scheduleRangeSelection.focus.col),
    colMax: Math.max(scheduleRangeSelection.anchor.col, scheduleRangeSelection.focus.col)
  };
}

function clearScheduleRangeSelection() {
  scheduleRangeSelection = null;
  document.querySelectorAll("#mainTable .cell.range-selected").forEach((cell) => {
    cell.classList.remove("range-selected", "range-anchor");
  });
}

function selectScheduleColumn(col, extend = false) {
  const maxRow = getScheduleGridMaxRow();
  if (maxRow < 0) {
    return false;
  }
  const anchorCol = extend && isValidScheduleCellPoint(scheduleRangeSelection?.anchor)
    ? scheduleRangeSelection.anchor.col
    : col;
  const anchor = getSchedulePointByRowCol(0, anchorCol);
  const focus = getSchedulePointByRowCol(maxRow, col);
  if (!anchor || !focus) {
    return false;
  }
  setScheduleRangeSelection(anchor, focus);
  return true;
}

function selectScheduleRow(row, extend = false) {
  const maxCol = getScheduleGridMaxCol();
  if (maxCol < 0) {
    return false;
  }
  const anchorRow = extend && isValidScheduleCellPoint(scheduleRangeSelection?.anchor)
    ? scheduleRangeSelection.anchor.row
    : row;
  const anchor = getSchedulePointByRowCol(anchorRow, 0);
  const focus = getSchedulePointByRowCol(row, maxCol);
  if (!anchor || !focus) {
    return false;
  }
  setScheduleRangeSelection(anchor, focus);
  return true;
}

function syncScheduleRangeSelectionUi() {
  const bounds = getScheduleSelectionBounds();
  document.querySelectorAll("#mainTable .cell.range-selected, #mainTable .cell.range-anchor").forEach((cell) => {
    cell.classList.remove("range-selected", "range-anchor");
  });
  if (!bounds) {
    return;
  }
  document.querySelectorAll("#mainTable .cell[data-member-id][data-date]").forEach((cell) => {
    if (!(cell instanceof HTMLElement)) {
      return;
    }
    const row = Number(cell.dataset.rowIndex);
    const col = Number(cell.dataset.colIndex);
    if (row >= bounds.rowMin && row <= bounds.rowMax && col >= bounds.colMin && col <= bounds.colMax) {
      cell.classList.add("range-selected");
      if (row === scheduleRangeSelection.anchor.row && col === scheduleRangeSelection.anchor.col) {
        cell.classList.add("range-anchor");
      }
    }
  });
}

function setScheduleRangeSelection(anchor, focus = anchor) {
  if (!isValidScheduleCellPoint(anchor) || !isValidScheduleCellPoint(focus)) {
    clearScheduleRangeSelection();
    return;
  }
  scheduleRangeSelection = { anchor, focus };
  syncScheduleRangeSelectionUi();
}

function getSelectedScheduleCells() {
  const bounds = getScheduleSelectionBounds();
  if (!bounds) {
    return [];
  }
  return Array.from(document.querySelectorAll("#mainTable .cell[data-member-id][data-date]"))
    .filter((cell) => {
      if (!(cell instanceof HTMLElement) || cell.classList.contains("inactive-cell")) {
        return false;
      }
      const row = Number(cell.dataset.rowIndex);
      const col = Number(cell.dataset.colIndex);
      return row >= bounds.rowMin && row <= bounds.rowMax && col >= bounds.colMin && col <= bounds.colMax;
    })
    .sort((a, b) => Number(a.dataset.rowIndex) - Number(b.dataset.rowIndex) || Number(a.dataset.colIndex) - Number(b.dataset.colIndex));
}

function serializeScheduleSlotForClipboard(slot) {
  if (!slot) {
    return { shift: null, leave: null, leaveMeta: null, overtime: null, overtimeMeta: null };
  }
  return {
    shift: slot.shift || null,
    leave: slot.leave || null,
    leaveMeta: slot.leave && slot.leaveMeta ? { ...slot.leaveMeta } : null,
    overtime: slot.overtime || null,
    overtimeMeta: slot.overtime && slot.overtimeMeta ? { ...slot.overtimeMeta } : null
  };
}

function rememberScheduleUndoSnapshot(keys, previous = state.schedule) {
  const before = Object.fromEntries(keys.map(key => [key, previous[key] || null]));
  pushScheduleHistorySnapshot(scheduleUndoStack, before);
  scheduleRedoStack = [];
  syncScheduleHistoryButtons();
}

let scheduleHistoryBusy = false;

function getScheduleUndoButtons() {
  return ["scheduleUndoButton", "scheduleUndoTopButton"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
}

function getScheduleRedoButtons() {
  return ["scheduleRedoButton", "scheduleRedoTopButton"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
}

function syncScheduleHistoryButtons() {
  const editToggle = document.getElementById("scheduleEditToggle");
  if (editToggle) editToggle.disabled = scheduleHistoryBusy;
  const editable = typeof canEditSchedule === "function" && canEditSchedule();
  getScheduleUndoButtons().forEach((button) => {
    button.disabled = scheduleHistoryBusy || !editable || scheduleUndoStack.length === 0;
    button.setAttribute("aria-disabled", String(button.disabled));
  });
  getScheduleRedoButtons().forEach((button) => {
    button.disabled = scheduleHistoryBusy || !editable || scheduleRedoStack.length === 0;
    button.setAttribute("aria-disabled", String(button.disabled));
  });
}

function pushScheduleHistorySnapshot(stack, snapshot) {
  stack.push(deepClone(snapshot || {}));
  if (stack.length > SCHEDULE_HISTORY_LIMIT) {
    stack.shift();
  }
}

async function moveScheduleHistory(from, to, label) {
  if (scheduleHistoryBusy || !canEditSchedule() || !from.length) return false;
  scheduleHistoryBusy = true;
  syncScheduleHistoryButtons();
  const snapshot = from.at(-1);
  const reverse = Object.fromEntries(Object.keys(snapshot).map(key => [key, state.schedule[key] || null]));
  try {
    if (!await restoreScheduleSnapshot(snapshot)) return false;
    from.pop();
    pushScheduleHistorySnapshot(to, reverse);
    return true;
  } catch (error) {
    showInfoMessage(`${label}失敗：${error.message || error}`);
    return false;
  } finally {
    scheduleHistoryBusy = false;
    syncScheduleHistoryButtons();
  }
}

async function undoSchedule() {
  return moveScheduleHistory(scheduleUndoStack, scheduleRedoStack, "上一步");
}

async function redoSchedule() {
  return moveScheduleHistory(scheduleRedoStack, scheduleUndoStack, "下一步");
}

function bindScheduleHistoryControls() {
  getScheduleUndoButtons().forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      void undoSchedule();
    });
  });
  getScheduleRedoButtons().forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      void redoSchedule();
    });
  });
  window.schedulerScheduleHistory = {
    undo: undoSchedule,
    redo: redoSchedule,
    sync: syncScheduleHistoryButtons
  };
  syncScheduleHistoryButtons();
}

function parseScheduleKeyParts(key) {
  const parts = String(key || "").split("_");
  if (parts.length < 4) {
    return null;
  }
  const day = Number(parts.pop());
  const month = Number(parts.pop());
  const year = Number(parts.pop());
  const memberId = parts.join("_");
  if (!memberId || !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  return { memberId, dateString: toDateString(year, month, day) };
}

function getChangedScheduleCells(previousSchedule, nextSchedule) {
  const keys = new Set([
    ...Object.keys(previousSchedule || {}),
    ...Object.keys(nextSchedule || {})
  ]);
  return Array.from(keys)
    .filter((key) => JSON.stringify(previousSchedule?.[key] || null) !== JSON.stringify(nextSchedule?.[key] || null))
    .map(parseScheduleKeyParts)
    .filter(Boolean);
}

function getScheduleCellElement(memberId, dateString) {
  return Array.from(document.querySelectorAll("#mainTable .cell[data-member-id][data-date]"))
    .find((cell) => cell instanceof HTMLElement && cell.dataset.memberId === memberId && cell.dataset.date === dateString) || null;
}

function renderScheduleCell(memberId, dateString) {
  const cell = getScheduleCellElement(memberId, dateString);
  if (!(cell instanceof HTMLElement)) {
    return;
  }
  const key = getScheduleKeyForDateString(memberId, dateString);
  cell.innerHTML = renderCellInner(key, memberId, dateString, state.schedule[key] || null, false);
  if (state.tableView === "member" && state.tableStatsVisible) {
    const member = state.members.find((item) => item.id === memberId);
    const statsCell = cell.closest("tr")?.querySelector(".stats-col");
    if (member && statsCell) {
      statsCell.innerHTML = renderMemberStats(member);
    }
  }
  refreshLocalization(cell.closest("tr") || cell);
}

async function persistScheduleCell(memberId, dateString) {
  await persistScheduleCells([{ memberId, dateString }]);
}

async function persistScheduleCells(cells, schedule = state.schedule) {
  const payloads = [];
  (Array.isArray(cells) ? cells : []).forEach(({ memberId, dateString }) => {
    const member = state.members.find((item) => item.id === memberId);
    if (!member) throw new Error("人員資料已變更，請重新載入班表");
    const key = getScheduleKeyForDateString(memberId, dateString);
    const slot = key ? schedule[key] || null : null;
    payloads.push({
      memberId,
      memberCode: member.code || "",
      dateString,
      slot: slot ? deepClone(slot) : null,
      deleteEntry: !slot
    });
  });
  if (payloads.length) {
    const owner = state;
    const groupId = state.currentGroupId;
    await window.schedulerApi.saveScheduleCells(payloads);
    if (state !== owner || state.currentGroupId !== groupId) throw new Error("班表已切換，請重新載入確認");
  }
}

async function applySchedulePreviewSlots(previewSlots) {
  const changedCells = Object.keys(previewSlots || {}).map(parseScheduleKeyParts).filter(Boolean);
  if (!changedCells.length) {
    autoSchedulePreview = null;
    renderAll();
    return 0;
  }
  await persistScheduleCells(changedCells, previewSlots);
  rememberScheduleUndoSnapshot(Object.keys(previewSlots));
  Object.entries(previewSlots).forEach(([key, slot]) => {
    state.schedule[key] = deepClone(slot);
  });
  autoSchedulePreview = null;
  pruneEmptySchedule();
  renderAll();
  return changedCells.length;
}

async function finishScheduleCellMutation(memberId, dateString) {
  pruneEmptySchedule();
  renderScheduleCell(memberId, dateString);
  syncScheduleRangeSelectionUi();
  await persistScheduleCell(memberId, dateString);
}

async function finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule) {
  const nextSchedule = state.schedule || {};
  if (!getChangedScheduleCells(previousSchedule, nextSchedule).length) {
    return false;
  }
  const key = getScheduleKeyForDateString(memberId, dateString);
  const owner = state;
  const groupId = state.currentGroupId;
  try {
    await finishScheduleCellMutation(memberId, dateString);
    rememberScheduleUndoSnapshot([key], previousSchedule);
    return true;
  } catch (error) {
    if (state !== owner || groupId !== state.currentGroupId) throw error;
    if (key && Object.prototype.hasOwnProperty.call(previousSchedule || {}, key)) {
      state.schedule[key] = deepClone(previousSchedule[key]);
    } else if (key) {
      delete state.schedule[key];
    }
    renderScheduleCell(memberId, dateString);
    syncScheduleRangeSelectionUi();
    throw error;
  }
}

function copyScheduleRangeToClipboard() {
  const cells = getSelectedScheduleCells();
  const bounds = getScheduleSelectionBounds();
  if (!cells.length || !bounds) {
    return false;
  }
  const rows = bounds.rowMax - bounds.rowMin + 1;
  const cols = bounds.colMax - bounds.colMin + 1;
  const matrix = Array.from({ length: rows }, () => Array.from({ length: cols }, () => serializeScheduleSlotForClipboard(null)));
  cells.forEach((cell) => {
    const row = Number(cell.dataset.rowIndex) - bounds.rowMin;
    const col = Number(cell.dataset.colIndex) - bounds.colMin;
    matrix[row][col] = serializeScheduleSlotForClipboard(getSlot(cell.dataset.memberId || "", cell.dataset.date || ""));
  });
  scheduleClipboard = { rows, cols, matrix };
  return true;
}

async function applyScheduleClipboard(clipboard) {
  const changes = {};
  const single = !clipboard || (clipboard.rows === 1 && clipboard.cols === 1);
  function addCell(cell, slot) {
    if (!cell || cell.classList.contains("inactive-cell") || cell.dataset.readonly) return;
    const { memberId, date } = cell.dataset;
    const member = state.members.find(item => item.id === memberId);
    if (!member || member.deleted || !isMemberActiveOnDateString(member, date) || isArchivedDate(date)) return;
    const key = getScheduleKeyForDateString(memberId, date);
    const next = slot?.shift || slot?.leave || slot?.overtime ? serializeScheduleSlotForClipboard(slot) : null;
    if (key && JSON.stringify(state.schedule[key] || null) !== JSON.stringify(next)) changes[key] = next;
  }
  if (single) {
    for (const cell of getSelectedScheduleCells()) addCell(cell, clipboard?.matrix[0]?.[0]);
  } else {
    const { row, col } = scheduleRangeSelection.anchor;
    clipboard.matrix.forEach((line, y) => line.forEach((slot, x) => {
      addCell(document.querySelector(`#mainTable .cell[data-row-index="${row + y}"][data-col-index="${col + x}"]`), slot);
    }));
  }
  if (!Object.keys(changes).length) return false;
  return restoreScheduleSnapshot(changes, true);
}

async function clearSelectedScheduleCells() {
  return applyScheduleClipboard(null);
}

async function pasteScheduleClipboard() {
  if (!scheduleClipboard || !scheduleRangeSelection) return false;
  return applyScheduleClipboard(scheduleClipboard);
}

async function restoreScheduleSnapshot(snapshot, remember = false) {
  const keys = Object.keys(snapshot);
  await persistScheduleCells(keys.map(parseScheduleKeyParts), snapshot);
  if (remember) rememberScheduleUndoSnapshot(keys);
  for (const key of keys) {
    if (snapshot[key]) state.schedule[key] = deepClone(snapshot[key]);
    else delete state.schedule[key];
  }
  renderTable();
  syncScheduleRangeSelectionUi();
  return true;
}

function isTypingTarget(target) {
  return target instanceof HTMLInputElement
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement
    || Boolean(target instanceof HTMLElement && target.isContentEditable);
}
