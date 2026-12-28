/* GENERATED FILE - DO NOT EDIT DIRECTLY.
 * Source order: scripts/build-js.js
 * Build: npm run js:build
 * This generated bundle preserves the declared module execution order.
 */

/* ===== browser-exporter.js ===== */
(function installBrowserExporter() {
  const EXCELJS_SRC = "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js";
  let excelJsPromise = null;

  async function ensureExcelJS() {
    if (window.ExcelJS?.Workbook) return window.ExcelJS;
    if (!excelJsPromise) {
      excelJsPromise = new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-fyh-exceljs="true"]');
        const script = existing || document.createElement("script");
        const done = () => {
          if (window.ExcelJS?.Workbook) resolve(window.ExcelJS);
          else reject(new Error("ExcelJS 載入失敗"));
        };
        script.addEventListener("load", done, { once: true });
        script.addEventListener("error", () => {
          excelJsPromise = null;
          reject(new Error("ExcelJS 載入失敗"));
        }, { once: true });
        if (!existing) {
          script.src = EXCELJS_SRC;
          script.async = true;
          script.dataset.fyhExceljs = "true";
          document.head.appendChild(script);
        }
      });
    }
    return excelJsPromise;
  }

  function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function getItemMap(items) {
    return new Map((items || []).map((item) => [item.id, item]));
  }

  function getScheduleKey(memberId, year, month, day) {
    return `${memberId}_${year}_${month}_${day}`;
  }

  function formatYmd(year, month, day) {
    return `${year}${String(month + 1).padStart(2, "0")}${String(day).padStart(2, "0")}`;
  }

  function formatIsoDate(year, month, day) {
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function formatCompactTime(value) {
    const match = String(value || "").match(/^(\d{1,2}):?(\d{2})/);
    return match ? `${match[1].padStart(2, "0")}${match[2]}` : "";
  }

  function toArgb(hex) {
    return `FF${String(hex || "#FFFFFF").replace("#", "").toUpperCase()}`;
  }

  function formatDisplayDate(value) {
    if (!value) {
      return "";
    }
    const text = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return text.replaceAll("-", "/");
    }
    return text;
  }

  function normalizeImportedDate(value) {
    if (!value) {
      return "";
    }
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return formatIsoDate(value.getFullYear(), value.getMonth(), value.getDate());
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      // ponytail: Excel serial date先用1899基準直接換，已足夠支援目前匯入格式；若未來遇到1904系統再補分支。
      const utc = new Date(Math.round((value - 25569) * 86400 * 1000));
      if (!Number.isNaN(utc.getTime())) {
        return formatIsoDate(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
      }
    }
    const text = String(value).trim();
    if (!text || text === "年/月/日") {
      return "";
    }
    const match = text.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (!match) {
      return "";
    }
    return `${match[1]}-${String(Number(match[2])).padStart(2, "0")}-${String(Number(match[3])).padStart(2, "0")}`;
  }

  function normalizeImportedTime(value) {
    if (!value) {
      return "";
    }
    const text = String(value).trim();
    if (!text) {
      return "";
    }
    const match = text.match(/^(\d{1,2}):(\d{2})$/) || text.match(/^(\d{2})(\d{2})$/);
    if (!match) {
      return "";
    }
    return `${String(Number(match[1])).padStart(2, "0")}:${String(Number(match[2])).padStart(2, "0")}`;
  }

  function normalizeImportedBoolean(value) {
    if (typeof value === "boolean") {
      return value;
    }
    const text = String(value ?? "").trim().toLowerCase();
    return ["1", "true", "yes", "y", "是"].includes(text);
  }

  function getCellDisplayValue(cell) {
    return String(cell?.text ?? cell?.value ?? "").trim();
  }

  function getHeaderColumnIndex(sheet, names, fallback) {
    const wanted = new Set(names);
    const header = sheet?.getRow(1);
    if (header) {
      for (let index = 1; index <= header.cellCount; index += 1) {
        if (wanted.has(getCellDisplayValue(header.getCell(index)))) {
          return index;
        }
      }
    }
    return fallback;
  }

  function getDepartmentNameForMember(member, departments) {
    const departmentMap = new Map((departments || []).map((department) => [department.id, department.name]));
    return departmentMap.get(member?.deptId) || "";
  }

  function getShiftNamesForMember(member, shifts) {
    const shiftMap = new Map((shifts || []).map((shift) => [shift.id, shift.name]));
    return (Array.isArray(member?.scheduleShiftIds) ? member.scheduleShiftIds : [])
      .filter((shiftId, index, list) => shiftMap.has(shiftId) && list.indexOf(shiftId) === index)
      .map((shiftId) => shiftMap.get(shiftId))
      .filter(Boolean);
  }

  function isMemberActiveOnDate(member, year, month, day) {
    const date = formatIsoDate(year, month, day);
    if (member.hireDate && date < member.hireDate) {
      return false;
    }
    if (member.leaveDate && date > member.leaveDate) {
      return false;
    }
    return true;
  }

  function requireExportRows(payload) {
    if (!Array.isArray(payload?.exportRows)) {
      throw new Error("匯出資料必須由正式 API 提供 exportRows");
    }
    return payload.exportRows;
  }

  function compactIsoDate(value) {
    return String(value || "").replaceAll("-", "");
  }

  function getSapLeaveRowsFromExport(payload) {
    const sapCodeMap = new Map([["0036", "OFF"], ["0047", "REST"], ["休息日", "REST"], ["休假", "REST"], ["例假", "OFF"]]);
    return requireExportRows(payload).flatMap((row) => {
      if (row.pay_by_day || !row.leave_type_id) return [];
      const sapCode = sapCodeMap.get(row.leave_code) || sapCodeMap.get(row.leave_name);
      if (!sapCode) return [];
      const date = compactIsoDate(row.work_date);
      return [[row.employee_name || "", row.employee_code || "", date, date, sapCode]];
    });
  }

  function getOvertimeRowsFromExport(payload) {
    return requireExportRows(payload).flatMap((row) => {
      if (!row.overtime_type_id) return [];
      return [[
        row.employee_code || "",
        compactIsoDate(row.work_date),
        formatCompactTime(row.overtime_start_time),
        formatCompactTime(row.overtime_end_time),
        Number(row.overtime_previous_day || 0),
        Number(row.overtime_subsidy_type || 1),
        row.overtime_use_rest_1 ? formatCompactTime(row.overtime_rest_1_start_time) : "",
        row.overtime_use_rest_1 ? formatCompactTime(row.overtime_rest_1_end_time) : "",
        row.overtime_use_rest_1 ? Number(row.overtime_rest_1_paid || 0) : "",
        row.overtime_use_rest_2 ? formatCompactTime(row.overtime_rest_2_start_time) : "",
        row.overtime_use_rest_2 ? formatCompactTime(row.overtime_rest_2_end_time) : "",
        row.overtime_use_rest_2 ? Number(row.overtime_rest_2_paid || 0) : ""
      ]];
    });
  }

  function getLeaveRowsFromExport(payload) {
    const excludedLeaveCodes = new Set(["0036", "0047"]);
    const hiddenDepartmentIds = new Set((payload.state?.departments || []).filter((department) => department?.hiddenFromSchedule).map((department) => department.id));
    return requireExportRows(payload).flatMap((row) => {
      if (!row.leave_type_id || excludedLeaveCodes.has(row.leave_code) || hiddenDepartmentIds.has(row.home_department_id)) return [];
      const date = compactIsoDate(row.work_date);
      const allDay = row.leave_all_day !== false;
      return [[
        row.employee_code || "",
        date,
        date,
        allDay ? "" : formatCompactTime(row.leave_start_time),
        allDay ? "" : formatCompactTime(row.leave_end_time),
        row.leave_code || "",
        row.leave_reason || row.leave_name || ""
      ]];
    });
  }

  function csvEscape(value) {
    const text = String(value ?? "");
    if (!/[",\r\n]/.test(text)) {
      return text;
    }
    return `"${text.replaceAll('"', '""')}"`;
  }

  function getScheduleCellText(cell, maps) {
    if (!cell) {
      return "";
    }
    const names = [];
    if (cell.shift && maps.shifts.has(cell.shift)) {
      names.push(maps.shifts.get(cell.shift).name);
    }
    if (cell.leave && maps.leaves.has(cell.leave)) {
      names.push(maps.leaves.get(cell.leave).name);
    }
    if (cell.overtime && maps.overtime.has(cell.overtime)) {
      names.push("加班");
    }
    return names.join("\n");
  }

  function getSapLeaveExportRows(payload) {
    return getSapLeaveRowsFromExport(payload);
  }

  function buildSapLeaveCsvContent(payload) {
    const rows = getSapLeaveExportRows(payload);
    const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\r\n");
    return rows.length ? `\uFEFF${csv}\r\n` : "\uFEFF";
  }

  function getOvertimeExportRows(payload) {
    return getOvertimeRowsFromExport(payload);
  }

  function getLeaveExportRows(payload) {
    return getLeaveRowsFromExport(payload);
  }

  function applySheetBorder(sheet) {
    sheet.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin", color: { argb: "FFD8D2C7" } },
          left: { style: "thin", color: { argb: "FFD8D2C7" } },
          bottom: { style: "thin", color: { argb: "FFD8D2C7" } },
          right: { style: "thin", color: { argb: "FFD8D2C7" } }
        };
        if (!cell.alignment) {
          cell.alignment = rowNumber === 1
            ? { horizontal: "center", vertical: "middle", wrapText: true }
            : { horizontal: "center", vertical: "middle", wrapText: true };
        }
      });
    });
  }

  async function createScheduleWorkbook(payload) {
    const ExcelJS = await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "福圓號";

    const { state, year, month } = payload;
    const dates = Array.isArray(payload.dates) && payload.dates.length
      ? payload.dates
      : Array.from({ length: daysInMonth(year, month) }, (_, index) => formatIsoDate(year, month, index + 1));
    const shiftView = payload.view === "shift";
    const includeStats = !shiftView && Boolean(payload.tableStatsVisible);
    const fixedColumns = shiftView ? 2 : includeStats ? 3 : 2;
    const lastColumn = fixedColumns + dates.length;
    const sheet = workbook.addWorksheet("班表", {
      views: [{ state: "frozen", xSplit: fixedColumns, ySplit: 2 }]
    });
    sheet.pageSetup = {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0
    };
    sheet.properties.defaultRowHeight = 34;

    const maps = {
      shifts: getItemMap(state.shifts),
      leaves: getItemMap(state.leaves),
      overtime: getItemMap(state.overtime)
    };
    const holidayDates = new Set(payload.holidayDates || []);
    const meetingDates = new Set(payload.meetingDates || []);
    const weekStart = Number(payload.weekStart ?? 0);
    const monthStartDay = Number(payload.monthStartDay ?? 1);
    const weekLabels = ["日", "一", "二", "三", "四", "五", "六"];
    const fontName = "Microsoft JhengHei";
    const inactiveColor = "#D7CBB9";
    const borderColor = { argb: "FFD8D2C7" };
    const cellBorder = () => ({
      top: { style: "thin", color: borderColor },
      bottom: { style: "thin", color: borderColor },
      left: { style: "thin", color: borderColor },
      right: { style: "thin", color: borderColor }
    });
    const paint = (cell, hex) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: toArgb(hex) } };
    };
    const foreground = (item, background) => {
      if (/^#[\da-f]{6}$/i.test(item?.textColor || "")) return toArgb(item.textColor);
      const color = String(background || "#FFFFFF").replace("#", "");
      const parts = [0, 2, 4].map((index) => Number.parseInt(color.slice(index, index + 2), 16));
      const brightness = (parts[0] * 299 + parts[1] * 587 + parts[2] * 114) / 1000;
      return brightness >= 150 ? "FF222222" : "FFFFFFFF";
    };
    const makeSegments = (slot) => {
      const segments = [];
      const shift = maps.shifts.get(slot?.shift);
      const leave = maps.leaves.get(slot?.leave);
      const overtime = maps.overtime.get(slot?.overtime);
      if (shift) segments.push({ name: shift.name, item: shift, color: shift.color });
      if (leave) segments.push({
        name: slot?.leaveMeta?.displayName || leave.name,
        item: leave,
        color: leave.color,
        // 與班表畫面一致：排班別遇到休息日（0047）時，「休」改用灰字。
        fontArgb: leave.code === "0047" && slot?.shift ? "FF707070" : ""
      });
      if (slot?.overtime) segments.push({
        name: overtime?.name || slot?.overtimeMeta?.displayName || "加班",
        item: overtime,
        color: overtime?.color || "#D85A30"
      });
      return segments;
    };
    const setScheduleCell = (cell, segment, inactive = false) => {
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.font = { name: fontName, size: 10 };
      if (inactive) {
        cell.value = "";
        paint(cell, inactiveColor);
      } else if (segment) {
        cell.value = segment.name;
        paint(cell, segment.color);
        cell.font = { name: fontName, size: 10, bold: true, color: { argb: segment.fontArgb || foreground(segment.item, segment.color) } };
      }
    };

    sheet.mergeCells(1, 1, 1, lastColumn);
    const title = sheet.getCell(1, 1);
    title.value = payload.dates?.length ? `${dates[0]} ～ ${dates[dates.length - 1]}` : `${year} 年 ${month + 1} 月`;
    title.font = { name: fontName, bold: true, size: 16 };
    title.alignment = { horizontal: "center", vertical: "middle" };
    paint(title, "#F3EBD8");
    sheet.getRow(1).height = 30;

    const header = sheet.getRow(2);
    header.height = 34;
    const fixedHeaders = shiftView
      ? ["班別", "需求人數"]
      : includeStats ? ["單位", "人員", "統計"] : ["單位", "人員"];
    fixedHeaders.forEach((label, index) => { header.getCell(index + 1).value = label; });
    dates.forEach((dateString, index) => {
      const dayDate = new Date(dateString + "T12:00:00");
      const weekday = dayDate.getDay();
      const cell = header.getCell(fixedColumns + index + 1);
      cell.value = (dayDate.getMonth() + 1) + "/" + dayDate.getDate() + "\n" + weekLabels[weekday];
      cell.font = {
        name: fontName,
        bold: true,
        size: 10,
        color: { argb: meetingDates.has(dateString) ? "FF7E22CE"
          : holidayDates.has(dateString) ? "FFC2416C"
            : weekday === 0 ? "FFD64545"
              : weekday === 6 ? "FF165DAB" : "FF333333" }
      };
      paint(cell, meetingDates.has(dateString) ? "#F3E8FF" : "#F8F6F0");
    });
    for (let index = 1; index <= fixedColumns; index += 1) paint(header.getCell(index), "#F8F6F0");
    header.eachCell((cell) => {
      cell.font = cell.font || { name: fontName, bold: true, size: 10 };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });

    let rowIndex = 3;
    if (shiftView) {
      for (const entry of payload.shiftRows || []) {
        const shift = entry.shift;
        const row = sheet.getRow(rowIndex++);
        [shift.name, shift.requiredStaffCount ?? 0].forEach((value, index) => {
          const cell = row.getCell(index + 1);
          cell.value = value;
          cell.alignment = { horizontal: index === 0 ? "left" : "center", vertical: "middle", wrapText: true };
          cell.font = { name: fontName, size: 10, bold: index === 0 };
        });
        dates.forEach((dateString, index) => {
          const info = entry.days?.[index] || {};
          const cell = row.getCell(fixedColumns + index + 1);
          cell.value = (info.names || []).join("\n");
          cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
          cell.font = { name: fontName, size: 10 };
          if (!info.isOperating) paint(cell, inactiveColor);
          else if (info.isShortage) paint(cell, "#FDE5E8");
          else if (info.isSurplus) paint(cell, "#FFF1CC");
        });
        row.height = Math.max(34, Math.min(84, 14 * Math.max(2, ...((entry.days || []).map((info) => (info.names || []).length)))));
      }
    } else {
      for (const { department, members } of payload.groups || []) {
        const groupMembers = members.length ? members : [null];
        const startRow = rowIndex;
        groupMembers.forEach((member) => {
          const dayCells = dates.map((dateString) => {
            if (!member) return { inactive: true, segments: [] };
            const day = new Date(dateString + "T12:00:00");
            if (!isMemberActiveOnDate(member, day.getFullYear(), day.getMonth(), day.getDate())) {
              return { inactive: true, segments: [] };
            }
            const key = getScheduleKey(member.id, day.getFullYear(), day.getMonth(), day.getDate());
            return { inactive: false, segments: makeSegments(state.schedule?.[key]) };
          });

          // Excel 儲存格無法同時擁有不同背景色。僅在該人員有同日多個項目時，
          // 將原本的一列分成 2～3 子列，讓班別、假別與加班保有各自的底色。
          const subrowCount = Math.max(1, ...dayCells.map((dayCell) => dayCell.segments.length));
          const memberStartRow = rowIndex;
          const memberEndRow = memberStartRow + subrowCount - 1;
          const subrowHeight = (includeStats ? 54 : 42) / subrowCount;
          for (let rowNumber = memberStartRow; rowNumber <= memberEndRow; rowNumber += 1) {
            sheet.getRow(rowNumber).height = subrowHeight;
          }
          rowIndex = memberEndRow + 1;

          if (member) {
            if (subrowCount > 1) sheet.mergeCells(memberStartRow, 2, memberEndRow, 2);
            const memberCell = sheet.getCell(memberStartRow, 2);
            memberCell.value = member.name;
            memberCell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
            memberCell.font = { name: fontName, size: 10 };
          }
          if (includeStats && member) {
            if (subrowCount > 1) sheet.mergeCells(memberStartRow, 3, memberEndRow, 3);
            const stats = payload.statsByMember?.[member.id] || {};
            const statsCell = sheet.getCell(memberStartRow, 3);
            statsCell.value = [
              "休:" + (stats.rest || 0), "灰休:" + (stats.restWork || 0),
              "例:" + (stats.regular || 0), "未排:" + (stats.unassigned || 0)
            ].join("\n");
            statsCell.font = { name: fontName, size: 9 };
            statsCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
          }

          dayCells.forEach(({ inactive, segments }, index) => {
            const column = fixedColumns + index + 1;
            if (inactive || segments.length === 0) {
              if (subrowCount > 1) sheet.mergeCells(memberStartRow, column, memberEndRow, column);
              setScheduleCell(sheet.getCell(memberStartRow, column), null, inactive);
              return;
            }

            segments.forEach((segment, segmentIndex) => {
              const topRow = memberStartRow + segmentIndex;
              // 人員最多拆成三列；只有兩個項目的日期讓最後一項合併剩餘子列。
              const bottomRow = segmentIndex === segments.length - 1 ? memberEndRow : topRow;
              if (bottomRow > topRow) sheet.mergeCells(topRow, column, bottomRow, column);
              setScheduleCell(sheet.getCell(topRow, column), segment);
            });
          });
        });
        const endRow = rowIndex - 1;
        if (endRow > startRow) sheet.mergeCells(startRow, 1, endRow, 1);
        const deptCell = sheet.getCell(startRow, 1);
        deptCell.value = [department.code, department.name].filter(Boolean).join("\n");
        deptCell.font = { name: fontName, size: 10, bold: true };
        deptCell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        paint(deptCell, "#F8F6F0");
      }
    }

    if (rowIndex === 3) {
      sheet.getCell(3, 1).value = "目前沒有符合範圍的資料";
      rowIndex += 1;
    }

    [shiftView ? 19 : 20, shiftView ? 12 : 17,
      ...(shiftView ? [12, 12] : includeStats ? [14] : [])]
      .forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
    for (let index = 0; index < dates.length; index += 1) {
      sheet.getColumn(fixedColumns + index + 1).width = 10;
    }

    // 先設定共同格線，再疊加週、月分隔線，避免被一般框線覆蓋。
    for (let row = 1; row < rowIndex; row += 1) {
      for (let column = 1; column <= lastColumn; column += 1) {
        const cell = sheet.getCell(row, column);
        cell.border = cellBorder();
      }
    }
    dates.forEach((dateString, index) => {
      const date = new Date(dateString + "T12:00:00");
      const isMonthStart = index !== 0 && date.getDate() === Math.min(monthStartDay, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate());
      const isWeekStart = index !== 0 && date.getDay() === weekStart;
      if (!isMonthStart && !isWeekStart) return;
      const border = {
        style: "medium",
        color: { argb: isMonthStart ? "FF337AB7" : "FFB39A75" }
      };
      for (let row = 2; row < rowIndex; row += 1) {
        const cell = sheet.getCell(row, fixedColumns + index + 1);
        cell.border = { ...cell.border, left: border };
      }
    });
    return workbook;
  }

  function addSpecialAttendanceHours(value, hours) {
    const normalized = formatCompactTime(value);
    if (!/^\d{4}$/.test(normalized)) return "";
    const minutes = (Number(normalized.slice(0, 2)) * 60 + Number(normalized.slice(2)) + hours * 60) % 1440;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}${String(minutes % 60).padStart(2, "0")}`;
  }

  function formatSpecialAttendancePunch(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Taipei", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(date);
    const hour = parts.find((part) => part.type === "hour")?.value || "";
    const minute = parts.find((part) => part.type === "minute")?.value || "";
    return hour && minute ? `${hour}${minute}` : "";
  }

  function getSpecialAttendanceExportRows(rows, members = []) {
    const memberNames = new Map((members || []).map((member) => [String(member.id), member.full_name || ""]));
    return (Array.isArray(rows) ? rows : []).filter((row) => row?.shift).map((row) => {
      const shiftStart = formatCompactTime(row.shift?.start_time);
      const isRestDay = (row.scheduleSegments || []).some((segment) =>
        segment.category === "leave" && (String(segment.code) === "0047" || segment.name === "休息日")
      );
      return {
        restDay: isRestDay,
        values: [
          memberNames.get(String(row.user_id)) || row.employee_name || "",
          String(row.employee_code || ""),
          String(row.work_date || "").replace(/-/g, ""),
          shiftStart,
          shiftStart, // 依指定格式：結束時間同樣取班別上班時間。
          "0001",
          "1",
          addSpecialAttendanceHours(row.shift?.start_time, 4),
          addSpecialAttendanceHours(row.shift?.start_time, 5),
          "",
          "",
          formatSpecialAttendancePunch(row.clock_in_at),
          formatSpecialAttendancePunch(row.clock_out_at)
        ]
      };
    });
  }

  function getAttendanceReviewWorkbookRows(rows) {
    const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
    const clockText = (value) => {
      const time = formatSpecialAttendancePunch(value);
      return time ? time.slice(0, 2) + ":" + time.slice(2) : "-";
    };
    const locationText = (value) => {
      if (!value || typeof value !== "object") return "";
      return String(value.name || value.address || value.source || "");
    };
    const punchText = (label, time, location) => {
      const name = locationText(location);
      return label + " " + clockText(time) + (name ? "（" + name + "）" : "");
    };
    return (rows || []).map((row) => {
      const date = String(row.work_date || "");
      const parts = date.split("-").map(Number);
      const validDate = parts.length === 3 && parts[0] > 0 && parts[1] >= 1 && parts[1] <= 12 && parts[2] >= 1 && parts[2] <= 31;
      const weekday = validDate ? weekdays[new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay()] : "";
      const segments = Array.isArray(row.scheduleSegments) && row.scheduleSegments.length
        ? row.scheduleSegments.slice(0, 3)
        : row.shiftName ? [{ name: row.shiftName }] : [];
      const icons = segments.map((segment) => String(segment.name || segment.code || "")).filter(Boolean).join(" / ");
      return [
        date + (weekday ? "\n" + weekday : ""),
        String(row.employee_name || ""),
        icons,
        String(row.shiftName || "-") + (row.shiftTime ? "\n" + row.shiftTime : ""),
        punchText("上班", row.clock_in_at, row.clock_in_location) + "\n"
          + punchText("下班", row.clock_out_at, row.clock_out_location),
        row.regularHours === null || row.regularHours === undefined ? "" : Number(row.regularHours),
        row.overtimeHours === null || row.overtimeHours === undefined ? "" : Number(row.overtimeHours),
        String(row.note || ""),
        (row.issues || []).join("、"),
        row.reviewed ? "已審" : "未審"
      ];
    });
  }

  async function createAttendanceReviewWorkbook(rows) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "福圓號";
    const sheet = workbook.addWorksheet("簽到簿", { views: [{ state: "frozen", ySplit: 1 }] });
    const headers = ["日期", "員工", "圖示", "班別", "打卡時間", "上班時數", "加班時數", "備註", "異常", "狀態"];
    const widths = [17, 17, 24, 24, 34, 13, 13, 38, 33, 12];
    sheet.addRow(headers);
    sheet.columns = widths.map((width) => ({ width }));
    sheet.autoFilter = { from: "A1", to: "J1" };
    sheet.pageSetup = { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    const header = sheet.getRow(1);
    header.font = { name: "Microsoft JhengHei", bold: true };
    header.height = 27;
    header.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    for (let column = 1; column <= headers.length; column += 1) {
      header.getCell(column).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" } };
    }
    getAttendanceReviewWorkbookRows(rows).forEach((values) => {
      const row = sheet.addRow(values);
      const maxLines = Math.max(2, ...values.map((value) => String(value).split("\n").length));
      row.height = Math.min(90, Math.max(34, maxLines * 17));
      row.alignment = { vertical: "middle", wrapText: true };
      row.eachCell((cell, index) => {
        cell.font = { name: "Microsoft JhengHei", size: 10 };
        cell.alignment = { vertical: "middle", horizontal: [6, 7, 10].includes(index) ? "center" : "left", wrapText: true };
        if ([1, 2, 3, 4, 5, 8, 9, 10].includes(index)) cell.numFmt = "@";
      });
    });
    applySheetBorder(sheet);
    return workbook;
  }

  async function createSpecialAttendanceWorkbook(rows, members = []) {
    const entries = getSpecialAttendanceExportRows(rows, members);
    if (!entries.length) return null;
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("特殊出勤", { views: [{ state: "frozen", ySplit: 1 }] });
    const headers = [
      "姓名", "員工編號", "日期", "開始時間", "結束時間", "出勤類型", "補貼類型",
      "休息1-開始", "休息1-結束", "休息2-開始", "休息2-結束", "上班打卡", "下班打卡"
    ];
    sheet.addRow(headers);
    sheet.columns = headers.map((header, index) => ({ width: index === 0 ? 16 : Math.max(13, header.length * 2 + 3) }));
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle" };
    // Match the other attendance Excel exports: only import-format columns have a beige header.
    headers.forEach((_, index) => {
      if ([0, 11, 12].includes(index)) return; // 姓名、上班打卡、下班打卡保持無底色。
      sheet.getRow(1).getCell(index + 1).fill = {
        type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" }
      };
    });
    entries.forEach(({ values, restDay }) => {
      const excelRow = sheet.addRow(values);
      for (let column = 1; column <= headers.length; column += 1) {
        const cell = excelRow.getCell(column);
        cell.numFmt = "@"; // 工號、日期與 HHNN 均以文字保留前置零。
        if (restDay) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
        }
      }
    });
    applySheetBorder(sheet);
    return workbook;
  }

  async function createOvertimeWorkbook(payload) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("匯出加班");
    const headers = [
      "員工編號",
      "加班日期",
      "加班時間(起)",
      "加班時間(迄)",
      "前一日",
      "加班補貼類型",
      "休息1(起)",
      "休息1(迄)",
      "支薪1",
      "休息2(起)",
      "休息2(迄)",
      "支薪2"
    ];
    if (payload.attendanceReview) {
      headers.splice(0, 0, "姓名");
      headers.splice(2, 0, "星期", "單位");
      headers.push("加班原因", "正確時間(起)", "正確時間(迄)");
    }
    sheet.addRow(headers);

    const sourceRows = requireExportRows(payload).filter((item) => item.overtime_type_id);
    let previousMember = null;
    getOvertimeExportRows(payload).forEach((row, index) => {
      if (!payload.attendanceReview) {
        sheet.addRow(row);
        return;
      }
      const source = sourceRows[index];
      const memberKey = String(source?.group_id || "") + ":" +
        String(source?.member_id || source?.employee_code || "");
      if (previousMember !== null && memberKey !== previousMember) {
        sheet.addRow([]); // Leave one genuinely empty row between members.
      }
      previousMember = memberKey;
      const match = String(source?.work_date || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const weekday = match
        ? "日一二三四五六"[new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay()]
        : "";
      const excelRow = sheet.addRow([
        source?.employee_name || "",
        row[0], weekday || "", source?.scheduled_department_name || "",
        ...row.slice(1),
        source?.overtime_reason || "",
        formatCompactTime(source?.correct_start_time),
        formatCompactTime(source?.correct_end_time)
      ]);
      // Missing shift is pink; rest-day overtime is bright yellow. Pink takes priority.
      const rowFill = source?.missingScheduledShift
        ? "FFFFE4EC"
        : source?.overtime_type_id === "attendance-rest-day" ? "FFFFFF00" : "";
      if (rowFill) {
        for (let column = 1; column <= headers.length; column += 1) {
          excelRow.getCell(column).fill = {
            type: "pattern", pattern: "solid", fgColor: { argb: rowFill }
          };
        }
      }
    });
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    // Preserve the original unfilled headers for the three attendance extras.
    headers.forEach((_, index) => {
      if (payload.attendanceReview && [0, 2, 3].includes(index)) return;
      sheet.getRow(1).getCell(index + 1).fill = {
        type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" }
      };
    });
    sheet.columns = headers.map((_, index) => {
      if (payload.attendanceReview) {
        if (index === 0 || index === 3) return { width: 18 };
        if (index === 2) return { width: 10 };
        if (index === 15) return { width: 42 }; // Overtime reason
        if (index === 16 || index === 17) return { width: 18 };
        const originalIndex = index === 1 ? 0 : index - 3;
        return { width: originalIndex === 0 ? 14 : [4, 5, 8, 11].includes(originalIndex) ? 10 : 14 };
      }
      return { width: index === 0 ? 14 : [4, 5, 8, 11].includes(index) ? 10 : 14 };
    });
    applySheetBorder(sheet);
    return workbook;
  }

  async function createLeaveWorkbook(payload) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("匯出請假");
    const headers = [
      "員工編號",
      "姓名",
      "請假日期(起)",
      "請假日期(迄)",
      "請假時間(起)",
      "請假時間(迄)",
      "假別",
      "說明"
    ];
    const nameByEmployeeCode = new Map(
      (Array.isArray(payload?.exportRows) ? payload.exportRows : []).map((row) => [
        String(row.employee_code || ""),
        String(row.employee_name || "")
      ])
    );

    sheet.addRow(headers);
    getLeaveExportRows(payload).forEach((row) => {
      const [employeeCode, ...leaveValues] = row;
      sheet.addRow([
        employeeCode,
        nameByEmployeeCode.get(String(employeeCode || "")) || "",
        ...leaveValues
      ]);
    });
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    headers.forEach((_, index) => {
      if (index === 1 || index === 7) return;
      sheet.getRow(1).getCell(index + 1).fill = {
        type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" }
      };
    });
    sheet.columns = [
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 12 },
      { width: 28 }
    ];
    applySheetBorder(sheet);
    return workbook;
  }

  async function createMemberWorkbook(payload) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("人員資料");
    const headers = ["工號", "姓名", "排班班別", "權限", "到職日", "離職日", "計薪方式", "例假星期", "所屬單位"];
    const weekdayLabels = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];
    const departments = payload.state?.departments || [];
    const shifts = payload.state?.shifts || [];
    const roleNameById = new Map((payload.state?.accessRoles || []).map((role) => [role.id, role.name]));

    sheet.addRow(headers);
    (payload.state?.members || []).forEach((member) => {
      const scheduleShiftNames = getShiftNamesForMember(member, shifts);
      sheet.addRow([
        member.code || "",
        member.name || "",
        scheduleShiftNames.join("、"),
        roleNameById.get(member.roleId || "") || "",
        formatDisplayDate(member.hireDate || ""),
        formatDisplayDate(member.leaveDate || ""),
        member.payByDay ? "日薪" : "月薪",
        weekdayLabels[Math.max(0, Math.min(6, Number(member.fixedRestWeekday) || 0))] || "週日",
        getDepartmentNameForMember(member, departments)
      ]);
    });

    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" } };
    sheet.columns = [
      { width: 14 },
      { width: 14 },
      { width: 16 },
      { width: 20 },
      { width: 12 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 14 }
    ];
    applySheetBorder(sheet);
    return workbook;
  }

  async function createDepartmentWorkbook(payload) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("單位設定");
    const headers = ["單位", "開始日期", "結束日期", "不顯示"];

    sheet.addRow(headers);
    (payload.state?.departments || []).forEach((department) => {
      sheet.addRow([
        department.name || "",
        formatDisplayDate(department.startDate || ""),
        formatDisplayDate(department.endDate || ""),
        department.hiddenFromSchedule ? "是" : "否"
      ]);
    });

    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" } };
    sheet.columns = [
      { width: 18 },
      { width: 14 },
      { width: 14 },
      { width: 16 }
    ];
    applySheetBorder(sheet);
    return workbook;
  }

  async function createShiftWorkbook(payload) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("班別設定");
    const headers = ["班別", "適用單位", "需求人數", "上班時間", "下班時間", "底色", "字色", "自動字色", "不顯示"];
    const departmentMap = new Map((payload.state?.departments || []).map((item) => [item.id, item.name]));

    sheet.addRow(headers);
    (payload.state?.shifts || []).forEach((shift) => {
      sheet.addRow([
        shift.name || "",
        departmentMap.get(shift.applicableDeptId || "") || "",
        Math.max(0, Number(shift.requiredStaffCount) || 0),
        shift.startTime || "",
        shift.endTime || "",
        shift.color || "",
        shift.textColor || "",
        shift.autoTextColor ? "是" : "否",
        shift.hiddenFromToolbar ? "是" : "否"
      ]);
    });

    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" } };
    sheet.columns = headers.map((_, index) => ({ width: index === 0 ? 18 : 14 }));
    applySheetBorder(sheet);
    return workbook;
  }

  async function createLeaveSettingsWorkbook(payload) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("假別設定");
    const headers = ["假別代碼", "名稱", "需填時間", "需填原因", "底色", "字色", "自動字色", "不顯示"];
    sheet.addRow(headers);
    (payload.state?.leaves || []).forEach((item) => {
      sheet.addRow([
        item.code || "",
        item.name || "",
        item.requiresTime ? "是" : "否",
        item.requiresReason ? "是" : "否",
        item.color || "",
        item.textColor || "",
        item.autoTextColor ? "是" : "否",
        item.hiddenFromToolbar ? "是" : "否"
      ]);
    });
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" } };
    sheet.columns = headers.map((_, index) => ({ width: index < 2 ? 18 : 14 }));
    applySheetBorder(sheet);
    return workbook;
  }

  async function createOvertimeSettingsWorkbook(payload) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("加班設定");
    const headers = ["名稱", "上班時間", "下班時間", "使用休息1", "休息1開始", "休息1結束", "使用休息2", "休息2開始", "休息2結束", "底色", "字色", "自動字色", "不顯示"];
    sheet.addRow(headers);
    (payload.state?.overtime || []).forEach((item) => {
      sheet.addRow([
        item.name || "",
        item.startTime || "",
        item.endTime || "",
        item.useRest1 ? "是" : "否",
        item.rest1StartTime || "",
        item.rest1EndTime || "",
        item.useRest2 ? "是" : "否",
        item.rest2StartTime || "",
        item.rest2EndTime || "",
        item.color || "",
        item.textColor || "",
        item.autoTextColor ? "是" : "否",
        item.hiddenFromToolbar ? "是" : "否"
      ]);
    });
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EBD8" } };
    sheet.columns = headers.map((_, index) => ({ width: index === 0 ? 18 : 14 }));
    applySheetBorder(sheet);
    return workbook;
  }

  async function parseMemberWorkbook(arrayBuffer) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return [];
    }
    const fixedRestWeekdayMap = new Map([
      ["週一", 1],
      ["週二", 2],
      ["週三", 3],
      ["週四", 4],
      ["週五", 5],
      ["週六", 6],
      ["週日", 0],
      ["星期一", 1],
      ["星期二", 2],
      ["星期三", 3],
      ["星期四", 4],
      ["星期五", 5],
      ["星期六", 6],
      ["星期日", 0]
    ]);
    const rows = [];
    const codeColumn = getHeaderColumnIndex(sheet, ["工號"], 1);
    const nameColumn = getHeaderColumnIndex(sheet, ["姓名"], 2);
    const departmentColumn = getHeaderColumnIndex(sheet, ["所屬單位", "單位"], 9);
    const scheduleShiftColumn = getHeaderColumnIndex(sheet, ["排班班別"], 0);
    const roleColumn = getHeaderColumnIndex(sheet, ["權限"], scheduleShiftColumn ? 5 : 4);
    const hireDateColumn = getHeaderColumnIndex(sheet, ["到職日"], scheduleShiftColumn ? 6 : 5);
    const leaveDateColumn = getHeaderColumnIndex(sheet, ["離職日"], scheduleShiftColumn ? 7 : 6);
    const salaryTypeColumn = getHeaderColumnIndex(sheet, ["計薪方式"], scheduleShiftColumn ? 8 : 7);
    const fixedRestWeekdayColumn = getHeaderColumnIndex(sheet, ["例假星期"], scheduleShiftColumn ? 9 : 8);
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        return;
      }
      const code = getCellDisplayValue(row.getCell(codeColumn));
      const name = getCellDisplayValue(row.getCell(nameColumn));
      const departmentName = getCellDisplayValue(row.getCell(departmentColumn));
      const scheduleShiftNames = scheduleShiftColumn ? getCellDisplayValue(row.getCell(scheduleShiftColumn)) : "";
      const roleText = getCellDisplayValue(row.getCell(roleColumn));
      const hireDate = normalizeImportedDate(row.getCell(hireDateColumn).value);
      const leaveDate = normalizeImportedDate(row.getCell(leaveDateColumn).value);
      const salaryType = getCellDisplayValue(row.getCell(salaryTypeColumn));
      const fixedRestWeekdayText = getCellDisplayValue(row.getCell(fixedRestWeekdayColumn));
      if (![code, name, departmentName, scheduleShiftNames, roleText, hireDate, leaveDate, salaryType, fixedRestWeekdayText].some(Boolean)) {
        return;
      }
      rows.push({
        code,
        name,
        departmentName,
        scheduleShiftNames,
        roleName: roleText,
        hireDate,
        leaveDate,
        payByDay: salaryType === "日薪" || salaryType === "按日計薪",
        fixedRestWeekday: fixedRestWeekdayMap.has(fixedRestWeekdayText) ? fixedRestWeekdayMap.get(fixedRestWeekdayText) : 0
      });
    });
    return rows;
  }

  async function parseDepartmentWorkbook(arrayBuffer) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return [];
    }
    const rows = [];
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        return;
      }
      const name = getCellDisplayValue(row.getCell(1));
      const startDate = normalizeImportedDate(row.getCell(2).value);
      const endDate = normalizeImportedDate(row.getCell(3).value);
      const hiddenFromSchedule = normalizeImportedBoolean(getCellDisplayValue(row.getCell(4)));
      if (![name, startDate, endDate, hiddenFromSchedule].some(Boolean)) {
        return;
      }
      rows.push({ name, startDate, endDate, hiddenFromSchedule });
    });
    return rows;
  }

  async function parseShiftWorkbook(arrayBuffer) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return [];
    }
    const rows = [];
    const nameColumn = getHeaderColumnIndex(sheet, ["班別"], 1);
    const departmentColumn = getHeaderColumnIndex(sheet, ["適用單位"], 2);
    const requiredStaffCountColumn = getHeaderColumnIndex(sheet, ["需求人數"], 0);
    const offset = requiredStaffCountColumn ? 1 : 0;
    const startTimeColumn = getHeaderColumnIndex(sheet, ["上班時間"], 3 + offset);
    const endTimeColumn = getHeaderColumnIndex(sheet, ["下班時間"], 4 + offset);
    const colorColumn = getHeaderColumnIndex(sheet, ["底色"], 5 + offset);
    const textColorColumn = getHeaderColumnIndex(sheet, ["字色"], 6 + offset);
    const autoTextColorColumn = getHeaderColumnIndex(sheet, ["自動字色"], 7 + offset);
    const hiddenFromToolbarColumn = getHeaderColumnIndex(sheet, ["不顯示"], 8 + offset);
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        return;
      }
      const name = getCellDisplayValue(row.getCell(nameColumn));
      const departmentName = getCellDisplayValue(row.getCell(departmentColumn));
      const requiredStaffCount = requiredStaffCountColumn ? Number(getCellDisplayValue(row.getCell(requiredStaffCountColumn))) : 0;
      const startTime = normalizeImportedTime(row.getCell(startTimeColumn).value);
      const endTime = normalizeImportedTime(row.getCell(endTimeColumn).value);
      const color = getCellDisplayValue(row.getCell(colorColumn));
      const textColor = getCellDisplayValue(row.getCell(textColorColumn));
      const autoTextColor = normalizeImportedBoolean(getCellDisplayValue(row.getCell(autoTextColorColumn)));
      const hiddenFromToolbar = normalizeImportedBoolean(getCellDisplayValue(row.getCell(hiddenFromToolbarColumn)));
      if (![name, departmentName, requiredStaffCount, startTime, endTime, color, textColor, autoTextColor, hiddenFromToolbar].some(Boolean)) {
        return;
      }
      rows.push({
        name,
        departmentName,
        requiredStaffCount: Number.isFinite(requiredStaffCount) ? requiredStaffCount : 0,
        startTime,
        endTime,
        color,
        textColor,
        autoTextColor,
        hiddenFromToolbar
      });
    });
    return rows;
  }

  async function parseLeaveSettingsWorkbook(arrayBuffer) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);
    const sheet = workbook.getWorksheet("假別設定") || workbook.worksheets[0];
    const items = [];
    if (sheet) {
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
          return;
        }
        const code = getCellDisplayValue(row.getCell(1));
        const name = getCellDisplayValue(row.getCell(2));
        const requiresTime = normalizeImportedBoolean(getCellDisplayValue(row.getCell(3)));
        const requiresReason = normalizeImportedBoolean(getCellDisplayValue(row.getCell(4)));
        const color = getCellDisplayValue(row.getCell(5));
        const textColor = getCellDisplayValue(row.getCell(6));
        const autoTextColor = normalizeImportedBoolean(getCellDisplayValue(row.getCell(7)));
        const hiddenFromToolbar = normalizeImportedBoolean(getCellDisplayValue(row.getCell(8)));
        if (![code, name, requiresTime, requiresReason, color, textColor, autoTextColor, hiddenFromToolbar].some(Boolean)) {
          return;
        }
        items.push({ code, name, requiresTime, requiresReason, color, textColor, autoTextColor, hiddenFromToolbar });
      });
    }
    return { items };
  }

  async function parseOvertimeSettingsWorkbook(arrayBuffer) {
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);
    const sheet = workbook.getWorksheet("加班設定") || workbook.worksheets[0];
    const items = [];
    if (sheet) {
      sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) {
          return;
        }
        const name = getCellDisplayValue(row.getCell(1));
        const startTime = normalizeImportedTime(row.getCell(2).value);
        const endTime = normalizeImportedTime(row.getCell(3).value);
        const useRest1 = normalizeImportedBoolean(getCellDisplayValue(row.getCell(4)));
        const rest1StartTime = normalizeImportedTime(row.getCell(5).value);
        const rest1EndTime = normalizeImportedTime(row.getCell(6).value);
        const useRest2 = normalizeImportedBoolean(getCellDisplayValue(row.getCell(7)));
        const rest2StartTime = normalizeImportedTime(row.getCell(8).value);
        const rest2EndTime = normalizeImportedTime(row.getCell(9).value);
        const color = getCellDisplayValue(row.getCell(10));
        const textColor = getCellDisplayValue(row.getCell(11));
        const autoTextColor = normalizeImportedBoolean(getCellDisplayValue(row.getCell(12)));
        const hiddenFromToolbar = normalizeImportedBoolean(getCellDisplayValue(row.getCell(13)));
        if (![name, startTime, endTime, useRest1, rest1StartTime, rest1EndTime, useRest2, rest2StartTime, rest2EndTime, color, textColor, autoTextColor, hiddenFromToolbar].some(Boolean)) {
          return;
        }
        items.push({ name, startTime, endTime, useRest1, rest1StartTime, rest1EndTime, useRest2, rest2StartTime, rest2EndTime, color, textColor, autoTextColor, hiddenFromToolbar });
      });
    }
    return { items };
  }

  function buildMealEmployeeRows(report, details) {
    const companySubsidy = Number(report.companySubsidy || 55);
    const employees = new Map();
    details.forEach((row) => {
      const key = String(row.employeeId || row.employeeCode || row.employeeName || "");
      if (!key) return;
      const current = employees.get(key) || {
        employeeName: row.employeeName || "",
        employeeCode: row.employeeCode || "",
        dates: new Set(),
        subsidy: 0,
        amount: 0
      };
      const quantity = Number(row.quantity || 0);
      const amount = Number(row.amount ?? (quantity * Number(row.unitPrice || 0))) || 0;
      if (quantity > 0 && row.date && !current.dates.has(row.date)) {
        current.dates.add(row.date);
        current.subsidy += Number(row.companySubsidy || companySubsidy);
      }
      current.amount += amount;
      if (!current.employeeName && row.employeeName) current.employeeName = row.employeeName;
      if (!current.employeeCode && row.employeeCode) current.employeeCode = row.employeeCode;
      employees.set(key, current);
    });
    return [...employees.values()].map((row) => ({
      employeeName: row.employeeName,
      employeeCode: row.employeeCode,
      lunchAmount: row.amount - row.subsidy,
      lunchCount: row.dates.size
    })).sort((a, b) => (
      String(a.employeeName).localeCompare(String(b.employeeName), "zh-Hant")
      || String(a.employeeCode).localeCompare(String(b.employeeCode))
    ));
  }

  function styleMealExportSheet(sheet) {
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 10 } };
    sheet.columns = Array.from({ length: 10 }, (_, index) => ({ width: index === 0 ? 18 : index === 1 ? 16 : 14 }));
    sheet.getColumn(2).numFmt = "@";
    sheet.getColumn(10).numFmt = "@";
    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber > 1) row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    });
  }

  async function createMealReportWorkbook(report = {}) {
    const details = Array.isArray(report.exportDetails) ? report.exportDetails : [];
    if (!details.length) return null;
    const rows = buildMealEmployeeRows(report, details);
    if (!rows.length) return null;
    await ensureExcelJS();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "福圓號";
    workbook.created = new Date();
    const sheet = workbook.addWorksheet("訂餐統計");
    const reportDate = String(report.toDate || "").replace(/[^0-9]/g, "").slice(0, 8);
    sheet.addRow(["員工姓名", "員工編號", "早餐金額", "午餐金額", "晚餐金額", "早餐份數", "午餐份數", "晚餐份數", "總計", "日期"]);
    rows.forEach((row) => {
      sheet.addRow([row.employeeName, row.employeeCode, "", row.lunchAmount, "", "", row.lunchCount, "", "", reportDate]);
    });
    styleMealExportSheet(sheet);
    return workbook;
  }

  async function workbookToBlob(workbook) {
    const buffer = await workbook.xlsx.writeBuffer();
    return new Blob(
      [buffer],
      { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }
    );
  }

  function runSelfCheck() {
    const payload = {
      state: { departments: [] },
      exportRows: [
        {
          employee_code: "SELF_CHECK",
          employee_name: "Self Check",
          home_department_id: null,
          pay_by_day: false,
          work_date: "2026-07-17",
          leave_type_id: "leave-rest",
          leave_code: "0047",
          leave_name: "休息日",
          leave_all_day: true,
          overtime_type_id: "overtime-id",
          overtime_start_time: "18:00:00",
          overtime_end_time: "20:00:00",
          overtime_use_rest_1: false,
          overtime_use_rest_2: false
        },
        {
          employee_code: "SELF_CHECK",
          employee_name: "Self Check",
          home_department_id: null,
          pay_by_day: false,
          work_date: "2026-07-18",
          leave_type_id: "leave-off",
          leave_code: "0036",
          leave_name: "例假",
          leave_all_day: true
        }
      ]
    };
    const csv = buildSapLeaveCsvContent(payload);
    if (!csv.includes("REST") || !csv.includes("OFF")) {
      throw new Error("browser exporter self-check failed");
    }
    if (normalizeImportedDate("2025/01/02") !== "2025-01-02") {
      throw new Error("browser exporter date self-check failed");
    }
    if (getOvertimeExportRows(payload).length !== 1) {
      throw new Error("browser exporter overtime rows self-check failed");
    }
  }

  runSelfCheck();

  window.schedulerBrowserExporter = {
    ensureExcelJS,
    buildSapLeaveCsvContent,
    getSapLeaveExportRows,
    getOvertimeExportRows,
    getSpecialAttendanceExportRows,
    getLeaveExportRows,
    createScheduleWorkbook,
    createOvertimeWorkbook,
    createSpecialAttendanceWorkbook,
    getAttendanceReviewWorkbookRows,
    createAttendanceReviewWorkbook,
    createLeaveWorkbook,
    createMemberWorkbook,
    createDepartmentWorkbook,
    createShiftWorkbook,
    createLeaveSettingsWorkbook,
    createOvertimeSettingsWorkbook,
    createMealReportWorkbook,
    parseMemberWorkbook,
    parseDepartmentWorkbook,
    parseShiftWorkbook,
    parseLeaveSettingsWorkbook,
    parseOvertimeSettingsWorkbook,
    workbookToBlob
  };
})();
;

/* ===== rest-compliance.js ===== */
(function initRestCompliance(globalScope) {
  const REGULAR_HOLIDAY_CODE = "0036";
  const REST_DAY_CODE = "0047";
  const DEFAULT_WEEK_START = 0;

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function toDateString(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function createDate(year, month, day) {
    return new Date(year, month, day);
  }

  function addDays(date, count) {
    const next = new Date(date);
    next.setDate(next.getDate() + count);
    return next;
  }

  function startOfWeek(date, weekStart = DEFAULT_WEEK_START) {
    const offset = (date.getDay() - weekStart + 7) % 7;
    return addDays(date, -offset);
  }

  function endOfWeek(date, weekStart = DEFAULT_WEEK_START) {
    return addDays(startOfWeek(date, weekStart), 6);
  }

  function buildCalendarWeeks(year, month, weekStart = DEFAULT_WEEK_START) {
    const monthStart = createDate(year, month, 1);
    const monthEnd = createDate(year, month + 1, 0);
    const rangeStart = startOfWeek(monthStart, weekStart);
    const rangeEnd = endOfWeek(monthEnd, weekStart);
    const weeks = [];
    let cursor = new Date(rangeStart);

    while (cursor <= rangeEnd) {
      const dates = [];
      for (let index = 0; index < 7; index += 1) {
        dates.push(toDateString(addDays(cursor, index)));
      }
      weeks.push({
        startDate: dates[0],
        endDate: dates[6],
        dates
      });
      cursor = addDays(cursor, 7);
    }

    return weeks;
  }

  function buildDayMap(days) {
    return new Map((Array.isArray(days) ? days : []).map((day) => [day.date, day]));
  }

  function isHireOrLeaveWeek(member, week) {
    return Boolean(
      (member.hireDate && week.dates.includes(member.hireDate)) ||
      (member.leaveDate && week.dates.includes(member.leaveDate))
    );
  }

  function isWorkDay(day) {
    return Boolean(day.active && (day.hasShift || day.hasOvertime));
  }

  function pushIssue(issues, issue) {
    issues.push(issue);
  }

  function findWeekForDate(weeks, dateString) {
    return weeks.find((week) => week.dates.includes(dateString)) || null;
  }

  function buildWeekDays(week, dayMap) {
    return week.dates.map((date) => ({ date, ...(dayMap.get(date) || {}) }));
  }

  function checkHireOrLeaveWeek(member, week, dayMap, issues) {
    const weekDays = buildWeekDays(week, dayMap);
    const protectionDays = weekDays.filter((day) => (
      !day.active ||
      day.leaveCode === REGULAR_HOLIDAY_CODE ||
      day.leaveCode === REST_DAY_CODE
    ));

    if (protectionDays.length >= 2) {
      return;
    }

    pushIssue(issues, {
      severity: "error",
      type: "insufficient_non_employment_or_rest_days",
      memberId: member.memberId,
      memberName: member.memberName,
      memberCode: member.memberCode || "",
      weekStart: week.startDate,
      weekEnd: week.endDate,
      message: "到職/離職週未在職日＋例假＋休息日少於 2 天"
    });
  }

  function checkSlidingConsecutiveWorkDays(member, weeks, slidingDayMap, issues, maxConsecutiveWorkDays, reportStartDate, reportEndDate) {
    const dates = [...slidingDayMap.keys()].sort();
    let streak = 0;
    let streakStartDate = "";
    let reportedCurrentStreak = false;

    dates.forEach((dateString) => {
      const week = findWeekForDate(weeks, dateString);
      const day = { date: dateString, ...(slidingDayMap.get(dateString) || {}) };
      if (isWorkDay(day)) {
        if (streak === 0) {
          streakStartDate = dateString;
          reportedCurrentStreak = false;
        }
        streak += 1;
        if (
          streak > maxConsecutiveWorkDays &&
          dateString >= reportStartDate &&
          dateString <= reportEndDate &&
          !reportedCurrentStreak
        ) {
          pushIssue(issues, {
            severity: "error",
            type: "consecutive_work_days_exceeded",
            memberId: member.memberId,
            memberName: member.memberName,
            memberCode: member.memberCode || "",
            weekStart: week?.startDate || dateString,
            weekEnd: week?.endDate || dateString,
            date: dateString,
            streakStartDate,
            streakLength: streak,
            message: `連續出勤超過 ${maxConsecutiveWorkDays} 天`
          });
          reportedCurrentStreak = true;
        }
        return;
      }

      streak = 0;
      streakStartDate = "";
      reportedCurrentStreak = false;
    });
  }

  function checkRestCompliance(config) {
    const weeks = Array.isArray(config.weeks) && config.weeks.length
      ? config.weeks
      : buildCalendarWeeks(config.year, config.month, config.weekStart);
    const issues = [];
    const maxConsecutiveWorkDays = Math.max(1, Number(config.maxConsecutiveWorkDays) || 6);
    const reportStartDate = config.reportStartDate || weeks[0]?.startDate || "";
    const reportEndDate = config.reportEndDate || weeks[weeks.length - 1]?.endDate || "";
    let checkedWeeks = 0;
    let skippedWeeks = 0;

    (config.memberCalendars || []).forEach((member) => {
      const dayMap = buildDayMap(member.days);
      const slidingDayMap = buildDayMap(member.slidingDays || member.days);

      weeks.forEach((week) => {
        if (isHireOrLeaveWeek(member, week)) {
          skippedWeeks += 1;
          checkHireOrLeaveWeek(member, week, dayMap, issues);
          return;
        }

        const activeDays = buildWeekDays(week, dayMap).filter((day) => day.active);
        if (!activeDays.length) {
          return;
        }

        checkedWeeks += 1;
        const regularHolidays = activeDays.filter((day) => day.leaveCode === REGULAR_HOLIDAY_CODE);
        if (!regularHolidays.length) {
          pushIssue(issues, {
            severity: "error",
            type: "missing_regular_holiday",
            memberId: member.memberId,
            memberName: member.memberName,
            memberCode: member.memberCode || "",
            weekStart: week.startDate,
            weekEnd: week.endDate,
            message: "本週未標記例假"
          });
        }

        regularHolidays.forEach((day) => {
          if (!day.hasShift && !day.hasOvertime) {
            return;
          }
          pushIssue(issues, {
            severity: "warning",
            type: "regular_holiday_work",
            memberId: member.memberId,
            memberName: member.memberName,
            memberCode: member.memberCode || "",
            weekStart: week.startDate,
            weekEnd: week.endDate,
            date: day.date,
            message: "例假日有排班或加班，請確認是否符合第40條例外事由"
          });
        });
      });

      checkSlidingConsecutiveWorkDays(
        member,
        weeks,
        slidingDayMap,
        issues,
        maxConsecutiveWorkDays,
        reportStartDate,
        reportEndDate
      );
    });

    return {
      weeks,
      checkedWeeks,
      skippedWeeks,
      checkedMembers: (config.memberCalendars || []).length,
      issues
    };
  }

  const api = {
    REGULAR_HOLIDAY_CODE,
    REST_DAY_CODE,
    DEFAULT_WEEK_START,
    buildCalendarWeeks,
    checkRestCompliance
  };

  globalScope.restCompliance = api;
})(typeof window !== "undefined" ? window : globalThis);
;

/* ===== web-api.js ===== */
(function installWebSchedulerApi() {
  if (window.schedulerApi) {
    return;
  }

  const config = window.SCHEDULER_CONFIG || {};
  const exporter = window.schedulerBrowserExporter;
  const baseUrl = String(config.supabaseUrl || "").replace(/\/+$/, "");
  const anonKey = String(config.supabaseAnonKey || "");
  const documentId = String(config.documentId || "default");
  const sessionStorageKey = `scheduler.supabase.session.${baseUrl}`;
  const mobileSessionMaxIdleMs = 48 * 60 * 60 * 1000;
  const desktopSessionMaxIdleMs = 30 * 60 * 1000;

  if (!baseUrl || !anonKey || !exporter) {
    throw new Error("缺少 Supabase 設定");
  }

  let currentSession = null;
  let currentProfile = null;
  // A single in-memory snapshot makes page navigation independent from network latency.

      function compactExportDate(value) {
    return String(value || "").replace(/[^0-9]/g, "").slice(0, 8);
  }

  function makeRangeExportFileName(prefix, payload, extension) {
    return `${prefix}_${compactExportDate(payload.startDate)}-${compactExportDate(payload.endDate)}.${extension}`;
  }

  function formatOvertimeHoursAsTime(value) {
  const totalMinutes = Math.round(Number(value) * 60);
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return "";
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
}

function subtractOvertimeHoursFromClockTime(value, hours) {
  const match = String(value || "").match(/^([01]\d|2[0-3]):([0-5]\d)/);
  if (!match) return { time: "", previousDay: 0 };
  const startMinutes = Number(match[1]) * 60 + Number(match[2]);
  const overtimeMinutes = Math.round(Number(hours || 0) * 60);
  if (!Number.isFinite(overtimeMinutes) || overtimeMinutes <= 0) {
    return { time: `${match[1]}:${match[2]}`, previousDay: 0 };
  }
  const shiftedMinutes = startMinutes - overtimeMinutes;
  const normalizedMinutes = ((shiftedMinutes % 1440) + 1440) % 1440;
  return {
    time: `${String(Math.floor(normalizedMinutes / 60)).padStart(2, "0")}:${String(normalizedMinutes % 60).padStart(2, "0")}`,
    previousDay: shiftedMinutes < 0 ? 1 : 0
  };
}

  function addMinutesToClockTime(value, minutesToAdd) {
    const match = String(value || "").match(/^([01]\d|2[0-3]):([0-5]\d)/);
    if (!match) return "";
    const baseMinutes = Number(match[1]) * 60 + Number(match[2]);
    const delta = Number(minutesToAdd || 0);
    if (!Number.isFinite(delta)) return `${match[1]}:${match[2]}`;
    const normalizedMinutes = ((baseMinutes + Math.round(delta)) % 1440 + 1440) % 1440;
    return `${String(Math.floor(normalizedMinutes / 60)).padStart(2, "0")}:${String(normalizedMinutes % 60).padStart(2, "0")}`;
  }

  function downloadBlob(blob, fileName) {
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  function pickFile(accept) {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = accept;
      input.style.display = "none";
      document.body.appendChild(input);
      input.addEventListener("change", () => {
        const file = input.files?.[0] || null;
        input.remove();
        resolve(file);
      }, { once: true });
      input.click();
    });
  }

  function normalizeSession(payload) {
    if (!payload?.access_token || !payload?.user) {
      return null;
    }
    return {
      access_token: payload.access_token,
      refresh_token: payload.refresh_token || "",
      token_type: payload.token_type || "bearer",
      expires_in: Number(payload.expires_in || 0),
      expires_at: Number(payload.expires_at || 0),
      user: payload.user
    };
  }

  function isTabletDevice() {
    const userAgent = navigator.userAgent || "";
    const touchPoints = Number(navigator.maxTouchPoints || 0);
    const isIPad = /iPad/i.test(userAgent)
      || (/Macintosh/i.test(userAgent) && touchPoints > 1);
    const isAndroidTablet = /Android/i.test(userAgent) && !/Mobile|Mobi/i.test(userAgent);
    return Boolean(isIPad || isAndroidTablet || /Tablet|Silk/i.test(userAgent));
  }

  function isPhoneDevice() {
    const userAgent = navigator.userAgent || "";
    const isTablet = isTabletDevice();
    const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches;
    const narrowTouch = !isTablet && coarsePointer && navigator.maxTouchPoints > 0 && Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight) <= 820;
    return Boolean(
      navigator.userAgentData?.mobile
        || narrowTouch
        || (!isTablet && /Android|iPhone|iPod|Windows Phone|Mobi|Mobile/i.test(userAgent))
    );
  }

  function getSessionStore() {
    return isPhoneDevice() ? localStorage : sessionStorage;
  }

  function getSessionMaxIdleMs() {
    return isPhoneDevice() ? mobileSessionMaxIdleMs : desktopSessionMaxIdleMs;
  }

  function readStoredSession() {
    try {
      const stored = JSON.parse(getSessionStore().getItem(sessionStorageKey) || "null");
      const session = normalizeSession(stored?.session || stored);
      const lastActivityAt = Number(stored?.lastActivityAt || 0);
      if (!session || !lastActivityAt || Date.now() - lastActivityAt >= getSessionMaxIdleMs()) {
        clearSession();
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }

  function persistSession(session, { preserveActivity = false } = {}) {
    // Token 更新、背景資料請求與重新整理都不得延長使用者閒置期限。
    const previousActivityAt = preserveActivity ? Number(readSessionMeta()?.lastActivityAt || 0) : 0;
    currentSession = normalizeSession(session);
    if (currentSession) {
      const lastActivityAt = previousActivityAt || Date.now();
      const store = getSessionStore();
      const otherStore = store === localStorage ? sessionStorage : localStorage;
      store.setItem(sessionStorageKey, JSON.stringify({
        session: currentSession,
        lastActivityAt,
        device: isTabletDevice() ? "tablet" : isPhoneDevice() ? "phone" : "desktop"
      }));
      otherStore.removeItem(sessionStorageKey);
      scheduleSessionExpiry(lastActivityAt);
    } else {
      clearSession();
    }
  }

  function clearSession() {
    currentSession = null;
    currentProfile = null;
    lastActivityWriteAt = 0;
    if (sessionIdleTimer !== null) {
      clearTimeout(sessionIdleTimer);
      sessionIdleTimer = null;
    }
    localStorage.removeItem(sessionStorageKey);
    sessionStorage.removeItem(sessionStorageKey);
  }

  function readSessionMeta() {
    try {
      return JSON.parse(getSessionStore().getItem(sessionStorageKey) || "null");
    } catch {
      return null;
    }
  }

  function isSessionIdleExpired() {
    const stored = readSessionMeta();
    const lastActivityAt = Number(stored?.lastActivityAt || 0);
    return Boolean(currentSession && (!lastActivityAt || Date.now() - lastActivityAt >= getSessionMaxIdleMs()));
  }

  let sessionIdleTimer = null;
  let lastActivityWriteAt = 0;

  function scheduleSessionExpiry(lastActivityAt) {
    if (sessionIdleTimer !== null) clearTimeout(sessionIdleTimer);
    sessionIdleTimer = null;
    if (!currentSession) return;
    const remainingMs = lastActivityAt + getSessionMaxIdleMs() - Date.now();
    sessionIdleTimer = setTimeout(() => {
      sessionIdleTimer = null;
      if (isSessionIdleExpired()) {
        expireSession();
      } else if (currentSession) {
        scheduleSessionExpiry(Number(readSessionMeta()?.lastActivityAt || 0));
      }
    }, Math.max(1, remainingMs));
  }

  function expireSession() {
    if (!currentSession) return;
    clearSession();
    window.dispatchEvent(new CustomEvent("scheduler-session-expired"));
  }

  function assertSessionActive() {
    if (isSessionIdleExpired()) {
      expireSession();
      throw new Error("登入已逾時，請重新登入");
    }
    if (!currentSession) throw new Error("請先登入");
  }

  function touchSession() {
    if (!currentSession) return;
    // 背景分頁睡眠後的首次點擊不能復活過期的登入。
    if (isSessionIdleExpired()) {
      expireSession();
      return;
    }
    const now = Date.now();
    if (now - lastActivityWriteAt < 1000) return;
    persistSession(currentSession);
    lastActivityWriteAt = now;
  }

  function buildHeaders(options = {}) {
    const { auth = false, contentType = true, extra = {} } = options;
    const headers = {
      apikey: anonKey,
      ...extra
    };
    if (auth && currentSession?.access_token) {
      headers.Authorization = `Bearer ${currentSession.access_token}`;
    }
    if (contentType) {
      headers["Content-Type"] = "application/json";
    }
    return headers;
  }

  async function readError(response) {
    const text = await response.text();
    if (!text) {
      return `HTTP ${response.status}`;
    }
    try {
      const parsed = JSON.parse(text);
      return parsed.message || parsed.error_description || parsed.error || text;
    } catch {
      return text;
    }
  }

  async function requestJson(pathname, options = {}) {
    if (options.auth) {
      assertSessionActive();
    }
    const response = await fetch(`${baseUrl}${pathname}`, {
      ...options,
      headers: buildHeaders({
        auth: options.auth,
        contentType: options.contentType !== false,
        extra: options.headers || {}
      })
    });
    if (!response.ok) {
      throw Object.assign(new Error(await readError(response)), { status: response.status });
    }
    if (response.status === 204) {
      return null;
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  async function requestFunction(functionName, payload, { retryTransientOnce = false } = {}) {
    for (let attempt = 0; ; attempt += 1) {
      assertSessionActive();
      let response;
      try {
        response = await fetch(`${baseUrl}/functions/v1/${functionName}`, {
          method: "POST",
          cache: "no-store",
          headers: buildHeaders({
            auth: true,
            extra: {
              Accept: "application/json"
            }
          }),
          body: JSON.stringify(payload || {})
        });
      } catch (error) {
        if (retryTransientOnce && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        throw error;
      }
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(`尚未部署 ${functionName} Edge Function`);
        }
        const message = await readError(response);
        if (retryTransientOnce && attempt === 0 && [502, 503, 504].includes(response.status)) {
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        throw new Error(message);
      }
      const text = await response.text();
      return text ? JSON.parse(text) : null;
    }
  }

  function isUuid(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || "").trim());
  }

  function optionalUuid(value, label) {
    const text = String(value || "").trim();
    if (!text) {
      return null;
    }
    if (!isUuid(text)) {
      throw new Error(`${label}識別碼格式錯誤`);
    }
    return text;
  }

  async function callRpc(functionName, payload = {}, options = {}) {
    const { prefer = "return=representation" } = options;
    return requestJson(`/rest/v1/rpc/${functionName}`, {
      method: "POST",
      auth: true,
      headers: {
        Accept: "application/json",
        Prefer: prefer
      },
      body: JSON.stringify(payload || {})
    });
  }

  const RPC_PAGE_SIZE = 1000;

  async function callRpcAllRows(functionName, payload = {}) {
    const rows = [];
    let offset = 0;
    while (true) {
      const page = await callRpc(functionName, {
        ...payload,
        p_offset: offset,
        p_limit: RPC_PAGE_SIZE
      }) || [];
      if (!Array.isArray(page)) {
        throw new Error(`${functionName} 回傳格式錯誤`);
      }
      rows.push(...page);
      if (page.length < RPC_PAGE_SIZE) {
        break;
      }
      offset += page.length;
    }
    return rows;
  }

  async function getVietnameseLabels() {
    ensureSignedIn();
    return callRpc("get_vietnamese_labels_v1", {}) || {};
  }

  async function saveVietnameseLabel(entity, id, value) {
    ensureSignedIn();
    return callRpc("save_vietnamese_label_v1", {
      p_entity: String(entity || "").trim(),
      p_id: String(id || "").trim(),
      p_value: String(value || "").trim()
    });
  }

  async function getMyProfileRow() {
    const rows = await callRpc("get_my_profile_v3", {}, { auth: true }) || [];
    return rows[0] || null;
  }

      async function getEmployeeAdminDirectoryRows() {
    ensureSignedIn();
    return callRpc("get_employee_admin_directory_v3", {}) || [];
  }


  
  function ensureSignedIn() {
    if (!currentSession?.user) {
      throw new Error("請先登入");
    }
  }

    async function refreshSessionIfNeeded() {
    assertSessionActive();
    if (!currentSession.refresh_token) {
      return currentSession;
    }
    if (currentSession.expires_at && Date.now() < (currentSession.expires_at - 60) * 1000) {
      return currentSession;
    }
    const payload = await requestJson("/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      body: JSON.stringify({
        refresh_token: currentSession.refresh_token
      })
    });
    assertSessionActive();
    persistSession(payload, { preserveActivity: true });
    return currentSession;
  }

  async function fetchProfile(userId) {
    const profile = await getMyProfileRow();
    return profile?.id === userId ? profile : null;
  }

  async function refreshAuthContext() {
    currentProfile = null;
    if (!currentSession?.user) {
      return {
        session: null,
        profile: null
      };
    }
    await refreshSessionIfNeeded();
    currentProfile = await fetchProfile(currentSession.user.id);
    if (!currentProfile) {
      throw new Error("帳號尚未綁定身份");
    }
    assertProfileCanLogin(currentProfile);
    return {
      session: currentSession,
      profile: currentProfile
    };
  }

  async function initializeAuth() {
    persistSession(readStoredSession(), { preserveActivity: true });
    if (!currentSession?.user) {
      return { session: null, profile: null };
    }
    try {
      return await refreshAuthContext();
    } catch {
      clearSession();
      return { session: null, profile: null };
    }
  }

  function buildLocalLoginEmail(employeeCode) {
    const exactCode = String(employeeCode ?? "");
    if (!exactCode || exactCode !== exactCode.trim() || !/^[A-Za-z0-9._-]+$/.test(exactCode)) {
      return "";
    }
    return `${exactCode.toLowerCase()}@local.invalid`;
  }

  ["pointerdown", "keydown", "touchstart"].forEach((eventName) => {
    document.addEventListener(eventName, () => touchSession(), {
      capture: true,
      passive: eventName === "touchstart"
    });
  });
  // 重新取得焦點不算使用者操作；僅補檢查背景分頁可能延遲的計時器。
  function checkIdleOnReturn() {
    if (isSessionIdleExpired()) expireSession();
  }
  window.addEventListener("focus", checkIdleOnReturn);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkIdleOnReturn();
  });

  async function signIn(loginAccount, password) {
    const employeeCode = String(loginAccount ?? "");
    const email = buildLocalLoginEmail(employeeCode);
    if (!email) {
      throw new Error("工號格式錯誤");
    }
    const payload = await requestJson("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({
        email,
        password
      })
    });
    persistSession(payload);
    try {
      return await refreshAuthContext();
    } catch (error) {
      clearSession();
      throw error;
    }
  }

  async function signOut() {
    if (currentSession?.access_token) {
      try {
        await requestJson("/auth/v1/logout", {
          method: "POST",
          auth: true,
          contentType: false
        });
      } catch {
        // logout 失敗時仍直接清本機 session，避免使用者卡住；若要更嚴謹可再補重試。
      }
    }
    clearSession();
    return { session: null, profile: null };
  }

  async function changePassword(newPassword) {
    ensureSignedIn();
    await requestJson("/auth/v1/user", {
      method: "PUT",
      auth: true,
      body: JSON.stringify({
        password: String(newPassword || "")
      })
    });
    return { ok: true };
  }

  function nullableDate(value) {
    const text = String(value || "").trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
  }

  function nullableTime(value) {
    const text = String(value || "").trim();
    return /^\d{2}:\d{2}$/.test(text) ? text : null;
  }

  function clampInteger(value, min, max, fallback = min) {
    const numeric = Number(value);
    if (!Number.isInteger(numeric)) {
      return fallback;
    }
    return Math.min(max, Math.max(min, numeric));
  }

  function normalizeTextArray(value) {
    if (Array.isArray(value)) {
      return value.map((item) => String(item || "").trim()).filter(Boolean);
    }
    const text = String(value || "").trim();
    if (!text) {
      return [];
    }
    const body = text.startsWith("{") && text.endsWith("}") ? text.slice(1, -1) : text;
    // scheduler ids do not contain commas; use a full Postgres array parser if that changes.
    return body
      .split(",")
      .map((item) => item.trim().replace(/^"|"$/g, "").replace(/\\"/g, "\""))
      .filter(Boolean);
  }

  function notInFilter(values) {
    const list = [...new Set((values || []).map((value) => String(value || "").trim()).filter(Boolean))];
    return list.length ? `not.${buildInFilter(list)}` : "not.is.null";
  }

  function makeScheduleKey(memberId, workDate) {
    const [yearText, monthText, dayText] = String(workDate || "").split("-");
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    if (!memberId || !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
      return "";
    }
    return `${memberId}_${year}_${month - 1}_${day}`;
  }

  function parseScheduleKey(key) {
    const parts = String(key || "").split("_");
    if (parts.length < 4) {
      return null;
    }
    const memberId = parts.slice(0, -3).join("_");
    const year = Number(parts[parts.length - 3]);
    const month = Number(parts[parts.length - 2]);
    const day = Number(parts[parts.length - 1]);
    if (!memberId || !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
      return null;
    }
    return {
      memberId,
      workDate: `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      year,
      month: month + 1
    };
  }

  function makeScheduleEntryKey(memberId, workDate) {
    return `${memberId || ""}|${workDate || ""}`;
  }

  function toDateObject(dateString) {
    const [year, month, day] = String(dateString || "").split("-").map(Number);
    if (!year || !month || !day) {
      return null;
    }
    return new Date(year, month - 1, day);
  }

  function toDateStringFromDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function taipeiDateString(date = new Date()) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Taipei",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
  }

  function addDaysToDateString(dateString, count) {
    const date = toDateObject(dateString);
    if (!date) {
      return "";
    }
    date.setDate(date.getDate() + count);
    return toDateStringFromDate(date);
  }

  function diffDays(startDateString, endDateString) {
    const start = toDateObject(startDateString);
    const end = toDateObject(endDateString);
    if (!start || !end) {
      return 0;
    }
    return Math.floor((end - start) / (24 * 60 * 60 * 1000));
  }

  function getScheduleLoadRange(settings = {}) {
    const today = toDateStringFromDate(new Date());
    const anchorDate = toDateObject(settings.eight_week_start_date) ? settings.eight_week_start_date : today;
    const periods = Math.floor(diffDays(anchorDate, today) / 56);
    const visibleStart = addDaysToDateString(anchorDate, periods * 56) || today;
    return {
      startDate: visibleStart,
      endDate: addDaysToDateString(visibleStart, 55)
    };
  }

  function getScheduleEntryFilters(range = {}) {
    const filters = {};
    const startDate = toDateObject(range.startDate) ? range.startDate : "";
    const endDate = toDateObject(range.endDate) ? range.endDate : "";
    if (startDate && endDate) {
      filters.and = `(work_date.gte.${startDate},work_date.lte.${endDate})`;
    } else if (startDate) {
      filters.work_date = `gte.${startDate}`;
    } else if (endDate) {
      filters.work_date = `lte.${endDate}`;
    }
    return filters;
  }

  function mapScheduleRows(scheduleEntryRows = [], members = []) {
    const memberIds = new Set((members || []).map((member) => member.id).filter(Boolean));
    const schedule = {};
    (scheduleEntryRows || []).forEach((row) => {
      if (memberIds.size && !memberIds.has(row.member_id)) {
        return;
      }
      const key = makeScheduleKey(row.member_id, row.work_date);
      if (!key) {
        return;
      }
      const shift = row.shift_type_id || null;
      const leave = row.leave_type_id || null;
      const overtime = row.overtime_type_id || null;
      if (!shift && !leave && !overtime) {
        return;
      }
      schedule[key] = {
        shift,
        leave,
        overtime,
        leaveMeta: leave ? {
          allDay: row.leave_all_day !== false,
          startTime: (row.leave_start_time || "").slice(0, 5),
          endTime: (row.leave_end_time || "").slice(0, 5),
          reasonEnabled: Boolean(row.leave_reason),
          reason: row.leave_reason || ""
        } : null,
        overtimeMeta: overtime ? {
          startTime: (row.overtime_start_time || "").slice(0, 5),
          endTime: (row.overtime_end_time || "").slice(0, 5),
          useRest1: Boolean(row.overtime_use_rest_1),
          rest1StartTime: (row.overtime_rest_1_start_time || "").slice(0, 5),
          rest1EndTime: (row.overtime_rest_1_end_time || "").slice(0, 5),
          useRest2: Boolean(row.overtime_use_rest_2),
          rest2StartTime: (row.overtime_rest_2_start_time || "").slice(0, 5),
          rest2EndTime: (row.overtime_rest_2_end_time || "").slice(0, 5),
          reason: row.overtime_reason || ""
        } : null
      };
    });
    return schedule;
  }

  function normalizeScheduleLoadedRanges(ranges = []) {
    return (Array.isArray(ranges) ? ranges : [])
      .map((range) => ({
        startDate: toDateObject(range?.startDate) ? range.startDate : "",
        endDate: toDateObject(range?.endDate) ? range.endDate : ""
      }))
      .filter((range) => range.startDate && range.endDate && range.startDate <= range.endDate);
  }

  
  
  async function getDepartmentAttendanceSettings() {
    ensureSignedIn();
    const rows = await callRpc("get_department_attendance_settings_v3", {}) || [];
    return rows.map((row) => ({
      departmentId: row.department_id,
      address: row.address || "",
      latitude: row.latitude,
      longitude: row.longitude,
      attendanceEnabled: Boolean(row.attendance_enabled),
      publicIp: row.public_ip || ""
    }));
  }

  async function getTodayAttendance() {
    ensureSignedIn();
    return requestFunction("attendance-clock", {
      action: "today"
    });
  }

  async function clockAttendance(action, position = {}) {
    ensureSignedIn();
    return requestFunction("attendance-clock", {
      action,
      deviceType: isPhoneDevice() ? "phone" : "desktop",
      latitude: position.latitude,
      longitude: position.longitude,
      accuracy: position.accuracy,
      geolocationError: position.geolocationError || ""
    });
  }

  async function getPersonalRecords(filters = {}) {
    ensureSignedIn();
    return requestFunction("attendance-ledger", { action: "personal_list", ...filters });
  }

  async function savePersonalAttendanceDay(payload = {}) {
    ensureSignedIn();
    const result = await requestFunction("attendance-ledger", { action: "personal_save", ...payload });
    return result;
  }

  async function getAttendanceReviewList(filters = {}) {
    ensureSignedIn();
    return requestFunction("attendance-review-groups", {
      ...filters, action: "review_list", includeAllRows: filters.includeAllRows === true
    }, { retryTransientOnce: true });
  }

  async function saveAttendanceCommonNotes(payload = {}) {
    ensureSignedIn();
    return requestFunction("attendance-review-groups", { action: "common_notes_save", ...payload });
  }

  async function saveAttendanceReviewRecord(payload = {}) {
    ensureSignedIn();
    const result = await requestFunction("attendance-review-groups", { action: "review_save", ...payload });
    return result;
  }

  async function setAttendanceReviewed(payload = {}) {
    ensureSignedIn();
    const result = await requestFunction("attendance-review-groups", { action: "review_set", ...payload });
    return result;
  }

  async function getAttendanceHistory(recordId) {
    ensureSignedIn();
    return requestFunction("attendance-review-groups", { action: "history", recordId });
  }

  async function deleteAttendanceHistory(recordId, logId) {
    ensureSignedIn();
    return requestFunction("attendance-review-groups", { action: "history_delete", recordId, logId });
  }

      async function getTodayMealOrder() {
    ensureSignedIn();
    return requestFunction("meal-order", {
      action: "today_status"
    });
  }

  async function saveTodayMealOrder(payload = {}) {
    ensureSignedIn();
    return requestFunction("meal-order", {
      action: "save",
      items: Array.isArray(payload.items) ? payload.items : [],
      note: payload.note || ""
    });
  }

  async function getMealStatsReport(filters = {}) {
    return getMealReport(filters);
  }

        async function cancelTodayMealOrder() {
    ensureSignedIn();
    return requestFunction("meal-cancel-v2", {});
  }

  async function getMealAdminSettings(groupId) {
    ensureSignedIn();
    return requestFunction("meal-order", {
      action: "admin_settings", groupId
    });
  }

  async function saveMealAdminSettings(payload = {}) {
    ensureSignedIn();
    return requestFunction("meal-order", {
      action: "save_admin_settings", groupId: payload.groupId,
      products: Array.isArray(payload.products) ? payload.products : [],
      dailyCutoffTime: payload.dailyCutoffTime || "10:30",
      companySubsidy: Number(payload.companySubsidy)
    });
  }

  async function deleteMealProduct(productId, groupId) {
    ensureSignedIn();
    return requestFunction("meal-order", {
      action: "delete_admin_product", groupId,
      productId: String(productId || "")
    });
  }

  async function getMealReport(filters = {}) {
    ensureSignedIn();
    return requestFunction("meal-report-v2", filters);
  }

  
  
  function assertProfileCanLogin(profile) {
    const today = taipeiDateString();
    const effectiveEndDate = profile?.leave_date ? addDaysToDateString(profile.leave_date, 5) : "";
    if ((profile.hire_date && today < profile.hire_date) || (effectiveEndDate && today > effectiveEndDate)) {
      throw new Error("此帳號目前不在有效期間，無法登入");
    }
  }

  
  
  function mapDepartmentRows(rows = []) {
    return (rows || [])
      .filter((row) => row.id)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.name || "").localeCompare(String(b.name || "")))
      .map((row) => ({
        id: row.id,
        name: row.name || "",
        startDate: row.start_date || "",
        endDate: row.end_date || "",
        hiddenFromSchedule: Boolean(row.hidden_from_schedule),
        address: row.address || "",
        latitude: row.latitude ?? "",
        longitude: row.longitude ?? "",
        publicIp: row.public_ip || "",
        attendanceEnabled: Boolean(row.attendance_enabled),
        groupId: row.group_id || "",
        deleted: Boolean(row.deleted_at)
      }));
  }

    
  
  async function loadScheduleExportRows(startDate, endDate, groupId = null) {
    ensureSignedIn();
    const normalizedStart = nullableDate(startDate);
    const normalizedEnd = nullableDate(endDate);
    if (!normalizedStart || !normalizedEnd || normalizedStart > normalizedEnd) {
      throw new Error("匯出日期範圍不正確");
    }
    return callRpcAllRows("get_schedule_export_rows_v2", {
      p_group_id: groupId,
      p_start_date: normalizedStart,
      p_end_date: normalizedEnd
    });
  }

  function mapShiftRows(rows = []) {
    return (rows || [])
      .filter((row) => row.id)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.name || "").localeCompare(String(b.name || "")))
      .map((row) => ({
        id: row.id,
        name: row.name || "",
        color: row.color || "#378ADD",
        textColor: row.text_color || "",
        autoTextColor: row.auto_text_color !== false,
        startTime: (row.start_time || "").slice(0, 5),
        endTime: (row.end_time || "").slice(0, 5),
        hiddenFromToolbar: Boolean(row.hidden_from_toolbar) || Boolean(row.deleted_at),
        deleted: Boolean(row.deleted_at),
        requiredStaffCount: Math.max(0, Number(row.required_staff_count) || 0),
        applicableDeptId: row.applicable_department_id || "",
        positionRequirements: [],
        groupId: row.group_id || ""
      }));
  }

  function mapLeaveRows(rows = []) {
    return (rows || [])
      .filter((row) => row.id)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.code || "").localeCompare(String(b.code || "")))
      .map((row) => ({
        id: row.id,
        code: row.code || "",
        name: row.name || "",
        color: row.color || "#888780",
        textColor: row.text_color || "",
        autoTextColor: row.auto_text_color !== false,
        hiddenFromToolbar: Boolean(row.hidden_from_toolbar) || Boolean(row.deleted_at),
        deleted: Boolean(row.deleted_at),
        requiresTime: Boolean(row.requires_time),
        requiresReason: Boolean(row.requires_reason)
      }));
  }

  function mapOvertimeRows(rows = []) {
    return (rows || [])
      .filter((row) => row.id)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.name || "").localeCompare(String(b.name || "")))
      .map((row) => ({
        id: row.id,
        name: row.name || "加班",
        color: row.color || "#D85A30",
        textColor: row.text_color || "",
        autoTextColor: row.auto_text_color !== false,
        hiddenFromToolbar: Boolean(row.hidden_from_toolbar) || Boolean(row.deleted_at),
        deleted: Boolean(row.deleted_at),
        startTime: (row.start_time || "").slice(0, 5),
        endTime: (row.end_time || "").slice(0, 5),
        useRest1: Boolean(row.use_rest_1),
        rest1StartTime: (row.rest_1_start_time || "").slice(0, 5),
        rest1EndTime: (row.rest_1_end_time || "").slice(0, 5),
        useRest2: Boolean(row.use_rest_2),
        rest2StartTime: (row.rest_2_start_time || "").slice(0, 5),
        rest2EndTime: (row.rest_2_end_time || "").slice(0, 5)
      }));
  }

  function mapHolidayRows(rows = []) {
    return (rows || [])
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.holiday_date || "").localeCompare(String(b.holiday_date || "")))
      .map((row) => ({
        id: row.id,
        date: row.holiday_date || "",
        name: row.name || ""
      }));
  }

  function mapMemberDirectoryRows(profileRows = []) {
    return (profileRows || []).map((row) => {
      const departmentId = row.home_department_id || "";
      const scheduleShiftIds = normalizeTextArray(row.schedule_shift_ids)
        .filter((value, index, list) => value && list.indexOf(value) === index);
      return {
        id: row.id,
        code: row.employee_code || "",
        name: row.full_name || "",
        deptId: departmentId,
        scheduleShiftIds,
        positionId: "",
        proxyMemberId: "",
        hireDate: row.hire_date || "",
        leaveDate: row.leave_date || "",
        payByDay: Boolean(row.pay_by_day),
        fixedRestWeekday: clampInteger(row.fixed_rest_weekday, 0, 6, 0),
        monthlyRestDays: Math.max(0, Number(row.monthly_rest_days) || 0),
        roleId: row.access_role_id || "",
        groupId: row.group_id || "",
        deleted: Boolean(row.deleted_at)
      };
    });
  }

  async function loadEmployeeAdminDirectory() {
    ensureSignedIn();
    return mapMemberDirectoryRows(await getEmployeeAdminDirectoryRows());
  }

  function applyMemberOrder(members, orderedIds) {
    const list = Array.isArray(members) ? members : [];
    const ids = Array.isArray(orderedIds) ? orderedIds.map(String).filter(Boolean) : [];
    if (!ids.length) return list;
    const byId = new Map(list.map((member) => [String(member.id || ""), member]));
    const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
    const orderedSet = new Set(ids);
    return [...ordered, ...list.filter((member) => !orderedSet.has(String(member.id || "")))];
  }

    async function loadState() {
    ensureSignedIn();
    const bootstrap = await callRpc("get_scheduler_bootstrap_v3", { p_document_id: documentId });
    if (!bootstrap || typeof bootstrap !== "object") {
      throw new Error("無法載入班表基礎資料");
    }
    const settings = bootstrap.settings || {};
    const scheduleRange = getScheduleLoadRange(settings);
    const visibleStartDate = scheduleRange.startDate || taipeiDateString();
    const visibleStart = toDateObject(visibleStartDate);
    const scheduleEntryRows = await callRpcAllRows("get_schedule_entries_v3", {
      p_start_date: scheduleRange.startDate,
      p_end_date: scheduleRange.endDate
    });

    const departments = mapDepartmentRows(bootstrap.departments || []);
    const members = mapMemberDirectoryRows(bootstrap.members || []);
    return {
      year: visibleStart?.getFullYear() || new Date().getFullYear(),
      month: visibleStart?.getMonth() ?? new Date().getMonth(),
      selected: { type: null, id: null },
      deptFilter: "all",
      tableView: settings.table_view === "shift" ? "shift" : "member",
      tableDeptScopeFilter: "all",
      tableStatsVisible: settings.table_stats_visible !== false,
      scheduleStartDate: visibleStartDate,
      departments,
      members,
      shifts: mapShiftRows(bootstrap.shifts || []),
      leaves: mapLeaveRows(bootstrap.leaves || []),
      overtime: mapOvertimeRows(bootstrap.overtime || []),
      holidays: mapHolidayRows(bootstrap.holidays || []),
      rules: {
        weekStart: clampInteger(settings.week_start, 0, 6, 0),
        monthStartDay: clampInteger(settings.month_start_day, 1, 31, 1),
        eightWeekStartDate: settings.eight_week_start_date || ""
      },
      schedule: mapScheduleRows(scheduleEntryRows, members),
      scheduleLoadedRanges: [scheduleRange],
      accessBundle: await getGroupAccessBundle(),
      archiveRanges: Array.isArray(bootstrap.archiveRanges) ? bootstrap.archiveRanges : []
    };
  }


  
    async function syncMemberProfile(member, previousEmployeeCode = "") {
    ensureSignedIn();
    return requestFunction("member-auth-admin", {
      action: "upsert_member",
      member: {
        employeeCode: String(member?.code || "").trim(),
        fullName: member?.name || "",
        fullNameVi: member?.nameVi || "",
        groupId: member?.groupId || "",
        accessRoleId: member?.roleId || "",
        hireDate: member?.hireDate || null,
        leaveDate: member?.leaveDate || null,
        payByDay: Boolean(member?.payByDay),
        fixedRestWeekday: clampInteger(member?.fixedRestWeekday, 0, 6, 0),
        homeDepartmentId: member?.deptId || "",
        scheduleShiftIds: Array.isArray(member?.scheduleShiftIds) ? member.scheduleShiftIds : [],
        monthlyRestDays: Math.max(0, Number(member?.monthlyRestDays) || 0)
      },
      previousEmployeeCode: String(previousEmployeeCode || "").trim()
    });
  }


  async function resetMemberPassword(employeeCode) {
    ensureSignedIn();
    return requestFunction("member-auth-admin", {
      action: "reset_password",
      employeeCode: String(employeeCode || "").trim(),
      password: "0000"
    });
  }

  async function deleteMemberProfile(employeeCode, currentPassword = "") {
    ensureSignedIn();
    return requestFunction("member-auth-admin", {
      action: "delete_member",
      employeeCode: String(employeeCode || "").trim(),
      currentPassword: String(currentPassword || "")
    });
  }

  
    async function loadScheduleEntries(range = {}) {
    ensureSignedIn();
    const startDate = toDateObject(range.startDate) ? range.startDate : "";
    const endDate = toDateObject(range.endDate) ? range.endDate : "";
    if (!startDate || !endDate) throw new Error("schedule range is required");
    const rows = await callRpcAllRows("get_schedule_entries_v3", {
      p_start_date: startDate,
      p_end_date: endDate
    });
    const members = Array.isArray(range.members) ? range.members : [];
    return {
      schedule: mapScheduleRows(rows, members),
      scheduleLoadedRanges: [{ startDate, endDate }]
    };
  }

  async function saveDepartmentItem(department, sortOrder = 0) {
    ensureSignedIn();
    const result = await callRpc("save_department_v3", {
      p_department: { ...department, sortOrder }
    });
    await saveVietnameseLabel("department", department?.id, department?.nameVi || "");
    return result;
  }


    async function deleteDepartmentItem(departmentId) {
    ensureSignedIn();
    return callRpc("delete_department_v3", {
      p_department_id: String(departmentId || "").trim()
    });
  }


    async function saveShiftItem(shift, sortOrder = 0) {
    ensureSignedIn();
    const result = await callRpc("save_shift_v3", {
      p_shift: {
        ...shift,
        applicableDepartmentId: shift?.applicableDeptId || shift?.applicableDepartmentId || "",
        sortOrder
      }
    });
    await saveVietnameseLabel("shift", shift?.id, shift?.nameVi || "");
    return result;
  }


    async function saveCatalogItem(category, item, sortOrder = 0) {
    ensureSignedIn();
    const result = await callRpc("save_catalog_item_v3", {
      p_category: String(category || ""),
      p_item: { ...item, sortOrder }
    });
    if (String(category || "") === "leave") {
      await saveVietnameseLabel("leave", result?.id || item?.id, item?.nameVi || "");
    }
    return result;
  }


    async function deleteCatalogItem(category, itemId) {
    ensureSignedIn();
    return callRpc("delete_catalog_item_v3", {
      p_category: String(category || ""),
      p_item_id: String(itemId || "")
    });
  }


    async function saveScheduleEntryRows(rows) {
    const entries = (Array.isArray(rows) ? rows : []).filter((row) => row?.member_id && row?.work_date);
    if (!entries.length) return [];
    const session = currentSession;
    try {
      return await callRpc("save_schedule_entries_v3", { entries }) || [];
    } catch (error) {
      if (session !== currentSession || !(error instanceof TypeError || error instanceof SyntaxError || error.status >= 500)) throw error;
      // 斷線時可能已提交。重讀受影響的日期並比對，不自動重送寫入。
      const dates = entries.map(row => row.work_date).sort();
      const expected = mapScheduleRows(entries);
      const loaded = await loadScheduleEntries({ startDate: dates[0], endDate: dates.at(-1) })
        .catch(() => { throw new Error("連線中斷，儲存結果未確認，請重新載入班表"); });
      if (session !== currentSession || entries.some(row => {
        const key = makeScheduleKey(row.member_id, row.work_date);
        return JSON.stringify(expected[key]) !== JSON.stringify(loaded.schedule[key]);
      })) throw new Error("班表寫入結果與預期不符，請重新載入確認");
      return entries.filter(row => !row.delete_entry);
    }
  }


    async function saveScheduleCells(payloads) {
    ensureSignedIn();
    const rows = [];
    for (const payload of Array.isArray(payloads) ? payloads : []) {
      const profileMemberId = String(payload.memberId || "").trim();
      const workDate = nullableDate(payload.dateString || payload.workDate);
      if (!isUuid(profileMemberId) || !workDate) throw new Error("schedule cell member UUID and date are required");
      const deleteEntry = payload.deleteEntry === true;
      const slot = payload.slot && typeof payload.slot === "object" ? payload.slot : {};
      const shiftId = optionalUuid(slot.shift, "班別");
      const leaveId = optionalUuid(slot.leave, "假別");
      const overtimeId = optionalUuid(slot.overtime, "加班");
      if (deleteEntry) {
        rows.push({ member_id: profileMemberId, work_date: workDate, delete_entry: true });
        continue;
      }
      if (!shiftId && !leaveId && !overtimeId) {
        throw new Error("班表儲存內容不可空白");
      }
      const leaveAllDay = slot.leaveMeta?.allDay !== false;
      rows.push({
        member_id: profileMemberId,
        work_date: workDate,
        delete_entry: false,
        shift_type_id: shiftId,
        leave_type_id: leaveId,
        leave_all_day: leaveAllDay,
        leave_start_time: leaveId && !leaveAllDay ? nullableTime(slot.leaveMeta?.startTime) : null,
        leave_end_time: leaveId && !leaveAllDay ? nullableTime(slot.leaveMeta?.endTime) : null,
        leave_reason: leaveId ? slot.leaveMeta?.reason || null : null,
        overtime_type_id: overtimeId,
        overtime_start_time: overtimeId ? nullableTime(slot.overtimeMeta?.startTime) : null,
        overtime_end_time: overtimeId ? nullableTime(slot.overtimeMeta?.endTime) : null,
        overtime_use_rest_1: overtimeId ? Boolean(slot.overtimeMeta?.useRest1) : false,
        overtime_rest_1_start_time: overtimeId && slot.overtimeMeta?.useRest1 ? nullableTime(slot.overtimeMeta?.rest1StartTime) : null,
        overtime_rest_1_end_time: overtimeId && slot.overtimeMeta?.useRest1 ? nullableTime(slot.overtimeMeta?.rest1EndTime) : null,
        overtime_use_rest_2: overtimeId ? Boolean(slot.overtimeMeta?.useRest2) : false,
        overtime_rest_2_start_time: overtimeId && slot.overtimeMeta?.useRest2 ? nullableTime(slot.overtimeMeta?.rest2StartTime) : null,
        overtime_rest_2_end_time: overtimeId && slot.overtimeMeta?.useRest2 ? nullableTime(slot.overtimeMeta?.rest2EndTime) : null,
        overtime_reason: overtimeId ? slot.overtimeMeta?.reason || null : null
      });
    }
    const savedRows = await saveScheduleEntryRows(rows);
    const expectedKeys = new Set(rows
      .filter((row) => !row.delete_entry)
      .map((row) => makeScheduleEntryKey(row.member_id, row.work_date)));
    const savedKeys = new Set((Array.isArray(savedRows) ? savedRows : [])
      .map((row) => makeScheduleEntryKey(row.member_id, row.work_date)));
    const missingKeys = [...expectedKeys].filter((key) => !savedKeys.has(key));
    if (missingKeys.length) {
      throw new Error("班表資料未成功寫入，請重新操作");
    }
    return { ok: true, rows: savedRows };
  }


  async function reorderSettings(category, ids = []) {
    ensureSignedIn();
    return callRpc("reorder_settings_v3", {
      p_category: String(category || ""),
      p_ids: (Array.isArray(ids) ? ids : []).filter(isUuid)
    });
  }

  async function saveSchedulerPreferences(state) {
    ensureSignedIn();
    return callRpc("save_scheduler_preferences_v3", {
      p_document_id: documentId,
      p_settings: {
        currentYear: Number(state?.year) || new Date().getFullYear(),
        currentMonth: clampInteger(state?.month, 0, 11, new Date().getMonth()),
        deptFilter: state?.deptFilter || "all",
        tableView: state?.tableView === "shift" ? "shift" : "member",
        tableDeptScopeFilter: state?.tableDeptScopeFilter || "all",
        tableStatsVisible: state?.tableStatsVisible !== false,
        scheduleStartDate: nullableDate(state?.scheduleStartDate),
        weekStart: clampInteger(state?.rules?.weekStart, 0, 6, 0),
        monthStartDay: clampInteger(state?.rules?.monthStartDay, 1, 31, 1),
        eightWeekStartDate: nullableDate(state?.rules?.eightWeekStartDate)
      }
    });
  }

  async function saveHolidays(holidays = []) {
    ensureSignedIn();
    return callRpc("save_holidays_v3", {
      p_holidays: (Array.isArray(holidays) ? holidays : []).map((holiday) => ({
        id: holiday.id,
        date: holiday.date,
        name: holiday.name || "假日"
      }))
    });
  }

  async function saveScheduleCell(payload) {
    const result = await saveScheduleCells([payload]);
    return { ok: true, row: result.rows?.[0] || null };
  }

  async function getGroupAccessBundle() { return requestFunction("access-control", { action: "bundle" }) || {}; }
  async function saveSchedulePublication(groupId, publishedUntil) {
    ensureSignedIn();
    return callRpc("set_group_schedule_publication_v1", {
      p_group_id: groupId,
      p_published_until: publishedUntil
    });
  }
  async function getScheduleConditions(groupId) { return callRpc("get_schedule_conditions_v1", { p_group_id: groupId }) || []; }
  async function saveScheduleCondition(item) { return callRpc("save_schedule_condition_v1", { p_item: item }); }
  async function deleteScheduleCondition(conditionId) { return callRpc("delete_schedule_condition_v1", { p_condition_id: conditionId }); }
  async function getScheduleArchiveRanges() { return callRpc("get_schedule_archive_ranges_v1", {}) || []; }
  async function saveScheduleGroup(group) {
    const result = await callRpc("save_schedule_group_v1", { p_group: group });
    if (Object.hasOwn(group, "nameVi")) await saveVietnameseLabel("group", result?.group?.id || group?.id, group?.nameVi || "");
    return result;
  }
  async function previewScheduleImpact(groupId, startDate = null, endDate = null) {
    return callRpc("preview_schedule_impact_v1", { p_group_id: groupId, p_start_date: startDate, p_end_date: endDate });
  }
  async function deleteScheduleGroup(groupId, confirmName, expected) { return callRpc("delete_schedule_group_v1", { p_group_id: groupId, p_confirm_name: confirmName, p_expected: expected }); }
  async function reorderScheduleGroups(groupIds) { return callRpc("reorder_schedule_groups_v1", { p_group_ids: groupIds }); }
  async function saveAccessRole(role) {
    return requestFunction("access-control", { action: "saveRole", role });
  }
  async function deleteAccessRole(roleId) {
    return requestFunction("access-control", { action: "deleteRole", roleId });
  }
  async function reorderAccessRoles(roleIds) {
    return requestFunction("access-control", { action: "reorderRoles", roleIds });
  }

  async function getScheduleArchives(groupId = null) { return callRpc("get_schedule_archives_v1", { p_group_id: groupId }); }
  async function archiveSchedule(groupId, startDate, endDate, expected) { return callRpc("archive_schedule_v1", { p_group_id: groupId, p_expected: expected, p_start_date: startDate, p_end_date: endDate }); }
  async function unarchiveSchedule(archiveId) { return callRpc("unarchive_schedule_v1", { p_archive_id: archiveId }); }
  async function getScheduleArchiveDetail(archiveId) { return callRpc("get_schedule_archive_detail_v1", { p_archive_id: archiveId }); }

  async function exportSapCsv(payload) {
    if (!exporter.getSapLeaveExportRows(payload).length) {
      return { canceled: true, empty: true };
    }
    const blob = new Blob(
      [exporter.buildSapLeaveCsvContent(payload)],
      { type: "text/csv;charset=utf-8" }
    );
    const fileName = makeRangeExportFileName("sap例休假", payload, "csv");
    downloadBlob(blob, fileName);
    return { canceled: false, empty: false, filePath: fileName };
  }

  async function exportOvertime(payload) {
    if (!exporter.getOvertimeExportRows(payload).length) {
      return { canceled: true, empty: true };
    }
    const blob = await exporter.workbookToBlob(await exporter.createOvertimeWorkbook(payload));
    const fileName = makeRangeExportFileName("匯出加班", payload, "xlsx");
    downloadBlob(blob, fileName);
    return { canceled: false, empty: false, filePath: fileName };
  }

  async function exportLeave(payload) {
    if (!exporter.getLeaveExportRows(payload).length) {
      return { canceled: true, empty: true };
    }
    const blob = await exporter.workbookToBlob(await exporter.createLeaveWorkbook(payload));
    const fileName = makeRangeExportFileName("匯出請假", payload, "xlsx");
    downloadBlob(blob, fileName);
    return { canceled: false, empty: false, filePath: fileName };
  }

  async function exportMealReport(report = {}) {
    const workbook = await exporter.createMealReportWorkbook(report);
    if (!workbook) return { canceled: true, empty: true };
    const reportDate = compactExportDate(report.toDate);
    const blob = await exporter.workbookToBlob(workbook);
    const fileName = `訂餐統計_${compactExportDate(report.fromDate)}-${reportDate}.xlsx`;
    downloadBlob(blob, fileName);
    return { canceled: false, filePath: fileName };
  }

  async function exportAttendanceReview(filters = {}) {
    ensureSignedIn();
    const result = await requestFunction("attendance-ledger-export", {
      fromDate: filters.fromDate,
      toDate: filters.toDate,
      memberId: filters.memberId || "",
      groupId: filters.groupId || ""
    });
    const highlightedMissingShift = [];
    const exportRows = (Array.isArray(result.rows) ? result.rows : []).flatMap((row) => {
      const hours = Number(row.overtimeHours || 0);
      const shiftStart = String(row.scheduledShiftStartTime || "");
      const shiftEnd = String(row.scheduledShiftEndTime || "");
      const isStore = String(row.groupName || "").trim() === "門市";
      const isFactory = String(row.groupName || "").trim() === "工廠";

      // Preserve the previously exported shift-based times in the two audit columns.
      const oldAdjusted = subtractOvertimeHoursFromClockTime(shiftStart, hours);
      const correctStart = oldAdjusted.time || "00:00";
      const correctEnd = row.restDayScheduled
        ? shiftEnd
        : oldAdjusted.time ? shiftStart : formatOvertimeHoursAsTime(hours);

      const common = {
        employee_code: row.employee_code || "",
        employee_name: row.employee_name || "",
        member_id: row.memberId || row.employee_code || "",
        member_sort_order: Number(row.memberSortOrder ?? 0),
        group_id: row.groupId || "",
        group_name: row.groupName || "",
        group_sort_order: Number(row.groupSortOrder ?? 0),
        scheduled_department_name: row.scheduledShiftDepartmentName || "",
        work_date: row.work_date || "",
        overtime_reason: row.note || "",
        correct_start_time: correctStart,
        correct_end_time: correctEnd,
        overtime_subsidy_type: 1,
        overtime_use_rest_2: false
      };

      if (row.restDayScheduled && (isStore || (shiftStart && shiftEnd))) {
        const baselineStart = isStore ? "11:30" : shiftStart;
        const baselineEnd = isStore ? "20:30" : shiftEnd;
        const adjustedStart = subtractOvertimeHoursFromClockTime(baselineStart, hours);
        const actualStart = isFactory ? baselineStart : adjustedStart.time || baselineStart;
        const actualEnd = isFactory
          ? addMinutesToClockTime(baselineEnd, Math.round(hours * 60))
          : baselineEnd;
        const rest1Start = isStore ? "15:30" : addMinutesToClockTime(actualStart, 4 * 60);
        const rest1End = addMinutesToClockTime(rest1Start, isFactory ? 30 : 60);
        return [{
          ...common,
          overtime_type_id: "attendance-rest-day",
          overtime_start_time: actualStart,
          overtime_end_time: actualEnd,
          overtime_previous_day: isFactory ? 0 : adjustedStart.previousDay,
          overtime_use_rest_1: true,
          overtime_rest_1_start_time: rest1Start,
          overtime_rest_1_end_time: rest1End,
          overtime_rest_1_paid: 0,
          missingScheduledShift: !shiftStart || !shiftEnd
        }];
      }

      if (!(hours > 0)) return [];
      const baseline = isStore ? "11:30" : isFactory ? shiftEnd : shiftStart;
      if (!baseline) {
        // An unknown shift cannot be treated as a known work interval.
        highlightedMissingShift.push(
          (row.employee_name || row.employee_code || "未知員工") + "（" + (row.work_date || "日期不明") + "）"
        );
        return [{
          ...common,
          overtime_type_id: "attendance-ledger",
          overtime_start_time: "00:00",
          overtime_end_time: formatOvertimeHoursAsTime(hours),
          overtime_previous_day: 0,
          overtime_use_rest_1: false,
          missingScheduledShift: true
        }];
      }

      const adjustedStart = subtractOvertimeHoursFromClockTime(baseline, hours);
      const actualStart = isFactory ? baseline : adjustedStart.time;
      const actualEnd = isFactory ? addMinutesToClockTime(baseline, Math.round(hours * 60)) : baseline;
      if (isStore && !shiftStart) {
        highlightedMissingShift.push(
          (row.employee_name || row.employee_code || "未知員工") + "（" + (row.work_date || "日期不明") + "）"
        );
      }
      return [{
        ...common,
        overtime_type_id: "attendance-ledger",
        overtime_start_time: actualStart,
        overtime_end_time: actualEnd,
        overtime_previous_day: isFactory ? 0 : adjustedStart.previousDay,
        overtime_use_rest_1: false,
        missingScheduledShift: isStore && !shiftStart
      }];
    }).sort((a, b) =>
      a.group_sort_order - b.group_sort_order
      || String(a.group_name).localeCompare(String(b.group_name), "zh-Hant")
      || a.member_sort_order - b.member_sort_order
      || String(a.employee_name).localeCompare(String(b.employee_name), "zh-Hant")
      || String(a.member_id).localeCompare(String(b.member_id))
      || String(a.work_date).localeCompare(String(b.work_date))
    );
    const exported = await exportOvertime({
      startDate: filters.fromDate,
      endDate: filters.toDate,
      exportRows,
      attendanceReview: true
    });
    return { ...exported, highlightedMissingShift };
  }

  async function exportMembers(payload) {
    const blob = await exporter.workbookToBlob(await exporter.createMemberWorkbook(payload));
    const fileName = "人員資料.xlsx";
    downloadBlob(blob, fileName);
    return { canceled: false, filePath: fileName };
  }

  async function importMembers() {
    const file = await pickFile(".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    if (!file) {
      return { canceled: true, rows: [] };
    }
    return {
      canceled: false,
      rows: await exporter.parseMemberWorkbook(await file.arrayBuffer())
    };
  }

  async function exportDepartments(payload) {
    const blob = await exporter.workbookToBlob(await exporter.createDepartmentWorkbook(payload));
    const fileName = "單位設定.xlsx";
    downloadBlob(blob, fileName);
    return { canceled: false, filePath: fileName };
  }

  async function importDepartments() {
    const file = await pickFile(".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    if (!file) {
      return { canceled: true, rows: [] };
    }
    return {
      canceled: false,
      rows: await exporter.parseDepartmentWorkbook(await file.arrayBuffer())
    };
  }

  async function exportShifts(payload) {
    const blob = await exporter.workbookToBlob(await exporter.createShiftWorkbook(payload));
    const fileName = "班別設定.xlsx";
    downloadBlob(blob, fileName);
    return { canceled: false, filePath: fileName };
  }

  async function importShifts() {
    const file = await pickFile(".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    if (!file) {
      return { canceled: true, rows: [] };
    }
    return {
      canceled: false,
      rows: await exporter.parseShiftWorkbook(await file.arrayBuffer())
    };
  }

  async function exportLeaveSettings(payload) {
    const blob = await exporter.workbookToBlob(await exporter.createLeaveSettingsWorkbook(payload));
    const fileName = "假別設定.xlsx";
    downloadBlob(blob, fileName);
    return { canceled: false, filePath: fileName };
  }

  async function importLeaveSettings() {
    const file = await pickFile(".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    if (!file) {
      return { canceled: true, result: null };
    }
    return {
      canceled: false,
      result: await exporter.parseLeaveSettingsWorkbook(await file.arrayBuffer())
    };
  }

  async function exportOvertimeSettings(payload) {
    const blob = await exporter.workbookToBlob(await exporter.createOvertimeSettingsWorkbook(payload));
    const fileName = "加班設定.xlsx";
    downloadBlob(blob, fileName);
    return { canceled: false, filePath: fileName };
  }

  async function importOvertimeSettings() {
    const file = await pickFile(".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    if (!file) {
      return { canceled: true, result: null };
    }
    return {
      canceled: false,
      result: await exporter.parseOvertimeSettingsWorkbook(await file.arrayBuffer())
    };
  }


  async function attachmentRequest(action,payload={}) {
    ensureSignedIn();
    return requestFunction("attendance-attachments",{action,...payload});
  }
  async function uploadAttendanceAttachment(workDate,description,file) {
    const mime=file.type||"application/octet-stream";
    const reserved=await attachmentRequest("reserve",{workDate,description,name:file.name,size:file.size,mime});
    const form=new FormData();
    form.append("cacheControl","3600");
    form.append("",file);
    const response=await fetch(reserved.signedUrl,{method:"PUT",headers:{"x-upsert":"false"},body:form});
    if(!response.ok)throw new Error("Storage 上傳失敗："+(await response.text()).slice(0,180));
    return attachmentRequest("finish",{id:reserved.id});
  }
  const getAttachmentCounts=(days)=>attachmentRequest("counts",{days});
  const getAttachmentDay=(ownerId,workDate)=>attachmentRequest("day",{ownerId,workDate});
  const getAttachmentManager=(filters)=>attachmentRequest("manager_list",filters);
  const getAttachmentView=(id)=>attachmentRequest("view",{id});
  const editAttendanceAttachment=(id,description)=>attachmentRequest("edit",{id,description});
  const deleteAttendanceAttachments=(ids)=>attachmentRequest("delete",{ids});

  window.schedulerApi = {
    initializeAuth,
    getAuthContext: () => ({ session: currentSession, profile: currentProfile }),
    signIn,
    signOut,
    changePassword,
    getDepartmentAttendanceSettings,
    getTodayAttendance,
    clockAttendance,
    getTodayMealOrder,
    saveTodayMealOrder,
    getPersonalRecords,
    uploadAttendanceAttachment,
    getAttachmentCounts,
    getAttachmentDay,
    getAttachmentManager,
    getAttachmentView,
    editAttendanceAttachment,
    deleteAttendanceAttachments,
    savePersonalAttendanceDay,
    getAttendanceReviewList,
    saveAttendanceCommonNotes,
    saveAttendanceReviewRecord,
    setAttendanceReviewed,
    getAttendanceHistory,
    deleteAttendanceHistory,
    getMealStatsReport,
    getMealAdminSettings,
    saveMealAdminSettings,
    deleteMealProduct,
    getMealReport,
    cancelTodayMealOrder,
    deleteMemberProfile,
    loadState,
    loadEmployeeAdminDirectory,
    loadScheduleEntries,
    loadScheduleExportRows,
    getVietnameseLabels,
    saveVietnameseLabel,
    saveDepartmentItem,
    deleteDepartmentItem,
    saveShiftItem,
    saveCatalogItem,
    deleteCatalogItem,
    saveScheduleCells,
    saveScheduleCell,
    reorderSettings,
    saveSchedulerPreferences,
    saveHolidays,
    getGroupAccessBundle,
    readReportMonths: period => callRpc("read_report_months", { p_period: period }),
    saveReportWorkHours: (group, period, hours, revision) => callRpc("save_report_work_hours", {
      p_group: group, p_period: period, p_hours: hours, p_revision: revision
    }),
    saveSchedulePublication,
    getScheduleConditions,
    saveScheduleCondition,
    deleteScheduleCondition,
    getScheduleArchiveRanges,
    saveScheduleGroup,
    previewScheduleImpact,
    deleteScheduleGroup,
    reorderScheduleGroups,
    saveAccessRole,
    deleteAccessRole,
    reorderAccessRoles,
    getScheduleArchives,
    archiveSchedule,
    unarchiveSchedule,
    getScheduleArchiveDetail,
    syncMemberProfile,
    resetMemberPassword,
    exportSapCsv,
    exportAttendanceReview,
    exportOvertime,
    exportLeave,
    exportMealReport,
    exportMembers,
    importMembers,
    exportDepartments,
    importDepartments,
    exportShifts,
    importShifts,
    exportLeaveSettings,
    importLeaveSettings,
    exportOvertimeSettings,
    importOvertimeSettings,
    getAppInfo: async () => ({
      databasePath: `Supabase / normalized scheduler tables / ${documentId}`,
      backend: "supabase-static",
      updatedAt: null
    }),
    showMessage: async (_title, message) => {
      window.alert(message);
    },
    confirmAction: async (_title, message) => window.confirm(message)
  };
})();
;

/* ===== renderer-i18n.js ===== */
/* 繁中／越文語系。
 * 固定介面文字在正式 Renderer 渲染後翻譯；資料名稱沿用 nameVi，空白時維持中文。
 */
const fyhLocalization = (() => {

  const LANGUAGE_KEY = "fyh.language";
  const VI = "vi-VN";
  const ZH = "zh-TW";
  let language = localStorage.getItem(LANGUAGE_KEY) === VI ? VI : ZH;
  let labelsLoaded = false;
  let labels = { groups: [], departments: [], members: [], shifts: [], leaves: [], roles: [], mealProducts: [] };
  let applying = false;

  const fixedVi = new Map(Object.entries({
    "首頁": "Trang chủ",
    "打卡": "Chấm công",
    "手機定位權限未開啟，請允許瀏覽器定位後再打卡": "Chưa cấp quyền vị trí. Vui lòng cho phép trình duyệt truy cập vị trí rồi chấm công lại",
    "手機定位逾時，請到空曠處或重新開啟定位後再打卡": "Hết thời gian xác định vị trí. Hãy ra chỗ thoáng hoặc bật lại định vị rồi thử lại",
    "手機無法取得 GPS 定位，請確認定位服務已開啟": "Không lấy được vị trí GPS. Hãy kiểm tra dịch vụ định vị",
    "手機瀏覽器無法使用定位，請開啟定位服務或改用支援定位的瀏覽器": "Trình duyệt điện thoại không thể dùng định vị. Hãy bật định vị hoặc dùng trình duyệt khác",
    "手機沒有提供 GPS 定位，請允許瀏覽器定位後再打卡": "Điện thoại không cung cấp vị trí GPS. Hãy cho phép trình duyệt truy cập vị trí rồi thử lại",
    "所屬群組已啟用打卡的單位尚未設定經緯度": "Các bộ phận cho phép chấm công trong nhóm chưa cài đặt tọa độ GPS",
    "所屬群組目前沒有啟用打卡的單位，請洽管理員確認打卡設定": "Nhóm của bạn không có bộ phận được phép chấm công. Hãy liên hệ quản trị viên",
    "所屬群組尚未設定可打卡單位的固定對外 IP，請洽管理員": "Nhóm chưa cài đặt địa chỉ IP công cộng cố định để chấm công. Hãy liên hệ quản trị viên",
    "目前網路的對外 IP 不符合允許打卡的單位設定，請連接公司網路或洽管理員": "IP công cộng của mạng hiện tại không được phép chấm công. Hãy dùng mạng công ty hoặc liên hệ quản trị viên",
    "無法辨識目前連線的對外 IP，請檢查網路後重試": "Không xác định được IP công cộng hiện tại. Hãy kiểm tra mạng rồi thử lại",
    "無法連線到打卡服務，請檢查網路後重試": "Không kết nối được dịch vụ chấm công. Hãy kiểm tra mạng rồi thử lại",
    "登入狀態已失效，請重新登入": "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại",
    "打卡請求過於頻繁，請稍後再試": "Yêu cầu chấm công quá thường xuyên. Hãy thử lại sau",
    "無法取得失敗原因，請重新嘗試或洽管理員": "Không xác định được nguyên nhân thất bại. Hãy thử lại hoặc liên hệ quản trị viên",
    "打卡服務未接受本次打卡": "Dịch vụ không chấp nhận lần chấm công này",
    "帳號不在有效任職期間或尚未設定群組，無法打卡": "Tài khoản không còn trong thời gian làm việc hợp lệ hoặc chưa được gán nhóm",
    "只能在今天的紀錄列打卡": "Chỉ có thể chấm công ở dòng hôm nay",
    "請先登入": "Vui lòng đăng nhập trước",
    "訂餐": "Đặt cơm",
    "紀錄": "Lịch sử",
    "簽到簿": "Sổ chấm công",
    "附檔": "Tệp đính kèm",
    "附檔管理": "Quản lý tệp",
    "上傳附件": "Tải tệp lên",
    "附件儲存用量": "Dung lượng tệp",
    "拍照": "Chụp ảnh",
    "整批刪除": "Xóa hàng loạt",
    "關閉": "Đóng",
    "提示": "Thông báo",
    "檔案": "Tệp",
    "大小": "Dung lượng",
    "存檔": "Lưu",
    "選擇檔案（可多選）": "Chọn tệp (có thể chọn nhiều)",
    "說明（選填）": "Mô tả (không bắt buộc)",
    "也可以將檔案拖曳至此": "Hoặc kéo thả tệp vào đây",
    "尚未選擇檔案": "Chưa chọn tệp",
    "移除": "Gỡ bỏ",
    "沒有檔案": "Không có tệp",
    "沒有附件": "Không có tệp đính kèm",
    "剩餘": "Còn lại",
    "全選本頁": "Chọn tất cả trên trang",
    "查看／下載": "Xem / tải xuống",
    "查看附件": "Xem tệp đính kèm",
    "上傳檔案": "Tải tệp lên",
    "載入中...": "Đang tải...",
    "請先選擇檔案": "Vui lòng chọn tệp trước",
    "請勾選檔案": "Vui lòng đánh dấu chọn tệp",
    "格式不支援": "Định dạng không được hỗ trợ",
    "檔案必須介於 1 B 至 10 MB": "Dung lượng tệp phải từ 1 B đến 10 MB",
    "每次最多五個檔案": "Tối đa 5 tệp mỗi lần",
    "以下檔案未加入：": "Không thể thêm các tệp sau: ",
    "該日期已審核或不能修改": "Ngày này đã được duyệt hoặc không thể chỉnh sửa",
    "附件清單載入失敗": "Không tải được danh sách tệp",
    "無法讀取附件": "Không thể tải tệp đính kèm",
    "附件已刪除": "Đã xóa tệp đính kèm",
    "未知錯誤": "Lỗi không xác định",
    "請重新整理頁面": "Vui lòng tải lại trang",
    "附件已送出，更新附檔欄失敗：": "Tệp đã được gửi nhưng không thể cập nhật cột tệp đính kèm: ",
    "返回附檔": "Quay lại danh sách tệp",
    "此帳號目前無法使用附件功能": "Tài khoản này hiện không thể sử dụng chức năng tệp đính kèm",
    "人員識別碼錯誤": "Mã định danh nhân viên không hợp lệ",
    "無法存取此人員的附件": "Không thể truy cập tệp đính kèm của nhân viên này",
    "沒有該群組的附件權限": "Không có quyền truy cập tệp đính kèm của nhóm này",
    "沒有簽到審核權限": "Không có quyền duyệt chấm công",
    "該日期已審核，不能修改附件": "Ngày này đã được duyệt, không thể sửa tệp đính kèm",
    "附件識別碼錯誤": "Mã định danh tệp đính kèm không hợp lệ",
    "附件不存在或已刪除": "Tệp đính kèm không tồn tại hoặc đã bị xóa",
    "日期範圍不正確": "Khoảng ngày không hợp lệ",
    "沒有該人員的附件權限": "Không có quyền xem tệp đính kèm của nhân viên này",
    "上傳日期無效": "Ngày tải lên không hợp lệ",
    "不支援此檔案類型或檔案超過 10 MB": "Loại tệp không được hỗ trợ hoặc dung lượng vượt quá 10 MB",
    "只能編輯自己的附件": "Chỉ có thể sửa tệp đính kèm của chính mình",
    "說明文字太長": "Nội dung mô tả quá dài",
    "沒有刪除權限": "Không có quyền xóa",
    "刪除失敗": "Xóa thất bại",
    "附件日期不正確": "Ngày của tệp đính kèm không hợp lệ",
    "不支援的附件操作": "Thao tác với tệp đính kèm không được hỗ trợ",
    "附件操作失敗": "Thao tác với tệp đính kèm thất bại",
    "班表": "Lịch ca",
    "登入": "Đăng nhập",
    "登出": "Đăng xuất",
    "修改密碼": "Đổi mật khẩu",
    "語言": "Ngôn ngữ",
    "設定": "Cài đặt",
    "排班": "Xếp ca",
    "匯出": "Xuất",
    "匯入": "Nhập",
    "功能": "Chức năng",
    "藍色": "Xanh dương",
    "深藍": "Xanh đậm",
    "海軍藍": "Xanh navy",
    "鋼藍": "Xanh thép",
    "綠色": "Xanh lá",
    "墨綠": "Xanh lá đậm",
    "青綠": "Xanh ngọc",
    "森林綠": "Xanh rừng",
    "紅色": "Đỏ",
    "深紅": "Đỏ đậm",
    "磚紅": "Đỏ gạch",
    "橘紅": "Đỏ cam",
    "橙色": "Cam",
    "土橘": "Cam đất",
    "琥珀": "Hổ phách",
    "草綠": "Xanh cỏ",
    "紫色": "Tím",
    "深紫": "Tím đậm",
    "莓紫": "Tím mâm xôi",
    "灰紫": "Tím xám",
    "粉紅": "Hồng",
    "薄荷": "Xanh bạc hà",
    "石灰": "Xanh chanh",
    "目前沒有符合範圍的班別": "Không có ca phù hợp",
    "可將人員拖曳到此單位": "Kéo nhân viên vào bộ phận này",
    "目前沒有所屬人員": "Chưa có nhân viên",
    "雙擊修改人員": "Nhấp đúp để sửa nhân viên",
    "休息1": "Nghỉ 1",
    "休息2": "Nghỉ 2",
    "目前還沒有資料": "Chưa có dữ liệu",
    "休息1開始": "Bắt đầu nghỉ 1",
    "休息1結束": "Kết thúc nghỉ 1",
    "休息2開始": "Bắt đầu nghỉ 2",
    "休息2結束": "Kết thúc nghỉ 2",
    "拖曳人員到這裡": "Kéo nhân viên vào đây",
    "目前還沒有單位": "Chưa có bộ phận",
    "打卡地點地址": "Địa chỉ chấm công",
    "例如 25.033964": "VD: 25.033964",
    "例如 121.564468": "VD: 121.564468",
    "可用逗號或空白分隔多組 IP": "Tách các IP bằng dấu phẩy hoặc dấu cách",
    "目前還沒有人員": "Chưa có nhân viên",
    "沒有符合篩選條件的人員": "Không có nhân viên phù hợp",
    "讀取人員資料中…": "Đang tải nhân viên…",
    "此功能": "Chức năng này",
    "開啟功能": "Mở chức năng",
    "請輸入工號": "Nhập mã NV",
    "密碼": "Mật khẩu",
    "請輸入密碼": "Nhập mật khẩu",
    "新密碼": "Mật khẩu mới",
    "請輸入新密碼": "Nhập mật khẩu mới",
    "確認新密碼": "Xác nhận mật khẩu",
    "請再次輸入新密碼": "Nhập lại mật khẩu mới",
    "帳號選單": "Menu tài khoản",
    "訂餐頁分頁": "Tab đặt cơm",
    "訂餐統計": "Thống kê đặt cơm",
    "商品": "Sản phẩm",
    "此品項備註": "Ghi chú món",
    "儲存訂餐": "Lưu đơn cơm",
    "目前沒有可訂購的商品": "Không có món để đặt",
    "簽到簿分頁": "Tab sổ công",
    "沒有訂餐資料": "Không có đơn cơm",
    "訂餐日數": "Số ngày đặt cơm",
    "金額": "Số tiền",
    "自付額": "Tự trả",
    "報表內容": "Nội dung báo cáo",
    "明細": "Chi tiết",
    "總數量": "Tổng số lượng",
    "總金額": "Tổng tiền",
    "截止時間": "Hạn chót",
    "尚無商品": "Chưa có sản phẩm",
    "編輯簽到紀錄": "Sửa chấm công",
    "上班地點": "Nơi vào ca",
    "下班地點": "Nơi tan ca",
    "本次異動原因": "Lý do sửa",
    "選填，會保存於修改歷程": "Không bắt buộc; lưu vào lịch sử sửa",
    "每個備註請用換行分隔": "Mỗi ghi chú một dòng",
    "每行一個常用備註": "Mỗi dòng một ghi chú",
    "時間": "Thời gian",
    "時數": "Số giờ",
    "簽到審核列印預覽": "Xem trước bản in duyệt công",
    "讀取中，請稍候...": "Đang tải...",
    "休假明細": "Chi tiết nghỉ",
    "開始時間": "Giờ bắt đầu",
    "結束時間": "Giờ kết thúc",
    "原因內容": "Lý do",
    "請輸入原因": "Nhập lý do",
    "修改加班": "Sửa tăng ca",
    "加班開始": "Bắt đầu tăng ca",
    "加班結束": "Kết thúc tăng ca",
    "檢查範圍": "Phạm vi kiểm tra",
    "檢查結果": "Kết quả",
    "檢查說明": "Giải thích",
    "目前檢查畫面顯示的 8 週，每 7 天為一週。": "Kiểm tra 8 tuần đang hiển thị, mỗi tuần 7 ngày.",
    "到職日或離職日落在該週時，每週例假／休息日檢查會略過，改檢查「未在職日＋例假＋休息日」是否至少 2 天。": "Nếu ngày vào làm hoặc nghỉ việc nằm trong tuần, bỏ qua kiểm tra ngày nghỉ hằng tuần; thay vào đó kiểm tra tổng số ngày không làm việc, ngày nghỉ cố định và ngày nghỉ có ít nhất 2 ngày hay không.",
    "這版只檢查系統內已標記的「例假 0036」；空白未排班不自動視為例假。": "Chỉ kiểm tra ngày nghỉ cố định 0036 đã đánh dấu; ô lịch trống không tự động tính là ngày nghỉ.",
    "檢查完成": "Đã kiểm tra",
    "目前依系統標記，顯示的 8 週未發現例假缺漏。": "Theo dữ liệu đã đánh dấu, không thiếu ngày nghỉ cố định trong 8 tuần hiển thị.",
    "人員管理": "Quản lý NV",
    "啟用班表編輯": "Bật sửa lịch",
    "編輯中，點擊切回檢視": "Đang sửa, nhấn để xem",
    "班表操作歷程": "Lịch sử sửa lịch",
    "加班設定": "Cài đặt tăng ca",
    "班表檢視": "Xem lịch",
    "班表顯示範圍": "Phạm vi lịch",
    "排班預覽操作": "Thao tác xem trước",
    "沒有管理目前群組班表的權限": "Không có quyền quản lý lịch nhóm này",
    "至少選擇 2 位人員": "Chọn ít nhất 2 nhân viên",
    "限額必須大於等於 1，且小於選取人數": "Giới hạn phải từ 1 và nhỏ hơn số người đã chọn",
    "請先啟用班表編輯": "Bật sửa lịch trước",
    "請確認自動補班期間": "Kiểm tra kỳ bổ ca tự động",
    "自動補班預覽沒有需要套用的變更": "Không có thay đổi bổ ca để áp dụng",
    "已取消自動補班預覽": "Đã hủy xem trước bổ ca",
    "請確認自動排班期間": "Kiểm tra kỳ xếp ca tự động",
    "目前沒有自動排班預覽": "Chưa có bản xem trước xếp ca",
    "自動排班預覽沒有需要套用的變更": "Không có thay đổi xếp ca để áp dụng",
    "已套用自動排班預覽": "Đã áp dụng xếp ca",
    "已取消自動排班預覽": "Đã hủy xem trước xếp ca",
    "請填寫完整的上班時間和下班時間": "Vui lòng nhập đầy đủ giờ vào và giờ ra.",
    "請填寫完整的上班時間": "Vui lòng nhập đầy đủ giờ vào.",
    "請填寫完整的下班時間": "Vui lòng nhập đầy đủ giờ ra.",
    "上班時間必須早於下班時間": "Giờ vào phải trước giờ ra",
    "請選擇適用單位": "Chọn bộ phận áp dụng",
    "休息1開始時間必須早於結束時間": "Giờ bắt đầu nghỉ 1 phải trước giờ kết thúc",
    "休息2開始時間必須早於結束時間": "Giờ bắt đầu nghỉ 2 phải trước giờ kết thúc",
    "目前班表沒有可使用的群組": "Không có nhóm khả dụng",
    "開始日期必須早於結束日期": "Ngày bắt đầu phải trước ngày kết thúc",
    "緯度必須介於 -90 到 90": "Vĩ độ phải từ -90 đến 90",
    "經度必須介於 -180 到 180": "Kinh độ phải từ -180 đến 180",
    "這個單位還有人員，請先將人員移轉到其他單位後再刪除。": "Bộ phận còn nhân viên; hãy chuyển họ sang bộ phận khác trước khi xóa.",
    "沒有權限開啟人員設定": "Không có quyền mở cài đặt nhân viên",
    "沒有權限刪除此帳號": "Không có quyền xóa tài khoản này",
    "未輸入目前密碼，已取消刪除": "Chưa nhập mật khẩu hiện tại; đã hủy xóa",
    "只有管理員可以重設管理員密碼": "Chỉ quản trị viên được đặt lại mật khẩu quản trị viên",
    "沒有班表管理權限": "Không có quyền quản lý lịch",
    "請填寫群組代碼與群組名稱": "Nhập mã và tên nhóm",
    "角色排序儲存中...": "Đang lưu thứ tự vai trò...",
    "角色排序已儲存": "Đã lưu thứ tự vai trò",
    "請填寫角色名稱": "Nhập tên vai trò",
    "封存日期範圍不正確": "Kỳ lưu trữ không hợp lệ",
    "沒有權限修改此帳號": "Không có quyền sửa tài khoản này",
    "到職日必須早於離職日": "Ngày vào làm phải trước ngày nghỉ việc",
    "請填寫人員編號與姓名": "Nhập mã NV và họ tên",
    "請選擇所屬群組": "Chọn nhóm",
    "請選擇所屬單位": "Chọn bộ phận",
    "密碼至少需要 4 碼": "Mật khẩu phải có ít nhất 4 ký tự",
    "兩次輸入的密碼不一致": "Hai mật khẩu không khớp",
    "密碼已修改": "Đã đổi mật khẩu",
    "請選擇正確的開始日期與結束日期": "Chọn ngày bắt đầu và kết thúc hợp lệ",
    "列印結束日期不可超過班表公開日期": "Ngày kết thúc in không được sau ngày công bố lịch",
    "簽到紀錄已異動，請重新載入": "Dữ liệu chấm công đã thay đổi. Vui lòng tải lại trang.",
    "儲存簽到資料失敗": "Không thể lưu dữ liệu chấm công",
    "簽到資料已更新，狀態已回到未審": "Đã cập nhật chấm công, chuyển về chưa duyệt",
    "常用備註已儲存": "Đã lưu ghi chú",
    "請先勾選簽到紀錄": "Chọn bản ghi chấm công trước",
    "請確認特殊出勤匯出的開始日期及結束日期": "Kiểm tra kỳ xuất chấm công đặc biệt",
    "正在準備特殊出勤資料...": "Đang chuẩn bị dữ liệu công đặc biệt...",
    "所選期間沒有可匯出的特殊出勤班別": "Không có ca đặc biệt để xuất trong kỳ",
    "簽到審核資料仍在載入中": "Đang tải dữ liệu duyệt công",
    "匯出簽到簿失敗：": "Lỗi xuất sổ công:",
    "正在準備加班資料...": "Đang chuẩn bị dữ liệu tăng ca...",
    "所選期間沒有可匯出的加班資料": "Không có dữ liệu tăng ca trong kỳ",
    "今日訂餐已取消": "Đã hủy đơn cơm hôm nay",
    "品項已刪除": "Đã xóa món",
    "訂餐設定已儲存": "Đã lưu cài đặt cơm",
    "目前篩選條件沒有可列印資料": "Không có dữ liệu phù hợp để in",
    "開始時間必須早於結束時間": "Giờ bắt đầu phải trước giờ kết thúc",
    "請確認加班資料": "Kiểm tra dữ liệu tăng ca",
    "加班開始時間必須早於加班結束時間": "Giờ bắt đầu tăng ca phải trước giờ kết thúc",
    "例休檢查模組尚未載入": "Chưa tải chức năng kiểm tra ngày nghỉ",
    "正在準備匯出資料...": "Đang chuẩn bị dữ liệu xuất...",
    "匯出失敗：不支援的設定類型": "Lỗi xuất: loại cài đặt không được hỗ trợ",
    "匯入失敗：不支援的設定類型": "Lỗi nhập: loại cài đặt không được hỗ trợ",
    "沒有匯出權限": "Không có quyền xuất",
    "目前沒有可匯出的上班日資料": "Không có ngày công để xuất",
    "請選擇開始日期與結束日期": "Chọn từ ngày và đến ngày",
    "開始日期必須早於或等於結束日期": "Ngày bắt đầu không được sau ngày kết thúc",
    "目前沒有可匯出的訂餐資料": "Không có dữ liệu đặt cơm để xuất",
    "班別": "Ca làm",
    "假別": "Loại nghỉ",
    "加班": "Tăng ca",
    "例休檢查": "Kiểm tra ngày nghỉ",
    "權限設定": "Phân quyền",
    "群組設定": "Cài đặt nhóm",
    "修改群組": "Sửa nhóm",
    "新增群組": "Thêm nhóm",
    "週期設定": "Cài đặt chu kỳ",
    "班表封存": "Lưu trữ lịch",
    "排班條件": "Điều kiện xếp ca",
    "公開日期": "Ngày công bố",
    "公開截止日期": "Công bố đến ngày",
    "請選擇公開截止日期": "Vui lòng chọn ngày cuối được công bố",
    "班表尚未公開": "Lịch chưa được công bố",
    "沒有「班表管理」權限的人，只能查看公開截止日期及之前的班表。": "Người không có quyền quản lý lịch chỉ xem được lịch đến hết ngày công bố.",
    "修改排班條件": "Sửa điều kiện xếp ca",
    "新增排班條件": "Thêm điều kiện xếp ca",
    "封存班表": "Lịch đã lưu trữ",
    "自動排班期間": "Kỳ xếp ca tự động",
    "自動補班期間": "Kỳ bổ ca tự động",
    "產生預覽": "Tạo bản xem trước",
    "預覽列印": "Xem trước khi in",
    "條件類型": "Loại điều kiện",
    "限額": "Giới hạn",
    "同班限制": "Giới hạn cùng ca",
    "同休限制": "Giới hạn cùng nghỉ",
    "目前未生效": "Chưa có hiệu lực",
    "目前還沒有排班條件": "Hiện chưa có điều kiện xếp ca",
    "請選擇人員": "Chọn nhân viên",
    "日期範圍": "Khoảng ngày",
    "封存時間": "Thời gian lưu trữ",
    "封存人員": "Người lưu trữ",
    "人員數": "Số nhân viên",
    "資料筆數": "Số bản ghi",
    "封存": "Lưu trữ",
    "解除封存": "Bỏ lưu trữ",
    "尚無封存班表": "Chưa có lịch đã lưu trữ",
    "群組－單位": "Nhóm－Bộ phận",
    "沒有班表資料": "Không có dữ liệu lịch làm việc",
    "班表查看": "Xem lịch",
    "班表管理": "Quản lý lịch",
    "八週起算日": "Đầu chu kỳ 8 tuần",
    "每週起算日": "Đầu tuần",
    "每月起算日": "Đầu tháng",
    "說明": "Giải thích",
    "星期日": "Chủ nhật",
    "星期一": "Thứ hai",
    "星期二": "Thứ ba",
    "星期三": "Thứ tư",
    "星期四": "Thứ năm",
    "星期五": "Thứ sáu",
    "星期六": "Thứ bảy",
    "週日": "Chủ nhật",
    "週一": "Thứ hai",
    "週二": "Thứ ba",
    "週三": "Thứ tư",
    "週四": "Thứ năm",
    "週五": "Thứ sáu",
    "週六": "Thứ bảy",
    "重設密碼為 000000": "Đặt lại mật khẩu thành 000000",
    "密碼至少需要 6 個字元。": "Mật khẩu phải có ít nhất 6 ký tự.",
    "同步人員資料失敗：密碼至少需要 6 個字元。": "Đồng bộ dữ liệu nhân viên thất bại: Mật khẩu phải có ít nhất 6 ký tự.",
    "重設密碼失敗：密碼至少需要 6 個字元。": "Đặt lại mật khẩu thất bại: Mật khẩu phải có ít nhất 6 ký tự.",
    "自動排班預覽": "Xem trước xếp ca tự động",
    "自動補班預覽": "Xem trước bổ ca",
    "套用預覽": "Áp dụng",
    "取消預覽": "Hủy xem trước",
    "匯出上班日": "Xuất ngày công",
    "統計上班日": "Thống kê ngày công",
    "統計人數": "Thống kê nhân sự",
    "排班日數": "Số ngày được xếp ca",
    "年份": "Năm",
    "月份": "Tháng",
    "匯出 Excel": "Xuất Excel",
    "目前沒有符合條件的人員": "Hiện không có nhân viên phù hợp",
    "依每月起算日當天的到職日、離職日，統計目前群組在職人員。": "Thống kê nhân viên đang làm việc trong nhóm vào ngày bắt đầu tháng, theo ngày vào làm và nghỉ việc.",
    "請選擇有效的年份與月份": "Chọn năm và tháng hợp lệ",
    "群組已變更，請重新統計": "Nhóm đã thay đổi, hãy thống kê lại",
    "正在準備統計資料...": "Đang chuẩn bị dữ liệu thống kê...",
    "匯出休例假": "Xuất ngày nghỉ",
    "匯出請假": "Xuất phép",
    "匯出加班": "Xuất tăng ca",
    "特殊出勤": "Chấm công đặc biệt",
    "匯出簽到簿": "Xuất sổ công",
    "列印簽到簿": "In sổ công",
    "正在準備簽到簿資料...": "Đang chuẩn bị dữ liệu sổ chấm công...",
    "目前篩選條件沒有可匯出的簽到簿資料": "Không có dữ liệu sổ chấm công phù hợp để xuất",
    "列印班表": "In lịch",
    "匯出班表": "Xuất lịch",
    "匯出班表期間": "Kỳ xuất lịch",
    "匯出上班日期間": "Kỳ xuất ngày công",
    "匯出休例假期間": "Kỳ xuất ngày nghỉ",
    "匯出請假期間": "Kỳ xuất phép",
    "匯出加班期間": "Kỳ xuất tăng ca",
    "依每月起算日當天的到職日、離職日，統計所有可查看群組的在職人員。": "Thống kê nhân viên đang làm việc trong tất cả các nhóm có quyền xem, căn cứ vào ngày vào làm và ngày nghỉ việc tại ngày bắt đầu tháng.",
    "班表預設顯示今天所在的八週週期；週期由八週起算日往前後每 56 天推算。": "Lịch mặc định hiển thị chu kỳ 8 tuần chứa ngày hôm nay; mỗi chu kỳ cách ngày bắt đầu chu kỳ 8 tuần một bội số của 56 ngày.",
    "只補月薪人員完全空白的班表格，班別使用人員設定中的第一個排班班別；日薪人員及已有班別、假別或加班的格子不變。": "Chỉ bổ sung vào ô lịch hoàn toàn trống của nhân viên hưởng lương tháng, sử dụng ca đầu tiên trong cài đặt nhân viên; không thay đổi ô của nhân viên hưởng lương ngày hoặc ô đã có ca, loại nghỉ hay tăng ca.",
    "目前沒有符合範圍的人員": "Hiện không có nhân viên trong phạm vi đã chọn",
    "目前沒有可選人員": "Hiện không có nhân viên để chọn",
    "此期間班表已封存": "Lịch trong khoảng thời gian này đã được lưu trữ",
    "班表列印預覽": "Xem trước bản in",
    "列印": "In",
    "返回": "Quay lại",
    "方向": "Hướng",
    "每頁人數": "Số người mỗi trang",
    "每頁日數": "Số ngày mỗi trang",
    "每頁筆數": "Số bản ghi mỗi trang",
    "自動": "Tự động",
    "直式": "Dọc",
    "橫式": "Ngang",
    "前八週": "8 tuần trước",
    "前一週": "Tuần trước",
    "後一週": "Tuần sau",
    "後八週": "8 tuần sau",
    "人員檢視": "Theo nhân viên",
    "人員檢視-統計欄": "Theo NV + thống kê",
    "班別檢視": "Theo ca",
    "單位": "Bộ phận",
    "人員": "Nhân viên",
    "員工": "Nhân viên",
    "統計": "Thống kê",
    "姓名": "Họ tên",
    "工號": "Mã nhân viên",
    "開始日期": "Từ ngày",
    "結束日期": "Đến ngày",
    "到職日": "Ngày vào làm",
    "離職日": "Ngày nghỉ việc",
    "狀態": "Trạng thái",
    "操作": "Thao tác",
    "編輯": "Sửa",
    "刪除": "Xóa",
    "新增": "Thêm",
    "儲存": "Lưu",
    "儲存修改": "Lưu thay đổi",
    "取消": "Hủy",
    "確認": "Xác nhận",
    "全部": "Tất cả",
    "全部顯示": "Hiển thị tất cả",
    "全部群組": "Tất cả nhóm",
    "全部人員": "Tất cả NV",
    "全部單位": "Tất cả bộ phận",
    "未指定": "Chưa chỉ định",
    "未設定": "Chưa cài đặt",
    "啟用": "Bật",
    "停用": "Tắt",
    "是": "Có",
    "否": "Không",
    "月薪": "Lương tháng",
    "日薪": "Lương ngày",
    "計薪方式": "Cách tính lương",
    "例假星期": "Ngày nghỉ cố định",
    "所屬群組": "Nhóm",
    "所屬單位": "Bộ phận",
    "排班班別": "Ca có thể xếp",
    "群組": "Nhóm",
    "群組名稱": "Tên nhóm",
    "群組代碼": "Mã nhóm",
    "單位名稱": "Tên bộ phận",
    "越文名稱": "Tên tiếng Việt",
    "所屬人員": "Nhân viên thuộc bộ phận",
    "預覽": "Xem trước",
    "底色": "Màu nền",
    "字色": "Màu chữ",
    "自動字色": "Màu chữ tự động",
    "假別代碼": "Mã loại nghỉ",
    "適用單位": "Bộ phận áp dụng",
    "需求人數": "Số người cần",
    "排班人員": "Nhân viên xếp ca",
    "時段": "Khung giờ",
    "需填時間": "Yêu cầu nhập giờ",
    "需填原因": "Yêu cầu lý do",
    "角色名稱": "Tên vai trò",
    "適用群組": "Nhóm áp dụng",
    "權限項目": "Quyền hạn",
    "共用權限": "Quyền dùng chung",
    "群組權限": "Quyền theo nhóm",
    "權限": "Quyền",
    "在職": "Đang làm việc",
    "離職": "Đã nghỉ việc",
    "名稱": "Tên",
    "上班時間": "Giờ vào",
    "下班時間": "Giờ ra",
    "查看": "Xem",
    "管理": "Quản lý",
    "修改單位": "Sửa bộ phận",
    "新增單位": "Thêm bộ phận",
    "修改人員": "Sửa nhân viên",
    "新增人員": "Thêm nhân viên",
    "修改班別": "Sửa ca",
    "新增班別": "Thêm ca",
    "修改假別": "Sửa loại nghỉ",
    "新增假別": "Thêm loại nghỉ",
    "修改角色": "Sửa vai trò",
    "新增角色": "Thêm vai trò",
    "不顯示於班表": "Không hiển thị trên lịch",
    "請輸入單位名稱": "Nhập tên bộ phận",
    "請輸入班別": "Nhập tên ca",
    "請輸入名稱": "Nhập tên",
    "輸入姓名": "Nhập họ tên",
    "可留空": "Có thể để trống",
    "可留空；越文模式會顯示中文": "Có thể để trống; nếu trống sẽ hiển thị tiếng Trung",
    "可否訂餐": "Cho phép đặt cơm",
    "不顯示": "Không hiển thị",
    "可否打卡": "Cho phép chấm công",
    "是否啟用打卡": "Bật chấm công",
    "地址": "Địa chỉ",
    "緯度": "Vĩ độ",
    "經度": "Kinh độ",
    "固定對外 IP": "IP công cộng cố định",
    "人員設定": "Cài đặt nhân viên",
    "單位設定": "Cài đặt bộ phận",
    "班別設定": "Cài đặt ca",
    "假別設定": "Cài đặt loại nghỉ",
    "訂餐管理": "Quản lý đặt cơm",
    "訂餐設定": "Cài đặt đặt cơm",
    "品項": "Món",
    "價格": "Giá",
    "公司補助（元）": "Trợ cấp công ty (NT$)",
    "新增商品": "Thêm món",
    "儲存設定": "Lưu cài đặt",
    "今日訂餐": "Đặt cơm hôm nay",
    "數量": "Số lượng",
    "單價": "Đơn giá",
    "小計": "Thành tiền",
    "備註": "Ghi chú",
    "常用備註": "Ghi chú thường dùng",
    "個人記錄": "Lịch sử cá nhân",
    "簽到審核": "Duyệt công",
    "日期": "Ngày",
    "圖示": "Biểu tượng",
    "打卡時間": "Giờ chấm công",
    "上班時數": "Giờ làm",
    "加班時數": "Giờ tăng ca",
    "填寫加班時數時，備註為必填": "Khi nhập giờ tăng ca, bắt buộc phải ghi chú",
    "異常": "Bất thường",
    "審核": "Duyệt",
    "未審": "Chưa duyệt",
    "已審": "Đã duyệt",
    "批次審核": "Duyệt hàng loạt",
    "批次退回": "Trả lại hàng loạt",
    "設為未審": "Đặt thành chưa duyệt",
    "設為已審": "Đặt thành đã duyệt",
    "歷程": "Lịch sử",
    "簽到修改歷程": "Lịch sử chỉnh sửa chấm công",
    "異動類型": "Loại thay đổi",
    "變更內容": "Nội dung thay đổi",
    "操作人": "Người thao tác",
    "原因": "Lý do",
    "沒有歷程": "Không có lịch sử",
    "刪除歷程": "Xóa lịch sử",
    "刪除簽到歷程失敗": "Không thể xóa lịch sử chấm công",
    "確定刪除此筆簽到修改歷程？刪除後無法復原。": "Bạn có chắc muốn xóa mục lịch sử này? Không thể khôi phục.",
    "歷程紀錄不存在或已刪除": "Mục lịch sử không tồn tại hoặc đã bị xóa",
    "找不到簽到紀錄": "Không tìm thấy bản ghi chấm công",
    "缺少簽到或歷程識別碼": "Thiếu mã bản ghi chấm công hoặc lịch sử",
    "上班": "Vào ca",
    "下班": "Tan ca",
    "上班打卡": "Chấm công vào ca",
    "下班打卡": "Chấm công tan ca",
    "上一頁": "Trang trước",
    "下一頁": "Trang sau",
    "讀取中…": "Đang tải…",
    "載入中…": "Đang tải…",
    "沒有資料": "Không có dữ liệu",
    "正常": "Bình thường",
    "使用者": "Người dùng",
    "拖曳排序": "Kéo để sắp xếp",
    "返回首頁": "Về trang chủ",
    "上一步（Ctrl+Z）": "Hoàn tác (Ctrl+Z)",
    "下一步（Ctrl+Y）": "Làm lại (Ctrl+Y)",
    "收合工具列": "Thu gọn thanh công cụ"
  }));

  function normalizeLabelRows(value) {
    return Array.isArray(value) ? value.map((row) => ({ id: String(row?.id || ""), nameVi: String(row?.nameVi || "").trim() })) : [];
  }

  function setLabels(payload) {
    labels = {
      groups: normalizeLabelRows(payload?.groups),
      departments: normalizeLabelRows(payload?.departments),
      members: normalizeLabelRows(payload?.members),
      shifts: normalizeLabelRows(payload?.shifts),
      leaves: normalizeLabelRows(payload?.leaves),
      roles: normalizeLabelRows(payload?.roles),
      mealProducts: normalizeLabelRows(payload?.mealProducts)
    };
    labelsLoaded = true;
  }

  function labelMap(category) {
    return new Map((labels[category] || []).map((row) => [row.id, row.nameVi]));
  }

  function applyLabels(items, category) {
    const byId = labelMap(category);
    return Array.isArray(items) ? items.map((item) => ({ ...item, nameVi: byId.get(String(item?.id || "")) || item?.nameVi || "" })) : items;
  }

  function mergeGlobalLabels() {
    try {
      if (typeof state !== "undefined" && state) {
        state.departments = applyLabels(state.departments, "departments");
        state.members = applyLabels(state.members, "members");
        state.shifts = applyLabels(state.shifts, "shifts");
        state.leaves = applyLabels(state.leaves, "leaves");
      }
      if (typeof groupFeatureState !== "undefined" && groupFeatureState?.bundle) {
        groupFeatureState.bundle.groups = applyLabels(groupFeatureState.bundle.groups, "groups");
        groupFeatureState.bundle.roles = applyLabels(groupFeatureState.bundle.roles, "roles");
      }
      if (typeof recordsState !== "undefined" && recordsState?.mealAdmin?.products) {
        recordsState.mealAdmin.products = applyLabels(recordsState.mealAdmin.products, "mealProducts");
      }
      if (typeof mealOrderState !== "undefined" && mealOrderState?.status?.products) {
        mealOrderState.status.products = applyLabels(mealOrderState.status.products, "mealProducts");
      }
    } catch (error) {
      console.warn("套用越文名稱失敗", error);
    }
  }

  let labelRefreshPromise = null;

  function isAuthenticated() {
    return Boolean(window.schedulerApi?.getAuthContext?.()?.authenticated);
  }

  async function refreshLabels() {
    if (!isAuthenticated() || typeof window.schedulerApi?.getVietnameseLabels !== "function") return labels;
    if (labelRefreshPromise) return labelRefreshPromise;
    labelRefreshPromise = Promise.resolve(window.schedulerApi.getVietnameseLabels())
      .then((payload) => {
        setLabels(payload || {});
        mergeGlobalLabels();
        return labels;
      })
      .finally(() => { labelRefreshPromise = null; });
    return labelRefreshPromise;
  }

  function upsertCachedLabel(category, id, nameVi) {
    if (!id) return;
    const rows = labels[category] || [];
    const index = rows.findIndex((row) => row.id === id);
    const next = { id, nameVi: String(nameVi || "").trim() };
    if (index >= 0) rows[index] = next;
    else rows.push(next);
  }

  async function saveLabel(entity, category, id, value) {
    const normalizedId = String(id || "").trim();
    if (!normalizedId || typeof window.schedulerApi?.saveVietnameseLabel !== "function") return;
    await window.schedulerApi.saveVietnameseLabel(entity, normalizedId, String(value || "").trim());
    upsertCachedLabel(category, normalizedId, value);
    mergeGlobalLabels();
  }

  function entityTranslationMap() {
    const map = new Map();
    const add = (items) => (items || []).forEach((item) => {
      const zh = String(item?.name || item?.full_name || "").trim();
      const vi = String(item?.nameVi || "").trim();
      if (zh && vi) map.set(zh, vi);
    });
    try {
      if (typeof groupFeatureState !== "undefined") { add(groupFeatureState.bundle?.groups); add(groupFeatureState.bundle?.roles); }
      if (typeof state !== "undefined") {
        add(state.departments); add(state.members); add(state.shifts); add(state.leaves);
      }
      if (typeof recordsState !== "undefined") add(recordsState.mealAdmin?.products);
      if (typeof mealOrderState !== "undefined") add(mealOrderState.status?.products);
    } catch {}
    return map;
  }

  function normalizeAuthErrorText(text) {
    return String(text || "")
      .replace(/Password should be at least 6 characters\.?/gi, "密碼至少需要 6 個字元。");
  }

  function translateDynamic(text, entityMap) {
    const numberedMember = text.match(/^人員 (\d+)$/);
    if (numberedMember) return `Nhân viên ${numberedMember[1]}`;
    const complianceCount = text.match(/^(缺漏|待確認)：(\d+) 筆$/);
    if (complianceCount) return `${complianceCount[1] === "缺漏" ? "Thiếu" : "Cần xác nhận"}: ${complianceCount[2]}`;
    const failure = text.match(/^(匯出|匯入|統計|匯出班表|載入列印班表|匯出簽到簿)失敗：\s*(.+)$/);
    if (failure) {
      const actions = { "匯出": "Xuất", "匯入": "Nhập", "統計": "Thống kê", "匯出班表": "Xuất lịch", "載入列印班表": "Tải lịch in", "匯出簽到簿": "Xuất sổ công" };
      return `${actions[failure[1]]} thất bại: ${fixedVi.get(failure[2]) || failure[2]}`;
    }
    const punchFailure = text.match(/^(上班|下班)打卡失敗：(.+)$/);
    if (punchFailure) {
      const prefix = punchFailure[1] === "上班" ? "Chấm công vào ca" : "Chấm công tan ca";
      const reason = punchFailure[2].split("；")
        .map((part) => fixedVi.get(part) || translateDynamic(part, entityMap) || part)
        .join("; ");
      return prefix + " thất bại: " + reason;
    }
    const distanceFailure = text.match(/^目前距離最近可打卡單位約 (\d+) 公尺，需在 (\d+) 公尺內$/);
    if (distanceFailure) {
      return "Cách bộ phận chấm công gần nhất khoảng " + distanceFailure[1]
        + " m; yêu cầu trong phạm vi " + distanceFailure[2] + " m";
    }
    const punchRefresh = text.match(/^(上班|下班)打卡已完成，但畫面更新失敗，請重新整理確認紀錄$/);
    if (punchRefresh) {
      return "Đã chấm công " + (punchRefresh[1] === "上班" ? "vào ca" : "tan ca")
        + " nhưng không cập nhật được màn hình. Hãy tải lại trang để kiểm tra";
    }
    // 附件各頁的日期、檔名及進度狀態，統一由語系模組翻譯。
    const attTitle = text.match(/^(上傳附件|附檔)｜(\d{4}-\d{2}-\d{2})$/);
    if (attTitle) return `${attTitle[1] === "上傳附件" ? "Tải tệp lên" : "Tệp đính kèm"} | ${attTitle[2]}`;
    const attDesc = text.match(/^(.+)的說明$/);
    if (attDesc) return `Mô tả của ${attDesc[1]}`;
    const attProgress = text.match(/^正在上傳 (\d+) \/ (\d+)：(.+)$/);
    if (attProgress) return `Đang tải lên ${attProgress[1]} / ${attProgress[2]}: ${attProgress[3]}`;
    const attUploaded = text.match(/^已成功上傳 (\d+) 個附件$/);
    if (attUploaded) return `Đã tải lên thành công ${attUploaded[1]} tệp`;
    const attInterrupted = text.match(/^已成功 (\d+) 個，上傳中斷：(.+)$/);
    if (attInterrupted) return `Đã tải lên ${attInterrupted[1]} tệp; quá trình tải lên bị gián đoạn: ${attInterrupted[2]}`;
    const attEditError = text.match(/^已儲存 (\d+) 個附件說明；以下 (\d+) 個失敗，請重試：(.+)$/);
    if (attEditError) return `Đã lưu mô tả của ${attEditError[1]} tệp; ${attEditError[2]} tệp sau không thành công, vui lòng thử lại: ${attEditError[3]}`;
    const attDeleteConfirm = text.match(/^確定要刪除 (\d+) 個檔案（(.+)）嗎？此操作無法復原。$/);
    if (attDeleteConfirm) return `Bạn có chắc muốn xóa ${attDeleteConfirm[1]} tệp (${attDeleteConfirm[2]}) không? Thao tác này không thể hoàn tác.`;
    const attDeleteError = text.match(/^有 (\d+) 個刪除失敗：(.+)$/);
    if (attDeleteError) return `Không thể xóa ${attDeleteError[1]} tệp: ${attDeleteError[2]}`;
    const statisticsSummary = text.match(/^(統計日期：)?(\d{4}-\d{2}-\d{2}(?: ～ \d{4}-\d{2}-\d{2})?)；人員數：(\d+)$/);
    if (statisticsSummary) return `${statisticsSummary[1] ? "Ngày thống kê: " : ""}${statisticsSummary[2]}; Số nhân viên: ${statisticsSummary[3]}`;
    const resetConfirm = text.match(/^確定要將 (.+) 的密碼重設為 000000 嗎？$/);
    if (resetConfirm) return `Bạn có chắc muốn đặt lại mật khẩu của ${resetConfirm[1]} thành 000000 không?`;
    const resetSuccess = text.match(/^(.+) 的密碼已重設為 000000$/);
    if (resetSuccess) return `Mật khẩu của ${resetSuccess[1]} đã được đặt lại thành 000000`;
    const conditionTitle = text.match(/^排班條件－(.+)$/);
    if (conditionTitle) return `Điều kiện xếp ca－${entityMap.get(conditionTitle[1]) || conditionTitle[1]}`;
    const archiveTitle = text.match(/^(.+)封存班表$/);
    if (archiveTitle) return `${entityMap.get(archiveTitle[1]) || archiveTitle[1]}－Lịch đã lưu trữ`;
    const monthDay = text.match(/^(\d{1,2})\s*日$/);
    if (monthDay) return `Ngày ${Number(monthDay[1])}`;
    const month = text.match(/^(\d{4})\s*年\s*(\d{1,2})\s*月$/);
    if (month) return `Tháng ${Number(month[2])} năm ${month[1]}`;
    const page = text.match(/^共\s*(\d+)\s*筆，第\s*(\d+)\s*\/\s*(\d+)\s*頁$/);
    if (page) return `Tổng ${page[1]} mục, trang ${page[2]} / ${page[3]}`;
    const total = text.match(/^目前合計\s*(\d+)\s*份，\$(.+)$/);
    if (total) return `Tổng hiện tại ${total[1]} phần, $${total[2]}`;
    return "";
  }

  function translateText(text, entityMap) {
    const normalizedText = normalizeAuthErrorText(text);
    const trimmed = normalizedText.trim();
    if (!trimmed) return normalizedText;
    if (language !== VI) return normalizedText;
    const translated = fixedVi.get(trimmed) || entityMap.get(trimmed) || translateDynamic(trimmed, entityMap);
    if (!translated) return normalizedText;
    const leading = normalizedText.match(/^\s*/)?.[0] || "";
    const trailing = normalizedText.match(/\s*$/)?.[0] || "";
    return `${leading}${translated}${trailing}`;
  }

  function translateDom(root = document.body) {
    if (!root || applying) return;
    applying = true;
    try {
      const entities = entityTranslationMap();
      const viTextValues = new Set([...fixedVi.values(), ...entities.values()]
        .map((value) => String(value || "").trim())
        .filter(Boolean));
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        const parent = node.parentElement;
        if (!parent || ["SCRIPT", "STYLE", "TEXTAREA"].includes(parent.tagName)) return;
        const before = node.nodeValue || "";
        const next = translateText(before, entities);
        if (next !== before) {
          node.nodeValue = next;
          if (language === VI) parent.classList.add("fyh-vi-text");
        } else if (language === VI && viTextValues.has(String(before).trim())) {
          parent.classList.add("fyh-vi-text");
        }
      });
      root.querySelectorAll?.("[title], [aria-label], [placeholder]").forEach((element) => {
        ["title", "aria-label", "placeholder"].forEach((attribute) => {
          const value = element.getAttribute(attribute);
          if (!value) return;
          const next = translateText(value, entities).trim();
          if (next !== value) {
            element.setAttribute(attribute, next);
            if (language === VI && attribute === "placeholder") element.classList.add("fyh-vi-placeholder");
          }
        });
      });
      document.documentElement.lang = language === VI ? "vi" : "zh-TW";
    } finally {
      applying = false;
    }
  }

  function renderLanguageControl() {
    return `<div class="fyh-language-switch"><select id="fyhLanguageSelect" aria-label="語言"><option value="${ZH}" ${language === ZH ? "selected" : ""}>繁體中文</option><option value="${VI}" ${language === VI ? "selected" : ""}>Tiếng Việt</option></select></div>`;
  }

  function setLanguage(value) {
    localStorage.setItem(LANGUAGE_KEY, value === VI ? VI : ZH);
    window.location.reload();
  }

  function prepareData() {
    if (labelsLoaded) mergeGlobalLabels();
  }

  function refresh(root = document.body) {
    prepareData();
    if (isAuthenticated() && !labelsLoaded && !labelRefreshPromise) {
      refreshLabels()
        .then(() => queueMicrotask(() => refresh(document.body)))
        .catch((error) => console.warn("讀取越文名稱失敗", error));
    }
    translateDom(root);
  }

  return {
    get language() { return language; },
    isVietnamese: () => language === VI,
    displayName(item) {
      const vi = String(item?.nameVi || "").trim();
      return language === VI && vi ? vi : String(item?.name || "");
    },
    refreshLabels,
    saveLabel,
    translate: (message) => translateText(String(message ?? ""), entityTranslationMap()),
    refresh,
    prepareData,
    renderLanguageControl,
    setLanguage
  };
})();

window.fyhI18n = {
  get language() { return fyhLocalization.language; },
  isVietnamese: fyhLocalization.isVietnamese,
  displayName: fyhLocalization.displayName,
  refreshLabels: fyhLocalization.refreshLabels,
  saveLabel: fyhLocalization.saveLabel,
  translate: fyhLocalization.translate,
  refresh: fyhLocalization.refresh
};

function prepareLocalizationData() {
  fyhLocalization.prepareData();
}

function refreshLocalization(root = document.body) {
  fyhLocalization.refresh(root);
}

function renderLanguageControl() {
  return fyhLocalization.renderLanguageControl();
}

function setApplicationLanguage(value) {
  fyhLocalization.setLanguage(value);
}
;

/* ===== renderer-foundation.js ===== */
/* 排班主程式共用常數與初始狀態工廠
 * 由固定建置清單載入。
 */

const COLORS = [
  { hex: "#378ADD", label: "藍色" },
  { hex: "#185FA5", label: "深藍" },
  { hex: "#23395B", label: "海軍藍" },
  { hex: "#355070", label: "鋼藍" },
  { hex: "#1D9E75", label: "綠色" },
  { hex: "#2F6F4F", label: "墨綠" },
  { hex: "#2A9D8F", label: "青綠" },
  { hex: "#3A5A40", label: "森林綠" },
  { hex: "#E24B4A", label: "紅色" },
  { hex: "#9C2F2F", label: "深紅" },
  { hex: "#A44A3F", label: "磚紅" },
  { hex: "#D85A30", label: "橘紅" },
  { hex: "#EF9F27", label: "橙色" },
  { hex: "#C46B2D", label: "土橘" },
  { hex: "#BA7517", label: "琥珀" },
  { hex: "#639922", label: "草綠" },
  { hex: "#7F77DD", label: "紫色" },
  { hex: "#5B4B8A", label: "深紫" },
  { hex: "#8F3B76", label: "莓紫" },
  { hex: "#6D597A", label: "灰紫" },
  { hex: "#D4537E", label: "粉紅" },
  { hex: "#5DCAA5", label: "薄荷" },
  { hex: "#888780", label: "石灰" }
];

const LEAVE_CATALOG = [
  { code: "0010", name: "事假" },
  { code: "0011", name: "病假" },
  { code: "0012", name: "婚假" },
  { code: "0013", name: "喪假" },
  { code: "0014", name: "公假" },
  { code: "0015", name: "公傷假" },
  { code: "0016", name: "產假" },
  { code: "0017", name: "特休假" },
  { code: "0018", name: "陪產(檢)假" },
  { code: "0019", name: "補休假" },
  { code: "0020", name: "產檢假" },
  { code: "0022", name: "無薪病假(時)" },
  { code: "0023", name: "彈性假" },
  { code: "0024", name: "特准半薪病假" },
  { code: "0026", name: "家庭照顧假" },
  { code: "0027", name: "半薪生理假" },
  { code: "0028", name: "全薪流產假" },
  { code: "0029", name: "半薪流產假" },
  { code: "0031", name: "無薪病假(天)" },
  { code: "0033", name: "特准事假" },
  { code: "0034", name: "刷卡遲到" },
  { code: "0035", name: "刷卡早退" },
  { code: "0036", name: "例假" },
  { code: "0038", name: "公傷假(天)" },
  { code: "0039", name: "曠職" },
  { code: "0040", name: "教育訓練假" },
  { code: "0041", name: "颱風豪雨假" },
  { code: "0042", name: "選舉假" },
  { code: "0043", name: "國定假日假" },
  { code: "0044", name: "颱風豪雨假(不扣薪)" },
  { code: "0045", name: "內部會議假" },
  { code: "0046", name: "原住民祭儀假" },
  { code: "0047", name: "休息日" },
  { code: "0048", name: "無薪生理假" },
  { code: "0049", name: "防疫假(有薪)" },
  { code: "0050", name: "防疫假(無薪)" },
  { code: "0051", name: "特別補休假" },
  { code: "0052", name: "遲到/早退(SK)" },
  { code: "0053", name: "婚假(天)(SK)" },
  { code: "0054", name: "公傷假(半薪)(時)(SK)" },
  { code: "0090", name: "系統使用的假" },
  { code: "0091", name: "家庭照顧假(扣事假用)" },
  { code: "0092", name: "半薪生理假(扣病假用)" }
];

const DEFAULT_STATE = {
  year: new Date().getFullYear(),
  month: new Date().getMonth(),
  selected: { type: null, id: null },
  deptFilter: "all",
  tableView: "member",
  tableDeptScopeFilter: "all",
  tableStatsVisible: true,
  scheduleStartDate: "",
  departments: [],
  positions: [],
  members: [],
  shifts: [],
  leaves: [],
  overtime: [],
  holidays: [],
  rules: {
    maxConsecutiveWorkDays: 6,
    weekStart: 0,
    monthStartDay: 1,
    eightWeekStartDate: ""
  },
  schedule: {},
  scheduleLoadedRanges: []
};


const WEEKDAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"];
const MONTH_LABELS = ["1 月", "2 月", "3 月", "4 月", "5 月", "6 月", "7 月", "8 月", "9 月", "10 月", "11 月", "12 月"];
const WEEK_START_OPTIONS = [
  { value: 0, label: "星期日" },
  { value: 1, label: "星期一" },
  { value: 2, label: "星期二" },
  { value: 3, label: "星期三" },
  { value: 4, label: "星期四" },
  { value: 5, label: "星期五" },
  { value: 6, label: "星期六" }
];
const REST_WEEKDAY_OPTIONS = [
  { value: 1, label: "週一" },
  { value: 2, label: "週二" },
  { value: 3, label: "週三" },
  { value: 4, label: "週四" },
  { value: 5, label: "週五" },
  { value: 6, label: "週六" },
  { value: 0, label: "週日" }
];

const SCHEDULE_HISTORY_LIMIT = 20;

function createAttendanceState() {
  return { saving: false, error: "" };
}

function createMealOrderState() {
  return { loading: false, status: null, error: "" };
}

function resetLoadedUserRuntimeState() {
  scheduleEditEnabled = false;
  scheduleUndoStack = [];
  scheduleRedoStack = [];
  scheduleClipboard = null;
  scheduleRangeSelection = null;
  scheduleDragSelecting = false;
  scheduleHeaderDragSelection = null;
  scheduleSuppressNextCellClick = false;
  scheduleHistoryBusy = false;
  autoSchedulePreview = null;
  mealPageTab = "order";
  currentMember = null;
  attendanceState = createAttendanceState();
  mealOrderState = createMealOrderState();
  recordsState = createRecordsState();
  appInfo = null;
}

function createRecordsState() {
  const today = getTodayDateString();
  return {
    loading: false,
    activeTab: "personal",
    personal: [],
    personalDrafts: {},
    commonAttendanceNotes: [],
    personalFilters: { fromDate: addDaysToDateString(today, -49), toDate: today },
    personalPage: 1,
    personalTotal: 0,
    personalPageSize: 50,
    mealStats: null,
    mealFilters: { fromDate: today, toDate: today, departmentId: "", memberId: "" },
    attendanceReview: {
      loading: false,
      loaded: false,
      rows: [],
      members: [],
      departments: [],
      issueTypes: [],
      total: 0,
      page: 1,
      pageSize: 50,
      requestId: 0,
      filters: {
        status: "unreviewed",
        fromDate: addDaysToDateString(today, -30),
        toDate: today,
        memberId: "",
        issueType: ""
      },
      error: ""
    },
    mealAdmin: { loading: false, products: [], settings: { daily_cutoff_time: "10:30" }, error: "" },
    error: ""
  };
}
;

/* ===== renderer-settings-navigation.js ===== */
/* 設定彈窗捲動位置與返回狀態
 * 由 renderer.js 第一階段拆分；維持既有全域 bundle 執行方式。
 */

function getSettingsScrollElement(selector = "") {
  if (selector) {
    const element = document.querySelector(selector);
    if (element instanceof HTMLElement) {
      return element;
    }
  }
  const candidates = [
    ".department-settings-modal .modal-body",
    ".member-settings-modal .member-table-scroll",
    ".catalog-settings-modal .settings-table-scroll",
    ".member-settings-modal .member-table-wrap",
    ".catalog-settings-modal .settings-table-wrap",
    ".settings-table-scroll",
    ".member-table-scroll",
    ".settings-table-wrap",
    ".member-table-wrap",
    ".modal-body"
  ];
  return candidates
    .map((candidate) => document.querySelector(candidate))
    .find((element) => element instanceof HTMLElement && element.scrollHeight > element.clientHeight + 1)
    || candidates.map((candidate) => document.querySelector(candidate)).find((element) => element instanceof HTMLElement)
    || null;
}

function captureSettingsReturnContext(fallback = null) {
  const scrollElement = getSettingsScrollElement();
  return {
    ...(fallback || {}),
    scrollSelector: scrollElement?.matches(".department-settings-modal .modal-body")
      ? ".department-settings-modal .modal-body"
      : scrollElement?.matches(".member-settings-modal .member-table-scroll")
        ? ".member-settings-modal .member-table-scroll"
        : scrollElement?.matches(".catalog-settings-modal .settings-table-scroll")
          ? ".catalog-settings-modal .settings-table-scroll"
          : "",
    scrollTop: scrollElement?.scrollTop || 0
  };
}

function restoreSettingsScroll(context) {
  if (!context || !Number.isFinite(Number(context.scrollTop))) {
    return;
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const scrollElement = getSettingsScrollElement(context.scrollSelector || "");
      if (scrollElement) {
        scrollElement.scrollTop = Number(context.scrollTop) || 0;
      }
    });
  });
}


async function reopenSettingsModalPreservingScroll(context) {
  if (!context?.category) {
    return false;
  }
  if (context.category === "department-settings") {
    await openDepartmentSettings();
  } else if (context.category === "member-settings") {
    await openMemberSettings();
  } else if (context.category === "list-settings" && context.listCategory) {
    openListSettings(context.listCategory);
  } else {
    return false;
  }
  restoreSettingsScroll(context);
  return true;
}
;

/* ===== renderer-schedule-layout.js ===== */
/* 班表固定表頭與欄寬版面計算
 * 由 renderer.js 第一階段拆分；維持既有全域 bundle 執行方式。
 */

function getScheduleWeekdayLabel(weekday) {
  const labels = window.fyhI18n?.isVietnamese?.()
    ? ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
    : WEEKDAY_LABELS;
  return labels[weekday] || "";
}

function renderStickyTableHeader(dates) {
  const container = document.getElementById("tableStickyHeaderDays");
  const stickyHeader = document.getElementById("tableStickyHeader");
  if (!container || !stickyHeader) {
    return;
  }
  renderStickyHeaderTitleCells();
  const today = getTodayDateString();
  const publishedUntil = getSchedulePublishedUntil();
  const cells = [];
  dates.forEach((dateString, index) => {
    const date = toDateObject(dateString);
    if (!date) {
      return;
    }
    const day = date.getDate();
    const weekday = date.getDay();
    const cls = weekday === 0 ? "sun" : weekday === 6 ? "sat" : "";
    const weekStripeClass = getWeekStripeClassForDate(dateString);
    const weekBoundaryClass = getWeekBoundaryClassForDate(dateString, index, dates.length);
    const monthBoundaryClass = getMonthBoundaryClassForDate(dateString, index);
    const fourWeekBoundaryClass = getFourWeekBoundaryClassForIndex(index);
    const unpublishedClass = publishedUntil && dateString > publishedUntil ? "schedule-date-unpublished" : "";
    cells.push(
      `<div class="table-sticky-cell table-sticky-cell-day ${cls} ${weekStripeClass} ${weekBoundaryClass} ${monthBoundaryClass} ${fourWeekBoundaryClass} ${unpublishedClass} ${dateString === today ? "today" : ""}" data-schedule-column="${index}" data-date="${dateString}">${date.getMonth() + 1}/${day}<span>${getScheduleWeekdayLabel(weekday)}</span></div>`
    );
  });
  container.innerHTML = cells.join("");
  requestAnimationFrame(() => {
    syncStickyHeaderLayout();
    syncStickyHeaderScroll();
  });
}

function renderStickyHeaderTitleCells() {
  const deptCell = document.querySelector(".table-sticky-cell-dept");
  const personCell = document.querySelector(".table-sticky-cell-person");
  const statsCell = document.querySelector(".table-sticky-cell-stats");
  if (!deptCell || !personCell) {
    return;
  }
  const renderCell = (label, allowed = false, dataAttr = "") => `
    <div class="table-sticky-cell-title">
      <span class="table-sticky-cell-label">${label}</span>
      ${allowed && dataAttr ? renderActionIconButton("edit", `${dataAttr}=\"true\"`, "table-header-settings-btn") : ""}
    </div>
  `;
  if (state.tableView === "shift") {
    deptCell.innerHTML = renderCell("班別");
    personCell.innerHTML = renderCell("需求人數");
    if (statsCell) {
      statsCell.innerHTML = "";
      statsCell.hidden = true;
    }
    return;
  }
  deptCell.innerHTML = renderCell("單位", canManageDepartmentsInCurrentGroup(), "data-open-department-settings");
  personCell.innerHTML = renderCell("人員", canManageMembersInCurrentGroup(), "data-open-member-settings");
  if (statsCell) {
    statsCell.innerHTML = renderCell("統計");
    statsCell.hidden = !state.tableStatsVisible;
  }
}

function syncStickyHeaderLayout() {
  const deptCell = document.querySelector(".table-sticky-cell-dept");
  const personCell = document.querySelector(".table-sticky-cell-person");
  const statsCell = document.querySelector(".table-sticky-cell-stats");
  const prevWeekButton = document.getElementById("tablePrevWeekButton");
  const dayCells = Array.from(document.querySelectorAll(".table-sticky-cell-day"));
  const rootStyle = getComputedStyle(document.documentElement);
  const deptWidth = parseFloat(rootStyle.getPropertyValue("--dept-col-width")) || 72;
  const personWidth = parseFloat(rootStyle.getPropertyValue("--person-col-width")) || 92;
  const statsWidth = parseFloat(rootStyle.getPropertyValue("--stats-col-width")) || 86;
  const dayWidth = parseFloat(rootStyle.getPropertyValue("--day-col-width")) || 44;
  if (!deptCell || !personCell) {
    return;
  }

  const setWidth = (element, width) => {
    const px = `${Math.round(width)}px`;
    element.style.width = px;
    element.style.minWidth = px;
    element.style.maxWidth = px;
  };

  setWidth(deptCell, deptWidth);
  setWidth(personCell, personWidth);
  if (statsCell) {
    if (state.tableView === "member" && state.tableStatsVisible) {
      statsCell.hidden = false;
      setWidth(statsCell, statsWidth);
    } else {
      statsCell.hidden = true;
      setWidth(statsCell, 0);
    }
  }
  if (prevWeekButton) {
    const frozenWidth = deptWidth + personWidth + (state.tableView === "member" && state.tableStatsVisible ? statsWidth : 0);
    prevWeekButton.style.left = `${Math.round(frozenWidth)}px`;
    document.documentElement.style.setProperty("--schedule-frozen-width", `${Math.round(frozenWidth)}px`);
  }
  dayCells.forEach((cell) => setWidth(cell, dayWidth));
  const topScrollbarContent = document.getElementById("tableTopScrollbarContent");
  if (topScrollbarContent) {
    topScrollbarContent.style.width = `${Math.round(dayCells.length * dayWidth)}px`;
  }
}

function syncStickyHeaderScroll() {
  const tableWrap = document.getElementById("tableWrap");
  const container = document.getElementById("tableStickyHeaderDays");
  if (!tableWrap || !container) {
    return;
  }
  container.style.marginLeft = `${-tableWrap.scrollLeft}px`;
  const topScrollbar = document.getElementById("tableTopScrollbar");
  if (topScrollbar && Math.abs(topScrollbar.scrollLeft - tableWrap.scrollLeft) > 0.5) {
    topScrollbar.scrollLeft = tableWrap.scrollLeft;
  }
}

function scrollScheduleHorizontallyFromTopScrollbar(event) {
  const tableWrap = document.getElementById("tableWrap");
  const topScrollbar = event.target;
  if (!tableWrap || !(topScrollbar instanceof HTMLElement)) {
    return;
  }
  const targetScrollLeft = topScrollbar.scrollLeft;
  // 主班表使用 smooth scroll 時，每個動畫 frame 都會同步上方捲軸。
  // 上方捲軸因此觸發 scroll 事件；若位置本來就相同，不能再寫回主班表，
  // 否則瀏覽器會把尚未完成的 smooth scroll 中斷在第一小段。
  if (Math.abs(tableWrap.scrollLeft - targetScrollLeft) <= 0.5) {
    return;
  }
  tableWrap.scrollLeft = targetScrollLeft;
  syncStickyHeaderScroll();
}

function scrollScheduleHorizontallyFromHeader(event) {
  const tableWrap = document.getElementById("tableWrap");
  if (!tableWrap) {
    return;
  }
  if (!event.deltaY && !event.deltaX) {
    return;
  }
  event.preventDefault();
  tableWrap.scrollLeft += event.deltaX || event.deltaY;
  syncStickyHeaderScroll();
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createDefaultState() {
  return deepClone(DEFAULT_STATE);
}

function createEmptyState() {
  const empty = createDefaultState();
  empty.departments = [];
  empty.members = [];
  empty.shifts = [];
  empty.leaves = [];
  empty.overtime = [];
  empty.holidays = [];
  empty.schedule = {};
  empty.selected = { type: null, id: null };
  empty.deptFilter = "all";
  empty.tableView = "member";
  empty.tableDeptScopeFilter = "all";
  empty.scheduleStartDate = "";
  return empty;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function uid(_prefix) {
  return crypto.randomUUID();
}

function getMeasureTextContext() {
  if (!measureTextContext) {
    measureTextContext = document.createElement("canvas").getContext("2d");
  }
  return measureTextContext;
}

function measureTextWidth(text, computedStyle) {
  const context = getMeasureTextContext();
  if (!context) {
    return String(text || "").length * 16;
  }
  context.font = [
    computedStyle.fontStyle,
    computedStyle.fontVariant,
    computedStyle.fontWeight,
    computedStyle.fontSize,
    computedStyle.fontFamily
  ].filter(Boolean).join(" ");
  return context.measureText(String(text || "")).width;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function syncScheduleColumnWidths() {
  const root = document.documentElement;
  const deptSample = document.querySelector(".dept-col");
  const personSample = document.querySelector(".person-col .member-main") || document.querySelector(".person-col");
  const tableWrap = document.getElementById("tableWrap");
  if (!root || !deptSample || !personSample) {
    return;
  }

  const deptStyle = getComputedStyle(deptSample);
  const personStyle = getComputedStyle(personSample);
  const headerStyle = getComputedStyle(document.querySelector(".table-sticky-cell") || deptSample);
  const departmentButtonAllowance = canManageDepartmentsInCurrentGroup() && state.tableView !== "shift" ? 28 : 0;
  const memberButtonAllowance = canManageMembersInCurrentGroup() && state.tableView !== "shift" ? 28 : 0;
  let deptWidth = 72;
  let personWidth = 92;
  const statsWidth = state.tableView === "member" && state.tableStatsVisible ? 86 : 0;
  if (state.tableView === "shift") {
    const visibleShifts = getVisibleShiftRows();
    const shiftContentWidth = visibleShifts.reduce((max, shift) => Math.max(max, measureTextWidth(getLocalizedName(shift), deptStyle)), 0);
    const demandValues = visibleShifts.map((shift) => String(shift.requiredStaffCount ?? 0));
    const demandContentWidth = demandValues.reduce((max, text) => Math.max(max, measureTextWidth(text, personStyle)), 0);
    const shiftHeaderWidth = measureTextWidth("班別", headerStyle);
    const demandHeaderWidth = measureTextWidth("需求人數", headerStyle);
    deptWidth = clamp(Math.ceil(Math.max(shiftContentWidth, shiftHeaderWidth) + 18), 64, 118);
    personWidth = clamp(Math.ceil(Math.max(demandContentWidth, demandHeaderWidth) + 18), 74, 104);
  } else {
    const visibleGroups = getVisibleTableGroups();
    const visibleDepartments = visibleGroups.map(({ department }) => getLocalizedName(department));
    const visibleMembers = visibleGroups.flatMap(({ members }) => (
      members.map((member) => `${getLocalizedName(member)}${member.payByDay ? "PT" : ""}`)
    ));
    const deptContentWidth = visibleDepartments.reduce((max, text) => Math.max(max, measureTextWidth(text, deptStyle)), 0);
    const personContentWidth = visibleMembers.reduce((max, text) => Math.max(max, measureTextWidth(text, personStyle)), 0);
    const deptHeaderWidth = measureTextWidth("單位", headerStyle) + departmentButtonAllowance;
    const personHeaderWidth = measureTextWidth("人員", headerStyle) + memberButtonAllowance;
    deptWidth = clamp(Math.ceil(Math.max(deptContentWidth, deptHeaderWidth) + 18), 52, 88);
    personWidth = Math.max(Math.ceil(Math.max(personContentWidth, personHeaderWidth) + 18), 64);
  }
  const days = getVisibleDates().length;
  const availableDayWidth = tableWrap
    ? Math.floor((tableWrap.clientWidth - deptWidth - personWidth - statsWidth - 2) / Math.max(days, 1))
    : 0;
  const dayWidth = clamp(availableDayWidth || 44, 44, 56);
  root.style.setProperty("--dept-col-width", `${deptWidth}px`);
  root.style.setProperty("--person-col-width", `${personWidth}px`);
  root.style.setProperty("--stats-col-width", `${statsWidth}px`);
  root.style.setProperty("--day-col-width", `${dayWidth}px`);
}
;

/* ===== renderer-date-utils.js ===== */
/* 班表日期、週期、時間與區間工具。
 * 由正式 bundle 依宣告順序載入。
 */

function scheduleKey(memberId, year, month, day) {
  return `${memberId}_${year}_${month}_${day}`;
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getConfiguredWeekStart() {
  const value = Number(state.rules?.weekStart);
  return Number.isInteger(value) && value >= 0 && value <= 6 ? value : 0;
}

function getConfiguredMonthStartDay() {
  const value = Number(state.rules?.monthStartDay);
  return Number.isInteger(value) && value >= 1 && value <= 31 ? value : 1;
}

function getWeekIndexForDate(dateString) {
  const dates = getVisibleDates();
  const index = dates.indexOf(dateString);
  const firstDate = toDateObject(dates[0]);
  if (index < 0 || !firstDate) {
    return 0;
  }
  const offset = (firstDate.getDay() - getConfiguredWeekStart() + 7) % 7;
  return Math.floor((index + offset) / 7);
}

function getWeekStripeClassForDate(dateString) {
  return getWeekIndexForDate(dateString) % 2 === 1 ? "week-alt" : "";
}

function getFourWeekBoundaryClassForIndex(index) {
  return index === 28 ? "four-week-boundary-start" : "";
}

function getWeekBoundaryClassForDate(dateString, index, totalDays) {
  const classes = [];
  const date = toDateObject(dateString);
  if (!date) {
    return "";
  }
  const weekday = date.getDay();
  const weekStart = getConfiguredWeekStart();
  const weekEnd = (weekStart + 6) % 7;
  if (weekday === weekStart && index !== 0) {
    classes.push("week-boundary-start");
  }
  if (weekday === weekEnd && index !== totalDays - 1) {
    classes.push("week-boundary-end");
  }
  return classes.join(" ");
}

function getMonthBoundaryClassForDate(dateString, index) {
  const date = toDateObject(dateString);
  if (!date || index === 0) {
    return "";
  }
  const configuredDay = getConfiguredMonthStartDay();
  const lastDayOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const effectiveStartDay = Math.min(configuredDay, lastDayOfMonth);
  return date.getDate() === effectiveStartDay ? "month-boundary-start" : "";
}

function toDateString(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toDateStringFromDate(date) {
  return toDateString(date.getFullYear(), date.getMonth(), date.getDate());
}

function getTodayDateString() {
  return toDateStringFromDate(new Date());
}

function addDaysToDateString(dateString, count) {
  const date = toDateObject(dateString);
  if (!date) {
    return "";
  }
  date.setDate(date.getDate() + count);
  return toDateStringFromDate(date);
}

function diffDays(startDateString, endDateString) {
  const start = toDateObject(startDateString);
  const end = toDateObject(endDateString);
  if (!start || !end) {
    return 0;
  }
  const dayMs = 24 * 60 * 60 * 1000;
  return Math.floor((end - start) / dayMs);
}

function getConfiguredEightWeekAnchorDate() {
  return toDateObject(state.rules?.eightWeekStartDate) ? state.rules.eightWeekStartDate : getTodayDateString();
}

function getEightWeekCycleStartForDate(dateString) {
  const anchorDate = getConfiguredEightWeekAnchorDate();
  const offset = diffDays(anchorDate, dateString);
  const periodLength = 56;
  const periods = Math.floor(offset / periodLength);
  return addDaysToDateString(anchorDate, periods * periodLength) || dateString;
}

function syncVisibleDatePartsFromStart() {
  const start = toDateObject(state.scheduleStartDate);
  if (!start) {
    return;
  }
  state.year = start.getFullYear();
  state.month = start.getMonth();
}

function resetScheduleWindowToToday() {
  const today = getTodayDateString();
  if (!toDateObject(state.rules?.eightWeekStartDate)) {
    state.rules.eightWeekStartDate = today;
  }
  state.scheduleStartDate = getEightWeekCycleStartForDate(today);
  state.tableView = "member";
  state.tableDeptScopeFilter = "all";
  syncVisibleDatePartsFromStart();
}

function getVisibleDates() {
  const startDate = toDateObject(state.scheduleStartDate) ? state.scheduleStartDate : getEightWeekCycleStartForDate(getTodayDateString());
  return enumerateDateRange(startDate, addDaysToDateString(startDate, 55));
}

function getVisibleDateRange() {
  const dates = getVisibleDates();
  return {
    startDate: dates[0] || getTodayDateString(),
    endDate: dates[dates.length - 1] || getTodayDateString()
  };
}

function getVisibleScheduleLoadRange() {
  return getVisibleDateRange();
}

function normalizeScheduleLoadedRanges(ranges) {
  return (Array.isArray(ranges) ? ranges : [])
    .map((range) => ({
      startDate: toDateObject(range?.startDate) ? range.startDate : "",
      endDate: toDateObject(range?.endDate) ? range.endDate : ""
    }))
    .filter((range) => range.startDate && range.endDate && range.startDate <= range.endDate);
}

function isScheduleRangeLoaded(range) {
  return normalizeScheduleLoadedRanges(state.scheduleLoadedRanges)
    .some((loaded) => loaded.startDate <= range.startDate && loaded.endDate >= range.endDate);
}

function rememberScheduleLoadedRange(range) {
  state.scheduleLoadedRanges = [
    ...normalizeScheduleLoadedRanges(state.scheduleLoadedRanges),
    range
  ];
}

async function ensureVisibleScheduleLoaded(range = getVisibleScheduleLoadRange()) {
  if (isScheduleRangeLoaded(range)) {
    return;
  }
  const loadingState = state;
  const payload = await window.schedulerApi.loadScheduleEntries({
    ...range,
    members: groupFeatureState.catalog.members.map((member) => ({ id: member.id }))
  });
  if (state !== loadingState || isScheduleRangeLoaded(range)) return;
  syncCurrentScopeIntoCatalog();
  // ponytail: RPC 已回傳所有授權群組，日期快取直接保留完整群組資料。
  groupFeatureState.catalog.schedule = cleanupScheduleEntries({
    ...groupFeatureState.catalog.schedule,
    ...(payload.schedule || {})
  }, { ...state, shifts: groupFeatureState.catalog.shifts });
  rememberScheduleLoadedRange(range);
  applyCurrentGroupScope(state);
}

function getScheduleKeyForDateString(memberId, dateString) {
  const date = toDateObject(dateString);
  if (!date) {
    return "";
  }
  return scheduleKey(memberId, date.getFullYear(), date.getMonth(), date.getDate());
}

function normalizeScheduleDateInput(value) {
  if (typeof value === "string" && toDateObject(value)) {
    return value;
  }
  return toDateString(state.year, state.month, Number(value) || 1);
}

function isMemberCurrentlyActive(member) {
  const today = new Date();
  const todayString = toDateString(today.getFullYear(), today.getMonth(), today.getDate());
  if (member.hireDate && member.hireDate > todayString) {
    return false;
  }
  return !member.leaveDate || member.leaveDate >= todayString;
}

function toDateObject(dateString) {
  const [year, month, day] = String(dateString || "").split("-").map(Number);
  if (!year || !month || !day) {
    return null;
  }
  return new Date(year, month - 1, day);
}

function enumerateDateRange(startDate, endDate) {
  const start = toDateObject(startDate);
  const end = toDateObject(endDate);
  if (!start || !end || start > end) {
    return [];
  }
  const dates = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    dates.push(toDateString(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function isMemberActiveOnDateString(member, dateString) {
  if (!dateString) {
    return false;
  }
  if (member.hireDate && dateString < member.hireDate) {
    return false;
  }
  if (member.leaveDate && dateString > member.leaveDate) {
    return false;
  }
  return true;
}

function normalizeTimeText(value) {
  const match = String(value ?? "").trim().match(/^(\d{1,2}):(\d{1,2})$/);
  if (!match) {
    return "";
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) {
    return "";
  }
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function toMinutes(value) {
  const normalized = normalizeTimeText(value);
  if (!normalized) {
    return null;
  }
  const [hours, minutes] = normalized.split(":").map(Number);
  return hours * 60 + minutes;
}

function isValidTimeRange(start, end) {
  const startMinutes = toMinutes(start);
  const endMinutes = toMinutes(end);
  return startMinutes !== null && endMinutes !== null && startMinutes < endMinutes;
}

function isValidDateRange(start, end) {
  return Boolean(start && end && start < end);
}
;

/* ===== renderer-ui-helpers.js ===== */
/* 共用訊息、操作確認與時間輸入元件工具
 * 由 renderer.js 第二階段拆分；維持既有全域 bundle 執行方式。
 */

function reportValidationError(message) {
  setSaveStatus(message);
  showInfoMessage(message);
}

function syncCoreActionsMenu() {
  const menu = document.getElementById("coreActionsMenu");
  const toggle = document.getElementById("coreActionsToggle");
  if (!menu || !toggle) {
    return;
  }
  menu.classList.toggle("open", coreActionsOpen);
  menu.setAttribute("aria-hidden", coreActionsOpen ? "false" : "true");
  toggle.setAttribute("aria-expanded", coreActionsOpen ? "true" : "false");
}

function toggleCoreActionsMenu(force) {
  coreActionsOpen = typeof force === "boolean" ? force : !coreActionsOpen;
  syncCoreActionsMenu();
}

function closeCoreActionsMenu() {
  if (!coreActionsOpen) {
    return;
  }
  coreActionsOpen = false;
  syncCoreActionsMenu();
}

function showInfoMessage(message) {
  const translated = window.fyhI18n?.translate?.(message) ?? message;
  if (window.schedulerApi?.showMessage) {
    window.schedulerApi.showMessage(window.fyhI18n?.translate?.("提示") ?? "提示", translated);
    return;
  }
  window.alert(translated);
}

function formatSchedulerError(error, fallback = "操作失敗") {
  const message = String(error?.message || error || "").trim();
  if (
    message.includes("Could not find the 'overtime_end_time' column of 'schedule_entries'") ||
    message.includes("Could not find the 'overtime_start_time' column of 'schedule_entries'")
  ) {
    return "加班資料庫尚未套用新版欄位，請確認待套用的資料庫增量更新。";
  }
  return message || fallback;
}

async function confirmAction(message) {
  const translated = window.fyhI18n?.translate?.(message) ?? message;
  if (window.schedulerApi?.confirmAction) {
    return window.schedulerApi.confirmAction(window.fyhI18n?.translate?.("確認") ?? "確認", translated);
  }
  return window.confirm(translated);
}

function buildTimeOptions(selectedValue, values) {
  const options = ['<option value=""></option>'];
  values.forEach((value) => {
    options.push(`<option value="${value}" ${value === selectedValue ? "selected" : ""}>${value}</option>`);
  });
  return options.join("");
}

function splitTimeValue(value) {
  const normalized = normalizeTimeText(value);
  if (!normalized) {
    return ["", ""];
  }
  return normalized.split(":");
}

function timeInputMarkup(id, value, disabled = false) {
  const [hour, minute] = splitTimeValue(value);
  const hours = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
  const minutes = ["00", "10", "20", "30", "40", "50"];
  return `
    <div class="time-picker" data-time-field="${id}">
      <select id="${id}Hour" ${disabled ? "disabled" : ""}>
        ${buildTimeOptions(hour, hours)}
      </select>
      <span class="time-picker-separator">:</span>
      <select id="${id}Minute" ${disabled ? "disabled" : ""}>
        ${buildTimeOptions(minute, minutes)}
      </select>
    </div>
  `;
}

function readTimeInputValue(id) {
  const hour = document.getElementById(`${id}Hour`)?.value || "";
  const minute = document.getElementById(`${id}Minute`)?.value || "";
  if (!hour || !minute) {
    return "";
  }
  return normalizeTimeText(`${hour}:${minute}`);
}

function setTimeInputDisabled(id, disabled) {
  const hourInput = document.getElementById(`${id}Hour`);
  const minuteInput = document.getElementById(`${id}Minute`);
  if (hourInput) {
    hourInput.disabled = disabled;
  }
  if (minuteInput) {
    minuteInput.disabled = disabled;
  }
}


function getFixedEdgeAutoScrollDelta(position, start, end, edgeSize = 56, speed = 18) {
  if (!Number.isFinite(position) || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 0;
  }
  const edge = Math.max(1, Number(edgeSize) || 1);
  const fixedSpeed = Math.max(0, Number(speed) || 0);
  if (position < start + edge) {
    return -fixedSpeed;
  }
  if (position > end - edge) {
    return fixedSpeed;
  }
  return 0;
}

function createFixedEdgeAutoScrollController({
  isActive,
  getBounds,
  onStep,
  horizontal = false,
  vertical = true,
  edgeSize = 56,
  speedX = 24,
  speedY = 18
} = {}) {
  let pointer = null;
  let frameId = 0;

  const stop = () => {
    pointer = null;
    if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
  };

  const run = () => {
    frameId = 0;
    if (!pointer || typeof isActive !== "function" || !isActive()) {
      return;
    }
    const bounds = typeof getBounds === "function" ? getBounds() : null;
    if (!bounds) {
      return;
    }
    const deltaX = horizontal
      ? getFixedEdgeAutoScrollDelta(pointer.x, bounds.left, bounds.right, edgeSize, speedX)
      : 0;
    const deltaY = vertical
      ? getFixedEdgeAutoScrollDelta(pointer.y, bounds.top, bounds.bottom, edgeSize, speedY)
      : 0;
    if (!deltaX && !deltaY) {
      return;
    }
    const changed = typeof onStep === "function"
      ? Boolean(onStep({ deltaX, deltaY, pointer: { ...pointer }, bounds }))
      : false;
    if (changed && isActive()) {
      frameId = window.requestAnimationFrame(run);
    }
  };

  const schedule = () => {
    if (!frameId && pointer && typeof isActive === "function" && isActive()) {
      frameId = window.requestAnimationFrame(run);
    }
  };

  return {
    updatePointer(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        return;
      }
      pointer = { x, y };
      schedule();
    },
    stop,
    getPointer() {
      return pointer ? { ...pointer } : null;
    }
  };
}

function findNearestVerticalDragScrollContainer(target) {
  let element = target instanceof Element ? target : null;
  while (element && element !== document.body && element !== document.documentElement) {
    if (element instanceof HTMLElement && element.scrollHeight > element.clientHeight + 1) {
      const style = getComputedStyle(element);
      if (/(auto|scroll)/.test(style.overflowY || "")) {
        return element;
      }
    }
    element = element.parentElement;
  }
  return null;
}

function getVerticalDragScrollBounds(container) {
  if (container instanceof HTMLElement) {
    const rect = container.getBoundingClientRect();
    return {
      left: rect.left,
      right: rect.right,
      top: Math.max(0, rect.top),
      bottom: Math.min(window.innerHeight || document.documentElement.clientHeight || rect.bottom, rect.bottom)
    };
  }
  const height = window.innerHeight || document.documentElement.clientHeight || 0;
  return { left: 0, right: window.innerWidth || 0, top: 0, bottom: height };
}

function scrollVerticalDragTarget(container, deltaY) {
  if (!deltaY) {
    return false;
  }
  if (container instanceof HTMLElement) {
    const maxScrollTop = Math.max(0, container.scrollHeight - container.clientHeight);
    const nextScrollTop = Math.min(maxScrollTop, Math.max(0, container.scrollTop + deltaY));
    if (Math.abs(nextScrollTop - container.scrollTop) <= 0.1) {
      return false;
    }
    container.scrollTop = nextScrollTop;
    return true;
  }
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
  const pageHeight = Math.max(document.documentElement.scrollHeight || 0, document.body?.scrollHeight || 0);
  const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;
  const maxScrollY = Math.max(0, pageHeight - viewportHeight);
  const nextScrollY = Math.min(maxScrollY, Math.max(0, currentScrollY + deltaY));
  if (Math.abs(nextScrollY - currentScrollY) <= 0.1) {
    return false;
  }
  window.scrollTo(window.scrollX || 0, nextScrollY);
  return true;
}
;

/* ===== renderer-visibility.js ===== */
/* 人員與單位任職、營運及班表顯示區間判定
 * 由固定建置清單載入。
 */

function isMemberActiveOnDate(member, year, month, day) {
  const date = toDateString(year, month, day);
  if (member.hireDate && date < member.hireDate) {
    return false;
  }
  if (member.leaveDate && date > member.leaveDate) {
    return false;
  }
  return true;
}

function doesDateRangeOverlapRange(startDate, endDate, rangeStart, rangeEnd) {
  if (startDate && startDate > rangeEnd) {
    return false;
  }
  if (endDate && endDate < rangeStart) {
    return false;
  }
  return true;
}

function isDepartmentActiveInVisibleRange(department) {
  const { startDate, endDate } = getVisibleDateRange();
  return doesDateRangeOverlapRange(department?.startDate || "", department?.endDate || "", startDate, endDate);
}

function isDepartmentVisibleInSchedule(department) {
  return Boolean(department) && !department.hiddenFromSchedule;
}

function isDepartmentVisibleInScheduleRange(department) {
  return isDepartmentVisibleInSchedule(department) && isDepartmentActiveInVisibleRange(department);
}

function isDepartmentOperatingOnDate(department, dateString) {
  if (!department || !dateString) {
    return false;
  }
  if (department.startDate && dateString < department.startDate) {
    return false;
  }
  if (department.endDate && dateString > department.endDate) {
    return false;
  }
  return true;
}

function isMemberActiveInVisibleRange(member) {
  const { startDate, endDate } = getVisibleDateRange();
  return doesDateRangeOverlapRange(member?.hireDate || "", member?.leaveDate || "", startDate, endDate);
}
;

/* ===== renderer-state-normalization.js ===== */
/* 排班狀態清理、目錄正規化與顏色工具
 * 由固定建置清單載入。
 */

function textColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#2b241c" : "#ffffff";
}

function autoLeaveTextColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#000000" : "#ffffff";
}

function leaveRequiresTime(leave) {
  return Boolean(leave?.requiresTime);
}

function defaultLeaveIsAllDay(leave) {
  return !leaveRequiresTime(leave);
}

function sanitizeDepartment(department, fallbackIndex) {
  return {
    id: department?.id || uid(`d${fallbackIndex}`),
    name: department?.name || `單位 ${fallbackIndex + 1}`,
    nameVi: department?.nameVi || "",
    startDate: department?.startDate || "",
    endDate: department?.endDate || "",
    hiddenFromSchedule: Boolean(department?.hiddenFromSchedule),
    address: department?.address || "",
    latitude: department?.latitude ?? "",
    longitude: department?.longitude ?? "",
    publicIp: department?.publicIp || "",
    attendanceEnabled: Boolean(department?.attendanceEnabled),
    groupId: department?.groupId || "",
    deleted: Boolean(department?.deleted)
  };
}

function sanitizePosition(position, fallbackIndex) {
  return {
    id: position?.id || uid(`p${fallbackIndex}`),
    code: position?.code || `P${String(fallbackIndex + 1).padStart(2, "0")}`,
    name: position?.name || `職位 ${fallbackIndex + 1}`
  };
}

function normalizeScheduleShiftIds(member, shifts) {
  const validShiftIds = new Set((shifts || []).map((shift) => shift.id));
  const ids = Array.isArray(member?.scheduleShiftIds) ? member.scheduleShiftIds : [];
  return ids
    .map((shiftId) => String(shiftId || ""))
    .filter((shiftId, index, list) => validShiftIds.has(shiftId) && list.indexOf(shiftId) === index);
}

function sanitizeMember(member, fallbackIndex, merged) {
  const validDeptIds = new Set(merged.departments.map((department) => department.id));
  const deptId = member?.deptId && validDeptIds.has(member.deptId)
    ? member.deptId
    : merged.departments[0]?.id || "";
  return {
    id: member?.id || uid(`m${fallbackIndex}`),
    code: member?.code || "",
    name: member?.name || `人員 ${fallbackIndex + 1}`,
    nameVi: member?.nameVi || "",
    deptId,
    scheduleShiftIds: normalizeScheduleShiftIds(member, merged.shifts),
    positionId: member?.positionId && merged.positions.some((position) => position.id === member.positionId)
      ? member.positionId
      : merged.positions[0]?.id || "",
    proxyMemberId: member?.proxyMemberId || "",
    hireDate: member?.hireDate || "",
    leaveDate: member?.leaveDate || "",
    payByDay: Boolean(member?.payByDay),
    fixedRestWeekday: normalizeRestWeekday(member?.fixedRestWeekday),
    monthlyRestDays: Math.max(0, Number(member?.monthlyRestDays) || 0),
    roleId: member?.roleId || "",
    groupId: member?.groupId || "",
    deleted: Boolean(member?.deleted)
  };
}

function sanitizeShift(shift, fallbackIndex, merged) {
  const applicableDeptId = shift?.applicableDeptId && merged.departments.some((department) => department.id === shift.applicableDeptId)
    ? shift.applicableDeptId
    : merged.departments[0]?.id || "";
  const color = shift?.color || COLORS[fallbackIndex % COLORS.length].hex;
  const autoText = shift?.autoTextColor ?? !shift?.textColor;
    return {
      id: shift?.id || uid(`s${fallbackIndex}`),
      name: shift?.name || `班別 ${fallbackIndex + 1}`,
      nameVi: shift?.nameVi || "",
      color,
      textColor: shift?.textColor || autoLeaveTextColor(color),
      autoTextColor: Boolean(autoText),
      startTime: shift?.startTime || "",
      endTime: shift?.endTime || "",
      hiddenFromToolbar: Boolean(shift?.hiddenFromToolbar),
      requiredStaffCount: Math.max(0, Number(shift?.requiredStaffCount) || 0),
      applicableDeptId,
      positionRequirements: Array.isArray(shift?.positionRequirements)
        ? shift.positionRequirements
        .filter((item) => item && item.positionId)
        .map((item) => ({ positionId: item.positionId, count: Math.max(0, Number(item.count) || 0) }))
      : [],
      groupId: shift?.groupId || "",
      deleted: Boolean(shift?.deleted)
  };
}

function sanitizeLeaveItem(item, index) {
  const code = String(item?.code || "").trim();
  const catalogEntry = LEAVE_CATALOG.find((entry) => entry.code === code);
  if (!catalogEntry) {
    return null;
  }
  const color = item?.color || COLORS[index % COLORS.length].hex;
  const autoText = item?.autoTextColor ?? !item?.textColor;
  return {
    id: item?.id || uid(`l${index}`),
    code,
    name: item?.name || catalogEntry.name,
    nameVi: item?.nameVi || "",
    color,
    textColor: item?.textColor || autoLeaveTextColor(color),
    autoTextColor: Boolean(autoText),
    hiddenFromToolbar: Boolean(item?.hiddenFromToolbar),
    requiresTime: Boolean(item?.requiresTime),
    requiresReason: Boolean(item?.requiresReason),
    deleted: Boolean(item?.deleted)
  };
}

function sanitizeOvertimeItem(item, fallbackIndex) {
    const color = item?.color || COLORS[fallbackIndex % COLORS.length].hex;
    const autoText = item?.autoTextColor ?? !item?.textColor;
    return {
      id: item?.id || uid(`o${fallbackIndex}`),
      name: item?.name || "加班",
      color,
      textColor: item?.textColor || autoLeaveTextColor(color),
      autoTextColor: Boolean(autoText),
      hiddenFromToolbar: Boolean(item?.hiddenFromToolbar),
      startTime: item?.startTime || "",
      endTime: item?.endTime || "",
      useRest1: Boolean(item?.useRest1),
      rest1StartTime: item?.rest1StartTime || "",
      rest1EndTime: item?.rest1EndTime || "",
      useRest2: Boolean(item?.useRest2),
      rest2StartTime: item?.rest2StartTime || "",
      rest2EndTime: item?.rest2EndTime || "",
      deleted: Boolean(item?.deleted)
    };
  }

function sanitizeHoliday(holiday, fallbackIndex) {
  return {
    id: holiday?.id || uid(`h${fallbackIndex}`),
    date: holiday?.date || "",
    name: holiday?.name || `國定假日 ${fallbackIndex + 1}`
  };
}

function cleanupScheduleEntries(schedule, merged) {
  const validShiftIds = new Set(merged.shifts.map((shift) => shift.id));
  const validLeaveIds = new Set(merged.leaves.map((leave) => leave.id));
  const validOvertimeIds = new Set(merged.overtime.map((item) => item.id));
  const nextSchedule = {};

  Object.entries(schedule || {}).forEach(([key, slot]) => {
    const hasOvertimeMeta = slot?.overtimeMeta && typeof slot.overtimeMeta === "object";
    const overtimeId = validOvertimeIds.has(slot?.overtime) ? slot.overtime : null;
    const nextSlot = {
      shift: validShiftIds.has(slot?.shift) ? slot.shift : null,
      leave: validLeaveIds.has(slot?.leave) ? slot.leave : null,
      overtime: overtimeId,
      leaveMeta: validLeaveIds.has(slot?.leave) && slot?.leaveMeta && typeof slot.leaveMeta === "object"
        ? {
          leaveCode: slot.leaveMeta.leaveCode || "",
          displayName: slot.leaveMeta.displayName || "",
          displayColor: slot.leaveMeta.displayColor || "",
          displayTextColor: slot.leaveMeta.displayTextColor || "",
          allDay: slot.leaveMeta.allDay !== false,
          startTime: slot.leaveMeta.allDay === false ? (slot.leaveMeta.startTime || "") : "",
          endTime: slot.leaveMeta.allDay === false ? (slot.leaveMeta.endTime || "") : "",
          reasonEnabled: Boolean(slot.leaveMeta.reasonEnabled),
          reason: slot.leaveMeta.reasonEnabled ? (slot.leaveMeta.reason || "") : ""
        }
        : null,
      overtimeMeta: overtimeId && hasOvertimeMeta
        ? {
          displayName: slot.overtimeMeta.displayName || "",
          displayColor: slot.overtimeMeta.displayColor || "",
          displayTextColor: slot.overtimeMeta.displayTextColor || "",
          startTime: slot.overtimeMeta.startTime || "",
          endTime: slot.overtimeMeta.endTime || "",
          useRest1: Boolean(slot.overtimeMeta.useRest1),
          rest1StartTime: slot.overtimeMeta.useRest1 ? (slot.overtimeMeta.rest1StartTime || "") : "",
          rest1EndTime: slot.overtimeMeta.useRest1 ? (slot.overtimeMeta.rest1EndTime || "") : "",
          useRest2: Boolean(slot.overtimeMeta.useRest2),
          rest2StartTime: slot.overtimeMeta.useRest2 ? (slot.overtimeMeta.rest2StartTime || "") : "",
          rest2EndTime: slot.overtimeMeta.useRest2 ? (slot.overtimeMeta.rest2EndTime || "") : "",
          reason: slot.overtimeMeta.reason || ""
        }
        : null
    };
    if (nextSlot.shift || nextSlot.leave || nextSlot.overtime) {
      nextSchedule[key] = nextSlot;
    }
  });

  return nextSchedule;
}

function normalizeState(payload) {
  if (!payload || typeof payload !== "object") {
    return createEmptyState();
  }

  const merged = createEmptyState();
  merged.year = Number.isInteger(payload.year) ? payload.year : merged.year;
  merged.month = Number.isInteger(payload.month) ? payload.month : merged.month;
  merged.departments = Array.isArray(payload.departments)
    ? payload.departments.map((department, index) => sanitizeDepartment(department, index))
    : merged.departments;
  merged.positions = Array.isArray(payload.positions) && payload.positions.length
    ? payload.positions.map((position, index) => sanitizePosition(position, index))
    : merged.positions;
  merged.shifts = Array.isArray(payload.shifts)
    ? payload.shifts.map((shift, index) => sanitizeShift(shift, index, merged))
    : merged.shifts;
  merged.shifts = merged.shifts.filter((shift) => shift.name !== "休息");
  merged.members = Array.isArray(payload.members)
    ? payload.members.map((member, index) => sanitizeMember(member, index, merged))
    : merged.members;
  merged.leaves = Array.isArray(payload.leaves)
    ? payload.leaves.map((item, index) => sanitizeLeaveItem(item, index)).filter(Boolean)
    : merged.leaves;
  merged.overtime = Array.isArray(payload.overtime)
    ? payload.overtime.map((item, index) => sanitizeOvertimeItem(item, index))
    : merged.overtime;
  merged.holidays = Array.isArray(payload.holidays)
    ? payload.holidays.map((holiday, index) => sanitizeHoliday(holiday, index)).filter((holiday) => holiday.date)
    : merged.holidays;
  merged.rules = {
    maxConsecutiveWorkDays: Math.max(1, Number(payload.rules?.maxConsecutiveWorkDays) || merged.rules.maxConsecutiveWorkDays),
    weekStart: Number.isInteger(Number(payload.rules?.weekStart)) ? Math.min(6, Math.max(0, Number(payload.rules?.weekStart))) : merged.rules.weekStart,
    monthStartDay: Number.isInteger(Number(payload.rules?.monthStartDay)) ? Math.min(31, Math.max(1, Number(payload.rules?.monthStartDay))) : merged.rules.monthStartDay,
    eightWeekStartDate: toDateObject(payload.rules?.eightWeekStartDate) ? payload.rules.eightWeekStartDate : merged.rules.eightWeekStartDate
  };
  merged.deptFilter = typeof payload.deptFilter === "string" ? payload.deptFilter : merged.deptFilter;
  merged.tableView = payload.tableView === "shift" ? "shift" : "member";
  merged.tableDeptScopeFilter = typeof payload.tableDeptScopeFilter === "string" ? payload.tableDeptScopeFilter : merged.tableDeptScopeFilter;
  merged.tableStatsVisible = payload.tableStatsVisible !== false;
  merged.scheduleStartDate = toDateObject(payload.scheduleStartDate) ? payload.scheduleStartDate : merged.scheduleStartDate;
  merged.schedule = cleanupScheduleEntries(payload.schedule && typeof payload.schedule === "object" ? payload.schedule : merged.schedule, merged);
  merged.scheduleLoadedRanges = normalizeScheduleLoadedRanges(payload.scheduleLoadedRanges);

  if (!merged.departments.some((department) => department.id === merged.deptFilter)) {
    merged.deptFilter = "all";
  }
  if (!merged.departments.some((department) => department.id === merged.tableDeptScopeFilter)) {
    merged.tableDeptScopeFilter = "all";
  }

  return merged;
}
;

/* ===== renderer-schedule-interaction.js ===== */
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
;

/* ===== renderer-schedule-conditions.js ===== */
const SCHEDULE_CONDITION_SAME_SHIFT = "same_shift";
const SCHEDULE_CONDITION_SAME_LEAVE = "same_leave";

const scheduleConditionState = { byGroup: new Map() };

function normalizeScheduleCondition(row) {
  const memberIds = Array.isArray(row?.member_ids) ? row.member_ids : Array.isArray(row?.memberIds) ? row.memberIds : [];
  return {
    id: String(row?.id || ""),
    groupId: String(row?.group_id || row?.groupId || ""),
    type: String(row?.condition_type || row?.type || ""),
    limitCount: Math.max(0, Number(row?.limit_count ?? row?.limitCount) || 0),
    memberIds: [...new Set(memberIds.map((id) => String(id || "")).filter(Boolean))]
  };
}

async function loadScheduleConditions(groupId = groupFeatureState.currentGroupId, force = false) {
  if (!groupId) return [];
  if (!force && scheduleConditionState.byGroup.has(groupId)) return scheduleConditionState.byGroup.get(groupId);
  const rows = await window.schedulerApi.getScheduleConditions(groupId) || [];
  const conditions = (Array.isArray(rows) ? rows : []).map(normalizeScheduleCondition).filter((condition) => condition.id && condition.groupId === groupId);
  scheduleConditionState.byGroup.set(groupId, conditions);
  return conditions;
}

async function ensureScheduleConditionsLoaded(groupId = groupFeatureState.currentGroupId) { return loadScheduleConditions(groupId, false); }
function getScheduleConditionsForGroup(groupId = groupFeatureState.currentGroupId) { return scheduleConditionState.byGroup.get(groupId) || []; }

function getConditionEffectiveMemberIds(condition, groupId = groupFeatureState.currentGroupId) {
  if (!condition || condition.groupId !== groupId) return [];
  const currentMemberIds = new Set((state.members || []).filter((member) => !member.deleted && (member.groupId || groupId) === groupId).map((member) => member.id));
  return condition.memberIds.filter((id, index, list) => currentMemberIds.has(id) && list.indexOf(id) === index);
}

function getEffectiveScheduleConditions(type = "", groupId = groupFeatureState.currentGroupId) {
  return getScheduleConditionsForGroup(groupId)
    .filter((condition) => !type || condition.type === type)
    .map((condition) => ({ ...condition, effectiveMemberIds: getConditionEffectiveMemberIds(condition, groupId) }))
    .filter((condition) => condition.effectiveMemberIds.length >= 2 && condition.limitCount >= 1 && condition.limitCount < condition.effectiveMemberIds.length);
}

function getScheduleConditionMemberNames(condition) {
  const memberById = new Map((state.members || []).map((member) => [member.id, member.name || member.code || member.id]));
  const ids = condition?.effectiveMemberIds || getConditionEffectiveMemberIds(condition);
  return ids.map((id) => memberById.get(id)).filter(Boolean);
}

function getScheduleConditionTypeLabel(type) { return type === SCHEDULE_CONDITION_SAME_LEAVE ? "同休限制" : "同班限制"; }
function formatScheduleConditionLabel(condition) { return `${getScheduleConditionTypeLabel(condition.type)}（${getScheduleConditionMemberNames(condition).join("、")}；限額 ${condition.limitCount}）`; }

function getBlockingSameLeaveConditions(scheduleMap, memberId, dateString) {
  return getEffectiveScheduleConditions(SCHEDULE_CONDITION_SAME_LEAVE)
    .filter((condition) => condition.effectiveMemberIds.includes(memberId))
    .filter((condition) => {
      if (getWorkScheduleSlot(scheduleMap, memberId, dateString)?.leave) return false;
      const count = condition.effectiveMemberIds.reduce((sum, id) => sum + (getWorkScheduleSlot(scheduleMap, id, dateString)?.leave ? 1 : 0), 0);
      return count >= condition.limitCount;
    });
}
function canAutoPlaceLeaveByScheduleConditions(scheduleMap, memberId, dateString) { return getBlockingSameLeaveConditions(scheduleMap, memberId, dateString).length === 0; }

function getBlockingSameShiftConditions(scheduleMap, memberId, shiftId, dateString) {
  return getEffectiveScheduleConditions(SCHEDULE_CONDITION_SAME_SHIFT)
    .filter((condition) => condition.effectiveMemberIds.includes(memberId))
    .filter((condition) => {
      if (getWorkScheduleSlot(scheduleMap, memberId, dateString)?.shift === shiftId) return false;
      const count = condition.effectiveMemberIds.reduce((sum, id) => sum + (getWorkScheduleSlot(scheduleMap, id, dateString)?.shift === shiftId ? 1 : 0), 0);
      return count >= condition.limitCount;
    });
}
function canAutoAssignShiftByScheduleConditions(scheduleMap, memberId, shiftId, dateString) { return getBlockingSameShiftConditions(scheduleMap, memberId, shiftId, dateString).length === 0; }

function noteScheduleConditionBlocks(preview, dateString, conditions, suffix) {
  if (!preview || !Array.isArray(preview.warnings) || !conditions?.length) return;
  if (!preview.scheduleConditionWarningKeys) Object.defineProperty(preview, "scheduleConditionWarningKeys", { value: new Set(), enumerable: false });
  conditions.forEach((condition) => {
    const key = `${dateString}|${condition.id}|${suffix}`;
    if (preview.scheduleConditionWarningKeys.has(key)) return;
    preview.scheduleConditionWarningKeys.add(key);
    preview.warnings.push(`${dateString} ${formatScheduleConditionLabel(condition)}：${suffix}`);
  });
}

function renderScheduleConditionStatus(condition) {
  const ids = getConditionEffectiveMemberIds(condition);
  return ids.length >= 2 && condition.limitCount >= 1 && condition.limitCount < ids.length ? "" : '<span class="settings-member-chip">目前未生效</span>';
}

async function openScheduleConditions(force = true) {
  if (!canEditSchedule()) { showInfoMessage("沒有管理目前群組班表的權限"); return; }
  try {
    const conditions = await loadScheduleConditions(groupFeatureState.currentGroupId, force);
    const body = conditions.length ? `<div class="settings-table-wrap"><div class="settings-table-scroll"><div class="settings-table"><div class="settings-table-row" style="grid-template-columns:120px minmax(260px,1fr) 90px 100px;"><div>條件類型</div><div>人員</div><div>限額</div><div class="settings-table-actions-head">操作</div></div>${conditions.map((condition) => {
      const effective = { ...condition, effectiveMemberIds: getConditionEffectiveMemberIds(condition) };
      const names = getScheduleConditionMemberNames(effective);
      return `<div class="settings-table-row" style="grid-template-columns:120px minmax(260px,1fr) 90px 100px;"><div>${escapeHtml(getScheduleConditionTypeLabel(condition.type))}</div><div class="settings-table-meta settings-member-list">${names.length ? names.map((name) => `<span class="settings-member-chip">${escapeHtml(name)}</span>`).join("") : "-"}${renderScheduleConditionStatus(condition)}</div><div>${escapeHtml(String(condition.limitCount))}</div><div class="settings-table-actions">${renderActionIconButton("edit", `data-edit-schedule-condition="${escapeHtml(condition.id)}"`)}${renderActionIconButton("delete", `data-delete-schedule-condition="${escapeHtml(condition.id)}"`)}</div></div>`;
    }).join("")}</div></div></div>` : '<div class="empty-state">目前還沒有排班條件</div>';
    openEntityListModal({ title: `排班條件${getCurrentGroup()?.name ? `－${escapeHtml(getCurrentGroup().name)}` : ""}`, modalClass: "modal modal-wide settings-list-modal", body, headerButtons: '<button class="btn-primary" type="button" data-add-schedule-condition="true">新增</button>', hideFooterClose: true });
  } catch (error) { reportValidationError(`讀取排班條件失敗：${error.message || error}`); }
}

function getScheduleConditionMemberChoices() {
  return (state.members || [])
    .filter((member) => !member.deleted)
    .map((member) => ({
      id: String(member.id || ""),
      name: String(member.name || member.code || member.id || "")
    }))
    .filter((member) => member.id && member.name);
}

function getSelectedScheduleConditionMemberIds() {
  return [...new Set(Array.from(document.querySelectorAll("[data-schedule-condition-member-select]"))
    .map((select) => String(select.value || ""))
    .filter(Boolean))];
}

function renderScheduleConditionMemberSelects(selectedIds = []) {
  const members = getScheduleConditionMemberChoices();
  if (!members.length) return '<div class="empty-state">目前沒有可選人員</div>';
  const validIds = new Set(members.map((member) => member.id));
  const selected = [...new Set((Array.isArray(selectedIds) ? selectedIds : [])
    .map((id) => String(id || ""))
    .filter((id) => validIds.has(id)))];
  const selectedSet = new Set(selected);
  const values = selected.slice();
  if (!values.length || values.length < members.length) values.push("");
  return values.map((value, index) => {
    const options = members.filter((member) => member.id === value || !selectedSet.has(member.id));
    return `<select data-schedule-condition-member-select aria-label="人員 ${index + 1}" style="width:100%;min-width:0;"><option value="">請選擇人員</option>${options.map((member) => `<option value="${escapeHtml(member.id)}" ${member.id === value ? "selected" : ""}>${escapeHtml(member.name)}</option>`).join("")}</select>`;
  }).join("");
}

function refreshScheduleConditionMemberSelects() {
  const container = document.querySelector("[data-schedule-condition-member-selects]");
  if (!container) return;
  container.innerHTML = renderScheduleConditionMemberSelects(getSelectedScheduleConditionMemberIds());
  refreshLocalization(container);
}

function openScheduleConditionForm(conditionId = "") {
  const condition = conditionId ? getScheduleConditionsForGroup().find((item) => item.id === conditionId) : null;
  const selectedIds = condition?.memberIds || [];
  modalContext = { category: "schedule-condition-form", targetId: condition?.id || "" };
  openEntityListModal({
    title: condition ? "修改排班條件" : "新增排班條件",
    modalClass: "modal modal-wide modal-form-compact",
    body: `<div class="form-grid"><div class="form-row"><label for="scheduleConditionType">條件類型</label><select id="scheduleConditionType"><option value="${SCHEDULE_CONDITION_SAME_SHIFT}" ${condition?.type === SCHEDULE_CONDITION_SAME_SHIFT ? "selected" : ""}>同班限制</option><option value="${SCHEDULE_CONDITION_SAME_LEAVE}" ${condition?.type === SCHEDULE_CONDITION_SAME_LEAVE ? "selected" : ""}>同休限制</option></select></div><div class="form-row"><label for="scheduleConditionLimit">限額</label><input id="scheduleConditionLimit" type="number" min="1" step="1" value="${escapeHtml(String(condition?.limitCount || 1))}"></div></div><div class="form-row"><label>人員</label><div data-schedule-condition-member-selects style="display:grid;gap:8px;">${renderScheduleConditionMemberSelects(selectedIds)}</div></div>`,
    headerButtons: '<button class="btn-primary" type="button" data-save-schedule-condition="true">儲存</button>', hideFooterClose: true
  });
}

async function saveScheduleConditionFromModal() {
  const memberIds = getSelectedScheduleConditionMemberIds();
  const limitCount = Number(document.getElementById("scheduleConditionLimit")?.value || 0);
  const type = document.getElementById("scheduleConditionType")?.value || SCHEDULE_CONDITION_SAME_SHIFT;
  if (memberIds.length < 2) { reportValidationError("至少選擇 2 位人員"); return; }
  if (!Number.isInteger(limitCount) || limitCount < 1 || limitCount >= memberIds.length) { reportValidationError("限額必須大於等於 1，且小於選取人數"); return; }
  try {
    await window.schedulerApi.saveScheduleCondition({ id: modalContext.targetId || null, groupId: groupFeatureState.currentGroupId, type, limitCount, memberIds });
    await loadScheduleConditions(groupFeatureState.currentGroupId, true);
    await openScheduleConditions(false);
  } catch (error) { reportValidationError(`儲存排班條件失敗：${error.message || error}`); }
}

async function deleteScheduleCondition(conditionId) {
  if (!conditionId || !await confirmAction("確定要刪除這筆排班條件嗎？")) return;
  try {
    await window.schedulerApi.deleteScheduleCondition(conditionId);
    await loadScheduleConditions(groupFeatureState.currentGroupId, true);
    await openScheduleConditions(false);
  } catch (error) { reportValidationError(`刪除排班條件失敗：${error.message || error}`); }
}
;

/* ===== renderer-auto-schedule-compliance.js ===== */
function getLeaveByCode(code) {
  return state.leaves.find((leave) => leave.code === code) || null;
}

function isRestLeaveId(leaveId) {
  return getItem("leave", leaveId)?.code === "0047";
}

function isRegularRestLeaveId(leaveId) {
  return getItem("leave", leaveId)?.code === "0036";
}

function getWeekBucketIndex(dateString, rangeStartDate) {
  return Math.floor(diffDays(rangeStartDate, dateString) / 7);
}

function getMemberAutoRestTarget(member, scheduleMap, dates) {
  const activeDays = countMemberActiveDays(member, dates);
  if (!activeDays) {
    return { activeDays: 0, fixedRegularCount: 0, totalHolidayTarget: 0, restTarget: 0 };
  }
  const fixedRegularCount = countMemberLeaveByPredicate(scheduleMap, member.id, dates, isRegularRestLeaveId);
  const totalHolidayTarget = Math.round((activeDays / 56) * 16);
  return {
    activeDays,
    fixedRegularCount,
    totalHolidayTarget,
    restTarget: Math.max(0, totalHolidayTarget - fixedRegularCount)
  };
}

function countMemberActiveDays(member, dates) {
  if (state.departments.find((department) => department.id === member.deptId)?.hiddenFromSchedule) return 0;
  return dates.filter((dateString) => isMemberActiveOnDateString(member, dateString)).length;
}

function countMemberLeaveByPredicate(scheduleMap, memberId, dates, predicate) {
  return dates.filter((dateString) => predicate(getWorkScheduleSlot(scheduleMap, memberId, dateString)?.leave)).length;
}

function memberHasRestInWeek(scheduleMap, memberId, dates, weekIndex, rangeStartDate) {
  return dates.some((dateString) => (
    getWeekBucketIndex(dateString, rangeStartDate) === weekIndex
    && isRestLeaveId(getWorkScheduleSlot(scheduleMap, memberId, dateString)?.leave)
  ));
}

function countMemberRestInWeek(scheduleMap, memberId, dates, weekIndex, rangeStartDate) {
  return dates.filter((dateString) => (
    getWeekBucketIndex(dateString, rangeStartDate) === weekIndex
    && isRestLeaveId(getWorkScheduleSlot(scheduleMap, memberId, dateString)?.leave)
  )).length;
}

function canAutoPlaceDailyRest(scheduleMap, member, dateString, dates, rangeStartDate) {
  if (!isMemberActiveOnDateString(member, dateString)) {
    return false;
  }
  const slot = getWorkScheduleSlot(scheduleMap, member.id, dateString);
  if (slot?.shift || slot?.leave) {
    return false;
  }
  const target = getMemberAutoRestTarget(member, scheduleMap, dates).restTarget;
  if (countMemberLeaveByPredicate(scheduleMap, member.id, dates, isRestLeaveId) >= target) {
    return false;
  }
  const weekIndex = getWeekBucketIndex(dateString, rangeStartDate);
  return countMemberRestInWeek(scheduleMap, member.id, dates, weekIndex, rangeStartDate) === 0;
}

function placeDailySurplusRestDays(scheduleMap, dateString, dates, rangeStartDate, restLeave, preview) {
  const candidates = getActiveMembersForDate(dateString)
    .filter((member) => canAutoPlaceDailyRest(scheduleMap, member, dateString, dates, rangeStartDate))
    .sort((a, b) => {
      if (a.payByDay !== b.payByDay) {
        return a.payByDay ? -1 : 1;
      }
      const restDiff = countMemberLeaveByPredicate(scheduleMap, a.id, dates, isRestLeaveId)
        - countMemberLeaveByPredicate(scheduleMap, b.id, dates, isRestLeaveId);
      return restDiff || a.name.localeCompare(b.name);
    });
  candidates.forEach((member) => {
    markAutoLeave(scheduleMap, member, dateString, restLeave, preview, "多餘人力預排休息日");
  });
}
;

/* ===== renderer-auto-schedule-demand.js ===== */
function getWorkScheduleSlot(scheduleMap, memberId, dateString) {
  const key = getScheduleKeyForDateString(memberId, dateString);
  return key ? scheduleMap[key] || null : null;
}

function countAssignedShiftMembers(scheduleMap, shiftId, dateString, excludeMemberId = "") {
  if (!shiftId || !dateString) {
    return 0;
  }
  return state.members.filter((member) => {
    if (member.id === excludeMemberId || !isMemberActiveOnDateString(member, dateString)) {
      return false;
    }
    return getWorkScheduleSlot(scheduleMap, member.id, dateString)?.shift === shiftId;
  }).length;
}

function ensureWorkScheduleSlot(scheduleMap, memberId, dateString) {
  const key = getScheduleKeyForDateString(memberId, dateString);
  if (!key) {
    return null;
  }
  if (!scheduleMap[key]) {
    scheduleMap[key] = { shift: null, leave: null, overtime: null };
  }
  return scheduleMap[key];
}

function hasAnyLeaveOnDate(scheduleMap, memberId, dateString) {
  return Boolean(getWorkScheduleSlot(scheduleMap, memberId, dateString)?.leave);
}

function hasAnyShiftOnDate(scheduleMap, memberId, dateString) {
  return Boolean(getWorkScheduleSlot(scheduleMap, memberId, dateString)?.shift);
}

function getVisibleAutoScheduleShifts(dateString = "") {
  return state.shifts.filter((shift) => (
    !shift.hiddenFromToolbar
    && Math.max(0, Number(shift.requiredStaffCount) || 0) > 0
    && (!dateString || isShiftOperatingOnDate(shift, dateString))
  ));
}

function getActiveMembersForDate(dateString) {
  return state.members.filter((member) => countMemberActiveDays(member, [dateString]) > 0);
}

function markAutoLeave(scheduleMap, member, dateString, leave, preview, reason) {
  const slot = ensureWorkScheduleSlot(scheduleMap, member.id, dateString);
  if (!slot || !leave) {
    return false;
  }
  const blockingConditions = getBlockingSameLeaveConditions(scheduleMap, member.id, dateString);
  if (blockingConditions.length) {
    noteScheduleConditionBlocks(preview, dateString, blockingConditions, `${reason || "排假"}：已達同休限額，未自動排假`);
    return false;
  }
  slot.leave = leave.id;
  slot.leaveMeta = {
    leaveCode: leave.code || "",
    displayName: leave.name,
    displayColor: leave.color || "",
    displayTextColor: getItemTextColor(leave, leave.color),
    allDay: true,
    startTime: "",
    endTime: "",
    reasonEnabled: false,
    reason: ""
  };
  return true;
}

function getDailyShiftNeedOptions(scheduleMap, dateString) {
  const shifts = getVisibleAutoScheduleShifts(dateString);
  const activeMembers = getActiveMembersForDate(dateString);
  const availableMembers = [];
  activeMembers.forEach((member) => {
    const slot = getWorkScheduleSlot(scheduleMap, member.id, dateString);
    if (!slot?.shift && !slot?.leave) {
      availableMembers.push(member);
    }
  });
  return shifts
    .map((shift) => {
      const assignedCount = countAssignedShiftMembers(scheduleMap, shift.id, dateString);
      const remaining = Math.max(0, getShiftDemandForDate(shift, dateString) - assignedCount);
      const candidates = remaining > 0
        ? availableMembers.filter((member) => memberCanScheduleShift(member, shift.id))
        : [];
      return { shift, assignedCount, remaining, candidates };
    })
    .filter((item) => item.remaining > 0);
}

function getShiftDepartmentIds(shift) {
  return shift?.applicableDeptId ? [shift.applicableDeptId] : [];
}

function getShiftDemandForDate(shift, dateString) {
  if (!shift || !isShiftOperatingOnDate(shift, dateString)) {
    return 0;
  }
  return Math.max(0, Number(shift.requiredStaffCount) || 0);
}

function getOperatingShiftDepartmentIds(shift, dateString) {
  const shiftDeptIds = getShiftDepartmentIds(shift);
  return shiftDeptIds.filter((deptId) => {
    const department = state.departments.find((item) => item.id === deptId);
    return isDepartmentVisibleInSchedule(department) && isDepartmentOperatingOnDate(department, dateString);
  });
}

function isShiftOperatingOnDate(shift, dateString) {
  const shiftDeptIds = getShiftDepartmentIds(shift);
  return !shiftDeptIds.length || getOperatingShiftDepartmentIds(shift, dateString).length > 0;
}

function shiftHasVisibleDepartment(shift) {
  const shiftDeptIds = getShiftDepartmentIds(shift);
  return !shiftDeptIds.length || shiftDeptIds.some((deptId) => (
    isDepartmentVisibleInScheduleRange(state.departments.find((department) => department.id === deptId))
  ));
}

function getRemainingDailyShiftDemandDetails(scheduleMap, dateString) {
  return getVisibleAutoScheduleShifts(dateString)
    .map((shift) => {
      return {
        shift,
        missing: Math.max(0, getShiftDemandForDate(shift, dateString) - countAssignedShiftMembers(scheduleMap, shift.id, dateString))
      };
    })
    .filter((item) => item.missing > 0);
}
;

/* ===== renderer-auto-schedule-assignment.js ===== */
const AUTO_SCHEDULE_CONSTRAINT_MAX_REPAIR_ATTEMPTS = 24;
const AUTO_SCHEDULE_CONSTRAINT_MAX_REPAIR_CANDIDATES = 6;

function getDailyAssignmentCost(scheduleMap, option, member, dateString, dates) {
  const weekIndex = getWeekBucketIndex(dateString, dates[0] || dateString);
  const restTarget = getMemberAutoRestTarget(member, scheduleMap, dates).restTarget;
  const restCount = countMemberLeaveByPredicate(scheduleMap, member.id, dates, isRestLeaveId);
  const hasRestThisWeek = memberHasRestInWeek(scheduleMap, member.id, dates, weekIndex, dates[0] || dateString);
  const shiftPriority = getMemberShiftPriority(member, option.shift.id);
  const mustWork = !member.payByDay && (restCount >= restTarget || hasRestThisWeek);
  if (mustWork) {
    return shiftPriority;
  }
  if (!member.payByDay) {
    return 1000 + shiftPriority;
  }
  return 2000 + shiftPriority;
}

function getAutoScheduleAssignmentKey(shiftId, memberId) {
  return `${shiftId}|${memberId}`;
}

function getCachedDailyAssignmentCost(scheduleMap, option, member, dateString, dates, cache) {
  if (!cache) return getDailyAssignmentCost(scheduleMap, option, member, dateString, dates);
  const key = getAutoScheduleAssignmentKey(option.shift.id, member.id);
  if (!cache.has(key)) cache.set(key, getDailyAssignmentCost(scheduleMap, option, member, dateString, dates));
  return cache.get(key);
}

function findMinimumCostFlowAssignments(
  scheduleMap,
  options,
  dateString,
  dates,
  forbiddenAssignmentKeys = null,
  assignmentCostCache = null
) {
  const FIRST_COVERAGE_COST = 0;
  const EXTRA_COVERAGE_COST = 1000000;
  const members = [];
  const memberIndexById = new Map();
  options.forEach((option) => {
    option.candidates.forEach((member) => {
      if (forbiddenAssignmentKeys?.has(getAutoScheduleAssignmentKey(option.shift.id, member.id))) return;
      if (!memberIndexById.has(member.id)) {
        memberIndexById.set(member.id, members.length);
        members.push(member);
      }
    });
  });
  const shiftSlots = [];
  options.forEach((option) => {
    for (let index = 0; index < option.remaining; index += 1) {
      shiftSlots.push({
        ...option,
        slotCost: option.assignedCount === 0 && index === 0 ? FIRST_COVERAGE_COST : EXTRA_COVERAGE_COST
      });
    }
  });
  const source = 0;
  const shiftStart = 1;
  const memberStart = shiftStart + shiftSlots.length;
  const sink = memberStart + members.length;
  const graph = Array.from({ length: sink + 1 }, () => []);
  const assignmentEdges = [];
  const addEdge = (from, to, capacity, cost = 0) => {
    const forward = { to, rev: graph[to].length, capacity, cost };
    const backward = { to: from, rev: graph[from].length, capacity: 0, cost: -cost };
    graph[from].push(forward);
    graph[to].push(backward);
    return forward;
  };
  shiftSlots.forEach((option, optionIndex) => {
    const shiftNode = shiftStart + optionIndex;
    addEdge(source, shiftNode, 1, option.slotCost);
    option.candidates.forEach((member) => {
      const assignmentKey = getAutoScheduleAssignmentKey(option.shift.id, member.id);
      if (forbiddenAssignmentKeys?.has(assignmentKey)) return;
      const memberIndex = memberIndexById.get(member.id);
      if (memberIndex === undefined) return;
      const memberNode = memberStart + memberIndex;
      const edge = addEdge(
        shiftNode,
        memberNode,
        1,
        getCachedDailyAssignmentCost(scheduleMap, option, member, dateString, dates, assignmentCostCache)
      );
      assignmentEdges.push({ edge, shift: option.shift, member });
    });
  });
  members.forEach((member, memberIndex) => {
    addEdge(memberStart + memberIndex, sink, 1);
  });
  const findShortestPath = () => {
    const distances = Array(graph.length).fill(Infinity);
    const inQueue = Array(graph.length).fill(false);
    const previous = Array(graph.length).fill(null);
    distances[source] = 0;
    const queue = [source];
    inQueue[source] = true;
    while (queue.length) {
      const node = queue.shift();
      inQueue[node] = false;
      graph[node].forEach((edge, edgeIndex) => {
        const nextCost = distances[node] + edge.cost;
        if (edge.capacity > 0 && nextCost < distances[edge.to]) {
          distances[edge.to] = nextCost;
          previous[edge.to] = { node, edgeIndex };
          if (!inQueue[edge.to]) {
            inQueue[edge.to] = true;
            queue.push(edge.to);
          }
        }
      });
    }
    return distances[sink] < Infinity ? previous : null;
  };
  // ponytail: daily graph is tiny; min-cost max-flow keeps full coverage while honoring priority costs.
  while (true) {
    const previous = findShortestPath();
    if (!previous) {
      break;
    }
    let cursor = sink;
    while (cursor !== source) {
      const step = previous[cursor];
      const edge = graph[step.node][step.edgeIndex];
      edge.capacity -= 1;
      graph[edge.to][edge.rev].capacity += 1;
      cursor = step.node;
    }
  }
  return assignmentEdges
    .filter(({ edge }) => edge.capacity === 0)
    .map(({ shift, member }) => ({ shift, member }));
}

function inspectSameShiftConstraintViolations(scheduleMap, assignments, dateString, conditions) {
  const assignmentByMemberId = new Map(assignments.map((assignment) => [assignment.member.id, assignment]));
  const violations = [];
  const blockedById = new Map();
  let excess = 0;

  conditions.forEach((condition) => {
    const baselineCountByShift = new Map();
    const finalMemberIdsByShift = new Map();

    condition.effectiveMemberIds.forEach((memberId) => {
      const baselineShiftId = getWorkScheduleSlot(scheduleMap, memberId, dateString)?.shift || "";
      if (baselineShiftId) {
        baselineCountByShift.set(baselineShiftId, (baselineCountByShift.get(baselineShiftId) || 0) + 1);
      }
      const finalShiftId = assignmentByMemberId.get(memberId)?.shift?.id || baselineShiftId;
      if (!finalShiftId) return;
      if (!finalMemberIdsByShift.has(finalShiftId)) finalMemberIdsByShift.set(finalShiftId, []);
      finalMemberIdsByShift.get(finalShiftId).push(memberId);
    });

    finalMemberIdsByShift.forEach((memberIds, shiftId) => {
      const baselineCount = baselineCountByShift.get(shiftId) || 0;
      // 人工修改可以違反條件；自動排班只保證不讓既有違反程度繼續增加。
      const allowedCount = Math.max(condition.limitCount, baselineCount);
      if (memberIds.length <= allowedCount) return;
      const violationExcess = memberIds.length - allowedCount;
      const autoAssignments = memberIds.map((memberId) => assignmentByMemberId.get(memberId)).filter(Boolean);
      if (!autoAssignments.length) return;
      violations.push({ condition, shiftId, excess: violationExcess, assignments: autoAssignments });
      excess += violationExcess;
      blockedById.set(condition.id, condition);
    });
  });

  return { violations, excess, blockedConditions: Array.from(blockedById.values()) };
}

function getConstraintRepairCandidates(inspection) {
  const candidates = new Map();
  inspection.violations.forEach((violation) => {
    violation.assignments.forEach((assignment) => {
      const key = getAutoScheduleAssignmentKey(assignment.shift.id, assignment.member.id);
      if (!candidates.has(key)) candidates.set(key, assignment);
    });
  });
  return Array.from(candidates.entries())
    .sort(([, a], [, b]) => a.member.name.localeCompare(b.member.name) || a.shift.name.localeCompare(b.shift.name))
    .slice(0, AUTO_SCHEDULE_CONSTRAINT_MAX_REPAIR_CANDIDATES);
}

function getAssignmentSetCost(scheduleMap, options, assignments, dateString, dates, assignmentCostCache) {
  const optionByShiftId = new Map(options.map((option) => [option.shift.id, option]));
  return assignments.reduce((sum, assignment) => {
    const option = optionByShiftId.get(assignment.shift.id);
    if (!option) return sum;
    return sum + getCachedDailyAssignmentCost(
      scheduleMap,
      option,
      assignment.member,
      dateString,
      dates,
      assignmentCostCache
    );
  }, 0);
}

function compareConstraintRepairScores(a, b) {
  if (a.excess !== b.excess) return a.excess - b.excess;
  if (a.coverage !== b.coverage) return b.coverage - a.coverage;
  return a.cost - b.cost;
}

function findConstraintAwareDailyShiftAssignments(scheduleMap, options, dateString, dates) {
  const sameShiftConditions = getEffectiveScheduleConditions(SCHEDULE_CONDITION_SAME_SHIFT);
  const forbiddenAssignmentKeys = new Set();
  const assignmentCostCache = new Map();
  const blockedById = new Map();
  let assignments = findMinimumCostFlowAssignments(
    scheduleMap,
    options,
    dateString,
    dates,
    forbiddenAssignmentKeys,
    assignmentCostCache
  );
  let inspection = inspectSameShiftConstraintViolations(scheduleMap, assignments, dateString, sameShiftConditions);

  const scoreCurrent = () => ({
    excess: inspection.excess,
    coverage: assignments.length,
    cost: getAssignmentSetCost(scheduleMap, options, assignments, dateString, dates, assignmentCostCache)
  });

  for (let attempt = 0; attempt < AUTO_SCHEDULE_CONSTRAINT_MAX_REPAIR_ATTEMPTS && inspection.excess > 0; attempt += 1) {
    inspection.blockedConditions.forEach((condition) => blockedById.set(condition.id, condition));
    const currentScore = scoreCurrent();
    let bestTrial = null;

    getConstraintRepairCandidates(inspection).forEach(([assignmentKey]) => {
      if (forbiddenAssignmentKeys.has(assignmentKey)) return;
      const trialForbiddenKeys = new Set(forbiddenAssignmentKeys);
      trialForbiddenKeys.add(assignmentKey);
      const trialAssignments = findMinimumCostFlowAssignments(
        scheduleMap,
        options,
        dateString,
        dates,
        trialForbiddenKeys,
        assignmentCostCache
      );
      const trialInspection = inspectSameShiftConstraintViolations(
        scheduleMap,
        trialAssignments,
        dateString,
        sameShiftConditions
      );
      const trialScore = {
        excess: trialInspection.excess,
        coverage: trialAssignments.length,
        cost: getAssignmentSetCost(scheduleMap, options, trialAssignments, dateString, dates, assignmentCostCache)
      };
      if (!bestTrial || compareConstraintRepairScores(trialScore, bestTrial.score) < 0) {
        bestTrial = { assignmentKey, assignments: trialAssignments, inspection: trialInspection, score: trialScore };
      }
    });

    if (!bestTrial || compareConstraintRepairScores(bestTrial.score, currentScore) >= 0) break;
    forbiddenAssignmentKeys.add(bestTrial.assignmentKey);
    assignments = bestTrial.assignments;
    inspection = bestTrial.inspection;
  }

  // 有上限的局部修正仍無法找到合法解時，僅移除衝突的自動班別並保留缺額；硬性條件不可被突破。
  let fallbackGuard = options.reduce((sum, option) => sum + option.remaining, 0) + 1;
  while (inspection.excess > 0 && fallbackGuard > 0) {
    inspection.blockedConditions.forEach((condition) => blockedById.set(condition.id, condition));
    const fallbackCandidates = getConstraintRepairCandidates(inspection);
    if (!fallbackCandidates.length) break;
    const [, assignmentToRemove] = fallbackCandidates[fallbackCandidates.length - 1];
    const removeKey = getAutoScheduleAssignmentKey(assignmentToRemove.shift.id, assignmentToRemove.member.id);
    assignments = assignments.filter((assignment) => getAutoScheduleAssignmentKey(assignment.shift.id, assignment.member.id) !== removeKey);
    inspection = inspectSameShiftConstraintViolations(scheduleMap, assignments, dateString, sameShiftConditions);
    fallbackGuard -= 1;
  }

  inspection.blockedConditions.forEach((condition) => blockedById.set(condition.id, condition));
  return {
    assignments,
    blockedConditions: Array.from(blockedById.values())
  };
}

function findBestDailyShiftAssignments(scheduleMap, dateString, preview) {
  const options = getDailyShiftNeedOptions(scheduleMap, dateString)
    .sort((a, b) => (
      a.candidates.length - b.candidates.length
      || b.remaining - a.remaining
      || a.shift.name.localeCompare(b.shift.name)
    ));
  const sameShiftConditions = getEffectiveScheduleConditions(SCHEDULE_CONDITION_SAME_SHIFT);
  const conditionResult = sameShiftConditions.length
    ? findConstraintAwareDailyShiftAssignments(scheduleMap, options, dateString, preview.dates || [dateString])
    : {
      assignments: findMinimumCostFlowAssignments(scheduleMap, options, dateString, preview.dates || [dateString]),
      blockedConditions: []
    };
  const assignments = conditionResult.assignments;
  assignments.forEach(({ shift, member }) => {
    const slot = ensureWorkScheduleSlot(scheduleMap, member.id, dateString);
    if (slot) {
      slot.shift = shift.id;
    }
  });
  const missingDetails = getRemainingDailyShiftDemandDetails(scheduleMap, dateString);
  if (missingDetails.length) {
    if (conditionResult.blockedConditions.length) {
      noteScheduleConditionBlocks(preview, dateString, conditionResult.blockedConditions, "已達同班限額，無法再安排");
    }
    const missing = missingDetails.reduce((sum, item) => sum + item.missing, 0);
    const detailText = missingDetails
      .map(({ shift, missing: missingCount }) => `${shift.name}缺${missingCount}`)
      .join("、");
    preview.warnings.push(`${dateString} 仍缺 ${missing} 個班別人力${detailText ? `（${detailText}）` : ""}`);
  }
  return assignments;
}
;

/* ===== renderer-auto-fill-schedule.js ===== */
const AUTO_FILL_PREVIEW_TYPE = "auto-fill-schedule";

function isAutoFillSchedulePreview() {
  return autoSchedulePreview?.previewType === AUTO_FILL_PREVIEW_TYPE;
}

function isBlankScheduleSlot(slot) {
  return !slot?.shift && !slot?.leave && !slot?.overtime;
}

function getFirstConfiguredShiftId(member) {
  const configuredIds = Array.isArray(member?.scheduleShiftIds) ? member.scheduleShiftIds : [];
  return configuredIds
    .map((shiftId) => String(shiftId || ""))
    .find((shiftId) => state.shifts.some((shift) => shift.id === shiftId)) || "";
}

function getAutoFillEligibleDates(member, dates) {
  const department = state.departments.find((item) => item.id === getMemberHomeDeptId(member)) || null;
  if (!department || department.hiddenFromSchedule) {
    return [];
  }
  return dates.filter((dateString) => (
    isMemberActiveOnDateString(member, dateString)
    && (typeof isDepartmentOperatingOnDate !== "function" || isDepartmentOperatingOnDate(department, dateString))
  ));
}

async function ensureAutoFillScheduleRangeLoaded(startDate, endDate) {
  return ensureVisibleScheduleLoaded({ startDate, endDate });
}

function buildAutoFillSchedulePreview(dates) {
  const preview = {
    previewType: AUTO_FILL_PREVIEW_TYPE,
    startDate: dates[0] || "",
    endDate: dates[dates.length - 1] || "",
    dates,
    slots: {},
    warnings: []
  };
  const missingShiftMembers = [];
  const workingSchedule = JSON.parse(JSON.stringify(state.schedule || {}));
  let conditionBlockedCount = 0;

  state.members.forEach((member) => {
    if (member.payByDay) {
      return;
    }
    const eligibleDates = getAutoFillEligibleDates(member, dates);
    if (!eligibleDates.length) {
      return;
    }
    const firstShiftId = getFirstConfiguredShiftId(member);
    if (!firstShiftId) {
      missingShiftMembers.push(member.name || member.code || member.id);
      return;
    }
    eligibleDates.forEach((dateString) => {
      const key = getScheduleKeyForDateString(member.id, dateString);
      if (!key || !isBlankScheduleSlot(workingSchedule[key] || null)) {
        return;
      }
      const blockingConditions = getBlockingSameShiftConditions(workingSchedule, member.id, firstShiftId, dateString);
      if (blockingConditions.length) {
        conditionBlockedCount += 1;
        noteScheduleConditionBlocks(preview, dateString, blockingConditions, "已達同班限額，未自動補班");
        return;
      }
      preview.slots[key] = {
        shift: firstShiftId,
        leave: null,
        overtime: null
      };
      workingSchedule[key] = { ...preview.slots[key] };
    });
  });

  if (missingShiftMembers.length) {
    preview.warnings.push(`以下月薪人員未設定排班班別，未自動補班：${missingShiftMembers.join("、")}`);
  }
  if (conditionBlockedCount) {
    preview.warnings.push(`共有 ${conditionBlockedCount} 格因排班條件未自動補班`);
  }
  return preview;
}

function openAutoFillSchedulePeriodModal() {
  if (!canEditSchedule()) { showInfoMessage("請先啟用班表編輯"); return; }
  if (!requireCurrentGroupUiPermission("schedule_manage", "自動補班")) {
    return;
  }
  closeCoreActionsMenu();
  const { startDate, endDate } = getVisibleDateRange();
  modalContext = { category: "auto-fill-schedule-period" };
  openEntityListModal({
    title: "自動補班期間",
    modalClass: "modal modal-member-form",
    body: `
      <div class="form-grid">
        <div class="form-row">
          <label for="autoFillScheduleStartDate">開始日期</label>
          <input id="autoFillScheduleStartDate" type="date" value="${escapeHtml(startDate)}" lang="zh-TW">
        </div>
        <div class="form-row">
          <label for="autoFillScheduleEndDate">結束日期</label>
          <input id="autoFillScheduleEndDate" type="date" value="${escapeHtml(endDate)}" lang="zh-TW">
        </div>
      </div>
      <p class="modal-description">只補月薪人員完全空白的班表格，班別使用人員設定中的第一個排班班別；日薪人員及已有班別、假別或加班的格子不變。</p>
    `,
    footerButtons: '<button class="btn-primary" type="button" data-generate-auto-fill-schedule="true">產生預覽</button>'
  });
}

async function generateAutoFillSchedulePreviewFromModal(button) {
  const startDate = document.getElementById("autoFillScheduleStartDate")?.value || "";
  const endDate = document.getElementById("autoFillScheduleEndDate")?.value || "";
  if (!startDate || !endDate || (!isValidDateRange(startDate, endDate) && startDate !== endDate)) {
    reportValidationError("請確認自動補班期間");
    return;
  }
  const dates = enumerateDateRange(startDate, endDate);
  if (!dates.length) {
    reportValidationError("請確認自動補班期間");
    return;
  }

  if (button) {
    button.disabled = true;
  }
  const loadingState = state;
  const groupId = groupFeatureState.currentGroupId;
  try {
    await Promise.all([
      ensureAutoFillScheduleRangeLoaded(startDate, endDate),
      loadScheduleConditions(groupId, true)
    ]);
    if (state !== loadingState || groupFeatureState.currentGroupId !== groupId) return;
    closeModal();
    autoSchedulePreview = buildAutoFillSchedulePreview(dates);
    renderAll();
    const changeCount = Object.keys(autoSchedulePreview.slots || {}).length;
    const warningCount = autoSchedulePreview.warnings.length;
    showInfoMessage(
      changeCount
        ? `已產生自動補班預覽：${startDate} ～ ${endDate}，共 ${changeCount} 格${warningCount ? `，${warningCount} 則提醒` : ""}`
        : `自動補班預覽沒有可補的空格${warningCount ? `，${warningCount} 則提醒` : ""}`
    );
  } catch (error) {
    reportValidationError(`讀取班表失敗：${error.message || "未知錯誤"}`);
  } finally {
    if (button?.isConnected) {
      button.disabled = false;
    }
  }
}

async function applyAutoFillSchedulePreview() {
  if (!canEditSchedule()) return;
  if (!requireCurrentGroupUiPermission("schedule_manage", "套用自動補班")) {
    return;
  }
  if (!await confirmAction("確定要套用目前綠色自動補班預覽嗎？套用後才會正式寫入班表。")) {
    return;
  }
  const changedCount = await applySchedulePreviewSlots(autoSchedulePreview?.slots || {});
  if (!changedCount) {
    showInfoMessage("自動補班預覽沒有需要套用的變更");
    return;
  }
  showInfoMessage(`已套用自動補班預覽，共寫入 ${changedCount} 格`);
}

function cancelAutoFillSchedulePreview() {
  autoSchedulePreview = null;
  renderAll();
  showInfoMessage("已取消自動補班預覽");
}

function bindAutoFillScheduleControls() {
  document.body.addEventListener("click", async (event) => {
    const button = event.target instanceof Element
      ? event.target.closest("[data-generate-auto-fill-schedule]")
      : null;
    if (!(button instanceof HTMLButtonElement)) {
      return;
    }
    event.preventDefault();
    await generateAutoFillSchedulePreviewFromModal(button);
  });
}
;

/* ===== renderer-auto-schedule.js ===== */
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
;

/* ===== renderer-schedule-toolbar.js ===== */
function getSelectedToolbarItem() {
  const type = state?.selected?.type || "";
  const id = state?.selected?.id || "";
  if (!id || (type !== "shift" && type !== "leave")) return null;
  const item = getItem(type, id);
  return item ? { type, item } : null;
}

function getSelectedToolbarCancelLabel() {
  const type = state?.selected?.type || "";
  if (type !== "cancel-shift" && type !== "cancel-leave") return "";
  if (fyhLocalization.isVietnamese()) {
    return type === "cancel-shift" ? "Ca làm\nHủy" : "Loại nghỉ\nHủy";
  }
  return type === "cancel-shift" ? "班別\n取消" : "假別\n取消";
}


let selectedScheduleItemPointerPreview = null;

function getSelectedScheduleItemPointerPreview() {
  if (selectedScheduleItemPointerPreview instanceof HTMLElement && selectedScheduleItemPointerPreview.isConnected) {
    return selectedScheduleItemPointerPreview;
  }
  const preview = document.createElement("div");
  preview.className = "schedule-item-pointer-preview";
  preview.hidden = true;
  preview.setAttribute("aria-hidden", "true");
  document.body.appendChild(preview);
  selectedScheduleItemPointerPreview = preview;
  return preview;
}

function hideSelectedScheduleItemPointerPreview() {
  if (selectedScheduleItemPointerPreview instanceof HTMLElement) {
    selectedScheduleItemPointerPreview.hidden = true;
  }
}

function syncSelectedScheduleItemCursor() {
  const table = document.getElementById("mainTable");
  const preview = getSelectedScheduleItemPointerPreview();
  if (!(table instanceof HTMLElement)) {
    preview.hidden = true;
    return;
  }
  const selected = getSelectedToolbarItem();
  const cancelLabel = getSelectedToolbarCancelLabel();
  if ((!selected && !cancelLabel) || !canEditSchedule() || state.tableView !== "member") {
    table.classList.remove("schedule-item-cursor-active");
    preview.classList.remove("schedule-item-pointer-cancel");
    preview.hidden = true;
    preview.textContent = "";
    preview.style.backgroundColor = "";
    preview.style.color = "";
    preview.style.borderColor = "";
    return;
  }
  if (cancelLabel) {
    table.classList.add("schedule-item-cursor-active");
    preview.classList.add("schedule-item-pointer-cancel");
    preview.textContent = cancelLabel;
    preview.style.backgroundColor = "#fbf8f2";
    preview.style.color = "#574b3f";
    preview.style.borderColor = "#8b7b6a";
    return;
  }
  preview.classList.remove("schedule-item-pointer-cancel");
  const name = String(getLocalizedName(selected.item)).trim();
  if (!name) {
    table.classList.remove("schedule-item-cursor-active");
    preview.hidden = true;
    preview.textContent = "";
    return;
  }
  const color = selected.item.color || "#888780";
  table.classList.add("schedule-item-cursor-active");
  preview.textContent = name;
  preview.style.backgroundColor = color;
  preview.style.color = getItemTextColor(selected.item, color);
  preview.style.borderColor = color;
}

function updateSelectedScheduleItemPointerPreview(event) {
  const preview = getSelectedScheduleItemPointerPreview();
  const target = event?.target;
  const cell = target instanceof Element ? target.closest("#mainTable .cell") : null;
  const selected = getSelectedToolbarItem();
  const cancelLabel = getSelectedToolbarCancelLabel();
  if (!(cell instanceof HTMLElement)
      || (!selected && !cancelLabel)
      || !canEditSchedule()
      || state.tableView !== "member") {
    preview.hidden = true;
    return;
  }
  preview.hidden = false;
  const rect = preview.getBoundingClientRect();
  const margin = 4;
  let left = event.clientX + 2;
  let top = event.clientY + 2;
  if (left + rect.width + margin > window.innerWidth) {
    left = event.clientX - rect.width - 2;
  }
  if (top + rect.height + margin > window.innerHeight) {
    top = event.clientY - rect.height - 2;
  }
  preview.style.left = `${Math.round(Math.max(margin, left))}px`;
  preview.style.top = `${Math.round(Math.max(margin, top))}px`;
}

function syncScheduleEditModeUi() {
  const allowed = canManageSchedule();
  if (!allowed) scheduleEditEnabled = false;
  const button = document.getElementById("scheduleEditToggle");
  if (!button) return;
  const editing = canEditSchedule();
  button.hidden = !allowed;
  button.disabled = scheduleHistoryBusy;
  button.setAttribute("aria-pressed", String(editing));
  const label = editing ? "編輯中，點擊切回檢視" : "啟用班表編輯";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML = actionIcon("edit");
  syncScheduleHistoryButtons();
}
function toggleScheduleEditMode() {
  if (!canManageSchedule() || scheduleHistoryBusy) return false;
  scheduleEditEnabled = !scheduleEditEnabled;
  state.selected = { type: null, id: null };
  scheduleClipboard = null;
  autoSchedulePreview = null;
  endScheduleRangeSelection();
  clearScheduleRangeSelection();
  renderAll();
  return true;
}

function renderDeptFilter() {
  const select = document.getElementById("deptFilter");
  const departments = state.departments.filter((department) => isDepartmentVisibleInScheduleRange(department));
  if (state.deptFilter !== "all" && !departments.some((department) => department.id === state.deptFilter)) {
    state.deptFilter = "all";
  }
  select.innerHTML = `
    <option value="all">全部單位</option>
    ${departments.map((department) => (
      `<option value="${department.id}" ${state.deptFilter === department.id ? "selected" : ""}>${escapeHtml(getLocalizedName(department))}</option>`
    )).join("")}
  `;
}

function renderTableDeptScopeFilter() {
  const select = document.getElementById("tableDeptScopeFilter");
  if (!select) {
    return;
  }
  const departments = state.departments.filter((department) => isDepartmentVisibleInScheduleRange(department));
  if (state.tableDeptScopeFilter !== "all" && !departments.some((department) => department.id === state.tableDeptScopeFilter)) {
    state.tableDeptScopeFilter = "all";
  }
  select.innerHTML = `
    <option value="all">全部顯示</option>
    ${departments.map((department) => (
      `<option value="${department.id}" ${state.tableDeptScopeFilter === department.id ? "selected" : ""}>${escapeHtml(getLocalizedName(department))}</option>`
    )).join("")}
  `;
}

function renderTableViewSelect() {
  const select = document.getElementById("tableViewSelect");
  if (!select) {
    return;
  }
  select.value = state.tableView === "shift" ? "shift" : state.tableStatsVisible ? "member-stats" : "member";
}

function canEditToolbarCatalogItem(category) {
  if (category === "shift") return canManageSchedule();
  if (category === "leave") return hasCommonPermission("leave_settings");
  return false;
}

function renderChips(containerId, category, items) {
  const container = document.getElementById(containerId);
  const canSelect = canEditSchedule();
  const canOpenEditor = canEditToolbarCatalogItem(category);
  const chips = items.map((item) => {
    const active = state.selected.type === category && state.selected.id === item.id;
    const foreground = getItemTextColor(item, item.color);
    const style = `color:${foreground};background:${item.color};border-color:${item.color};`;
    return `<button class="chip ${active ? "active" : ""}" style="${style}" type="button" data-chip-type="${category}" data-chip-id="${item.id}" ${canSelect || canOpenEditor ? "" : "disabled"}>${escapeHtml(getLocalizedName(item))}</button>`;
  });
  const cancelType = `cancel-${category}`;
  const cancelActive = state.selected.type === cancelType;
  chips.push(`<button class="chip cancel ${cancelActive ? "active" : ""}" type="button" data-chip-type="${cancelType}" data-chip-id="" ${canSelect ? "" : "disabled"}>取消</button>`);
  container.innerHTML = chips.join("");
}

function renderToolbar() {
  renderDeptFilter();
  renderTableViewSelect();
  renderTableDeptScopeFilter();
  const visibleShifts = state.deptFilter === "all"
    ? state.shifts
    : state.shifts.filter((shift) => shiftAllowsDepartment(shift, state.deptFilter));
  renderChips("shiftChips", "shift", visibleShifts.filter((item) => !item.hiddenFromToolbar));
  renderChips("leaveChips", "leave", state.leaves.filter((item) => !item.hiddenFromToolbar));
  renderChips("overtimeChips", "overtime", state.overtime.filter((item) => !item.hiddenFromToolbar));
  syncRoleUi();
  syncSelectedScheduleItemCursor();
  refreshLocalization(document.querySelector(".toolbar-card"));
}

function memberMatchesSelectedShift(member) {
  if (state.selected.type !== "shift" || !state.selected.id) {
    return false;
  }
  const shift = getItem("shift", state.selected.id);
  if (!shift) {
    return false;
  }
  return memberCanScheduleShift(member, shift.id);
}

function memberLabel(member) {
  const selectedShiftClass = memberMatchesSelectedShift(member) ? "shift-eligible-member-name" : "";
  const payTypeLabel = member.payByDay ? '<span class="member-pay-type">PT</span>' : "";
  return `<span class="member-main ${selectedShiftClass}">${escapeHtml(getLocalizedName(member))}${payTypeLabel}</span>`;
}
;

/* ===== renderer-schedule-groups.js ===== */
function getMemberEightWeekStats(member) {
  return getVisibleDates().reduce((stats, dateString) => {
    if (!isMemberActiveOnDateString(member, dateString)) {
      return stats;
    }
    const slot = getDisplayedSlot(member.id, dateString);
    const leave = getItem("leave", slot?.leave);
    const hasShift = Boolean(slot?.shift);
    if (leave?.code === "0036") {
      stats.regular += 1;
    }
    if (leave?.code === "0047") {
      if (hasShift) {
        stats.restWork += 1;
      } else {
        stats.rest += 1;
      }
    }
    if (!slot?.shift && !slot?.leave) {
      stats.unassigned += 1;
    }
    return stats;
  }, { regular: 0, rest: 0, restWork: 0, unassigned: 0 });
}

function renderMemberStats(member) {
  const stats = getMemberEightWeekStats(member);
  return `
    <div class="member-stats">
      <span>休:${stats.rest}</span>
      <span>灰休:${stats.restWork}</span>
      <span>例:${stats.regular}</span>
      <span>未排:${stats.unassigned}</span>
    </div>
  `;
}

function memberHasScheduledShiftInDepartment(member, departmentId) {
  if (getMemberHomeDeptId(member) === departmentId) {
    return true;
  }
  for (const dateString of getVisibleDates()) {
    if (!isMemberActiveOnDateString(member, dateString)) {
      continue;
    }
    const slot = getDisplayedSlot(member.id, dateString);
    const shift = getItem("shift", slot?.shift);
    if (shift && shiftAllowsDepartment(shift, departmentId)) {
      return true;
    }
  }
  return false;
}

function getVisibleTableGroups() {
  const groups = state.departments
    .filter((department) => isDepartmentVisibleInScheduleRange(department))
    .map((department) => ({
      department,
      members: state.members.filter((member) => {
        if (getMemberHomeDeptId(member) !== department.id) {
          return false;
        }
        if (!isMemberActiveInVisibleRange(member)) {
          return false;
        }
        if (state.tableDeptScopeFilter === "all") {
          return true;
        }
        return memberHasScheduledShiftInDepartment(member, state.tableDeptScopeFilter);
      })
    }));
  return state.tableDeptScopeFilter === "all"
    ? groups
    : groups.filter(({ members }) => members.length);
}
;

/* ===== renderer-schedule-cells.js ===== */
function getVisibleShiftRows() {
  return state.shifts.filter((shift) => (
    shiftHasVisibleDepartment(shift)
    && (state.tableDeptScopeFilter === "all" || shiftAllowsDepartment(shift, state.tableDeptScopeFilter))
  ));
}

function getShiftViewMembersForDay(shiftId, dateString) {
  return state.members.filter((member) => {
    if (!isMemberActiveOnDateString(member, dateString)) {
      return false;
    }
    const slot = getDisplayedSlot(member.id, dateString);
    return slot?.shift === shiftId;
  });
}

function getShiftViewCellState(shift, dateString) {
  const members = getShiftViewMembersForDay(shift.id, dateString);
  const isOperating = isShiftOperatingOnDate(shift, dateString);
  const requiredStaffCount = getShiftDemandForDate(shift, dateString);
  return {
    members,
    isOperating,
    isShortage: members.length < requiredStaffCount
  };
}

function isRegularHolidayWorkSlot(slot) {
  if (!slot?.shift || !slot.leave) {
    return false;
  }
  if (typeof isRegularRestLeaveId === "function") {
    return isRegularRestLeaveId(slot.leave);
  }
  return getItem("leave", slot.leave)?.code === "0036";
}

function renderShiftViewCell(members, dateString) {
  if (!members.length) {
    return '<div class="shift-view-members"></div>';
  }
  return `
    <div class="shift-view-members">
      ${members.map((member) => {
        const regularHolidayWorkClass = isRegularHolidayWorkSlot(getDisplayedSlot(member.id, dateString))
          ? " regular-holiday-work-member"
          : "";
        return `<div class="shift-view-member${regularHolidayWorkClass}" data-shift-schedule-member="${escapeHtml(member.id)}">${escapeHtml(getLocalizedName(member))}</div>`;
      }).join("")}
    </div>
  `;
}

function getScheduleSegmentTextLength(text) {
  return Array.from(String(text || "").trim()).length;
}

function getScheduleSegmentSizeClass(segment, segmentCount) {
  const textLength = getScheduleSegmentTextLength(segment.name);
  if (segmentCount === 1 && textLength > 0 && textLength < 2) {
    return "seg-label-xlarge";
  }
  if (segmentCount < 3 && textLength > 0 && textLength < 3) {
    return "seg-label-large";
  }
  if (segmentCount < 3 && textLength === 3) {
    return "seg-label-medium";
  }
  return "";
}

function renderCellInner(key, memberId = "", day = 0, slotOverride = null, isPreview = false) {
  const cellState = slotOverride || state.schedule[key];
  if (!cellState) {
    return '<div class="cell-inner"></div>';
  }
  const segments = [];
  if (cellState.shift) {
    const shift = getItem("shift", cellState.shift);
    if (shift) {
      segments.push({
        category: "shift",
        name: getLocalizedName(shift),
        color: shift.color,
        textColor: getItemTextColor(shift, shift.color)
      });
    }
  }
  if (cellState.leave) {
    const leave = getItem("leave", cellState.leave);
    if (leave) {
      segments.push({
        category: "leave",
        name: cellState.leaveMeta?.displayName || leave.name,
        color: leave.color,
        textColor: leave.code === "0047" && cellState.shift ? "rgb(112, 112, 112)" : getItemTextColor(leave, leave.color),
        regularHolidayWork: isRegularHolidayWorkSlot(cellState)
      });
    }
  }
  if (cellState.overtime) {
    const overtime = getItem("overtime", cellState.overtime);
    const color = overtime?.color || "#D85A30";
    segments.push({
      category: "overtime",
      name: overtime?.name || cellState.overtimeMeta?.displayName || "加班",
      color,
      textColor: getItemTextColor(overtime, color)
    });
  }
  if (!segments.length) {
    return '<div class="cell-inner"></div>';
  }
  const visibleSegments = segments.slice(0, 3);
  return `<div class="cell-inner">${visibleSegments.map((segment) => (
    `<div class="seg${segment.regularHolidayWork ? " regular-holiday-work-seg" : ""}" style="background-color:${segment.color};color:${segment.textColor || textColor(segment.color)}" ${
      segment.category === "leave" && !isPreview && shouldPromptLeaveDetail(getItem("leave", cellState.leave), cellState.leaveMeta)
        ? `data-hover-schedule-detail="${memberId}:${day}:leave"`
        : segment.category === "overtime" && !isPreview && cellState.overtimeMeta
          ? `data-hover-schedule-detail="${memberId}:${day}:overtime"`
          : ""
    }><span class="seg-label ${getScheduleSegmentSizeClass(segment, visibleSegments.length)}">${escapeHtml(segment.name)}</span></div>`
  )).join("")}</div>`;
}
;

/* ===== renderer-schedule-table.js ===== */
function renderTable() {
  queueMicrotask(markArchivedScheduleCells);

  hideLeaveTooltip();
  const table = document.getElementById("mainTable");
  const visibleDates = getVisibleDates();
  const days = visibleDates.length;
  const today = getTodayDateString();

  let html = '<colgroup><col class="col-dept"><col class="col-person">';
  if (state.tableView === "member" && state.tableStatsVisible) {
    html += '<col class="col-stats">';
  }
  visibleDates.forEach(() => {
    html += '<col class="col-day">';
  });
  html += "</colgroup><tbody>";

  if (state.tableView === "shift") {
    const shifts = getVisibleShiftRows();
    if (!shifts.length) {
      html += `<tr><td class="empty-table" colspan="${days + 2}">目前沒有符合範圍的班別</td></tr>`;
    } else {
      shifts.forEach((shift) => {
        html += "<tr>";
        html += `<td class="dept-col">${escapeHtml(getLocalizedName(shift))}</td>`;
        html += `<td class="person-col demand-col">${escapeHtml(String(shift.requiredStaffCount ?? 0))}</td>`;
        visibleDates.forEach((dateString, index) => {
          const weekBoundaryClass = getWeekBoundaryClassForDate(dateString, index, days);
          const monthBoundaryClass = getMonthBoundaryClassForDate(dateString, index);
          const fourWeekBoundaryClass = getFourWeekBoundaryClassForIndex(index);
          if (!isScheduleDatePublished(dateString)) {
            html += `<td class="cell unpublished-schedule-cell ${weekBoundaryClass} ${monthBoundaryClass} ${fourWeekBoundaryClass}" data-readonly="true" data-date="${dateString}" title="班表尚未公開"><div class="cell-inner"></div></td>`;
            return;
          }
          const shiftViewCellState = getShiftViewCellState(shift, dateString);
          const inactiveClass = shiftViewCellState.isOperating ? "" : "inactive-cell";
          html += `<td class="cell shift-view-cell ${inactiveClass} ${shiftViewCellState.isShortage ? "shift-view-shortage" : ""} ${weekBoundaryClass} ${monthBoundaryClass} ${fourWeekBoundaryClass} ${fourWeekBoundaryClass} ${dateString === today ? "today" : ""}" data-readonly="true" data-shift-id="${shift.id}" data-date="${dateString}">${renderShiftViewCell(shiftViewCellState.members, dateString)}</td>`;
        });
        html += "</tr>";
      });
    }
  } else {
    const groups = getVisibleTableGroups();
    const canEditScheduleOrder = canEditSchedule();
    const canEditMemberSettings = canManageMembersInCurrentGroup();
    const canEditDepartmentSettings = canManageDepartmentsInCurrentGroup();
    const orderDragClass = canEditScheduleOrder ? " schedule-order-drag" : "";
    const draggableAttr = canEditScheduleOrder ? ' draggable="true"' : "";
    let rowIndex = 0;
    if (!groups.length) {
      html += `<tr><td class="empty-table" colspan="${days + 2 + (state.tableStatsVisible ? 1 : 0)}">${state.tableDeptScopeFilter === "all" ? "目前還沒有人員" : "目前週期沒有排到此單位班別的人員"}</td></tr>`;
    } else {
      groups.forEach(({ department, members }) => {
        if (!members.length) {
          const departmentDragAttrs = canEditScheduleOrder ? ` draggable="true" data-table-department-id="${escapeHtml(department.id)}"` : "";
          const departmentEditAttrs = !canEditScheduleOrder && canEditDepartmentSettings
            ? ` data-table-department-id="${escapeHtml(department.id)}"`
            : "";
          html += `<tr class="empty-department-row" data-table-empty-department-id="${escapeHtml(department.id)}" title="可將人員拖曳到此單位">`;
          html += `<td class="dept-col${orderDragClass}"${departmentDragAttrs}${departmentEditAttrs}>${escapeHtml(getLocalizedName(department))}</td>`;
          html += '<td class="person-col empty-department-person-col" aria-label="目前沒有所屬人員"></td>';
          if (state.tableStatsVisible) {
            html += '<td class="stats-col empty-department-stats-col"></td>';
          }
          visibleDates.forEach((dateString, dateIndex) => {
            const weekBoundaryClass = getWeekBoundaryClassForDate(dateString, dateIndex, days);
            const monthBoundaryClass = getMonthBoundaryClassForDate(dateString, dateIndex);
            const fourWeekBoundaryClass = getFourWeekBoundaryClassForIndex(dateIndex);
            html += `<td class="cell inactive-cell empty-department-cell ${weekBoundaryClass} ${monthBoundaryClass} ${fourWeekBoundaryClass} ${fourWeekBoundaryClass} ${dateString === today ? "today" : ""}" data-readonly="true" data-date="${dateString}"><div class="cell-inner"></div></td>`;
          });
          html += "</tr>";
          return;
        }
        members.forEach((member, index) => {
          html += `<tr class="${member.payByDay ? "pay-daily-row" : ""}">`;
          if (index === 0) {
            const departmentEditAttrs = (canEditScheduleOrder || canEditDepartmentSettings)
              ? ` data-table-department-id="${escapeHtml(department.id)}"`
              : "";
            html += `<td class="dept-col${orderDragClass}"${draggableAttr} rowspan="${members.length}"${departmentEditAttrs}>${escapeHtml(getLocalizedName(department))}</td>`;
          }
          const memberEditAttrs = canEditMemberSettings
            ? ` data-table-member-id="${escapeHtml(member.id)}" data-table-member-department-id="${escapeHtml(getMemberHomeDeptId(member))}"`
            : "";
          const shiftEligibleClass = memberMatchesSelectedShift(member) ? " shift-eligible-person-col" : "";
          html += `<td class="person-col${orderDragClass}${shiftEligibleClass}"${draggableAttr}${memberEditAttrs} data-row-index="${rowIndex}"><div class="member-label">${memberLabel(member)}</div></td>`;
          if (state.tableStatsVisible) {
            html += `<td class="stats-col">${renderMemberStats(member)}</td>`;
          }
          visibleDates.forEach((dateString, dateIndex) => {
            const active = isMemberActiveOnDateString(member, dateString);
            const weekBoundaryClass = getWeekBoundaryClassForDate(dateString, dateIndex, days);
            const monthBoundaryClass = getMonthBoundaryClassForDate(dateString, dateIndex);
            const fourWeekBoundaryClass = getFourWeekBoundaryClassForIndex(dateIndex);
            if (!isScheduleDatePublished(dateString)) {
              html += `<td class="cell unpublished-schedule-cell ${weekBoundaryClass} ${monthBoundaryClass} ${fourWeekBoundaryClass}" data-readonly="true" data-date="${dateString}" data-row-index="${rowIndex}" data-col-index="${dateIndex}" title="班表尚未公開"><div class="cell-inner"></div></td>`;
              return;
            }
            if (!active) {
              html += `<td class="cell inactive-cell ${weekBoundaryClass} ${monthBoundaryClass} ${fourWeekBoundaryClass}" data-disabled="true" data-member-id="${member.id}" data-date="${dateString}" data-row-index="${rowIndex}" data-col-index="${dateIndex}"><div class="cell-inner"></div></td>`;
              return;
            }
            const key = getScheduleKeyForDateString(member.id, dateString);
            const previewSlot = getPreviewSlotByKey(key);
            const displayedSlot = previewSlot || state.schedule[key] || null;
            const previewClass = previewSlot ? "auto-schedule-preview" : "";
            html += `<td class="cell ${previewClass} ${weekBoundaryClass} ${monthBoundaryClass} ${fourWeekBoundaryClass} ${fourWeekBoundaryClass} ${dateString === today ? "today" : ""}" data-member-id="${member.id}" data-date="${dateString}" data-row-index="${rowIndex}" data-col-index="${dateIndex}">${renderCellInner(key, member.id, dateString, displayedSlot, Boolean(previewSlot))}</td>`;
          });
          html += "</tr>";
          rowIndex += 1;
        });
      });
    }
  }

  html += "</tbody>";
  table.innerHTML = html;
  syncScheduleColumnWidths();
  renderStickyTableHeader(visibleDates);
  syncScheduleRangeSelectionUi();
  refreshLocalization(table);
  refreshLocalization(document.getElementById("tableStickyHeader"));
  requestAnimationFrame(syncScheduleWeekNavigationButtons);
}

function renderHeader() {
  const { startDate, endDate } = getVisibleDateRange();
  document.getElementById("monthTitle").textContent = `${startDate} ～ ${endDate}`;
  syncScheduleWeekNavigationButtons();
  renderAuthBar();
}
;

/* ===== renderer-settings-catalog.js ===== */
function getLeaveCatalogDisplayName(item) {
  if (!item) {
    return "";
  }
  return LEAVE_CATALOG.find((entry) => entry.code === item.code)?.name || item.name || "";
}

function openListSettings(category) {
  modalContext = { category: "list-settings", listCategory: category };
  const titleMap = {
    shift: "班別設定",
    leave: "假別設定",
    overtime: "加班設定"
  };
  const list = getItemList(category).filter((item) => !item.deleted);
  const renderShiftMemberNames = (shift) => {
    const members = getMembersForScheduleShift(shift.id).filter((member) => !member.deleted);
    if (!members.length) {
      return "-";
    }
    return members.map((member) => (
      `<span class="settings-member-chip" data-shift-schedule-member="${escapeHtml(member.id)}" title="雙擊修改人員">${escapeHtml(getLocalizedName(member))}</span>`
    )).join("");
  };
  const body = list.length
      ? `
        <div class="settings-table-wrap">
          <div class="settings-table-scroll">
            <div class="settings-table">
              <div class="settings-table-row settings-table-head settings-table-row-${category}">
                 ${renderSettingsOrderDragColumn(true)}
                 <div>預覽</div>
                ${category === "leave" ? "<div>假別代碼</div>" : ""}
                ${category === "shift" ? "" : `<div>${category === "leave" ? "假別" : "加班"}</div>`}
                <div>${category === "shift" ? "適用單位" : category === "leave" ? "需填時間" : "時段"}</div>
                ${category === "shift" ? "<div>需求人數</div>" : ""}
                ${category === "shift" ? "<div>排班人員</div>" : ""}
                ${category === "overtime" ? "<div>休息1</div><div>休息2</div>" : ""}
                ${category === "shift" ? "<div>時段</div>" : ""}
                ${category === "leave" ? "<div>需填原因</div>" : ""}
                <div>不顯示</div>
                <div class="settings-table-actions-head">操作</div>
              </div>
              ${list.map((item) => `
                <div class="settings-table-row settings-table-row-${category} sortable-settings-item" data-sort-category="${category}" data-sort-item="${item.id}">
                   ${renderSettingsOrderDragColumn()}
                   <div class="settings-table-color">
                    <div class="settings-table-preview" style="background:${escapeHtml(item.color)};color:${escapeHtml(getItemTextColor(item, item.color))}">${escapeHtml(getLocalizedName(item, item.name || item.code || "名稱"))}</div>
                  </div>
                  ${category === "leave" ? `<div class="settings-table-code">${escapeHtml(item.code || "")}</div>` : ""}
                  ${category === "shift" ? "" : `<div class="settings-table-name">${escapeHtml(category === "leave" ? getLocalizedName(item, getLeaveCatalogDisplayName(item)) : getLocalizedName(item))}</div>`}
                  <div class="settings-table-meta">${category === "shift"
                    ? escapeHtml(getDepartmentSummary(item.applicableDeptId))
                    : category === "leave"
                      ? (item.requiresTime ? "是" : "否")
                      : escapeHtml(`${item.startTime || "--:--"} - ${item.endTime || "--:--"}`)
                  }</div>
                  ${category === "shift"
                    ? `<div class="settings-table-meta">${escapeHtml(String(item.requiredStaffCount ?? 0))}</div>`
                    : ""}
                  ${category === "shift"
                    ? `<div class="settings-table-meta settings-member-list">${renderShiftMemberNames(item)}</div>`
                    : ""}
                  ${category === "overtime"
                    ? `<div class="settings-table-meta">${item.useRest1 ? escapeHtml(`${item.rest1StartTime || "--:--"} - ${item.rest1EndTime || "--:--"}`) : "-"}</div>
                       <div class="settings-table-meta">${item.useRest2 ? escapeHtml(`${item.rest2StartTime || "--:--"} - ${item.rest2EndTime || "--:--"}`) : "-"}</div>`
                    : ""}
                  ${category === "shift"
                    ? `<div class="settings-table-meta">${escapeHtml(`${item.startTime || "--:--"} - ${item.endTime || "--:--"}`)}</div>`
                    : ""}
                  ${category === "leave"
                    ? `<div class="settings-table-meta">${item.requiresReason ? "是" : "否"}</div>`
                    : ""}
                  <div class="settings-table-meta">${item.hiddenFromToolbar ? "是" : "否"}</div>
                  <div class="settings-table-actions">
                    ${renderActionIconButton("edit", `data-edit-item="${category}" data-edit-id="${item.id}"`)}
                    ${renderActionIconButton("delete", `data-delete-category="${category}" data-delete-id="${item.id}"`)}
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      `
      : '<div class="empty-state">目前還沒有資料</div>';

  openEntityListModal({
    title: titleMap[category],
    modalClass: category === "shift" || category === "leave" || category === "overtime"
      ? "modal modal-wide catalog-settings-modal settings-list-modal"
      : undefined,
    body,
    headerButtons: `
      <button class="ghost-btn" type="button" data-export-settings="${category}">匯出</button>
      <button class="ghost-btn" type="button" data-import-settings="${category}">匯入</button>
      <button class="btn-primary" type="button" data-open-add="${category}">新增</button>
    `,
    hideFooterClose: true
  });
}

function readApplicableDepartmentInput() {
  return document.getElementById("shiftApplicableDept")?.value || "";
}

function renderColorPreviewFields(category, previewText) {
  return `
    <div class="form-row form-row-compact leave-preview-row">
      <label>預覽</label>
      <div class="leave-preview-wrap">
        <div class="leave-preview" data-color-preview="${category}" style="background:${escapeHtml(modalColor)};color:${escapeHtml(modalTextColor)}">
          <span data-color-preview-text="${category}">${escapeHtml(previewText)}</span>
        </div>
        <div class="leave-color-actions">
          <button class="ghost-btn leave-color-btn" type="button" data-open-item-color="bg">底色</button>
          <input class="hidden-color-input leave-color-input" type="color" value="${escapeHtml(modalColor)}" data-item-color-input="bg">
          <button class="ghost-btn leave-color-btn" type="button" data-open-item-color="text">字色</button>
          <input class="hidden-color-input leave-color-input" type="color" value="${escapeHtml(modalTextColor)}" data-item-color-input="text">
          <button class="ghost-btn leave-color-btn" type="button" data-set-auto-item-text="true">自動字色</button>
        </div>
      </div>
    </div>
  `;
}

function renderActionIconButton(kind, attrs, extraClass = "") {
  const title = kind === "delete" ? "刪除" : "修改";
  const dangerClass = kind === "delete" ? " settings-icon-btn-danger" : "";
  const icon = kind === "delete"
    ? `
      <path d="M4 7h16"></path>
      <path d="M9 7V4h6v3"></path>
      <path d="M7 7l1 13h8l1-13"></path>
      <path d="M10 11v6"></path>
      <path d="M14 11v6"></path>
    `
    : `
      <path d="M4 20h4l10-10a2 2 0 0 0-4-4L4 16v4z"></path>
      <path d="M13.5 6.5l4 4"></path>
    `;
  return `
    <button class="settings-icon-btn${dangerClass}${extraClass ? ` ${extraClass}` : ""}" type="button" ${attrs} aria-label="${title}" title="${title}">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        ${icon}
      </svg>
    </button>
  `;
}

function syncNamedColorUi() {
  const preview = document.querySelector("[data-color-preview]");
  const previewText = document.querySelector("[data-color-preview-text]");
  const bgInput = document.querySelector('[data-item-color-input="bg"]');
  const textInput = document.querySelector('[data-item-color-input="text"]');
  if (modalTextColorAuto) {
    modalTextColor = autoLeaveTextColor(modalColor);
  }
  const fallbackName = modalContext.category === "shift"
    ? "班別"
    : modalContext.category === "overtime"
      ? "加班"
      : "名稱";
  const displayName = modalContext.category === "leave"
    ? (document.getElementById("leaveCatalogName")?.value.trim() || "名稱")
    : modalContext.category === "shift"
      ? (document.getElementById("shiftName")?.value.trim() || fallbackName)
      : (document.getElementById("namedItemName")?.value.trim() || fallbackName);
  if (preview) {
    preview.style.background = modalColor;
    preview.style.color = modalTextColor;
  }
  if (previewText) {
    previewText.textContent = displayName;
  }
  if (bgInput) {
    bgInput.value = modalColor;
  }
  if (textInput) {
    textInput.value = modalTextColor;
  }
}

function openShiftFormModal(mode, shiftId = "") {
  const returnTo = modalContext?.category === "list-settings"
    ? captureSettingsReturnContext({ category: "list-settings", listCategory: "shift" })
    : null;
  const shift = mode === "edit"
    ? state.shifts.find((item) => item.id === shiftId)
    : {
      id: "",
      name: "",
      nameVi: "",
      color: COLORS[0].hex,
      startTime: "",
      endTime: "",
      hiddenFromToolbar: false,
      requiredStaffCount: 1,
      applicableDeptId: state.deptFilter !== "all" ? state.deptFilter : (state.departments[0]?.id || ""),
      positionRequirements: []
    };
  if (!shift) {
    return;
  }
  modalColor = shift.color;
  modalTextColorAuto = shift.autoTextColor ?? !shift.textColor;
  modalTextColor = shift.textColor || autoLeaveTextColor(shift.color);
  modalContext = { mode, category: "shift", targetId: shiftId, returnTo };

  openEntityListModal({
    title: mode === "edit" ? "修改班別" : "新增班別",
    modalClass: "modal modal-wide modal-form-compact settings-edit-form",
    body: `
      ${renderColorPreviewFields("shift", shift.name || "班別")}
      <div class="form-row">
        <label for="shiftApplicableDept">適用單位</label>
        <select id="shiftApplicableDept">${buildSelectOptions(state.departments.filter((item) => !item.deleted), "id", (item) => item.name, shift.applicableDeptId || "")}</select>
      </div>
      <div class="form-grid">
        <div class="form-row">
          <label for="shiftName">名稱</label>
          <textarea id="shiftName" class="single-line-textarea" rows="1" maxlength="12" lang="zh-Hant" spellcheck="false" placeholder="請輸入班別">${escapeHtml(shift.name)}</textarea>
        </div>
        <div class="form-row">
          <label for="shiftRequiredStaffCount">需求人數</label>
          <input id="shiftRequiredStaffCount" type="number" min="0" max="99" step="1" value="${escapeHtml(String(shift.requiredStaffCount ?? 1))}">
        </div>
      </div>
      <div class="form-row">
        <label for="shiftNameVi">越文名稱</label>
        <input id="shiftNameVi" type="text" maxlength="60" value="${escapeHtml(shift.nameVi || "")}" placeholder="可留空">
      </div>
      <div class="form-section">
      <div class="form-grid">
        <div class="form-row">
          <label for="shiftStartTime">上班時間</label>
          ${timeInputMarkup("shiftStartTime", shift.startTime || "")}
        </div>
        <div class="form-row">
          <label for="shiftEndTime">下班時間</label>
          ${timeInputMarkup("shiftEndTime", shift.endTime || "")}
        </div>
      </div>
      </div>
      <div class="form-row checkbox-row checkbox-row-left">
        <label>
          <input id="shiftHiddenFromToolbar" type="checkbox" ${shift.hiddenFromToolbar ? "checked" : ""}>
          不顯示
        </label>
      </div>
    `,
    headerButtons: `<button class="btn-primary" type="button" data-save-shift="${mode}">${mode === "edit" ? "儲存修改" : "新增"}</button>`,
    hideFooterClose: true
  });
  syncNamedColorUi();
}

async function saveShiftFromModal(mode) {
  const returnTo = modalContext.returnTo || null;
  const name = document.getElementById("shiftName")?.value.trim();
  const nameVi = document.getElementById("shiftNameVi")?.value.trim() || "";
  const startTime = readTimeInputValue("shiftStartTime");
  const endTime = readTimeInputValue("shiftEndTime");
  if (!startTime || !endTime) {
    const message = !startTime && !endTime
      ? "請填寫完整的上班時間和下班時間"
      : !startTime ? "請填寫完整的上班時間" : "請填寫完整的下班時間";
    reportValidationError(message);
    const field = !startTime ? "shiftStartTime" : "shiftEndTime";
    const hour = document.getElementById(field + "Hour");
    (hour?.value ? document.getElementById(field + "Minute") : hour)?.focus();
    return;
  }
  if (!name) {
    document.getElementById("shiftName")?.focus();
    return;
  }
  if (!isValidTimeRange(startTime, endTime)) {
    reportValidationError("上班時間必須早於下班時間");
    return;
  }
  const applicableDeptId = readApplicableDepartmentInput();
  if (!state.departments.some((department) => department.id === applicableDeptId && !department.deleted)) {
    reportValidationError("請選擇適用單位");
    return;
  }
  const payload = {
    id: mode === "edit" ? modalContext.targetId : uid("s"),
    name,
    nameVi,
    color: modalColor,
    textColor: modalTextColor,
    autoTextColor: modalTextColorAuto,
    startTime,
    endTime,
    hiddenFromToolbar: Boolean(document.getElementById("shiftHiddenFromToolbar")?.checked),
    requiredStaffCount: Math.max(0, Number(document.getElementById("shiftRequiredStaffCount")?.value || 0)),
    applicableDeptId,
    positionRequirements: []
  };

  const sortOrder = mode === "edit"
    ? state.shifts.findIndex((shift) => shift.id === payload.id)
    : state.shifts.length;
  try {
    await window.schedulerApi.saveShiftItem(payload, Math.max(0, sortOrder));
  } catch (error) {
    setSaveStatus(`班別儲存失敗：${error.message}`);
    return;
  }
  if (mode === "edit") {
    state.shifts = state.shifts.map((shift) => shift.id === payload.id ? payload : shift);
  } else {
    state.shifts.push(payload);
  }
  closeModal();
  renderAll();
  await reopenSettingsModalPreservingScroll(returnTo);
}

function openNamedColorFormModal(category, mode, targetId = "") {
  const returnTo = modalContext?.category === "list-settings"
    ? captureSettingsReturnContext({ category: "list-settings", listCategory: category })
    : null;
  const list = getItemList(category);
  const item = mode === "edit"
    ? list.find((entry) => entry.id === targetId)
    : {
      id: "",
      code: category === "leave" ? LEAVE_CATALOG[0].code : "",
      name: category === "overtime" ? "加班" : LEAVE_CATALOG[0].name,
      nameVi: "",
      color: COLORS[0].hex,
      requiresTime: false,
      requiresReason: false,
      hiddenFromToolbar: false,
      startTime: "",
      endTime: "",
      useRest1: false,
      rest1StartTime: "",
      rest1EndTime: "",
      useRest2: false,
      rest2StartTime: "",
      rest2EndTime: ""
    };
  if (!item) {
    return;
  }
  modalColor = item.color;
  modalTextColorAuto = item.autoTextColor ?? !item.textColor;
  modalTextColor = item.textColor || autoLeaveTextColor(item.color);
  modalContext = { category, mode, targetId, returnTo };
  const titleMap = {
    shift: "班別",
    leave: "假別",
    overtime: "加班"
  };
  openEntityListModal({
      title: `${mode === "edit" ? "修改" : "新增"}${titleMap[category]}`,
    modalClass: category === "leave" || category === "overtime"
        ? "modal modal-wide modal-form-compact settings-edit-form"
        : "modal modal-wide",
      body: `
      ${renderColorPreviewFields(category, item.name || (category === "overtime" ? "加班" : "名稱"))}
      <div class="form-row">
        <label for="${category === "leave" ? "leaveCatalogCode" : "namedItemName"}">${category === "leave" ? "假別" : "名稱"}</label>
        ${category === "leave"
          ? `<select id="leaveCatalogCode">${buildSelectOptions(LEAVE_CATALOG, "code", (entry) => `${entry.code} ${entry.name}`, item.code || "")}</select>`
          : `<textarea id="namedItemName" class="single-line-textarea" rows="1" maxlength="12" lang="zh-Hant" spellcheck="false" placeholder="請輸入名稱">${escapeHtml(item.name)}</textarea>`
        }
      </div>
      ${category === "leave" ? `
        <div class="form-row">
          <label for="leaveCatalogName">名稱</label>
          <input id="leaveCatalogName" type="text" maxlength="20" placeholder="請輸入名稱" value="${escapeHtml(item.name || LEAVE_CATALOG.find((entry) => entry.code === item.code)?.name || "")}">
        </div>
        <div class="form-row">
          <label for="leaveNameVi">越文名稱</label>
          <input id="leaveNameVi" type="text" maxlength="60" placeholder="可留空" value="${escapeHtml(item.nameVi || "")}">
        </div>
        <div class="form-section">
          <div class="form-row checkbox-row checkbox-row-left">
            <label>
              <input id="leaveRequiresTime" type="checkbox" ${item.requiresTime ? "checked" : ""}>
              需填時間
            </label>
          </div>
          <div class="form-row checkbox-row checkbox-row-left">
            <label>
              <input id="leaveRequiresReason" type="checkbox" ${item.requiresReason ? "checked" : ""}>
              需填原因
            </label>
          </div>
        </div>
      ` : ""}
      ${category === "overtime" ? `
        <div class="form-section">
          <div class="form-grid">
            <div class="form-row">
              <label for="overtimeStartTime">上班時間</label>
              ${timeInputMarkup("overtimeStartTime", item.startTime || "")}
            </div>
            <div class="form-row">
              <label for="overtimeEndTime">下班時間</label>
              ${timeInputMarkup("overtimeEndTime", item.endTime || "")}
            </div>
          </div>
        </div>
        <div class="form-section">
          <div class="form-row checkbox-row">
            <label class="overtime-use-label">
              <input id="overtimeUseRest1" type="checkbox" ${item.useRest1 ? "checked" : ""}>
              使用休息1
            </label>
          </div>
          <div class="form-grid" id="overtimeRest1Fields" style="${item.useRest1 ? "" : "display:none;"}">
            <div class="form-row">
              <label for="overtimeRest1StartTime">休息1開始</label>
              ${timeInputMarkup("overtimeRest1StartTime", item.rest1StartTime || "", !item.useRest1)}
            </div>
            <div class="form-row">
              <label for="overtimeRest1EndTime">休息1結束</label>
              ${timeInputMarkup("overtimeRest1EndTime", item.rest1EndTime || "", !item.useRest1)}
            </div>
          </div>
        </div>
        <div class="form-section">
          <div class="form-row checkbox-row">
            <label class="overtime-use-label">
              <input id="overtimeUseRest2" type="checkbox" ${item.useRest1 && item.useRest2 ? "checked" : ""} ${item.useRest1 ? "" : "disabled"}>
              使用休息2
            </label>
          </div>
          <div class="form-grid" id="overtimeRest2Fields" style="${item.useRest1 && item.useRest2 ? "" : "display:none;"}">
            <div class="form-row">
              <label for="overtimeRest2StartTime">休息2開始</label>
              ${timeInputMarkup("overtimeRest2StartTime", item.rest2StartTime || "", !(item.useRest1 && item.useRest2))}
            </div>
            <div class="form-row">
              <label for="overtimeRest2EndTime">休息2結束</label>
              ${timeInputMarkup("overtimeRest2EndTime", item.rest2EndTime || "", !(item.useRest1 && item.useRest2))}
            </div>
          </div>
        </div>
      ` : ""}
      <div class="form-row checkbox-row checkbox-row-left">
        <label>
          <input id="${category}HiddenFromToolbar" type="checkbox" ${item.hiddenFromToolbar ? "checked" : ""}>
          不顯示
        </label>
      </div>
    `,
    headerButtons: `<button class="btn-primary" type="button" data-save-named-item="${category}:${mode}">${mode === "edit" ? "儲存修改" : "新增"}</button>`,
    hideFooterClose: true
  });
  if (category === "overtime") {
    syncOvertimeFormUi();
  }
  syncNamedColorUi();
}

function readNamedColorPayloadBase(category, mode) {
  return {
    id: mode === "edit" ? modalContext.targetId : uid(category[0]),
    color: modalColor,
    textColor: modalTextColor,
    autoTextColor: modalTextColorAuto,
    hiddenFromToolbar: Boolean(document.getElementById(`${category}HiddenFromToolbar`)?.checked)
  };
}

async function persistNamedCatalogItem(category, mode, payload, returnTo) {
  const currentList = getItemList(category);
  const sortOrder = mode === "edit" ? currentList.findIndex((item) => item.id === payload.id) : currentList.length;
  let savedItem = payload;
  try {
    const result = await window.schedulerApi.saveCatalogItem(category, payload, Math.max(0, sortOrder));
    const persistedId = String(result?.id || "").trim();
    if (persistedId && persistedId !== payload.id) {
      savedItem = { ...payload, id: persistedId };
    }
  } catch (error) {
    setSaveStatus(`${category === "leave" ? "假別" : "加班"}儲存失敗：${error.message}`);
    return false;
  }
  const nextList = mode === "edit"
    ? currentList.map((item) => item.id === payload.id ? savedItem : item)
    : [...currentList, savedItem];
  if (category === "leave") state.leaves = nextList;
  if (category === "overtime") state.overtime = nextList;
  closeModal();
  renderAll();
  await reopenSettingsModalPreservingScroll(returnTo);
  return true;
}

async function saveLeaveItem(mode) {
  const returnTo = modalContext.returnTo || null;
  const selectedLeave = LEAVE_CATALOG.find((entry) => entry.code === (document.getElementById("leaveCatalogCode")?.value || ""));
  const name = document.getElementById("leaveCatalogName")?.value.trim() || "";
  const nameVi = document.getElementById("leaveNameVi")?.value.trim() || "";
  if (!name) {
    document.getElementById("leaveCatalogName")?.focus();
    return;
  }
  const duplicateLeave = Boolean(selectedLeave?.code) && state.leaves.some((item) =>
  !item.deleted &&
  item.code === selectedLeave.code &&
  (mode !== "edit" || item.id !== modalContext.targetId)
);
if (duplicateLeave) {
  reportValidationError(`假別代碼 ${selectedLeave.code} 已存在，請選擇其他假別。`);
  return;
}
const payload = {
    ...readNamedColorPayloadBase("leave", mode),
    code: selectedLeave?.code,
    name,
    nameVi,
    requiresTime: Boolean(document.getElementById("leaveRequiresTime")?.checked),
    requiresReason: Boolean(document.getElementById("leaveRequiresReason")?.checked)
  };
  await persistNamedCatalogItem("leave", mode, payload, returnTo);
}

async function saveOvertimeItem(mode) {
  const returnTo = modalContext.returnTo || null;
  const name = document.getElementById("namedItemName")?.value.trim() || "";
  if (!name) {
    document.getElementById("namedItemName")?.focus();
    return;
  }
  const startTime = readTimeInputValue("overtimeStartTime");
  const endTime = readTimeInputValue("overtimeEndTime");
  if (!isValidTimeRange(startTime, endTime)) return reportValidationError("上班時間必須早於下班時間");

  const useRest1 = Boolean(document.getElementById("overtimeUseRest1")?.checked);
  const useRest2 = Boolean(document.getElementById("overtimeUseRest2")?.checked) && useRest1;
  const rest1StartTime = useRest1 ? readTimeInputValue("overtimeRest1StartTime") : "";
  const rest1EndTime = useRest1 ? readTimeInputValue("overtimeRest1EndTime") : "";
  const rest2StartTime = useRest2 ? readTimeInputValue("overtimeRest2StartTime") : "";
  const rest2EndTime = useRest2 ? readTimeInputValue("overtimeRest2EndTime") : "";
  if (useRest1 && !isValidTimeRange(rest1StartTime, rest1EndTime)) return reportValidationError("休息1開始時間必須早於結束時間");
  if (useRest2 && !isValidTimeRange(rest2StartTime, rest2EndTime)) return reportValidationError("休息2開始時間必須早於結束時間");

  const payload = {
    ...readNamedColorPayloadBase("overtime", mode),
    name,
    startTime,
    endTime,
    useRest1,
    rest1StartTime,
    rest1EndTime,
    useRest2,
    rest2StartTime,
    rest2EndTime
  };
  await persistNamedCatalogItem("overtime", mode, payload, returnTo);
}

async function saveNamedColorItem(category, mode) {
  if (category === "shift") return saveShiftFromModal(mode);
  if (category === "leave") return saveLeaveItem(mode);
  if (category === "overtime") return saveOvertimeItem(mode);
  throw new Error(`unsupported catalog category: ${category}`);
}

async function deleteListItem(category, id) {
  const labelMap = {
    shift: "班別",
    leave: "假別",
    overtime: "加班"
  };
  const returnTo = captureSettingsReturnContext({
    category: "list-settings",
    listCategory: category
  });
  const confirmed = await confirmAction(`確定要刪除這個${labelMap[category] || "項目"}嗎？`);
  if (!confirmed) {
    return;
  }

  try {
    await window.schedulerApi.deleteCatalogItem(category, id);
  } catch (error) {
    setSaveStatus(`${labelMap[category] || "項目"}刪除失敗：${error.message || error}`);
    return;
  }

  if (category === "shift") {
    state.shifts = state.shifts.map((item) => item.id === id ? { ...item, deleted: true, hiddenFromToolbar: true } : item);
    state.members = state.members.map((member) => member.deleted ? member : ({
      ...member,
      scheduleShiftIds: getMemberScheduleShiftIds(member).filter((shiftId) => shiftId !== id)
    }));
  }
  if (category === "leave") state.leaves = state.leaves.map((item) => item.id === id ? { ...item, deleted: true, hiddenFromToolbar: true } : item);
  if (category === "overtime") state.overtime = state.overtime.map((item) => item.id === id ? { ...item, deleted: true, hiddenFromToolbar: true } : item);
  renderAll();
  await reopenSettingsModalPreservingScroll(returnTo);
}
;

/* ===== renderer-settings-department.js ===== */
let departmentAttendanceSettingsUserId = "";

async function ensureDepartmentAttendanceSettingsLoaded() {
  const userId = currentProfile?.id || "";
  const scopeKey = `${userId}:${groupFeatureState.currentGroupId || ""}`;
  if (scopeKey && departmentAttendanceSettingsUserId === scopeKey) return;
  const settings = await window.schedulerApi.getDepartmentAttendanceSettings();
  const byDepartment = new Map((settings || []).map((row) => [row.departmentId, row]));
  state.departments = state.departments.map((department) => {
    const attendance = byDepartment.get(department.id);
    return attendance ? {
      ...department,
      address: attendance.address || "",
      latitude: attendance.latitude ?? "",
      longitude: attendance.longitude ?? "",
      publicIp: attendance.publicIp || "",
      attendanceEnabled: Boolean(attendance.attendanceEnabled)
    } : department;
  });
  departmentAttendanceSettingsUserId = scopeKey;
}

async function openDepartmentSettings() {
  try {
    await ensureManagerDirectoryLoaded();
    await ensureDepartmentAttendanceSettingsLoaded();
  } catch (error) {
    showInfoMessage(`讀取管理資料失敗：${error.message || error}`);
    return;
  }
  departmentSettingsView = "department";
  modalContext = { category: "department-settings", view: "department" };
  const activeMembers = state.members.filter((member) => !member.deleted && isMemberCurrentlyActive(member));
  const activeDepartments = state.departments.filter((department) => !department.deleted);
  const departmentRows = activeDepartments.map((department) => {
    const homeMembers = activeMembers.filter((member) => getMemberHomeDeptId(member) === department.id);
    const startDate = department.startDate || "-";
    const endDate = department.endDate || "-";
    return `
      <div class="department-settings-row sortable-settings-item" data-sort-category="department" data-sort-item="${escapeHtml(department.id)}" data-drop-department="${escapeHtml(department.id)}">
         ${renderSettingsOrderDragColumn()}
         <div class="department-settings-title"><span>${escapeHtml(getLocalizedName(department))}</span></div>
        <div class="member-inline-list">
          ${homeMembers.length
            ? homeMembers.map((member) => `
              <div class="member-item draggable-member" draggable="true" data-member-card="${escapeHtml(member.id)}" data-drop-member="${escapeHtml(member.id)}" data-drop-department="${escapeHtml(department.id)}">
                <span>${escapeHtml(getLocalizedName(member))}</span>
              </div>
            `).join("")
            : '<div class="dept-empty-pill">拖曳人員到這裡</div>'
          }
        </div>
        <div class="department-settings-date-stack"><span>${escapeHtml(startDate)}</span><span>${escapeHtml(endDate)}</span></div>
        <div class="department-settings-flag">${department.hiddenFromSchedule ? "是" : "否"}</div>
        <div class="department-settings-flag">${department.attendanceEnabled ? "是" : "否"}</div>
        <div class="member-table-actions">
          ${renderActionIconButton("edit", `data-edit-department="${escapeHtml(department.id)}"`)}
          ${renderActionIconButton("delete", `data-delete-department="${escapeHtml(department.id)}"`)}
        </div>
      </div>
    `;
  }).join("");
  const body = activeDepartments.length
    ? `
      <div class="department-settings-table-wrap">
        <div class="department-settings-table department-settings-table-department">
          <div class="department-settings-row department-settings-head">
             ${renderSettingsOrderDragColumn(true)}
             <div>單位</div>
            <div>所屬人員</div>
            <div>開始日期<br>結束日期</div>
            <div>不顯示</div>
            <div>可否打卡</div>
            <div>操作</div>
          </div>
          ${departmentRows}
        </div>
      </div>
    `
    : '<div class="empty-state">目前還沒有單位</div>';
  openEntityListModal({
    title: "單位設定",
    modalClass: "modal modal-wide department-settings-modal settings-list-modal",
    body,
    headerButtons: `
      <button class="ghost-btn" type="button" data-export-departments="true">匯出</button>
      <button class="ghost-btn" type="button" data-import-departments="true">匯入</button>
      <button class="btn-primary" type="button" data-open-add-department="true">新增</button>
    `,
    hideFooterClose: true
  });
}

function renderDepartmentAttendanceFields(department, disabledAttr) {
  return `
      <div class="settings-form-divider"></div>
      <div class="form-row">
        <label for="departmentAddress">地址</label>
        <input id="departmentAddress" type="text" value="${escapeHtml(department.address || "")}" placeholder="打卡地點地址" ${disabledAttr}>
      </div>
      <div class="form-grid">
        <div class="form-row">
          <label for="departmentLatitude">緯度</label>
          <input id="departmentLatitude" type="number" step="0.000001" min="-90" max="90" value="${escapeHtml(String(department.latitude ?? ""))}" placeholder="例如 25.033964" ${disabledAttr}>
        </div>
        <div class="form-row">
          <label for="departmentLongitude">經度</label>
          <input id="departmentLongitude" type="number" step="0.000001" min="-180" max="180" value="${escapeHtml(String(department.longitude ?? ""))}" placeholder="例如 121.564468" ${disabledAttr}>
        </div>
      </div>
      <div class="form-row">
        <label for="departmentPublicIp">固定對外 IP</label>
        <input id="departmentPublicIp" type="text" value="${escapeHtml(department.publicIp || "")}" placeholder="可用逗號或空白分隔多組 IP" ${disabledAttr}>
      </div>
      <div class="form-row checkbox-row checkbox-row-left">
        <label>
          <input id="departmentAttendanceEnabled" type="checkbox" ${department.attendanceEnabled ? "checked" : ""} ${disabledAttr}>
          是否啟用打卡
        </label>
      </div>
  `;
}

function renderDepartmentFormBody(department, attendanceFieldsDisabled) {
  return `
      <div class="form-row">
        <label for="departmentName">單位名稱</label>
        <input id="departmentName" type="text" maxlength="12" value="${escapeHtml(department.name)}" placeholder="請輸入單位名稱">
      </div>
      <div class="form-row">
        <label for="departmentNameVi">越文名稱</label>
        <input id="departmentNameVi" type="text" maxlength="60" value="${escapeHtml(department.nameVi || "")}" placeholder="可留空">
      </div>
      <div class="form-grid">
        <div class="form-row">
          <label for="departmentStartDate">開始日期</label>
          <input id="departmentStartDate" type="date" value="${escapeHtml(department.startDate || "")}" lang="zh-TW">
        </div>
        <div class="form-row">
          <label for="departmentEndDate">結束日期</label>
          <input id="departmentEndDate" type="date" value="${escapeHtml(department.endDate || "")}" lang="zh-TW">
        </div>
      </div>
      <div class="form-row checkbox-row checkbox-row-left">
        <label>
          <input id="departmentHiddenFromSchedule" type="checkbox" ${department.hiddenFromSchedule ? "checked" : ""}>
          不顯示於班表
        </label>
      </div>
      ${renderDepartmentAttendanceFields(department, attendanceFieldsDisabled)}
  `;
}

function openDepartmentForm(mode, departmentId = "") {
  const returnTo = modalContext?.category === "department-settings"
    ? captureSettingsReturnContext({ category: "department-settings", view: departmentSettingsView })
    : null;
  const department = mode === "edit"
    ? state.departments.find((item) => item.id === departmentId)
    : { id: "", name: "", nameVi: "", groupId: groupFeatureState.currentGroupId, startDate: "", endDate: "", hiddenFromSchedule: false, address: "", latitude: "", longitude: "", publicIp: "", attendanceEnabled: false };
  if (!department) {
    return;
  }
  const attendanceFieldsDisabled = "";
  const groupId = department.groupId || groupFeatureState.currentGroupId || "";
  modalContext = { mode, category: "department", targetId: departmentId, groupId, returnTo };
  openEntityListModal({
    title: `${mode === "edit" ? "修改" : "新增"}單位`,
    modalClass: "modal modal-form-compact settings-edit-form",
    body: `
      <div class="form-row">
        <label for="departmentName">單位名稱</label>
        <input id="departmentName" type="text" maxlength="12" value="${escapeHtml(department.name)}" placeholder="請輸入單位名稱">
      </div>
      <div class="form-grid">
        <div class="form-row">
          <label for="departmentStartDate">開始日期</label>
          <input id="departmentStartDate" type="date" value="${escapeHtml(department.startDate || "")}" lang="zh-TW">
        </div>
        <div class="form-row">
          <label for="departmentEndDate">結束日期</label>
          <input id="departmentEndDate" type="date" value="${escapeHtml(department.endDate || "")}" lang="zh-TW">
        </div>
      </div>
      <div class="form-row checkbox-row checkbox-row-left">
        <label>
          <input id="departmentHiddenFromSchedule" type="checkbox" ${department.hiddenFromSchedule ? "checked" : ""}>
          不顯示
        </label>
      </div>
    `,
    headerButtons: `<button class="btn-primary" type="button" data-save-department="${mode}">${mode === "edit" ? "儲存修改" : "新增"}</button>`,
    body: renderDepartmentFormBody(department, attendanceFieldsDisabled),
    hideFooterClose: true
  });
}

async function saveDepartment(mode) {
  const returnTo = modalContext.returnTo || null;
  const name = document.getElementById("departmentName")?.value.trim();
  const nameVi = document.getElementById("departmentNameVi")?.value.trim() || "";
  const startDate = document.getElementById("departmentStartDate")?.value || "";
  const endDate = document.getElementById("departmentEndDate")?.value || "";
  const hiddenFromSchedule = Boolean(document.getElementById("departmentHiddenFromSchedule")?.checked);
  const previousDepartment = mode === "edit"
    ? state.departments.find((department) => department.id === modalContext.targetId) || null
    : null;
  const groupId = previousDepartment?.groupId || modalContext.groupId || groupFeatureState.currentGroupId || "";
  const latitudeInput = document.getElementById("departmentLatitude")?.value.trim() || "";
  const longitudeInput = document.getElementById("departmentLongitude")?.value.trim() || "";
  const latitude = latitudeInput === "" ? "" : Number(latitudeInput);
  const longitude = longitudeInput === "" ? "" : Number(longitudeInput);
  if (!name) {
    document.getElementById("departmentName")?.focus();
    return;
  }
  if (!groupId) {
    reportValidationError("目前班表沒有可使用的群組");
    return;
  }
  if (startDate && endDate && !isValidDateRange(startDate, endDate)) {
    reportValidationError("開始日期必須早於結束日期");
    return;
  }
  if (latitude !== "" && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
    reportValidationError("緯度必須介於 -90 到 90");
    return;
  }
  if (longitude !== "" && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
    reportValidationError("經度必須介於 -180 到 180");
    return;
  }
  const attendancePayload = {
    address: document.getElementById("departmentAddress")?.value.trim() || "",
    latitude,
    longitude,
    publicIp: document.getElementById("departmentPublicIp")?.value.trim() || "",
    attendanceEnabled: Boolean(document.getElementById("departmentAttendanceEnabled")?.checked)
  };
  const payload = { id: mode === "edit" ? modalContext.targetId : uid("d"), name, nameVi, groupId, startDate, endDate, hiddenFromSchedule, ...attendancePayload };
  const sortOrder = mode === "edit"
    ? state.departments.findIndex((department) => department.id === payload.id)
    : state.departments.length;
  try {
    await window.schedulerApi.saveDepartmentItem(payload, Math.max(0, sortOrder));
  } catch (error) {
    const message = formatSchedulerError(error, "單位儲存失敗");
    setSaveStatus(`單位儲存失敗：${message}`);
    showInfoMessage(`單位儲存失敗：${message}`);
    return;
  }
  if (mode === "edit") {
    state.departments = state.departments.map((department) => department.id === modalContext.targetId ? payload : department);
  } else {
    state.departments.push(payload);
  }
  closeModal();
  renderAll();
  await reopenSettingsModalPreservingScroll(returnTo);
}

function removeScheduleByMember(memberId) {
  Object.keys(state.schedule).forEach((key) => {
    if (key.startsWith(`${memberId}_`)) {
      delete state.schedule[key];
    }
  });
}

async function deleteDepartment(departmentId) {
  const memberIds = state.members.filter((member) => !member.deleted && getMemberHomeDeptId(member) === departmentId).map((member) => member.id);
  if (memberIds.length) {
    showInfoMessage("這個單位還有人員，請先將人員移轉到其他單位後再刪除。");
    return;
  }
  const usedShifts = state.shifts.filter((shift) => !shift.deleted && shift.applicableDeptId === departmentId);
  if (usedShifts.length) {
    showInfoMessage(`這個單位仍有班別使用，請先修改有使用的班別：${usedShifts.map((shift) => shift.name).join("、")}`);
    return;
  }
  const returnTo = captureSettingsReturnContext({ category: "department-settings", view: departmentSettingsView });
  const confirmed = await confirmAction("確定要刪除這個單位嗎？");
  if (!confirmed) {
    return;
  }
  try {
    await window.schedulerApi.deleteDepartmentItem(departmentId);
  } catch (error) {
    showInfoMessage(formatSchedulerError(error, "單位刪除失敗"));
    return;
  }
  state.departments = state.departments.map((department) => department.id === departmentId
    ? { ...department, deleted: true }
    : department);
  if (state.deptFilter === departmentId) {
    state.deptFilter = "all";
  }
  if (state.tableDeptScopeFilter === departmentId) {
    state.tableDeptScopeFilter = "all";
  }
  renderAll();
  await reopenSettingsModalPreservingScroll(returnTo);
}

async function moveMemberToDepartment(memberId, departmentId, targetMemberId = "") {
  const member = state.members.find((item) => item.id === memberId);
  if (!member || targetMemberId === memberId) {
    return;
  }
  const returnTo = captureSettingsReturnContext({ category: "department-settings", view: departmentSettingsView });
  const remaining = state.members.filter((item) => item.id !== memberId);
  const targetDeptId = targetMemberId
    ? (getMemberHomeDeptId(remaining.find((item) => item.id === targetMemberId)) || departmentId)
    : departmentId;
  const targetDepartment = state.departments.find((department) => !department.deleted && department.id === targetDeptId);
  if (!targetDepartment) {
    return;
  }
  const grouped = new Map(state.departments.map((department) => [department.id, []]));
  remaining.forEach((item) => {
    const homeDeptId = getMemberHomeDeptId(item);
    if (grouped.has(homeDeptId)) {
      grouped.get(homeDeptId).push(item);
    }
  });
  if (!grouped.has(targetDeptId)) {
    return;
  }
  const movedMember = {
    ...member,
    deptId: targetDeptId,
    groupId: targetDepartment.groupId || member.groupId || ""
  };
  const targetList = grouped.get(targetDeptId);
  const targetIndex = targetMemberId ? targetList.findIndex((item) => item.id === targetMemberId) : -1;
  if (targetIndex >= 0) {
    targetList.splice(targetIndex, 0, movedMember);
  } else {
    targetList.push(movedMember);
  }
  const nextMembers = state.departments.flatMap((department) => grouped.get(department.id) || []);
  const includedIds = new Set(nextMembers.map((item) => item.id));
  nextMembers.push(...remaining.filter((item) => !includedIds.has(item.id)));

  try {
    await window.schedulerApi.syncMemberProfile(movedMember, member.code);
  } catch (error) {
    const message = formatSchedulerError(error, "人員單位儲存失敗");
    setSaveStatus(`人員單位儲存失敗：${message}`);
    showInfoMessage(`人員單位儲存失敗：${message}`);
    return;
  }

  state.members = nextMembers;
  currentMember = resolveCurrentMember();
  renderAll();
  await reopenSettingsModalPreservingScroll(returnTo);
  const orderedIds = nextMembers.filter((item) => !item.deleted).map((item) => item.id);
  void window.schedulerApi.reorderSettings("member", orderedIds)
    .catch((error) => setSaveStatus(`人員排序儲存失敗：${error.message}`));
}
function moveDragPreviewElement(draggedElement, targetElement, clientY) {
  if (!(draggedElement instanceof HTMLElement) || !(targetElement instanceof HTMLElement) || draggedElement === targetElement) {
    return false;
  }
  const parent = targetElement.parentElement;
  if (!parent || draggedElement.parentElement !== parent) {
    return false;
  }
  const targetRect = targetElement.getBoundingClientRect();
  const insertAfter = clientY > targetRect.top + targetRect.height / 2;
  const referenceNode = insertAfter ? targetElement.nextElementSibling : targetElement;
  if (referenceNode === draggedElement || draggedElement.nextElementSibling === referenceNode) {
    return true;
  }
  parent.insertBefore(draggedElement, referenceNode);
  dragPreviewElement = draggedElement;
  return true;
}

function cssEscapeValue(value) {
  return window.CSS?.escape ? CSS.escape(String(value)) : String(value).replace(/["\\]/g, "\\$&");
}

function clearDragPreviewState() {
  if (dragPreviewElement instanceof HTMLElement) {
    dragPreviewElement.classList.remove("drag-preview-active");
    dragPreviewElement.classList.remove("schedule-order-insert-before");
    dragPreviewElement.classList.remove("schedule-order-insert-after");
  }
  document.querySelectorAll(".drag-preview-active, .schedule-order-insert-before, .schedule-order-insert-after").forEach((element) => {
    element.classList.remove("drag-preview-active");
    element.classList.remove("schedule-order-insert-before");
    element.classList.remove("schedule-order-insert-after");
  });
  dragPreviewElement = null;
}

function markDragPreviewTarget(element, insertAfter = null) {
  if (!(element instanceof HTMLElement)) {
    return;
  }
  if (dragPreviewElement !== element) {
    clearDragPreviewState();
    dragPreviewElement = element;
  }
  element.classList.add("drag-preview-active");
  if (insertAfter !== null) {
    element.classList.toggle("schedule-order-insert-before", !insertAfter);
    element.classList.toggle("schedule-order-insert-after", insertAfter);
  }
}

function markScheduleTableOrderTarget(element, clientY) {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  const rect = element.getBoundingClientRect();
  const insertAfter = clientY > rect.top + rect.height / 2;
  markDragPreviewTarget(element, insertAfter);
  return insertAfter;
}

function getScheduleTableOrderInsertAfter(element, clientY) {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  if (element.classList.contains("schedule-order-insert-after")) {
    return true;
  }
  if (element.classList.contains("schedule-order-insert-before")) {
    return false;
  }
  return markScheduleTableOrderTarget(element, clientY);
}

function previewSortableSettingsItem(targetElement, clientY) {
  const draggedElement = document.querySelector(`[data-sort-item="${cssEscapeValue(dragSortItemId)}"][data-sort-category="${cssEscapeValue(dragSortCategory)}"]`);
  if (!(draggedElement instanceof HTMLElement)) {
    return false;
  }
  draggedElement.classList.add("drag-preview-active");
  return moveDragPreviewElement(draggedElement, targetElement, clientY);
}

function previewScheduleShiftOption(targetElement, clientY) {
  const draggedElement = document.querySelector(`[data-schedule-shift-option="${cssEscapeValue(dragScheduleShiftId)}"]`);
  if (!(draggedElement instanceof HTMLElement)) {
    return false;
  }
  draggedElement.classList.add("drag-preview-active");
  if (!moveDragPreviewElement(draggedElement, targetElement, clientY)) {
    return false;
  }
  syncScheduleShiftSelectorRanks();
  syncScheduleShiftSummary();
  return true;
}

function previewDepartmentMember(targetElement, clientY) {
  const draggedElement = document.querySelector(`[data-member-card="${cssEscapeValue(dragMemberId)}"]`);
  if (!(draggedElement instanceof HTMLElement)) {
    return false;
  }
  draggedElement.classList.add("drag-preview-active");
  return moveDragPreviewElement(draggedElement, targetElement, clientY);
}
;

/* ===== renderer-settings-ordering.js ===== */
function renderSettingsOrderDragColumn(isHeader = false) {
  return `<div class="settings-order-drag-col">${isHeader ? "" : '<span class="settings-order-drag-handle" draggable="true" title="拖曳排序" aria-label="拖曳排序">≡</span>'}</div>`;
}

function getOrderedIdsFromDom(selector, attributeName) {
  return Array.from(document.querySelectorAll(selector))
    .map((element) => element instanceof HTMLElement ? element.dataset[attributeName] || "" : "")
    .filter(Boolean);
}

function applyOrderedIds(list, orderedIds) {
  const byId = new Map(list.map((item) => [item.id, item]));
  const ordered = orderedIds.map((id) => byId.get(id)).filter(Boolean);
  const missing = list.filter((item) => !orderedIds.includes(item.id));
  return [...ordered, ...missing];
}

function getSortableSettingsList(category) {
  if (category === "department") return state.departments;
  if (category === "member") return state.members;
  if (["shift", "leave", "overtime"].includes(category)) return getItemList(category);
  return null;
}

function captureSortableSettingsReturnContext(category) {
  if (category === "department") {
    return captureSettingsReturnContext({
      category: "department-settings",
      view: departmentSettingsView
    });
  }
  if (category === "member") {
    return captureSettingsReturnContext({ category: "member-settings" });
  }
  return captureSettingsReturnContext({
    category: "list-settings",
    listCategory: category
  });
}

function reopenSortedSettings(_category, returnTo) {
  void reopenSettingsModalPreservingScroll(returnTo);
}

function commitSortedListFromDom(category) {
  const currentList = getSortableSettingsList(category);
  if (!currentList) {
    return false;
  }
  const orderedIds = getOrderedIdsFromDom(`[data-sort-category="${cssEscapeValue(category)}"][data-sort-item]`, "sortItem");
  if (!orderedIds.length || orderedIds.join("|") === currentList.map((item) => item.id).join("|")) {
    return false;
  }
  const returnTo = captureSortableSettingsReturnContext(category);
  const nextList = applyOrderedIds(currentList, orderedIds);
  if (category === "department") {
    state.departments = nextList;
  }
  if (category === "member") {
    state.members = nextList;
  }
  if (category === "shift") {
    state.shifts = nextList;
  }
  if (category === "leave") {
    state.leaves = nextList;
  }
  if (category === "overtime") {
    state.overtime = nextList;
  }
  renderAll();
  reopenSortedSettings(category, returnTo);
  void window.schedulerApi.reorderSettings(category, orderedIds).catch((error) => setSaveStatus(`排序儲存失敗：${error.message}`));
  return true;
}

function commitDepartmentMemberOrderFromDom() {
  const visibleIds = getOrderedIdsFromDom("[data-member-card]", "memberCard");
  if (!visibleIds.length) {
    return false;
  }
  const visibleIdSet = new Set(visibleIds);
  const visibleById = new Map(state.members.filter((member) => visibleIdSet.has(member.id)).map((member) => [member.id, member]));
  const groupedVisibleIds = new Map(state.departments.map((department) => [department.id, []]));
  document.querySelectorAll(".department-settings-row[data-drop-department]").forEach((container) => {
    if (!(container instanceof HTMLElement)) {
      return;
    }
    const departmentId = container.dataset.dropDepartment || "";
    if (!groupedVisibleIds.has(departmentId)) {
      return;
    }
    container.querySelectorAll("[data-member-card]").forEach((element) => {
      if (element instanceof HTMLElement && element.dataset.memberCard) {
        groupedVisibleIds.get(departmentId).push(element.dataset.memberCard);
      }
    });
  });
  const nextMembers = [];
  state.departments.forEach((department) => {
    const visibleMembers = (groupedVisibleIds.get(department.id) || [])
      .map((memberId) => visibleById.get(memberId))
      .filter(Boolean);
    const hiddenMembers = state.members.filter((member) => getMemberHomeDeptId(member) === department.id && !visibleIdSet.has(member.id));
    nextMembers.push(...visibleMembers, ...hiddenMembers);
  });
  const includedIds = new Set(nextMembers.map((member) => member.id));
  nextMembers.push(...state.members.filter((member) => !includedIds.has(member.id)));
  if (nextMembers.map((member) => member.id).join("|") === state.members.map((member) => member.id).join("|")) {
    return false;
  }
  const returnTo = captureSettingsReturnContext({ category: "department-settings", view: departmentSettingsView });
  state.members = nextMembers;
  renderAll();
  void reopenSettingsModalPreservingScroll(returnTo);
  void window.schedulerApi.reorderSettings("member", nextMembers.filter((member) => !member.deleted).map((member) => member.id)).catch((error) => setSaveStatus(`人員排序儲存失敗：${error.message}`));
  return true;
}
;

/* ===== renderer-settings-member.js ===== */
function buildSelectOptions(items, valueField, labelBuilder, selectedValue, includeEmpty = false, emptyLabel = "未指定") {
  const entries = [];
  if (includeEmpty) {
    entries.push(`<option value="">${escapeHtml(emptyLabel)}</option>`);
  }
  entries.push(...items.map((item) => `<option value="${escapeHtml(item[valueField])}" ${item[valueField] === selectedValue ? "selected" : ""}>${escapeHtml(labelBuilder(item))}</option>`));
  return entries.join("");
}

function renderScheduleShiftSelector(member) {
  const selectedIds = getMemberScheduleShiftIds(member);
  const visibleShifts = state.shifts.filter((shift) => !shift.deleted && !shift.hiddenFromToolbar);
  const orderedShifts = [
    ...selectedIds.map((shiftId) => visibleShifts.find((shift) => shift.id === shiftId)).filter(Boolean),
    ...visibleShifts.filter((shift) => !selectedIds.includes(shift.id))
  ];
  return `
    <div class="schedule-dept-list" id="memberScheduleShiftList" hidden>
      ${orderedShifts.map((shift, index) => {
        const checked = selectedIds.includes(shift.id);
        return `
          <label class="schedule-dept-option" draggable="true" data-schedule-shift-option="${escapeHtml(shift.id)}">
            <input type="checkbox" value="${escapeHtml(shift.id)}" ${checked ? "checked" : ""}>
            <span class="schedule-dept-rank">${checked ? index + 1 : "-"}</span>
            <span>${escapeHtml(getLocalizedName(shift))}</span>
          </label>
        `;
      }).join("")}
    </div>
  `;
}

function readMemberScheduleShiftIds() {
  return Array.from(document.querySelectorAll("#memberScheduleShiftList [data-schedule-shift-option]"))
    .filter((row) => row.querySelector("input")?.checked)
    .map((row) => row.dataset.scheduleShiftOption || "")
    .filter(Boolean);
}

function syncScheduleShiftSummary() {
  const summary = document.querySelector(".schedule-shift-summary");
  if (!summary) {
    return;
  }
  const shiftMap = new Map(state.shifts.map((shift) => [shift.id, getLocalizedName(shift)]));
  const names = readMemberScheduleShiftIds()
    .map((shiftId) => shiftMap.get(shiftId))
    .filter(Boolean);
  summary.textContent = names.length ? names.join("、") : "未指定";
}

function moveChangedScheduleShiftOptionToSelectionOrder(input) {
  if (!(input instanceof HTMLInputElement)) {
    return;
  }
  const row = input.closest("[data-schedule-shift-option]");
  const list = row?.parentElement;
  if (!(row instanceof HTMLElement) || !(list instanceof HTMLElement) || list.id !== "memberScheduleShiftList") {
    return;
  }
  const rows = Array.from(list.querySelectorAll("[data-schedule-shift-option]"))
    .filter((item) => item instanceof HTMLElement);
  if (input.checked) {
    const checkedRows = rows.filter((item) => item !== row && item.querySelector("input")?.checked);
    const lastChecked = checkedRows[checkedRows.length - 1] || null;
    if (lastChecked) {
      lastChecked.after(row);
    } else {
      list.prepend(row);
    }
    return;
  }
  const firstUnchecked = rows.find((item) => item !== row && !item.querySelector("input")?.checked) || null;
  if (firstUnchecked) {
    firstUnchecked.before(row);
  } else {
    list.append(row);
  }
}

function syncScheduleShiftSelectorRanks() {
  let rank = 1;
  document.querySelectorAll("#memberScheduleShiftList [data-schedule-shift-option]").forEach((row) => {
    const rankElement = row.querySelector(".schedule-dept-rank");
    const checked = Boolean(row.querySelector("input")?.checked);
    if (rankElement) {
      rankElement.textContent = checked ? String(rank) : "-";
    }
    if (checked) {
      rank += 1;
    }
  });
}

function getFilteredMemberSettingsMembers() {
  const normalizedName = memberSettingsFilters.name.trim().toLowerCase();
  const sourceMembers = state.members.filter((member) => !member.deleted);
  const filteredMembers = sourceMembers.filter((member) => {
    const matchesName = !normalizedName || member.name.toLowerCase().includes(normalizedName) || String(member.nameVi || "").toLowerCase().includes(normalizedName);
    const matchesDepartment = memberSettingsFilters.department === "all"
      ? true
      : memberSettingsFilters.department === "__none__"
        ? !getMemberHomeDeptId(member)
        : getMemberHomeDeptId(member) === memberSettingsFilters.department;
    const matchesRole = memberSettingsFilters.role === "all"
      ? true
      : member.roleId === memberSettingsFilters.role;
    const active = isMemberCurrentlyActive(member);
    const matchesEmployment = memberSettingsFilters.employment === "all"
      ? true
      : memberSettingsFilters.employment === "inactive"
        ? !active
        : active;
    const matchesSalaryType = memberSettingsFilters.salaryType === "all"
      ? true
      : memberSettingsFilters.salaryType === "daily"
        ? Boolean(member.payByDay)
        : !member.payByDay;
    return matchesName && matchesDepartment && matchesRole && matchesEmployment && matchesSalaryType;
  });
  return { sourceMembers, filteredMembers };
}

function renderMemberSettingsList() {
  const { sourceMembers, filteredMembers } = getFilteredMemberSettingsMembers();
  return `
      ${sourceMembers.length
        ? `
      <div class="member-table-wrap">
        <div class="member-table-scroll">
          <div class="member-table">
            <div class="member-table-row member-table-head">
              ${renderSettingsOrderDragColumn(true)}
              <div>工號</div>
              <div>姓名</div>
              <div>排班班別</div>
              <div>權限</div>
              <div>到職日<br>離職日</div>
              <div>計薪方式</div>
              <div>例假星期</div>
              <div class="member-table-actions-head">操作</div>
            </div>
            ${filteredMembers.map((member) => {
              const canEditAccount = canEditMemberAccount(member);
              return `
              <div class="member-table-row sortable-settings-item" data-sort-category="member" data-sort-item="${escapeHtml(member.id)}" data-member-settings-row="${escapeHtml(member.id)}">
                 ${renderSettingsOrderDragColumn()}
                 <div class="member-table-code">${escapeHtml(member.code)}</div>
                <div class="member-table-name">${escapeHtml(getLocalizedName(member))}</div>
                <div class="member-shift-pill-list">${renderMemberScheduleShiftPills(member)}</div>
                <div>${getRoleLabel(member.roleId)}</div>
                <div class="member-date-stack"><span>${escapeHtml(member.hireDate || "-")}</span><span>${escapeHtml(member.leaveDate || "-")}</span></div>
                <div>${getSalaryTypeLabel(member)}</div>
                <div>${getRestWeekdayLabel(member.fixedRestWeekday)}</div>
                <div class="member-table-actions">
                  ${canEditAccount ? renderActionIconButton("edit", `data-edit-member="${escapeHtml(member.id)}"`) : ""}
                  ${canEditAccount ? renderActionIconButton("delete", `data-delete-member="${escapeHtml(member.id)}"`) : ""}
                </div>
              </div>
            `;
            }).join("")}
          </div>
        </div>
      </div>
        `
        : '<div class="empty-state">目前還沒有人員</div>'
      }
      ${sourceMembers.length && !filteredMembers.length ? '<div class="empty-state">沒有符合篩選條件的人員</div>' : ""}
    `;
}

function refreshMemberSettingsList() {
  const list = document.getElementById("memberSettingsList");
  if (!list) return;

  const scroll = list.querySelector(".member-table-scroll");
  const scrollTop = scroll?.scrollTop || 0;
  const active = document.activeElement;
  const field = active?.matches?.("[data-member-settings-filter-field]")
    ? active.dataset.memberSettingsFilterField
    : "";
  const selectionStart = active?.selectionStart;
  const selectionEnd = active?.selectionEnd;

  list.innerHTML = renderMemberSettingsList();
  refreshLocalization(list);

  const nextScroll = list.querySelector(".member-table-scroll");
  if (nextScroll) nextScroll.scrollTop = scrollTop;
  if (field) {
    const next = list.querySelector(`[data-member-settings-filter-field="${field}"]`);
    next?.focus();
    if (typeof next?.setSelectionRange === "function" && Number.isInteger(selectionStart) && Number.isInteger(selectionEnd)) {
      next.setSelectionRange(selectionStart, selectionEnd);
    }
  }
}

async function openMemberSettings() {
  if (!hasGroupPermission(groupFeatureState.currentGroupId, "schedule_manage")) {
    showInfoMessage("沒有權限開啟人員設定");
    return;
  }
  modalContext = { category: "member-settings" };
  openEntityListModal({
    title: "人員設定",
    modalClass: "modal modal-wide member-settings-modal settings-list-modal",
    body: '<div class="empty-state">讀取人員資料中…</div>',
    hideFooterClose: true
  });
  try {
    await ensureManagerDirectoryLoaded();
    if (modalContext.category !== "member-settings") {
      return;
    }
    const body = `
      <div class="member-settings-filters">
        <div class="form-row">
          <label for="memberSettingsNameFilter">姓名</label>
          <input id="memberSettingsNameFilter" type="text" value="${escapeHtml(memberSettingsFilters.name)}" placeholder="輸入姓名" data-member-settings-filter-field="name">
        </div>
        <div class="form-row">
          <label for="memberSettingsDepartmentFilter">單位</label>
          <select id="memberSettingsDepartmentFilter" data-member-settings-filter-field="department">
            <option value="all" ${memberSettingsFilters.department === "all" ? "selected" : ""}>全部</option>
            ${state.departments.filter((department) => !department.deleted).map((department) => `<option value="${escapeHtml(department.id)}" ${memberSettingsFilters.department === department.id ? "selected" : ""}>${escapeHtml(getLocalizedName(department))}</option>`).join("")}
            <option value="__none__" ${memberSettingsFilters.department === "__none__" ? "selected" : ""}>未指定</option>
          </select>
        </div>
        <div class="form-row">
          <label for="memberSettingsRoleFilter">權限</label>
          <select id="memberSettingsRoleFilter" data-member-settings-filter-field="role">
            <option value="all" ${memberSettingsFilters.role === "all" ? "selected" : ""}>全部</option>
            ${getAllRoles().map((role) => `<option value="${escapeHtml(role.id)}" ${memberSettingsFilters.role === role.id ? "selected" : ""}>${escapeHtml(role.name)}</option>`).join("")}
          </select>
        </div>
        <div class="form-row">
          <label for="memberSettingsEmploymentFilter">狀態</label>
          <select id="memberSettingsEmploymentFilter" data-member-settings-filter-field="employment">
            <option value="active" ${memberSettingsFilters.employment === "active" ? "selected" : ""}>在職</option>
            <option value="inactive" ${memberSettingsFilters.employment === "inactive" ? "selected" : ""}>離職</option>
            <option value="all" ${memberSettingsFilters.employment === "all" ? "selected" : ""}>全部</option>
          </select>
        </div>
        <div class="form-row">
          <label for="memberSettingsSalaryTypeFilter">計薪方式</label>
          <select id="memberSettingsSalaryTypeFilter" data-member-settings-filter-field="salaryType">
            <option value="all" ${memberSettingsFilters.salaryType === "all" ? "selected" : ""}>全部</option>
            <option value="monthly" ${memberSettingsFilters.salaryType === "monthly" ? "selected" : ""}>月薪</option>
            <option value="daily" ${memberSettingsFilters.salaryType === "daily" ? "selected" : ""}>日薪</option>
          </select>
        </div>
      </div>
      <div class="member-settings-list" id="memberSettingsList">${renderMemberSettingsList()}</div>
    `;
    openEntityListModal({
      title: "人員設定",
      modalClass: "modal modal-wide member-settings-modal settings-list-modal",
      body,
      headerButtons: `
        <button class="ghost-btn" type="button" data-export-members="true">匯出</button>
        <button class="ghost-btn" type="button" data-import-members="true">匯入</button>
        <button class="btn-primary" type="button" data-open-add-member="true">新增</button>
      `,
      hideFooterClose: true
    });
  } catch (error) {
    if (modalContext.category === "member-settings") {
      showInfoMessage(`開啟人員設定失敗：${error.message || error}`);
    }
  }
}


async function exportMembersFromSettings() {
  try {
    await window.schedulerApi.exportMembers({
      state,
      year: state.year,
      month: state.month
    });
  } catch (error) {
    setSaveStatus(`匯出失敗：${error.message}`);
  }
}

async function importMembersFromSettings() {
  const returnTo = captureSettingsReturnContext({ category: "member-settings" });
  try {
    const result = await window.schedulerApi.importMembers();
    if (result.canceled) {
      return;
    }
    const departmentMap = new Map(state.departments.map((department) => [department.name.trim(), department.id]));
    const shiftMap = new Map(state.shifts.filter((shift) => !shift.hiddenFromToolbar).map((shift) => [shift.name.trim(), shift.id]));
    const accessRoleMap = new Map();
    getAllRoles().forEach((role) => {
      accessRoleMap.set(String(role.id || "").trim().toLowerCase(), role.id);
      accessRoleMap.set(String(role.code || "").trim().toLowerCase(), role.id);
      accessRoleMap.set(String(role.name || "").trim().toLowerCase(), role.id);
    });
    const defaultAccessRoleId = getDefaultAccessRoleId();
    let imported = 0;
    let updated = 0;
    let skipped = 0;
    let syncFailed = 0;
    let firstSyncError = "";

    for (const row of result.rows || []) {
      const code = String(row.code || "").trim();
      const name = String(row.name || "").trim();
      const departmentName = String(row.departmentName || "").trim();
      const deptId = departmentMap.get(departmentName);
      const scheduleShiftNames = String(row.scheduleShiftNames || "")
        .split(/[、,，]/)
        .map((value) => value.trim())
        .filter(Boolean);
      const hasUnknownScheduleShift = scheduleShiftNames.some((value) => !shiftMap.has(value));
      const scheduleShiftIds = scheduleShiftNames
        .map((value) => shiftMap.get(value))
        .filter((shiftIdValue, index, list) => shiftIdValue && list.indexOf(shiftIdValue) === index);
      if (!code || !name || !deptId || hasUnknownScheduleShift) {
        skipped += 1;
        continue;
      }
      if (row.hireDate && row.leaveDate && !isValidDateRange(row.hireDate, row.leaveDate)) {
        skipped += 1;
        continue;
      }
      const existing = state.members.find((member) => member.code === code) || null;
      const importedRoleKey = String(row.roleName || "").trim().toLowerCase();
      const importedRoleId = accessRoleMap.get(importedRoleKey) || "";
      if (canManagePermissions() && importedRoleKey && !importedRoleId) {
        skipped += 1;
        continue;
      }
      const roleId = canManagePermissions()
        ? (importedRoleId || existing?.roleId || defaultAccessRoleId)
        : (existing?.roleId || defaultAccessRoleId);
      if (!roleId) {
        skipped += 1;
        continue;
      }
      const payload = {
        id: existing?.id || uid("m"),
        code,
        name,
        groupId: existing?.groupId || groupFeatureState.currentGroupId,
        deptId,
        scheduleShiftIds,
        positionId: existing?.positionId || "",
        proxyMemberId: existing?.proxyMemberId || "",
        hireDate: row.hireDate || "",
        leaveDate: row.leaveDate || "",
        payByDay: Boolean(row.payByDay),
        fixedRestWeekday: normalizeRestWeekday(row.fixedRestWeekday),
        monthlyRestDays: Math.max(0, Number(row.monthlyRestDays) || 0),
        roleId
      };
      if (!existing) {
        try {
          await window.schedulerApi.syncMemberProfile(payload, "");
        } catch (error) {
          syncFailed += 1;
          if (!firstSyncError) {
            firstSyncError = `${code || "(空白工號)"}：${error.message || "同步失敗"}`;
          }
          continue;
        }
      }
      if (existing) {
        state.members = state.members.map((member) => member.id === existing.id ? payload : member);
        updated += 1;
      } else {
        state.members.push(payload);
        imported += 1;
      }
    }

    currentMember = resolveCurrentMember();
    renderAll();
    await reopenSettingsModalPreservingScroll(returnTo);
    queueSave();
    const summary = `匯入完成：新增 ${imported} 筆，更新 ${updated} 筆，略過 ${skipped} 筆，同步失敗 ${syncFailed} 筆`;
    if (syncFailed > 0) {
      showInfoMessage(`${summary}\n第一筆同步失敗：${firstSyncError}`);
      setSaveStatus(`匯入同步失敗：${firstSyncError}`);
      return;
    }
    showInfoMessage(summary);
  } catch (error) {
    setSaveStatus(`匯入失敗：${error.message}`);
  }
}

async function deleteMember(memberId) {
  const member = state.members.find((item) => item.id === memberId);
  if (!member) return;
  if (!canEditMemberAccount(member)) {
    showInfoMessage("沒有權限刪除此帳號");
    return;
  }
  const returnTo = captureSettingsReturnContext({ category: "member-settings" });
  const selfDelete = member.code === currentProfile?.employee_code;
  const confirmed = await confirmAction(selfDelete
    ? "確定要刪除自己的帳號嗎？刪除後會立即登出。"
    : "確定要刪除這位人員嗎？");
  if (!confirmed) return;
  let currentPassword = "";
  if (selfDelete) {
    currentPassword = window.prompt("請輸入目前密碼以確認刪除帳號：") || "";
    if (!currentPassword) {
      showInfoMessage("未輸入目前密碼，已取消刪除");
      return;
    }
  }
  let result;
  try {
    result = await window.schedulerApi.deleteMemberProfile(member.code, currentPassword);
    if (!result?.deleted) throw new Error("找不到這位人員，請重新整理後再試");
  } catch (error) {
    showInfoMessage(`刪除人員失敗：${error.message || error}`);
    return;
  }
  if (selfDelete) {
    await window.schedulerApi.signOut();
    window.location.reload();
    return;
  }
  state.members = state.members.filter((item) => item.id !== memberId);
  state.members = state.members.map((item) => ({
    ...item,
    proxyMemberId: item.proxyMemberId === memberId ? "" : item.proxyMemberId
  }));
  renderAll();
  await reopenSettingsModalPreservingScroll(returnTo);
  showInfoMessage(result?.softDeleted ? "人員已停用，歷史紀錄已保留" : "人員已刪除");
}

async function resetMemberPasswordFromModal(employeeCode) {
  const code = String(employeeCode || "").trim();
  if (!code) {
    return;
  }
  const member = state.members.find((item) => item.code === code);
  if (member && !canEditMemberAccount(member)) {
    showInfoMessage("只有管理員可以重設管理員密碼");
    return;
  }
  const confirmed = await confirmAction(`確定要將 ${code} 的密碼重設為 000000 嗎？`);
  if (!confirmed) {
    return;
  }
  try {
    await window.schedulerApi.resetMemberPassword(code);
    showInfoMessage(`${code} 的密碼已重設為 000000`);
  } catch (error) {
    setSaveStatus(`重設密碼失敗：${error.message}`);
  }
}
;

/* ===== renderer-groups-permissions-archive.js ===== */
/* 群組、角色權限與班表封存。
 * 權限狀態由 canonical schedulerApi 載入；本模組只負責領域狀態與介面。
 */

const COMMON_PERMISSION_LABELS = {
  settings: "設定",
  export: "匯出",
  leave_settings: "假別設定"
};

const GROUP_PERMISSION_LABELS = {
  schedule_view: "班表查看",
  schedule_manage: "班表管理",
  department_settings: "單位設定",
  attendance_review: "簽到審核",
  meal_admin: "訂餐管理"
};

const groupFeatureState = {
  bundle: { actor: {}, groups: [], roles: [] },
  archiveRanges: [],
  currentGroupId: "",
  catalog: { departments: [], members: [], shifts: [], schedule: {} },
  initialized: false,
  dragGroupId: "",
  dragRoleId: "",
  dragRoleStartOrder: []
};

async function loadGroupAccessData(payload = {}) {
  groupFeatureState.bundle = payload.accessBundle && typeof payload.accessBundle === "object"
    ? payload.accessBundle
    : await window.schedulerApi.getGroupAccessBundle();
  groupFeatureState.archiveRanges = Array.isArray(payload.archiveRanges)
    ? payload.archiveRanges
    : await window.schedulerApi.getScheduleArchiveRanges();
  return { bundle: groupFeatureState.bundle, archiveRanges: groupFeatureState.archiveRanges };
}


function getAccessActor() { return groupFeatureState.bundle?.actor || {}; }
function getCommonPermissions() { return Array.isArray(getAccessActor().commonPermissions) ? getAccessActor().commonPermissions : []; }
function hasCommonPermission(permission) { return getCommonPermissions().includes(permission); }
function getActorGroupPermissions(groupId) {
  const map = getAccessActor().groupPermissions;
  return map && typeof map === "object" && Array.isArray(map[groupId]) ? map[groupId] : [];
}
function hasGroupPermission(groupId, permission) { return Boolean(groupId && getActorGroupPermissions(groupId).includes(permission)); }
function hasAnyGroupPermission(permission) {
  const map = getAccessActor().groupPermissions;
  return Boolean(map && typeof map === "object" && Object.values(map).some((permissions) => Array.isArray(permissions) && permissions.includes(permission)));
}
function getAllGroups() { return Array.isArray(groupFeatureState.bundle?.groups) ? groupFeatureState.bundle.groups : []; }
function getSelectableGroups() { return getAllGroups().filter((group) => group.status === "active" && hasGroupPermission(group.id, "schedule_view")); }
function getCurrentGroup() { return getAllGroups().find((group) => group.id === groupFeatureState.currentGroupId) || null; }
function getSchedulePublishedUntil(groupId = groupFeatureState.currentGroupId) {
  return getAllGroups().find((group) => group.id === groupId)?.publishedUntil || "";
}
function isScheduleDatePublished(dateString, groupId = groupFeatureState.currentGroupId) {
  const until = getSchedulePublishedUntil(groupId);
  return hasGroupPermission(groupId, "schedule_manage") || !until || Boolean(dateString && dateString <= until);
}
function getActorGroup() { return getAllGroups().find((group) => group.id === getAccessActor().groupId) || null; }
function getAllRoles() { return Array.isArray(groupFeatureState.bundle?.roles) ? groupFeatureState.bundle.roles : []; }
function getRoleById(roleId) { return getAllRoles().find((role) => role.id === roleId) || null; }
function getRoleGroupPermissions(role, groupId) {
  const rows = Array.isArray(role?.groupPermissions) ? role.groupPermissions : [];
  return rows.find((row) => row.groupId === groupId)?.permissions || [];
}
function getDefaultAccessRoleId() {
  const currentGroupId = groupFeatureState.currentGroupId;
  return getAllRoles().find((role) => {
    const common = Array.isArray(role.commonPermissions) ? role.commonPermissions : [];
    const groupPermissions = getRoleGroupPermissions(role, currentGroupId);
    return common.length === 0 && groupPermissions.length === 1 && groupPermissions[0] === "schedule_view";
  })?.id || getAllRoles()[0]?.id || "";
}

function chooseCurrentGroupId() {
  const selectable = getSelectableGroups();
  if (!selectable.length) return "";
  const stored = localStorage.getItem("fyh.schedule.groupId") || "";
  if (selectable.some((group) => group.id === stored)) return stored;
  const actorGroupId = getAccessActor().groupId || "";
  if (selectable.some((group) => group.id === actorGroupId)) return actorGroupId;
  return selectable[0].id;
}

function appendDeletedLabel(value, deleted) {
  const text = String(value || "");
  if (!deleted || text.endsWith("（已刪除）")) return text;
  return `${text}（已刪除）`;
}

function enrichNormalizedState(normalized) {
  normalized.departments = (normalized.departments || []).map((department) => ({
    ...department,
    name: appendDeletedLabel(department.name, department.deleted)
  }));
  normalized.members = (normalized.members || []).map((member) => ({
    ...member,
    name: appendDeletedLabel(member.name, member.deleted)
  }));
  normalized.shifts = (normalized.shifts || []).map((shift) => ({
    ...shift,
    name: appendDeletedLabel(shift.name, shift.deleted),
    hiddenFromToolbar: Boolean(shift.deleted || shift.hiddenFromToolbar)
  }));
  normalized.leaves = (normalized.leaves || []).map((leave) => ({
    ...leave,
    name: appendDeletedLabel(leave.name, leave.deleted),
    hiddenFromToolbar: Boolean(leave.deleted || leave.hiddenFromToolbar)
  }));
  normalized.overtime = (normalized.overtime || []).map((overtime) => ({
    ...overtime,
    name: appendDeletedLabel(overtime.name, overtime.deleted),
    hiddenFromToolbar: Boolean(overtime.deleted || overtime.hiddenFromToolbar)
  }));
  normalized.groups = getAllGroups();
  normalized.accessRoles = getAllRoles();
  normalized.access = getAccessActor();
  return normalized;
}

function scheduleKeyMemberId(key) {
  if (typeof parseScheduleKeyParts === "function") return parseScheduleKeyParts(key)?.memberId || "";
  const parts = String(key || "").split("_");
  if (parts.length < 4) return "";
  parts.splice(-3);
  return parts.join("_");
}

function snapshotCanonicalState(normalized) {
  groupFeatureState.catalog.departments = deepClone(normalized.departments || []);
  groupFeatureState.catalog.members = deepClone(normalized.members || []);
  groupFeatureState.catalog.shifts = deepClone(normalized.shifts || []);
  groupFeatureState.catalog.schedule = deepClone(normalized.schedule || {});
}

function currentGroupMemberIds() {
  return new Set(groupFeatureState.catalog.members.filter((member) => member.groupId === groupFeatureState.currentGroupId).map((member) => member.id));
}

function syncCurrentScopeIntoCatalog() {
  const groupId = groupFeatureState.currentGroupId;
  if (!groupId || !state || typeof state !== "object") return;
  groupFeatureState.catalog.departments = [
    ...groupFeatureState.catalog.departments.filter((item) => item.groupId !== groupId),
    ...(state.departments || []).map((item) => ({ ...deepClone(item), groupId }))
  ];
  groupFeatureState.catalog.members = [
    ...groupFeatureState.catalog.members.filter((item) => item.groupId !== groupId),
    ...(state.members || []).map((item) => ({ ...deepClone(item), groupId: item.groupId || groupId }))
  ];
  groupFeatureState.catalog.shifts = [
    ...groupFeatureState.catalog.shifts.filter((item) => item.groupId !== groupId),
    ...(state.shifts || []).map((item) => ({ ...deepClone(item), groupId: item.groupId || groupId }))
  ];
  const memberIds = currentGroupMemberIds();
  const nextSchedule = {};
  Object.entries(groupFeatureState.catalog.schedule || {}).forEach(([key, slot]) => {
    if (!memberIds.has(scheduleKeyMemberId(key))) nextSchedule[key] = slot;
  });
  Object.entries(state.schedule || {}).forEach(([key, slot]) => { nextSchedule[key] = deepClone(slot); });
  groupFeatureState.catalog.schedule = nextSchedule;
}

function applyCurrentGroupScope(targetState = state) {
  const groupId = groupFeatureState.currentGroupId;
  const departments = groupFeatureState.catalog.departments.filter((item) => item.groupId === groupId);
  const members = groupFeatureState.catalog.members.filter((item) => item.groupId === groupId);
  const shifts = groupFeatureState.catalog.shifts.filter((item) => item.groupId === groupId);
  const memberIds = new Set(members.map((member) => member.id));
  const schedule = {};
  Object.entries(groupFeatureState.catalog.schedule || {}).forEach(([key, slot]) => {
    if (!memberIds.has(scheduleKeyMemberId(key))) return;
    const match = String(key).match(/_(\d{4})_(\d{1,2})_(\d{1,2})$/);
    const date = match ? toDateString(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : "";
    if (isScheduleDatePublished(date, groupId)) schedule[key] = deepClone(slot);
  });
  targetState.departments = deepClone(departments);
  targetState.members = deepClone(members);
  targetState.shifts = deepClone(shifts);
  targetState.schedule = schedule;
  targetState.groups = getAllGroups();
  targetState.accessRoles = getAllRoles();
  targetState.access = getAccessActor();
  targetState.currentGroupId = groupId;
  if (!targetState.departments.some((department) => department.id === targetState.deptFilter)) targetState.deptFilter = "all";
  if (!targetState.departments.some((department) => department.id === targetState.tableDeptScopeFilter)) targetState.tableDeptScopeFilter = "all";
  return targetState;
}

function resetGroupInteractionState() {
  scheduleEditEnabled = false;
  state.selected = { type: null, id: null };
  state.deptFilter = "all";
  state.tableDeptScopeFilter = "all";
  scheduleUndoStack = [];
  scheduleRedoStack = [];
  scheduleClipboard = null;
  autoSchedulePreview = null;
  clearScheduleRangeSelection?.();
  syncScheduleHistoryButtons?.();
}

async function switchScheduleGroup(groupId) {
  if (!hasGroupPermission(groupId, "schedule_view")) return;
  const group = getAllGroups().find((item) => item.id === groupId && item.status === "active");
  if (!group) return;
  syncCurrentScopeIntoCatalog();
  groupFeatureState.currentGroupId = groupId;
  localStorage.setItem("fyh.schedule.groupId", groupId);
  applyCurrentGroupScope(state);
  resetGroupInteractionState();
  currentMember = resolveCurrentMember();
  renderAll();
}

async function reloadGroupApplicationState() {
  const previousGroupId = groupFeatureState.currentGroupId;
  const payload = await window.schedulerApi.loadState();
  await loadGroupAccessData(payload);
  state = initializeGroupPermissionState(payload);
  if (previousGroupId && getSelectableGroups().some((group) => group.id === previousGroupId)) {
    groupFeatureState.currentGroupId = previousGroupId;
    applyCurrentGroupScope(state);
  }
  currentMember = resolveCurrentMember();
  scheduleApplicationLoaded = true;
  managerDirectoryLoaded = false;
  managerDirectoryLoading = null;
  renderAll();
}

function isArchivedDate(dateString, groupId = groupFeatureState.currentGroupId) {
  return (groupFeatureState.archiveRanges || []).some((range) => range.groupId === groupId && dateString >= range.startDate && dateString <= range.endDate);
}

function isDeletedScheduleMember(memberId) {
  return Boolean((state.members || []).find((member) => member.id === memberId)?.deleted);
}

function markArchivedScheduleCells() {
  document.querySelectorAll("#mainTable .cell[data-date]").forEach((cell) => {
    const archived = isArchivedDate(cell.dataset.date || "");
    cell.classList.toggle("archived-schedule-cell", archived);
    if (archived) {
      cell.dataset.readonly = "true";
      cell.title = "此期間班表已封存";
    }
  });
  const dates = typeof getVisibleDates === "function" ? getVisibleDates() : [];
  const archivedVisible = dates.some((date) => isArchivedDate(date));
  const banner = document.getElementById("scheduleArchiveBanner");
  if (!banner) return;
  banner.hidden = !archivedVisible;
  banner.textContent = archivedVisible
    ? "顯示範圍包含已封存班表；封存日期不可變動。"
    : "";
}

function renderGroupSelector() {
  const selector = document.getElementById("scheduleGroupSelect");
  if (!selector) return;
  const options = getSelectableGroups();
  selector.innerHTML = options.map((group) => `<option value="${escapeHtml(group.id)}" ${group.id === groupFeatureState.currentGroupId ? "selected" : ""}>${escapeHtml(group.name)}</option>`).join("");
  selector.hidden = options.length === 0;
  selector.disabled = options.length <= 1;
  refreshLocalization(selector);
}

function getFunctionMenuSections() {
  const groupId = groupFeatureState.currentGroupId;
  const sections = [];
  if (hasCommonPermission("settings")) {
    sections.push({
      id: "settings",
      label: "設定",
      items: [
        { id: "permissionSettingsMenuButton", label: "權限設定", groupAction: "permission-settings" },
        { id: "groupSettingsMenuButton", label: "群組設定", groupAction: "group-settings" },
        { id: "weekStartSettingsButton", label: "週期設定", action: "week-start-settings" },
        { id: "scheduleArchiveMenuButton", label: "班表封存", groupAction: "schedule-archive" }
      ]
    });
  }
  if (hasGroupPermission(groupId, "schedule_manage")) {
    sections.push({
      id: "schedule",
      label: "排班",
      items: [
        { id: "schedulePublicationMenuButton", label: "公開日期", groupAction: "schedule-publication" },
        { id: "scheduleConditionsMenuButton", label: "排班條件", groupAction: "schedule-conditions" },
        { id: "autoSchedulePreviewButton", label: "自動排班預覽", action: "auto-schedule-preview" },
        { id: "autoFillSchedulePreviewButton", label: "自動補班預覽", action: "auto-fill-schedule-preview" }
      ]
    });
  }
  if (hasCommonPermission("export")) {
    sections.push({
      id: "export",
      label: "匯出",
      items: [
        { id: "schedulePrintMenuButton", label: "列印班表", action: "print-schedule" },
        { id: "scheduleExcelExportMenuButton", label: "匯出班表", action: "export-schedule" },
        { id: "exportScheduleButton", label: "匯出上班日", action: "export-workday" },
        { id: "exportSapButton", label: "匯出休例假", action: "export-sap" },
        { id: "exportLeaveButton", label: "匯出請假", action: "export-leave" },
        { id: "workdayStatisticsButton", label: "統計上班日", action: "statistics-workday" },
        { id: "headcountStatisticsButton", label: "統計人數", action: "statistics-headcount" }
      ]
    });
  }
  return sections;
}

function hasFunctionMenuAccess() {
  return getFunctionMenuSections().length > 0;
}

function renderFunctionMenu() {
  const menu = document.getElementById("coreActionsMenu");
  if (!menu) return;
  menu.innerHTML = getFunctionMenuSections().map((section) => `
    <div class="core-actions-menu-category" role="none" data-function-menu-section="${section.id}">
      <div class="core-actions-menu-trigger" tabindex="0" role="menuitem" aria-haspopup="menu" aria-expanded="false">
        <span>${section.label}</span><span class="core-actions-menu-arrow" aria-hidden="true">‹</span>
      </div>
      <div class="core-actions-submenu" role="menu" aria-label="${section.label}">
        ${section.items.map((item) => `<button class="ghost-btn ops-btn${item.groupAction ? " group-feature-action" : ""}" id="${item.id}" type="button"${item.groupAction ? ` data-group-feature-action="${item.groupAction}"` : ` data-function-menu-action="${item.action}"`}>${item.label}</button>`).join("")}
      </div>
    </div>
  `).join("");
  refreshLocalization(menu);
}

function renderToolbarPermissionControls() {
  const groupId = groupFeatureState.currentGroupId;
  const visibility = {
    shiftSettingsButton: hasGroupPermission(groupId, "schedule_manage"),
    restComplianceButton: hasGroupPermission(groupId, "schedule_manage"),
    deptSettingsButton: hasGroupPermission(groupId, "department_settings"),
    leaveSettingsButton: hasCommonPermission("leave_settings"),
    overtimeSettingsButton: false
  };
  Object.entries(visibility).forEach(([id, visible]) => {
    const element = document.getElementById(id);
    if (!element) return;
    element.hidden = !visible;
    element.disabled = !visible;
  });
}

function syncPermissionUi() {
  renderGroupSelector();
  markArchivedScheduleCells();
  renderFunctionMenu();
  renderToolbarPermissionControls();
}

function groupUnitNames(group) { return Array.isArray(group?.unitNames) && group.unitNames.length ? group.unitNames.join("、") : "-"; }
function renderGroupUnitTags(group) {
  const unitNames = Array.isArray(group?.unitNames) ? group.unitNames.filter(Boolean) : [];
  if (!unitNames.length) return '<span class="group-unit-empty">-</span>';
  return `<div class="group-unit-tags">${unitNames.map((name) => `<span class="group-unit-tag">${escapeHtml(name)}</span>`).join("")}</div>`;
}
function actionIcon(name) {
  const paths = name === "edit"
    ? '<path d="M4 20h4l10-10a2 2 0 0 0-4-4L4 16v4z"></path><path d="M13.5 6.5l4 4"></path>'
    : '<path d="M4 7h16"></path><path d="M9 7V4h6v3"></path><path d="M7 7l1 13h8l1-13"></path>';
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
}

function renderGroupSettingsRows() {
  return getAllGroups().map((group) => `
    <tr class="group-settings-row" draggable="true" data-group-row="${escapeHtml(group.id)}">
      <td class="group-drag-col"><span class="group-drag-handle" title="拖曳排序">≡</span></td>
      <td class="group-code-col">${escapeHtml(group.code || "")}</td><td class="group-name-col">${escapeHtml(group.name || "")}</td>
      <td class="group-units-cell" title="${escapeHtml(groupUnitNames(group))}">${renderGroupUnitTags(group)}</td>
      <td class="group-meal-col"><input type="checkbox" ${group.mealEnabled ? "checked" : ""} data-group-meal-enabled="${escapeHtml(group.id)}" aria-label="可否訂餐"></td>
      <td class="group-status-col"><span class="group-status ${group.status === "active" ? "is-active" : "is-inactive"}">${group.status === "active" ? "啟用" : "停用"}</span></td>
      <td class="group-actions-col"><div class="group-actions-cell"><button class="settings-icon-btn" type="button" data-edit-schedule-group="${escapeHtml(group.id)}" aria-label="編輯" title="編輯">${actionIcon("edit")}</button><button class="ghost-btn compact-btn" type="button" data-toggle-schedule-group="${escapeHtml(group.id)}">${group.status === "active" ? "停用" : "啟用"}</button><button class="settings-icon-btn settings-icon-btn-danger" type="button" data-delete-schedule-group="${escapeHtml(group.id)}" aria-label="刪除" title="刪除">${actionIcon("delete")}</button></div></td>
    </tr>`).join("");
}

function openSchedulePublicationModal() {
  const groupId = groupFeatureState.currentGroupId;
  if (!requireCurrentGroupUiPermission("schedule_manage", "公開日期")) return;
  modalContext = { category: "schedule-publication", targetId: groupId };
  openEntityListModal({
    title: "公開日期",
    modalClass: "modal modal-form-compact",
    body: `<div class="form-grid"><div class="form-row"><label for="schedulePublicationDate">公開截止日期</label><input id="schedulePublicationDate" type="date" required value="${escapeHtml(getSchedulePublishedUntil(groupId))}" lang="zh-TW"></div><p>沒有「班表管理」權限的人，只能查看公開截止日期及之前的班表。</p></div>`,
    headerButtons: '<button class="btn-primary" type="button" data-save-schedule-publication>儲存</button>',
    hideFooterClose: true
  });
}
async function saveSchedulePublicationFromModal() {
  const groupId = modalContext.targetId;
  if (!hasGroupPermission(groupId, "schedule_manage") || groupId !== groupFeatureState.currentGroupId) {
    showInfoMessage("沒有班表管理權限");
    return;
  }
  const date = document.getElementById("schedulePublicationDate")?.value || "";
  if (!toDateObject(date)) { reportValidationError("請選擇公開截止日期"); return; }
  await window.schedulerApi.saveSchedulePublication(groupId, date);
  closeModal();
  await reloadGroupApplicationState();
}

function openGroupSettings() {
  if (!hasCommonPermission("settings")) return;
  modalContext = { category: "group-settings" };
  openEntityListModal({
    title: "群組設定",
    modalClass: "modal modal-wide group-settings-modal settings-list-modal",
    body: `<div class="records-table-wrap"><table class="records-table group-settings-table"><thead><tr><th class="group-drag-col"></th><th class="group-code-col">群組代碼</th><th class="group-name-col">群組名稱</th><th class="group-units-col">單位</th><th class="group-meal-col">可否訂餐</th><th class="group-status-col">狀態</th><th class="group-actions-col">操作</th></tr></thead><tbody id="groupSettingsRows">${renderGroupSettingsRows()}</tbody></table></div>`,
    headerButtons: '<button class="btn-primary" type="button" data-add-schedule-group="true">新增</button>',
    hideFooterClose: true
  });
}

function openGroupForm(groupId = "") {
  const group = getAllGroups().find((item) => item.id === groupId) || { id: "", code: "", name: "", nameVi: "", mealEnabled: false, status: "active", sortOrder: getAllGroups().length };
  modalContext = { category: "group-form", targetId: group.id || "" };
  openEntityListModal({
    title: group.id ? "修改群組" : "新增群組",
    modalClass: "modal modal-form-compact",
    body: `<div class="form-grid two-col"><div class="form-row"><label for="groupCode">群組代碼</label><input id="groupCode" type="text" maxlength="30" value="${escapeHtml(group.code)}"></div><div class="form-row"><label for="groupName">群組名稱</label><input id="groupName" type="text" maxlength="30" value="${escapeHtml(group.name)}"></div><div class="form-row"><label for="groupNameVi">越文名稱</label><input id="groupNameVi" type="text" maxlength="60" value="${escapeHtml(group.nameVi || "")}" placeholder="可留空；越文模式會顯示中文"></div><div class="form-row"><label class="checkbox-row"><input id="groupMealEnabled" type="checkbox" ${group.mealEnabled ? "checked" : ""}>可否訂餐</label></div><div class="form-row"><label for="groupStatus">狀態</label><select id="groupStatus"><option value="active" ${group.status === "active" ? "selected" : ""}>啟用</option><option value="inactive" ${group.status === "inactive" ? "selected" : ""}>停用</option></select></div></div>`,
    headerButtons: `<button class="btn-primary" type="button" data-save-schedule-group="true">${group.id ? "儲存修改" : "新增"}</button>`,
    hideFooterClose: true
  });
}

async function saveScheduleGroupFromForm() {
  const code = document.getElementById("groupCode")?.value.trim() || "";
  const name = document.getElementById("groupName")?.value.trim() || "";
  const nameVi = document.getElementById("groupNameVi")?.value.trim() || "";
  if (!code || !name) { reportValidationError("請填寫群組代碼與群組名稱"); return; }
  const existing = getAllGroups().find((item) => item.id === modalContext.targetId) || null;
  await window.schedulerApi.saveScheduleGroup({ id: existing?.id || "", code, name, nameVi, mealEnabled: Boolean(document.getElementById("groupMealEnabled")?.checked), status: document.getElementById("groupStatus")?.value || "active", sortOrder: existing?.sortOrder ?? getAllGroups().length });
  await reloadGroupApplicationState();
  openGroupSettings();
}

async function setScheduleGroupMealEnabled(groupId, enabled) {
  if (!hasCommonPermission("settings")) return;
  const group = getAllGroups().find((item) => item.id === groupId);
  if (!group || Boolean(group.mealEnabled) === enabled) return;
  await window.schedulerApi.saveScheduleGroup({ id: group.id, code: group.code, name: group.name, mealEnabled: enabled, status: group.status, sortOrder: group.sortOrder });
  await reloadGroupApplicationState();
  if (modalContext.category === "group-settings") openGroupSettings();
}

async function toggleScheduleGroup(groupId) {
  const group = getAllGroups().find((item) => item.id === groupId);
  if (!group) return;
  await window.schedulerApi.saveScheduleGroup({ id: group.id, code: group.code, name: group.name, mealEnabled: group.mealEnabled, status: group.status === "active" ? "inactive" : "active", sortOrder: group.sortOrder });
  await reloadGroupApplicationState();
  openGroupSettings();
}

async function deleteScheduleGroup(groupId) {
  const group = getAllGroups().find((item) => item.id === groupId);
  if (!group) return;
  const counts = await window.schedulerApi.previewScheduleImpact(group.id);
  const typed = window.prompt(`刪除「${group.name}」將刪除未封存班表 ${counts.unarchivedSchedules} 筆、單位 ${counts.departments} 個、班別 ${counts.shifts} 個，並解除 ${counts.members} 人的群組歸屬。保留 ${counts.archives} 筆封存。\n\n請輸入「${group.name}」確認刪除：`) || "";
  if (typed !== group.name) return;
  await window.schedulerApi.deleteScheduleGroup(group.id, typed, counts);
  localStorage.removeItem("fyh.schedule.groupId");
  await reloadGroupApplicationState();
  openGroupSettings();
}

async function saveGroupOrder() {
  const ids = Array.from(document.querySelectorAll("#groupSettingsRows [data-group-row]")).map((row) => row.dataset.groupRow || "").filter(Boolean);
  await window.schedulerApi.reorderScheduleGroups(ids);
  await loadGroupAccessData();
}

function getPermissionRoleOrderFromDom() {
  return Array.from(document.querySelectorAll("#permissionSettingsRows [data-permission-role-id]"))
    .map((row) => row.dataset.permissionRoleId || "")
    .filter(Boolean);
}

function previewPermissionRoleOrder(targetRow, clientY) {
  const dragging = document.querySelector(`[data-permission-role-id="${groupFeatureState.dragRoleId}"]`);
  if (!dragging || dragging === targetRow) return;
  const rect = targetRow.getBoundingClientRect();
  targetRow.parentElement?.insertBefore(dragging, clientY < rect.top + rect.height / 2 ? targetRow : targetRow.nextSibling);
}


let groupFeatureDragAutoScrollController = null;
let groupFeatureDragScrollContainer = null;

function previewScheduleGroupOrder(targetRow, clientY) {
  const dragging = document.querySelector(`[data-group-row="${groupFeatureState.dragGroupId}"]`);
  if (!dragging || dragging === targetRow) return;
  const rect = targetRow.getBoundingClientRect();
  targetRow.parentElement?.insertBefore(dragging, clientY < rect.top + rect.height / 2 ? targetRow : targetRow.nextSibling);
}

function isGroupFeatureSortDragging() {
  return Boolean(groupFeatureState.dragRoleId || groupFeatureState.dragGroupId);
}

function refreshGroupFeatureDragPreviewAtPointer(pointer) {
  if (!pointer || typeof document.elementFromPoint !== "function") return;
  const target = document.elementFromPoint(pointer.x, pointer.y);
  if (!(target instanceof Element)) return;
  if (groupFeatureState.dragRoleId) {
    const roleRow = target.closest("[data-permission-role-id]");
    if (roleRow) previewPermissionRoleOrder(roleRow, pointer.y);
    return;
  }
  if (groupFeatureState.dragGroupId) {
    const groupRow = target.closest("[data-group-row]");
    if (groupRow) previewScheduleGroupOrder(groupRow, pointer.y);
  }
}

function applyGroupFeatureDragAutoScroll({ deltaY, pointer }) {
  const changed = scrollVerticalDragTarget(groupFeatureDragScrollContainer, deltaY);
  if (changed) refreshGroupFeatureDragPreviewAtPointer(pointer);
  return changed;
}

function getGroupFeatureDragAutoScrollController() {
  if (!groupFeatureDragAutoScrollController) {
    groupFeatureDragAutoScrollController = createFixedEdgeAutoScrollController({
      isActive: isGroupFeatureSortDragging,
      getBounds: () => getVerticalDragScrollBounds(groupFeatureDragScrollContainer),
      onStep: applyGroupFeatureDragAutoScroll,
      horizontal: false,
      vertical: true,
      edgeSize: 56,
      speedY: 18
    });
  }
  return groupFeatureDragAutoScrollController;
}

function updateGroupFeatureDragAutoScroll(event) {
  if (!isGroupFeatureSortDragging()) return;
  groupFeatureDragScrollContainer = findNearestVerticalDragScrollContainer(event.target);
  getGroupFeatureDragAutoScrollController().updatePointer(event.clientX, event.clientY);
}

function stopGroupFeatureDragAutoScroll() {
  groupFeatureDragAutoScrollController?.stop();
  groupFeatureDragScrollContainer = null;
}

async function savePermissionRoleOrder() {
  const orderedIds = getPermissionRoleOrderFromDom();
  if (!orderedIds.length || orderedIds.join("|") === groupFeatureState.dragRoleStartOrder.join("|")) return;
  const roleMap = new Map(getAllRoles().map((role) => [role.id, role]));
  groupFeatureState.bundle.roles = orderedIds.map((id, index) => ({ ...roleMap.get(id), sortOrder: index })).filter((role) => role.id);
  if (state && typeof state === "object") state.accessRoles = getAllRoles();
  setSaveStatus("角色排序儲存中...", true);
  try {
    await window.schedulerApi.reorderAccessRoles(orderedIds);
    await loadGroupAccessData();
    if (state && typeof state === "object") state.accessRoles = getAllRoles();
    setSaveStatus("角色排序已儲存");
  } catch (error) {
    setSaveStatus(`角色排序儲存失敗：${error.message || error}`);
    await reloadGroupApplicationState();
    openPermissionSettings();
  }
}

function permissionTagList(labels) {
  if (!labels.length) return '<span class="group-unit-empty">-</span>';
  return `<div class="permission-summary-tags">${labels.map((label) => `<span class="group-unit-tag permission-summary-tag">${escapeHtml(label)}</span>`).join("")}</div>`;
}
function renderCommonPermissionSummary(role) {
  return permissionTagList((role.commonPermissions || []).map((permission) => COMMON_PERMISSION_LABELS[permission]).filter(Boolean));
}
function renderGroupPermissionSummary(role) {
  const rows = getAllGroups().map((group) => {
    const labels = getRoleGroupPermissions(role, group.id).map((permission) => GROUP_PERMISSION_LABELS[permission]).filter(Boolean);
    if (!labels.length) return "";
    return `<div class="permission-group-summary-row"><strong>${escapeHtml(getLocalizedName(group))}</strong>${permissionTagList(labels)}</div>`;
  }).filter(Boolean);
  return rows.join("") || '<span class="group-unit-empty">-</span>';
}

function openPermissionSettings() {
  if (!hasCommonPermission("settings")) return;
  modalContext = { category: "permission-settings" };
  openEntityListModal({
    title: "權限設定",
    modalClass: "modal modal-wide permission-settings-modal settings-list-modal",
    body: `<div class="records-table-wrap"><table class="records-table permission-settings-table"><thead><tr><th class="permission-role-drag-col"></th><th class="permission-role-col">角色名稱</th><th>共用權限</th><th class="permission-items-col">群組權限</th><th class="permission-actions-col">操作</th></tr></thead><tbody id="permissionSettingsRows">${getAllRoles().map((role) => `<tr data-permission-role-id="${escapeHtml(role.id)}"><td class="permission-role-drag-col"><span class="settings-order-drag-handle" draggable="true" data-permission-role-drag-handle="${escapeHtml(role.id)}" title="拖曳排序" aria-label="拖曳排序">≡</span></td><td class="permission-role-col">${escapeHtml(getLocalizedName(role))}</td><td>${renderCommonPermissionSummary(role)}</td><td class="permission-summary-cell permission-items-col">${renderGroupPermissionSummary(role)}</td><td class="permission-actions-col"><button class="settings-icon-btn" type="button" data-edit-access-role="${escapeHtml(role.id)}" aria-label="編輯" title="編輯">${actionIcon("edit")}</button><button class="settings-icon-btn settings-icon-btn-danger" type="button" data-delete-access-role="${escapeHtml(role.id)}" aria-label="刪除" title="刪除">${actionIcon("delete")}</button></td></tr>`).join("")}</tbody></table></div>`,
    headerButtons: '<button class="btn-primary" type="button" data-add-access-role="true">新增</button>',
    hideFooterClose: true
  });
}

function accessPermissionCheckbox(attributeText, permission, label, checked) {
  return `<label class="permission-check"><input type="checkbox" ${attributeText}="${permission}" ${checked ? "checked" : ""}>${escapeHtml(label)}</label>`;
}

function openAccessRoleForm(roleId = "") {
  const role = getAllRoles().find((item) => item.id === roleId) || { id: "", code: "", name: "", nameVi: "", commonPermissions: [], groupPermissions: [] };
  const common = new Set(role.commonPermissions || []);
  modalContext = { category: "access-role-form", targetId: role.id || "" };
  openEntityListModal({
    title: role.id ? "修改角色" : "新增角色",
    modalClass: "modal modal-wide access-role-form-modal",
    body: `<div class="form-row"><label for="accessRoleName">角色名稱</label><input id="accessRoleName" type="text" maxlength="30" value="${escapeHtml(role.name)}"></div><div class="form-row"><label for="accessRoleNameVi">越文名稱</label><input id="accessRoleNameVi" type="text" maxlength="60" value="${escapeHtml(role.nameVi || "")}" placeholder="可留空"></div><fieldset class="role-permission-fieldset"><legend>共用權限</legend><div class="role-permission-grid">${Object.entries(COMMON_PERMISSION_LABELS).map(([permission,label]) => accessPermissionCheckbox("data-role-common-permission", permission, label, common.has(permission))).join("")}</div></fieldset><fieldset class="role-group-fieldset"><legend>群組權限</legend><div class="records-table-wrap"><table class="records-table role-group-permission-table"><thead><tr><th>群組</th>${Object.values(GROUP_PERMISSION_LABELS).map((label) => `<th>${escapeHtml(label)}</th>`).join("")}</tr></thead><tbody>${getAllGroups().map((group) => { const selected = new Set(getRoleGroupPermissions(role, group.id)); return `<tr data-role-group-row="${escapeHtml(group.id)}"><td>${escapeHtml(getLocalizedName(group))}</td>${Object.entries(GROUP_PERMISSION_LABELS).map(([permission,label]) => `<td>${accessPermissionCheckbox(`data-role-group-permission="${group.id}" data-role-group-permission-name`, permission, label, selected.has(permission))}</td>`).join("")}</tr>`; }).join("")}</tbody></table></div></fieldset>`,
    headerButtons: `<button class="btn-primary" type="button" data-save-access-role="true">${role.id ? "儲存修改" : "新增"}</button>`,
    hideFooterClose: true
  });
}

async function saveAccessRoleFromForm() {
  const name = document.getElementById("accessRoleName")?.value.trim() || "";
  const nameVi = document.getElementById("accessRoleNameVi")?.value.trim() || "";
  if (!name) { reportValidationError("請填寫角色名稱"); return; }
  const existing = getAllRoles().find((role) => role.id === modalContext.targetId) || null;
  const commonPermissions = Array.from(document.querySelectorAll("[data-role-common-permission]:checked")).map((input) => input.dataset.roleCommonPermission || "").filter(Boolean);
  const groupPermissions = getAllGroups().map((group) => ({
    groupId: group.id,
    permissions: Array.from(document.querySelectorAll(`[data-role-group-permission="${group.id}"]:checked`)).map((input) => input.dataset.roleGroupPermissionName || "").filter(Boolean)
  })).filter((row) => row.permissions.length);
  await window.schedulerApi.saveAccessRole({ id: existing?.id || "", code: existing?.code || "", name, nameVi, commonPermissions, groupPermissions, sortOrder: existing?.sortOrder ?? getAllRoles().length });
  await reloadGroupApplicationState();
  openPermissionSettings();
}

async function deleteAccessRole(roleId) {
  const role = getAllRoles().find((item) => item.id === roleId);
  if (!role) return;
  if (!await confirmAction(`確定要刪除角色「${role.name}」嗎？`)) return;
  await window.schedulerApi.deleteAccessRole(roleId);
  await reloadGroupApplicationState();
  openPermissionSettings();
}

async function loadArchiveList(groupId = null) { return await window.schedulerApi.getScheduleArchives(groupId); }

async function openScheduleArchive() {
  if (!hasCommonPermission("settings") || !hasGroupPermission(groupFeatureState.currentGroupId, "schedule_view")) return;
  const archives = await loadArchiveList(null);
  const currentGroup = getCurrentGroup();
  const visibleDates = typeof getVisibleDates === "function" ? getVisibleDates() : [];
  const startDate = visibleDates[0] || getTodayDateString();
  const endDate = visibleDates[visibleDates.length - 1] || getTodayDateString();
  modalContext = { category: "schedule-archive" };
  openEntityListModal({
    title: "班表封存",
    modalClass: "modal modal-wide schedule-archive-modal settings-list-modal",
    body: `${hasGroupPermission(groupFeatureState.currentGroupId, "schedule_manage") && currentGroup ? `<div class="archive-create-row"><div class="form-row"><label>群組</label><div class="readonly-pill">${escapeHtml(currentGroup.name)}</div></div><div class="form-row"><label for="archiveStartDate">開始日期</label><input id="archiveStartDate" type="date" value="${escapeHtml(startDate)}" lang="zh-TW"></div><div class="form-row"><label for="archiveEndDate">結束日期</label><input id="archiveEndDate" type="date" value="${escapeHtml(endDate)}" lang="zh-TW"></div><button class="btn-primary" type="button" data-create-schedule-archive="true">封存</button></div>` : ""}<div class="records-table-wrap"><table class="records-table archive-list-table"><thead><tr><th>群組</th><th>日期範圍</th><th>封存時間</th><th>封存人員</th><th>人員數</th><th>資料筆數</th><th>操作</th></tr></thead><tbody>${(archives || []).map((archive) => `<tr><td>${escapeHtml(archive.group_name || "")}</td><td>${escapeHtml(archive.start_date)}～${escapeHtml(archive.end_date)}</td><td>${escapeHtml(String(archive.archived_at || "").replace("T", " ").slice(0,16))}</td><td>${escapeHtml(archive.archived_by_name || "")}</td><td>${Number(archive.member_count || 0)}</td><td>${Number(archive.entry_count || 0)}</td><td><button class="ghost-btn compact-btn" type="button" data-view-schedule-archive="${escapeHtml(archive.id)}">查看</button>${hasGroupPermission(groupFeatureState.currentGroupId, "schedule_manage") && hasGroupPermission(archive.group_id, "schedule_manage") ? `<button class="ghost-btn compact-btn" type="button" data-unarchive-schedule="${escapeHtml(archive.id)}">解除封存</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="7">尚無封存班表</td></tr>'}</tbody></table></div>`,
    hideFooterClose: true
  });
}

async function createScheduleArchive() {
  const group = getCurrentGroup();
  const startDate = document.getElementById("archiveStartDate")?.value || "";
  const endDate = document.getElementById("archiveEndDate")?.value || "";
  if (!group || !startDate || !endDate || startDate > endDate) { reportValidationError("封存日期範圍不正確"); return; }
  const counts = await window.schedulerApi.previewScheduleImpact(group.id, startDate, endDate);
  if (!await confirmAction(`確定封存「${group.name}」${startDate}～${endDate} 的班表嗎？共 ${counts.memberCount} 人、${counts.entryCount} 筆，封存後不可修改。`)) return;
  await window.schedulerApi.archiveSchedule(group.id, startDate, endDate, counts);
  groupFeatureState.archiveRanges = await window.schedulerApi.getScheduleArchiveRanges();
  scheduleUndoStack = [];
  scheduleRedoStack = [];
  renderAll();
  await openScheduleArchive();
}

async function unarchiveSchedule(archiveId) {
  const archive = (await loadArchiveList(null) || []).find((item) => item.id === archiveId);
  if (!archive) return;
  if (!await confirmAction(`確定解除「${archive.group_name || ""}」${archive.start_date || ""}～${archive.end_date || ""} 的班表封存嗎？解除後可重新修改班表。`)) return;
  await window.schedulerApi.unarchiveSchedule(archiveId);
  groupFeatureState.archiveRanges = await window.schedulerApi.getScheduleArchiveRanges();
  scheduleUndoStack = [];
  scheduleRedoStack = [];
  await reloadGroupApplicationState();
  await openScheduleArchive();
}

async function viewScheduleArchive(archiveId) {
  const result = await window.schedulerApi.getScheduleArchiveDetail(archiveId);
  const archive = result?.archive || {};
  const entries = Array.isArray(result?.entries) ? result.entries : [];
  modalContext = { category: "schedule-archive-detail", targetId: archiveId };
  openEntityListModal({
    title: `${archive.group_name_snapshot || ""}封存班表`,
    modalClass: "modal modal-wide archive-detail-modal",
    body: `<p class="modal-description">${escapeHtml(archive.start_date || "")}～${escapeHtml(archive.end_date || "")}，封存後不可修改。</p><div class="records-table-wrap"><table class="records-table archive-detail-table"><thead><tr><th>日期</th><th>群組－單位</th><th>人員</th><th>班別</th><th>假別</th><th>加班</th><th>備註</th></tr></thead><tbody>${entries.map((entry) => `<tr><td>${escapeHtml(entry.work_date || "")}</td><td>${escapeHtml(`${archive.group_name_snapshot || ""}-${entry.department_name_snapshot || ""}`)}</td><td>${escapeHtml(entry.employee_name_snapshot || entry.employee_code_snapshot || "")}</td><td>${escapeHtml(entry.shift_name_snapshot || "-")}${entry.shift_start_time_snapshot ? `<br><span>${escapeHtml(String(entry.shift_start_time_snapshot).slice(0,5))}-${escapeHtml(String(entry.shift_end_time_snapshot || "").slice(0,5))}</span>` : ""}</td><td>${escapeHtml(entry.leave_name_snapshot || "-")}</td><td>${escapeHtml(entry.overtime_name_snapshot || "-")}</td><td>${escapeHtml(entry.note || entry.leave_reason || entry.overtime_reason || "")}</td></tr>`).join("") || '<tr><td colspan="7">沒有班表資料</td></tr>'}</tbody></table></div>`,
    hideFooterClose: true
  });
}

function getDepartmentsForGroup(groupId) { return groupFeatureState.catalog.departments.filter((department) => department.groupId === groupId && !department.deleted); }
function getShiftsForGroup(groupId) { return groupFeatureState.catalog.shifts.filter((shift) => shift.groupId === groupId && !shift.deleted); }
function renderMemberGroupOptions(selectedGroupId) { return getSelectableGroups().map((group) => `<option value="${escapeHtml(group.id)}" ${group.id === selectedGroupId ? "selected" : ""}>${escapeHtml(group.name)}</option>`).join(""); }
function renderMemberUnitOptions(groupId, selectedDeptId = "") { return getDepartmentsForGroup(groupId).map((department) => `<option value="${escapeHtml(department.id)}" ${department.id === selectedDeptId ? "selected" : ""}>${escapeHtml(department.name)}</option>`).join(""); }
function getOrderedMemberGroupShifts(groupId, selectedIds = []) {
  const shifts = getShiftsForGroup(groupId).filter((shift) => !shift.hiddenFromToolbar);
  const shiftById = new Map(shifts.map((shift) => [shift.id, shift]));
  const orderedSelectedIds = (Array.isArray(selectedIds) ? selectedIds : [])
    .filter((shiftId, index, list) => shiftById.has(shiftId) && list.indexOf(shiftId) === index);
  const selectedIdSet = new Set(orderedSelectedIds);
  return {
    orderedSelectedIds,
    shifts: [
      ...orderedSelectedIds.map((shiftId) => shiftById.get(shiftId)).filter(Boolean),
      ...shifts.filter((shift) => !selectedIdSet.has(shift.id))
    ]
  };
}

function renderMemberGroupShiftSelector(groupId, selectedIds = []) {
  const ordered = getOrderedMemberGroupShifts(groupId, selectedIds);
  const selectedRankById = new Map(ordered.orderedSelectedIds.map((shiftId, index) => [shiftId, index + 1]));
  return `<div class="schedule-dept-list" id="memberScheduleShiftList" hidden>${ordered.shifts.map((shift) => { const rank = selectedRankById.get(shift.id) || 0; const checked = rank > 0; return `<label class="schedule-dept-option" draggable="true" data-schedule-shift-option="${escapeHtml(shift.id)}"><input type="checkbox" value="${escapeHtml(shift.id)}" ${checked ? "checked" : ""}><span class="schedule-dept-rank">${checked ? rank : "-"}</span><span>${escapeHtml(shift.name)}</span></label>`; }).join("")}</div>`;
}
function memberShiftNamesForGroup(groupId, selectedIds) {
  const map = new Map(getShiftsForGroup(groupId).map((shift) => [shift.id, shift.name]));
  const names = (selectedIds || []).map((id) => map.get(id)).filter(Boolean);
  return names.length ? names.join("、") : "未指定";
}

function renderMemberCustomRoleOptions(member) {
  const selectedRoleId = member?.roleId || "";
  const roles = getAllRoles();
  if (!roles.length) {
    return '<option value="">未設定</option>';
  }
  return roles.map((role) => `<option value="${escapeHtml(role.id)}" ${role.id === selectedRoleId ? "selected" : ""}>${escapeHtml(role.name)}</option>`).join("");
}

function openMemberForm(mode, memberId = "") {
  const returnTo = modalContext?.category === "department-settings"
    ? captureSettingsReturnContext({ category: "department-settings", view: modalContext.view || departmentSettingsView })
    : modalContext?.category === "member-settings" ? captureSettingsReturnContext({ category: "member-settings" }) : null;
  const defaultAccessRoleId = getDefaultAccessRoleId();
  const member = mode === "edit" ? state.members.find((item) => item.id === memberId) : {
    id: "", code: "", name: "", nameVi: "", groupId: groupFeatureState.currentGroupId,
    deptId: getDepartmentsForGroup(groupFeatureState.currentGroupId)[0]?.id || "",
    hireDate: "", leaveDate: "", payByDay: false, fixedRestWeekday: 0,
    scheduleShiftIds: [], roleId: defaultAccessRoleId
  };
  if (!member) return;
  if (!canEditMemberAccount(member)) { showInfoMessage("沒有權限修改此帳號"); return; }
  const groupId = member.groupId || groupFeatureState.currentGroupId;
  const selectedShifts = Array.isArray(member.scheduleShiftIds) ? member.scheduleShiftIds : [];
  modalContext = { mode, category: "member", targetId: memberId, returnTo };
  openEntityListModal({
    title: `${mode === "edit" ? "修改" : "新增"}人員`,
    modalClass: "modal modal-member-form",
    body: `<div class="form-grid two-col"><div class="form-row"><label for="memberCode">工號</label><input id="memberCode" type="text" maxlength="12" value="${escapeHtml(member.code)}"></div><div class="form-row"><label for="memberName">姓名</label><input id="memberName" type="text" maxlength="12" value="${escapeHtml(member.name)}"></div><div class="form-row"><label for="memberRole">權限</label><select id="memberRole" ${hasCommonPermission("settings") ? "" : "disabled"}>${renderMemberCustomRoleOptions(member)}</select></div><div class="form-row"><label for="memberNameVi">越文名稱</label><input id="memberNameVi" type="text" maxlength="60" value="${escapeHtml(member.nameVi || "")}" placeholder="可留空"></div><div class="form-row"><label for="memberHireDate">到職日</label><input id="memberHireDate" type="date" value="${escapeHtml(member.hireDate)}" lang="zh-TW"></div><div class="form-row"><label for="memberLeaveDate">離職日</label><input id="memberLeaveDate" type="date" value="${escapeHtml(member.leaveDate)}" lang="zh-TW"></div><div class="form-row"><label for="memberSalaryType">計薪方式</label><select id="memberSalaryType"><option value="monthly" ${member.payByDay ? "" : "selected"}>月薪</option><option value="daily" ${member.payByDay ? "selected" : ""}>日薪</option></select></div><div class="form-row"><label for="memberFixedRestWeekday">例假星期</label><select id="memberFixedRestWeekday">${REST_WEEKDAY_OPTIONS.map((option) => `<option value="${option.value}" ${normalizeRestWeekday(member.fixedRestWeekday) === option.value ? "selected" : ""}>${option.label}</option>`).join("")}</select></div><div class="form-row"><label for="memberGroup">所屬群組</label><select id="memberGroup">${renderMemberGroupOptions(groupId)}</select></div><div class="form-row"><label for="memberDept">所屬單位</label><select id="memberDept">${renderMemberUnitOptions(groupId, member.deptId || "")}</select></div>${mode === "edit" ? `<div class="form-row"><button class="ghost-btn" type="button" data-reset-member-password="${escapeHtml(member.code)}">重設密碼為 000000</button></div>` : ""}<div class="form-row form-row-wide"><label>排班班別</label><div class="schedule-dept-summary-row"><div class="readonly-pill schedule-shift-summary">${escapeHtml(memberShiftNamesForGroup(groupId, selectedShifts))}</div><button class="ghost-btn compact-btn" type="button" data-toggle-schedule-shifts="true">設定</button></div>${renderMemberGroupShiftSelector(groupId, selectedShifts)}</div></div>`,
    headerButtons: `<button class="btn-primary" type="button" data-save-member="${mode}">${mode === "edit" ? "儲存修改" : "新增"}</button>`,
    hideFooterClose: true
  });
}

async function saveMember(mode) {
  const returnTo = modalContext.returnTo || null;
  const hireDate = document.getElementById("memberHireDate")?.value || "";
  const leaveDate = document.getElementById("memberLeaveDate")?.value || "";
  if (hireDate && leaveDate && !isValidDateRange(hireDate, leaveDate)) { reportValidationError("到職日必須早於離職日"); return; }
  const previousMember = mode === "edit" ? state.members.find((member) => member.id === modalContext.targetId) || null : null;
  const groupId = document.getElementById("memberGroup")?.value || "";
  const deptId = document.getElementById("memberDept")?.value || "";
  const roleId = document.getElementById("memberRole")?.value || previousMember?.roleId || "";
  const scheduleShiftIds = readMemberScheduleShiftIds();
  const payload = {
    id: mode === "edit" ? modalContext.targetId : uid("m"), code: document.getElementById("memberCode")?.value.trim(), name: document.getElementById("memberName")?.value.trim(), nameVi: document.getElementById("memberNameVi")?.value.trim() || "",
    groupId, deptId, scheduleShiftIds, positionId: previousMember?.positionId || "", proxyMemberId: "", hireDate, leaveDate,
    payByDay: document.getElementById("memberSalaryType")?.value === "daily", fixedRestWeekday: normalizeRestWeekday(document.getElementById("memberFixedRestWeekday")?.value),
    monthlyRestDays: Math.max(0, Number(previousMember?.monthlyRestDays) || 0), roleId
  };
  if (!payload.code || !payload.name) return reportValidationError("請填寫人員編號與姓名");
  if (!payload.groupId) return reportValidationError("請選擇所屬群組");
  if (!payload.deptId) return reportValidationError("請選擇所屬單位");
  try {
    await window.schedulerApi.syncMemberProfile(payload, previousMember?.code || "");
    await reloadGroupApplicationState();
    await window.fyhI18n?.refreshLabels?.();
    window.fyhI18n?.refresh?.();
    closeModal();
    await reopenSettingsModalPreservingScroll(returnTo);
  } catch (error) { reportValidationError(`同步人員資料失敗：${error.message}`); }
}

function syncMemberGroupFields(groupId) {
  const deptSelect = document.getElementById("memberDept");
  if (deptSelect) deptSelect.innerHTML = renderMemberUnitOptions(groupId, "");
  const shiftList = document.getElementById("memberScheduleShiftList");
  if (shiftList) shiftList.outerHTML = renderMemberGroupShiftSelector(groupId, []);
  const summary = document.querySelector(".schedule-shift-summary");
  if (summary) summary.textContent = "未指定";
  refreshLocalization(document.getElementById("modalRoot"));
}

function renderAttendanceGroupOptions(selectedValue) { const reviewGroups = getAllGroups().filter((group) => group.status === "active" && hasGroupPermission(group.id, "attendance_review")); return `<option value="">全部群組</option>${reviewGroups.map((group) => `<option value="${escapeHtml(group.id)}" ${group.id === selectedValue ? "selected" : ""}>${escapeHtml(group.name)}</option>`).join("")}`; }

function renderAttendanceReviewSectionWithGroups() {
  const review = ensureAttendanceReviewState();
  const filters = review.filters;
  const rows = review.rows || [];
  return `<section class="records-section"><div class="records-admin-toolbar overtime-review-toolbar attendance-review-toolbar"><div class="records-admin-filters overtime-review-filters attendance-review-filters"><label class="records-admin-field"><span>開始日期</span><input type="date" value="${escapeHtml(filters.fromDate || "")}" data-attendance-review-filter="fromDate" lang="zh-TW"></label><label class="records-admin-field"><span>結束日期</span><input type="date" value="${escapeHtml(filters.toDate || "")}" data-attendance-review-filter="toDate" lang="zh-TW"></label><label class="records-admin-field"><span>群組</span><select data-attendance-review-filter="groupId">${renderAttendanceGroupOptions(filters.groupId || "")}</select></label><label class="records-admin-field"><span>人員</span><select data-attendance-review-filter="memberId">${memberOptions(filters.memberId, review.members)}</select></label><label class="records-admin-field"><span>異常</span><select data-attendance-review-filter="issueType"><option value="" ${!filters.issueType ? "selected" : ""}>全部顯示</option>${(review.issueTypes || []).map((type) => `<option value="${escapeHtml(type)}" ${filters.issueType === type ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}</select></label><label class="records-admin-field"><span>狀態</span><select data-attendance-review-filter="status"><option value="unreviewed" ${filters.status === "unreviewed" ? "selected" : ""}>未審</option><option value="reviewed" ${filters.status === "reviewed" ? "selected" : ""}>已審</option><option value="all" ${filters.status === "all" ? "selected" : ""}>全部</option></select></label></div><div class="records-admin-actions overtime-review-actions attendance-review-actions"><button class="ghost-btn compact-btn" type="button" data-export-attendance-review="true">匯出加班</button><button class="primary-btn compact-btn" type="button" data-attendance-review-batch="reviewed">批次審核</button><button class="ghost-btn compact-btn" type="button" data-attendance-review-batch="returned">批次退回</button></div></div>${review.error ? `<div class="auth-error">${escapeHtml(review.error)}</div>` : ""}<div class="records-table-wrap"><table class="records-table attendance-review-table"><thead><tr><th class="attendance-review-check-col"><input type="checkbox" data-attendance-review-check-all></th><th class="attendance-review-date-col">日期</th><th class="attendance-review-employee-col">員工</th><th class="attendance-schedule-icon-col">圖示</th><th>群組－單位</th><th>打卡時間</th><th>上班時數</th><th>加班時數</th><th>備註</th><th>異常</th><th>狀態</th><th>操作</th></tr></thead><tbody>${rows.map((row) => {
    const token = `${row.user_id}:${row.work_date}`;
    const groupUnit = [row.groupName || row.group_name || "", row.departmentName || row.department_name || ""].filter(Boolean).join("-") || "-";
    return `<tr><td><input type="checkbox" data-attendance-review-check="${escapeHtml(token)}"></td><td>${escapeHtml(row.work_date || "")}</td><td>${escapeHtml(row.employee_name || "")}</td><td class="attendance-schedule-icon-col">${renderScheduleIcon(row)}</td><td>${escapeHtml(groupUnit)}</td><td>${renderPunchLine("上班", row.clock_in_at, row.clock_in_location) || "-"}${renderPunchLine("下班", row.clock_out_at, row.clock_out_location)}</td><td>${row.regularHours ?? ""}</td><td>${row.overtimeHours ?? ""}</td><td>${escapeHtml(row.note || "")}</td><td>${escapeHtml((row.issues || []).join("、") || "正常")}</td><td>${renderReviewStatus(row.reviewed)}</td><td><div class="attendance-review-row-actions"><button class="settings-icon-btn attendance-review-action-btn" type="button" data-edit-attendance-review="${escapeHtml(token)}" aria-label="編輯" title="編輯">${actionIcon("edit")}</button><button class="settings-icon-btn attendance-review-action-btn attendance-review-toggle ${row.reviewed ? "is-reviewed" : "is-unreviewed"}" type="button" data-toggle-attendance-review="${escapeHtml(token)}" data-reviewed="${row.reviewed ? "true" : "false"}" aria-label="${row.reviewed ? "取消審核" : "審核"}" title="${row.reviewed ? "取消審核" : "審核"}"><svg viewBox="0 0 24 24"><path d="M9 4h6l1 2h3v15H5V6h3l1-2z"></path><path d="m9 13 2 2 4-5"></path></svg></button>${row.id ? `<button class="settings-icon-btn attendance-review-action-btn" type="button" data-view-attendance-history="${escapeHtml(row.id)}" aria-label="歷程" title="歷程"><svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7"></path><path d="M3 4v5h5"></path><path d="M12 7v5l3 2"></path></svg></button>` : ""}</div></td></tr>`;
  }).join("") || '<tr><td colspan="12">沒有資料</td></tr>'}</tbody></table></div>${renderAttendanceReviewPagination(review)}</section>`;
}

function bindGroupFeatureEvents() {
  document.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    if (target.dataset.groupMealEnabled !== undefined) {
      const groupId = target.dataset.groupMealEnabled;
      const previous = Boolean(getAllGroups().find((group) => group.id === groupId)?.mealEnabled);
      const controls = Array.from(document.querySelectorAll("[data-group-meal-enabled]"));
      controls.forEach((control) => { control.disabled = true; });
      void setScheduleGroupMealEnabled(groupId, target.checked)
        .catch((error) => {
          if (target.isConnected) target.checked = previous;
          reportValidationError(error.message);
        })
        .finally(() => { controls.forEach((control) => { if (control.isConnected) control.disabled = false; }); });
      return;
    }
    if (target.id === "scheduleGroupSelect") { void switchScheduleGroup(target.value); return; }
    if (target.id === "memberGroup") { syncMemberGroupFields(target.value); return; }
    if (target.dataset.roleGroupPermissionName === "schedule_manage" && target.checked) {
      const groupId = target.dataset.roleGroupPermission || "";
      const view = document.querySelector(`[data-role-group-permission="${groupId}"][data-role-group-permission-name="schedule_view"]`);
      if (view) view.checked = true;
      return;
    }
    if (target.dataset.roleGroupPermissionName === "schedule_view" && !target.checked) {
      const groupId = target.dataset.roleGroupPermission || "";
      const manage = document.querySelector(`[data-role-group-permission="${groupId}"][data-role-group-permission-name="schedule_manage"]`);
      if (manage) manage.checked = false;
    }
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const action = button.dataset.groupFeatureAction;
    if (action === "group-settings") { event.preventDefault(); closeCoreActionsMenu(); openGroupSettings(); return; }
    if (action === "permission-settings") { event.preventDefault(); closeCoreActionsMenu(); openPermissionSettings(); return; }
    if (action === "schedule-conditions") { event.preventDefault(); closeCoreActionsMenu(); void openScheduleConditions(); return; }
    if (action === "schedule-publication") { event.preventDefault(); closeCoreActionsMenu(); openSchedulePublicationModal(); return; }
    if (button.dataset.saveSchedulePublication !== undefined) {
      if (button.disabled) return;
      button.disabled = true;
      void saveSchedulePublicationFromModal()
        .catch((error) => reportValidationError(error.message))
        .finally(() => { if (button.isConnected) button.disabled = false; });
      return;
    }
    if (action === "schedule-archive") { event.preventDefault(); closeCoreActionsMenu(); void openScheduleArchive(); return; }
    if (button.dataset.addScheduleCondition !== undefined) { event.preventDefault(); openScheduleConditionForm(); return; }
    if (button.dataset.editScheduleCondition) { event.preventDefault(); openScheduleConditionForm(button.dataset.editScheduleCondition); return; }
    if (button.dataset.saveScheduleCondition !== undefined) { event.preventDefault(); void saveScheduleConditionFromModal(); return; }
    if (button.dataset.deleteScheduleCondition) { event.preventDefault(); void deleteScheduleCondition(button.dataset.deleteScheduleCondition); return; }
    if (button.dataset.addScheduleGroup !== undefined) { openGroupForm(); return; }
    if (button.dataset.editScheduleGroup) { openGroupForm(button.dataset.editScheduleGroup); return; }
    if (button.dataset.saveScheduleGroup !== undefined) { void saveScheduleGroupFromForm().catch((error) => reportValidationError(error.message)); return; }
    if (button.dataset.toggleScheduleGroup) { void toggleScheduleGroup(button.dataset.toggleScheduleGroup).catch((error) => showInfoMessage(error.message)); return; }
    if (button.dataset.deleteScheduleGroup) { void deleteScheduleGroup(button.dataset.deleteScheduleGroup).catch((error) => showInfoMessage(error.message)); return; }
    if (button.dataset.addAccessRole !== undefined) { openAccessRoleForm(); return; }
    if (button.dataset.editAccessRole) { openAccessRoleForm(button.dataset.editAccessRole); return; }
    if (button.dataset.saveAccessRole !== undefined) {
    if (button.disabled) return;
    button.disabled = true;
    void saveAccessRoleFromForm()
      .catch((error) => reportValidationError(error.message))
      .finally(() => { if (button.isConnected) button.disabled = false; });
    return;
  }
    if (button.dataset.deleteAccessRole) { void deleteAccessRole(button.dataset.deleteAccessRole).catch((error) => showInfoMessage(error.message)); return; }
    if (button.dataset.createScheduleArchive !== undefined) { void createScheduleArchive().catch((error) => reportValidationError(error.message)); return; }
    if (button.dataset.viewScheduleArchive) { void viewScheduleArchive(button.dataset.viewScheduleArchive).catch((error) => showInfoMessage(error.message)); return; }
    if (button.dataset.unarchiveSchedule) { void unarchiveSchedule(button.dataset.unarchiveSchedule).catch((error) => showInfoMessage(error.message)); }
  });
  document.addEventListener("dragstart", (event) => {
    const roleHandle = event.target.closest?.("[data-permission-role-drag-handle]");
    if (roleHandle) {
      const roleRow = roleHandle.closest("[data-permission-role-id]");
      groupFeatureState.dragRoleId = roleRow?.dataset.permissionRoleId || "";
      groupFeatureState.dragRoleStartOrder = getPermissionRoleOrderFromDom();
      roleRow?.classList.add("permission-role-dragging");
      if (event.dataTransfer && groupFeatureState.dragRoleId) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", groupFeatureState.dragRoleId);
      }
      return;
    }
    const row = event.target.closest?.("[data-group-row]");
    if (!row) return;
    groupFeatureState.dragGroupId = row.dataset.groupRow || "";
    row.classList.add("is-dragging");
  });
  document.addEventListener("dragover", (event) => {
    updateGroupFeatureDragAutoScroll(event);
    const roleRow = event.target.closest?.("[data-permission-role-id]");
    if (roleRow && groupFeatureState.dragRoleId) {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      previewPermissionRoleOrder(roleRow, event.clientY);
      return;
    }
    const row = event.target.closest?.("[data-group-row]");
    if (!row || !groupFeatureState.dragGroupId) return;
    event.preventDefault();
    previewScheduleGroupOrder(row, event.clientY);
  });
  document.addEventListener("dragend", (event) => {
    stopGroupFeatureDragAutoScroll();
    const roleRow = event.target.closest?.("[data-permission-role-id]");
    if (groupFeatureState.dragRoleId) {
      roleRow?.classList.remove("permission-role-dragging");
      const shouldSave = getPermissionRoleOrderFromDom().join("|") !== groupFeatureState.dragRoleStartOrder.join("|");
      groupFeatureState.dragRoleId = "";
      if (shouldSave) void savePermissionRoleOrder();
      return;
    }
    const row = event.target.closest?.("[data-group-row]");
    row?.classList.remove("is-dragging");
    if (!groupFeatureState.dragGroupId) return;
    groupFeatureState.dragGroupId = "";
    void saveGroupOrder().catch((error) => showInfoMessage(error.message));
  });
  window.addEventListener("blur", stopGroupFeatureDragAutoScroll);
}


function initializeGroupPermissionState(payload) {
  const normalized = enrichNormalizedState(normalizeState(payload));
  if (!groupFeatureState.currentGroupId || !getSelectableGroups().some((group) => group.id === groupFeatureState.currentGroupId)) {
    groupFeatureState.currentGroupId = chooseCurrentGroupId();
  }
  snapshotCanonicalState(normalized);
  groupFeatureState.initialized = true;
  return applyCurrentGroupScope(normalized);
}
;

/* ===== renderer-auth-context.js ===== */
/* 登入狀態、權限判斷、工具列外殼與密碼修改。
 * 由固定建置清單載入。
 */

function applyAuthContext(context) {
  const source = context && typeof context === "object" ? context : {};
  authenticated = Boolean(source.authenticated && source.user);
  currentUser = authenticated ? source.user : null;
  currentProfile = authenticated ? (source.profile || null) : null;
  return authenticated;
}

function clearAuthIdentity() {
  clearSavedPageState();
  authenticated = false;
  currentUser = null;
  currentProfile = null;
}

function isLoggedIn() {
  return authenticated && Boolean(currentUser?.id);
}

function resolveCurrentMember() {
  const allMembers = typeof groupFeatureState !== "undefined" && Array.isArray(groupFeatureState.catalog.members)
    ? groupFeatureState.catalog.members
    : state.members;
  if (currentProfile?.id) {
    const byId = allMembers.find((member) => member.id === currentProfile.id)
      || state.members.find((member) => member.id === currentProfile.id);
    if (byId) return byId;
  }
  if (!currentProfile?.employee_code) return null;
  return allMembers.find((member) => member.code === currentProfile.employee_code)
    || state.members.find((member) => member.code === currentProfile.employee_code)
    || null;
}

function canManagePermissions() {
  return hasCommonPermission("settings");
}

function canManageSchedule() {
  return hasGroupPermission(groupFeatureState.currentGroupId, "schedule_manage");
}
function canEditSchedule() {
  return scheduleEditEnabled && canManageSchedule();
}
function canUseScheduleToolbar() {
  return canManageSchedule() || hasCommonPermission("leave_settings");
}

function requireCommonUiPermission(permission, label = "此功能") {
  if (!isLoggedIn()) {
    openSignInDialog(`${label}前請先登入`);
    return false;
  }
  if (!hasCommonPermission(permission)) {
    showInfoMessage(`沒有${label}權限`);
    return false;
  }
  return true;
}

function requireCurrentGroupUiPermission(permission, label = "此功能") {
  if (!isLoggedIn()) {
    openSignInDialog(`${label}前請先登入`);
    return false;
  }
  if (!hasGroupPermission(groupFeatureState.currentGroupId, permission)) {
    showInfoMessage(`沒有${label}權限`);
    return false;
  }
  return true;
}

function canManageMembersInCurrentGroup() {
  return hasGroupPermission(groupFeatureState.currentGroupId, "schedule_manage");
}

function canManageDepartmentsInCurrentGroup() {
  return hasGroupPermission(groupFeatureState.currentGroupId, "department_settings");
}

async function ensureManagerDirectoryLoaded() {
  if (!hasAnyGroupPermission("schedule_manage") || managerDirectoryLoaded) {
    return;
  }
  if (!managerDirectoryLoading) {
    managerDirectoryLoading = window.schedulerApi.loadEmployeeAdminDirectory()
      .then((adminMembers) => {
        const adminById = new Map((adminMembers || []).map((member) => [member.id, member]));
        state.members = state.members.map((member) => {
          const adminMember = adminById.get(member.id);
          return adminMember ? { ...member, ...adminMember, id: member.id } : member;
        });
        managerDirectoryLoaded = true;
        currentMember = resolveCurrentMember();
      })
      .finally(() => {
        managerDirectoryLoading = null;
      });
  }
  await managerDirectoryLoading;
}

function getCurrentProfileName() {
  return currentProfile?.full_name || currentUser?.email || "";
}

function getRoleLabel(roleId) {
  return getRoleById(roleId)?.name || "未指定";
}


function canEditMemberAccount(member) {
  return hasGroupPermission(member?.groupId || groupFeatureState.currentGroupId, "schedule_manage");
}


function openSignInDialog(message = "") {
  authPromptMessage = message;
  authErrorMessage = "";
  authModalOpen = true;
  renderAuthGate();
}

function closeSignInDialog() {
  authPromptMessage = "";
  authErrorMessage = "";
  authModalOpen = false;
  renderAuthGate();
}

function shouldDefaultCollapseToolbar() {
  return window.innerWidth <= 960;
}

function syncToolbarCollapseUi() {
  const toolbarCard = document.querySelector(".toolbar-floating-card");
  const toggle = document.getElementById("toolbarCollapseToggle");
  if (!toolbarCard || !toggle) {
    return;
  }
  toolbarCard.classList.toggle("toolbar-floating-card-collapsed", toolbarCollapsed);
  toggle.setAttribute("aria-expanded", toolbarCollapsed ? "false" : "true");
  toggle.setAttribute("aria-label", toolbarCollapsed ? "展開工具列" : "收合工具列");
  toggle.setAttribute("title", toolbarCollapsed ? "展開工具列" : "收合工具列");
  toggle.innerHTML = toolbarCollapsed
    ? `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 15l6-6 6 6"></path>
      </svg>
    `
    : `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9l6 6 6-6"></path>
      </svg>
    `;
}

function initializeToolbarCollapse() {
  if (toolbarCollapseInitialized) {
    return;
  }
  toolbarCollapsed = shouldDefaultCollapseToolbar();
  toolbarCollapseInitialized = true;
}

function resetToolbarCollapseOnScheduleEntry() {
  toolbarCollapsed = shouldDefaultCollapseToolbar();
  toolbarCollapseInitialized = true;
}

function toggleToolbarCollapse() {
  toolbarCollapsed = !toolbarCollapsed;
  syncToolbarCollapseUi();
}

function syncRoleUi() {
  const toolbarCard = document.querySelector(".toolbar-floating-card");
  const toolbarGrid = document.getElementById("toolbarGrid");
  const toolbarEnabled = canUseScheduleToolbar();
  initializeToolbarCollapse();
  if (toolbarGrid) toolbarGrid.hidden = !toolbarEnabled;
  if (toolbarCard) toolbarCard.classList.toggle("toolbar-floating-card-compact", !toolbarEnabled);
  syncToolbarCollapseUi();
  ["shiftChips", "leaveChips", "overtimeChips"].forEach((id) => {
    const element = document.getElementById(id);
    if (!element) return;
    element.classList.toggle("chips-readonly", !canEditSchedule());
  });
  syncPermissionUi();
  syncScheduleEditModeUi();
}

function renderAuthBar() {
  const toggle = document.getElementById("coreActionsToggle");
  const menu = document.getElementById("coreActionsMenu");
  const shell = document.getElementById("coreActionsShell");
  const homeButton = document.getElementById("coreHomeButton");
  if (!toggle || !menu) return;
  const loggedIn = isLoggedIn();
  const hasFunctions = loggedIn && hasFunctionMenuAccess();
  toggle.textContent = "功能";
  toggle.title = "開啟功能";
  toggle.hidden = !hasFunctions;
  if (shell) shell.hidden = !hasFunctions;
  if (homeButton) homeButton.hidden = !loggedIn;
  if (!hasFunctions) closeCoreActionsMenu();
}

function renderAuthGate() {
  const root = document.getElementById("authRoot");
  if (!root) {
    return;
  }
  if (!authModalOpen) {
    root.innerHTML = "";
    return;
  }
  if (!isLoggedIn()) {
    root.innerHTML = `
      <div class="auth-overlay">
        <div class="auth-card">
          <h3>登入</h3>
          ${authPromptMessage ? `<p class="modal-description">${escapeHtml(authPromptMessage)}</p>` : ""}
          <div class="form-row">
            <label for="loginAccount">工號</label>
            <input id="loginAccount" type="text" autocomplete="username" placeholder="請輸入工號">
          </div>
          <div class="form-row">
            <label for="loginPassword">密碼</label>
            <input id="loginPassword" type="password" autocomplete="current-password" placeholder="請輸入密碼">
          </div>
          ${authErrorMessage ? `<div class="auth-error">${escapeHtml(authErrorMessage)}</div>` : ""}
          <div class="modal-footer auth-footer">
            <button class="btn-primary" type="button" data-auth-sign-in="true">登入</button>
          </div>
        </div>
      </div>
    `;
    refreshLocalization(root);
    return;
  }
  root.innerHTML = "";
}

function openChangePasswordModal() {
  if (!isLoggedIn()) {
    openSignInDialog("修改密碼前請先登入");
    return;
  }
  openEntityListModal({
    title: "修改密碼",
    modalClass: "modal modal-form-compact",
    body: `
      <div class="form-row">
        <label for="changePasswordValue">新密碼</label>
        <input id="changePasswordValue" type="password" maxlength="64" placeholder="請輸入新密碼">
      </div>
      <div class="form-row">
        <label for="changePasswordConfirm">確認新密碼</label>
        <input id="changePasswordConfirm" type="password" maxlength="64" placeholder="請再次輸入新密碼">
      </div>
    `,
    headerButtons: '<button class="btn-primary" type="button" data-save-change-password="true">儲存修改</button>',
    hideFooterClose: true
  });
}

async function saveChangedPassword() {
  const password = document.getElementById("changePasswordValue")?.value || "";
  const confirmPassword = document.getElementById("changePasswordConfirm")?.value || "";
  if (password.length < 4) {
    reportValidationError("密碼至少需要 4 碼");
    return;
  }
  if (password !== confirmPassword) {
    reportValidationError("兩次輸入的密碼不一致");
    return;
  }
  try {
    await window.schedulerApi.changePassword(password);
    closeModal();
    showInfoMessage("密碼已修改");
  } catch (error) {
    setSaveStatus(`修改密碼失敗：${error.message}`);
  }
}
;

/* ===== renderer-schedule-tooltip.js ===== */
/* 請假與加班明細提示框。
 * 由 renderer.js 拆分；不變更提示內容或互動規則。
 */

function shouldPromptLeaveDetail(leave, leaveMeta = null) {
  return Boolean(leave && (leaveRequiresTime(leave) || leave.requiresReason));
}

function formatLeaveDetailSummary(leave, leaveMeta) {
  const lines = [];
  if (leave && leaveRequiresTime(leave)) {
    if (leaveMeta?.allDay !== false) {
      lines.push("時間：整天");
    } else {
      lines.push(`時間：${leaveMeta?.startTime || "--:--"} - ${leaveMeta?.endTime || "--:--"}`);
    }
  }
  if (leave?.requiresReason) {
    lines.push(`原因：${leaveMeta?.reason || "未填寫"}`);
  }
  return lines;
}

function hideLeaveTooltip() {
  if (leaveTooltipTimer) {
    clearTimeout(leaveTooltipTimer);
    leaveTooltipTimer = null;
  }
  document.getElementById("leaveTooltipRoot")?.remove();
}

function scheduleHideLeaveTooltip() {
  if (leaveTooltipTimer) {
    clearTimeout(leaveTooltipTimer);
  }
  leaveTooltipTimer = setTimeout(() => {
    hideLeaveTooltip();
  }, 120);
}

function formatOvertimeDetailSummary(overtimeMeta) {
  const lines = [];
  lines.push(`時間：${overtimeMeta?.startTime || "--:--"} - ${overtimeMeta?.endTime || "--:--"}`);
  if (overtimeMeta?.useRest1) {
    lines.push(`休息1：${overtimeMeta.rest1StartTime || "--:--"} - ${overtimeMeta.rest1EndTime || "--:--"}`);
  }
  if (overtimeMeta?.useRest2) {
    lines.push(`休息2：${overtimeMeta.rest2StartTime || "--:--"} - ${overtimeMeta.rest2EndTime || "--:--"}`);
  }
  if (overtimeMeta?.reason) {
    lines.push(`原因：${overtimeMeta.reason}`);
  }
  return lines;
}

function showScheduleTooltip(memberId, day, category, anchorRect) {
  const slot = getSlot(memberId, day);
  const isLeave = category === "leave";
  const item = isLeave
    ? getItem(category, slot?.[category])
    : getItem(category, slot?.[category]);
  const meta = isLeave ? slot?.leaveMeta : slot?.overtimeMeta;
  const shouldShow = isLeave
    ? item && shouldPromptLeaveDetail(item, meta)
    : item && meta;
  if (!shouldShow) {
    hideLeaveTooltip();
    return;
  }

  const lines = isLeave
    ? formatLeaveDetailSummary(item, meta)
    : formatOvertimeDetailSummary(meta);
  if (!lines.length) {
    hideLeaveTooltip();
    return;
  }

  hideLeaveTooltip();
  const root = document.createElement("div");
  root.id = "leaveTooltipRoot";
  root.className = "leave-tooltip";
  root.style.left = `${Math.min(window.innerWidth - 250, anchorRect.left + 10) + window.scrollX}px`;
  root.style.top = `${anchorRect.bottom + window.scrollY + 8}px`;
  root.innerHTML = `
    <div class="leave-tooltip-head">
      <div class="leave-tooltip-title">${escapeHtml(
        isLeave
          ? `${item?.code || ""} ${meta?.displayName || item?.name || ""}`.trim()
          : (meta?.displayName || item?.name || "加班")
      )}</div>
      ${canEditSchedule()
        ? (isLeave
          ? renderActionIconButton("edit", `data-edit-leave-assignment="${memberId}:${day}"`, "leave-tooltip-btn")
          : renderActionIconButton("edit", `data-edit-overtime-assignment="${memberId}:${day}"`, "leave-tooltip-btn"))
        : ""}
    </div>
    ${lines.map((line) => `<div class="leave-tooltip-line">${escapeHtml(line)}</div>`).join("")}
  `;
  root.addEventListener("mouseenter", () => {
    if (leaveTooltipTimer) {
      clearTimeout(leaveTooltipTimer);
      leaveTooltipTimer = null;
    }
  });
  root.addEventListener("mouseleave", scheduleHideLeaveTooltip);
  document.body.appendChild(root);
  refreshLocalization(root);
}
;

/* ===== renderer-schedule-print.js ===== */
/* 班表列印：日期區間 -> 預覽 -> 瀏覽器列印。
 * 沿用正式班表 renderer；由中央 Renderer 事件系統註冊，不使用 runtime polling / wrapper。
 */
const schedulePrintFeature = (() => {

  const PREVIEW_ID = "schedulePrintPreview";
  const PAGE_STYLE_ID = "schedulePrintPageStyle";
  const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
  const PRINT_DEFAULTS = {
    portrait: { datesPerPage: 15, rowsPerPage: 48, contentWidthMm: 202, contentHeightMm: 289 },
    landscape: { datesPerPage: 32, rowsPerPage: 33, contentWidthMm: 289, contentHeightMm: 202 }
  };
  const PRINT_LIMITS = { datesPerPage: [1, 62], rowsPerPage: [1, 60] };
  const PRINT_LEFT_COLUMNS_MM = 25;
  const PRINT_HEADER_HEIGHT_MM = 7.5;
  const PRINT_BASE_ROW_HEIGHT_MM = 5.7;
  let preview = null;

  function canPrint() {
    try {
      if (typeof appView === "undefined" || appView !== "schedule") return false;
      return Boolean(typeof hasCommonPermission === "function" && hasCommonPermission("export"));
    } catch { return false; }
  }

  function overlap(item, startDate, endDate) {
    const start = item?.hireDate || item?.startDate || "";
    const end = item?.leaveDate || item?.endDate || "";
    return (!start || start <= endDate) && (!end || end >= startDate);
  }

  function candidateGroups(startDate, endDate) {
    const groupId = groupFeatureState.currentGroupId;
    return state.departments
      .filter((dept) => !dept.deleted && !dept.hiddenFromSchedule && (!groupId || !dept.groupId || dept.groupId === groupId) && overlap(dept, startDate, endDate))
      .map((department) => ({
        department,
        members: state.members.filter((member) => !member.deleted && member.deptId === department.id && (!groupId || !member.groupId || member.groupId === groupId) && overlap(member, startDate, endDate))
      }));
  }

  function scopeGroups(groups, dates, schedule) {
    const scope = state.tableDeptScopeFilter || "all";
    if (scope === "all") return groups;
    return groups.map(({ department, members }) => ({
      department,
      members: members.filter((member) => {
        if (member.deptId === scope) return true;
        return dates.some((dateString) => {
          if (!isMemberActiveOnDateString(member, dateString)) return false;
          const key = getScheduleKeyForDateString(member.id, dateString);
          const shift = getItem("shift", schedule?.[key]?.shift);
          return Boolean(shift && shiftAllowsDepartment(shift, scope));
        });
      })
    })).filter(({ members }) => members.length);
  }

  function splitRows(groups, maxRows) {
    const pages = [];
    let page = [];
    let rows = 0;
    const flush = () => { if (page.length) pages.push(page); page = []; rows = 0; };
    for (const { department, members } of groups) {
      if (!members.length) {
        if (rows >= maxRows) flush();
        page.push({ department, members: [] }); rows += 1; continue;
      }
      for (let i = 0; i < members.length;) {
        if (rows >= maxRows) flush();
        const take = Math.min(maxRows - rows, members.length - i);
        page.push({ department, members: members.slice(i, i + take) });
        rows += take; i += take;
      }
    }
    flush();
    return pages.length ? pages : [[]];
  }

  function chunks(items, size) {
    const result = [];
    for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
    return result.length ? result : [[]];
  }

  function clampInteger(value, fallback, [min, max]) {
    const number = Number.parseInt(value, 10);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, number));
  }

  function orientation() {
    if (preview.orientationMode !== "auto") return preview.orientationMode;
    const datesPerPage = Number.isFinite(preview.datesPerPage) ? preview.datesPerPage : preview.dates.length;
    return datesPerPage <= PRINT_DEFAULTS.portrait.datesPerPage ? "portrait" : "landscape";
  }

  function pageSettings(mode) {
    const defaults = PRINT_DEFAULTS[mode];
    return {
      datesPerPage: clampInteger(preview.datesPerPage, defaults.datesPerPage, PRINT_LIMITS.datesPerPage),
      rowsPerPage: clampInteger(preview.rowsPerPage, defaults.rowsPerPage, PRINT_LIMITS.rowsPerPage)
    };
  }

  function pageStyle(mode, { datesPerPage, rowsPerPage }) {
    const defaults = PRINT_DEFAULTS[mode];
    const rowHeight = Math.min(PRINT_BASE_ROW_HEIGHT_MM, (defaults.contentHeightMm - PRINT_HEADER_HEIGHT_MM) / rowsPerPage);
    const innerHeight = Math.max(2.1, rowHeight - 0.6);
    const dateWidth = Math.max(1, (defaults.contentWidthMm - PRINT_LEFT_COLUMNS_MM) / datesPerPage);
    const defaultDateWidth = (defaults.contentWidthMm - PRINT_LEFT_COLUMNS_MM) / defaults.datesPerPage;
    const dateScale = dateWidth / defaultDateWidth;
    const rowScale = rowHeight / PRINT_BASE_ROW_HEIGHT_MM;
    const fontScale = Math.max(0.5, Math.min(1, dateScale, rowScale));
    const headerHeight = Math.max(4.8, PRINT_HEADER_HEIGHT_MM * Math.max(0.7, Math.min(1, dateScale)));
    const cellPadding = Math.max(0.12, 0.3 * fontScale);
    return [
      `--schedule-print-font-scale:${fontScale.toFixed(3)}`,
      `--schedule-print-row-height:${rowHeight.toFixed(2)}mm`,
      `--schedule-print-inner-height:${innerHeight.toFixed(2)}mm`,
      `--schedule-print-header-height:${headerHeight.toFixed(2)}mm`,
      `--schedule-print-cell-padding:${cellPadding.toFixed(2)}mm`
    ].join(";");
  }

  function tableWidthMm(mode, datesPerPage, actualDates) {
    const contentWidth = PRINT_DEFAULTS[mode].contentWidthMm;
    const dateWidth = (contentWidth - PRINT_LEFT_COLUMNS_MM) / datesPerPage;
    return Math.min(contentWidth, PRINT_LEFT_COLUMNS_MM + dateWidth * actualDates);
  }

  function syncPreviewControls(settings) {
    const orientationSelect = document.getElementById("schedulePrintOrientation");
    const rowsInput = document.getElementById("schedulePrintRowsPerPage");
    const datesInput = document.getElementById("schedulePrintDatesPerPage");
    if (orientationSelect instanceof HTMLSelectElement) orientationSelect.value = preview.orientationMode;
    if (rowsInput instanceof HTMLInputElement) rowsInput.value = String(settings.rowsPerPage);
    if (datesInput instanceof HTMLInputElement) datesInput.value = String(settings.datesPerPage);
  }

  function dateHeader(dateString) {
    const date = toDateObject(dateString);
    const weekdayLabels = window.fyhI18n?.isVietnamese?.() ? ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] : WEEKDAYS;
    return `${date.getMonth() + 1}/${date.getDate()}<span>${weekdayLabels[date.getDay()]}</span>`;
  }

  function renderTable(dates, groups, tableWidth) {
    let html = `<table class="schedule-print-table" style="width:${tableWidth.toFixed(2)}mm"><colgroup><col><col>` + dates.map(() => '<col>').join("") + '</colgroup><thead><tr><th>單位</th><th>姓名</th>';
    html += dates.map((dateString) => {
      const date = toDateObject(dateString);
      const special = state.holidays.some((holiday) => holiday.date === dateString) || date.getDay() === 0 || date.getDay() === 6;
      return `<th class="${special ? "schedule-print-weekend" : ""}">${dateHeader(dateString)}</th>`;
    }).join("") + '</tr></thead><tbody>';
    if (!groups.length) html += `<tr><td class="schedule-print-empty" colspan="${dates.length + 2}">目前沒有符合範圍的人員</td></tr>`;
    for (const { department, members } of groups) {
      if (!members.length) {
        html += `<tr><td class="dept-col">${escapeHtml(department.name)}</td><td class="person-col"></td>${dates.map(() => '<td class="cell inactive-cell"><div class="cell-inner"></div></td>').join("")}</tr>`;
        continue;
      }
      members.forEach((member, index) => {
        html += `<tr>${index === 0 ? `<td class="dept-col" rowspan="${members.length}">${escapeHtml(department.name)}</td>` : ""}<td class="person-col"><div class="member-label">${memberLabel(member)}</div></td>`;
        for (const dateString of dates) {
          if (!isMemberActiveOnDateString(member, dateString)) {
            html += '<td class="cell inactive-cell"><div class="cell-inner"></div></td>'; continue;
          }
          const key = getScheduleKeyForDateString(member.id, dateString);
          html += `<td class="cell">${renderCellInner(key, member.id, dateString, preview.schedule?.[key] || null, true)}</td>`;
        }
        html += '</tr>';
      });
    }
    return html + '</tbody></table>';
  }

  function renderPages() {
    const root = document.querySelector(`#${PREVIEW_ID} .schedule-print-pages`);
    if (!root || !preview) return;
    const mode = orientation();
    const settings = pageSettings(mode);
    const datePages = chunks(preview.dates, settings.datesPerPage);
    const rowPages = splitRows(preview.groups, settings.rowsPerPage);
    const style = pageStyle(mode, settings);
    root.innerHTML = datePages.flatMap((datePage) => {
      const tableWidth = tableWidthMm(mode, settings.datesPerPage, datePage.length);
      return rowPages.map((rowPage) => `<section class="schedule-print-page" data-orientation="${mode}" style="${style}">${renderTable(datePage, rowPage, tableWidth)}</section>`);
    }).join("");
    syncPreviewControls(settings);
    refreshLocalization(document.getElementById(PREVIEW_ID));
  }

  async function loadRange(startDate, endDate) {
    const groups = candidateGroups(startDate, endDate);
    const members = [...new Map(groups.flatMap((group) => group.members.map((member) => [member.id, member]))).values()];
    if (!members.length) return { groups, schedule: {} };
    const payload = await window.schedulerApi.loadScheduleEntries({ startDate, endDate, members: members.map(({ id }) => ({ id })) });
    const raw = payload?.schedule && typeof payload.schedule === "object" ? payload.schedule : {};
    return { groups, schedule: cleanupScheduleEntries(raw, state) };
  }

  function openPreview(startDate, endDate, groups, schedule) {
    const dates = enumerateDateRange(startDate, endDate);
    const group = getCurrentGroup();
    preview = {
      dates,
      groups: scopeGroups(groups, dates, schedule),
      schedule,
      groupName: group?.name || "福圓號",
      orientationMode: "auto",
      rowsPerPage: null,
      datesPerPage: null
    };
    closeModal();
    document.getElementById(PREVIEW_ID)?.remove();
    const root = document.createElement("section");
    root.id = PREVIEW_ID;
    root.innerHTML = `<div class="schedule-print-preview-toolbar"><div><strong>班表列印預覽</strong><span>${startDate} ～ ${endDate}</span></div><div><span class="schedule-print-paper-size">A4</span><label>方向 <select id="schedulePrintOrientation"><option value="auto">自動</option><option value="portrait">直式</option><option value="landscape">橫式</option></select></label><label>每頁人數 <input id="schedulePrintRowsPerPage" type="number" min="1" max="60" step="1" inputmode="numeric"></label><label>每頁日數 <input id="schedulePrintDatesPerPage" type="number" min="1" max="62" step="1" inputmode="numeric"></label><button class="ghost-btn" type="button" data-print-close>返回</button><button class="primary-btn" type="button" data-print-now>列印</button></div></div><div class="schedule-print-pages"></div>`;
    document.body.appendChild(root);
    renderPages();
  }

  function openRangeDialog() {
    if (!canPrint()) { showInfoMessage("沒有班表管理權限"); return; }
    closeCoreActionsMenu();
    const range = getVisibleDateRange();
    openDateRangeActionModal({
      title: "列印班表",
      startDate: range.startDate,
      endDate: range.endDate,
      startId: "schedulePrintStartDate",
      endId: "schedulePrintEndDate",
      actionButton: '<button class="btn-primary" type="button" data-print-range-confirm>預覽列印</button>'
    });
  }

  async function confirmRange(button) {
    const startDate = document.getElementById("schedulePrintStartDate")?.value || "";
    const endDate = document.getElementById("schedulePrintEndDate")?.value || "";
    if (!toDateObject(startDate) || !toDateObject(endDate) || startDate > endDate) { showInfoMessage("請選擇正確的開始日期與結束日期"); return; }
    if (!isScheduleDatePublished(endDate)) { showInfoMessage("列印結束日期不可超過班表公開日期"); return; }
    const text = button.textContent; button.disabled = true; button.textContent = "載入中…";
    try {
      const { groups, schedule } = await loadRange(startDate, endDate);
      openPreview(startDate, endDate, groups, schedule);
    } catch (error) {
      showInfoMessage(`載入列印班表失敗：${error?.message || error}`);
      button.disabled = false; button.textContent = text;
    }
  }

  function doPrint() {
    const mode = orientation();
    let style = document.getElementById(PAGE_STYLE_ID);
    if (!style) { style = document.createElement("style"); style.id = PAGE_STYLE_ID; document.head.appendChild(style); }
    style.textContent = `@page{size:A4 ${mode};margin:0}`;
    document.body.classList.add("schedule-printing");
    requestAnimationFrame(() => window.print());
  }

  function bindEvents() {
    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const confirm = target.closest("[data-print-range-confirm]");
      if (confirm instanceof HTMLButtonElement) { void confirmRange(confirm); return; }
      if (target.closest("[data-print-close]")) { document.getElementById(PREVIEW_ID)?.remove(); preview = null; return; }
      if (target.closest("[data-print-now]")) doPrint();
    }, true);
    document.addEventListener("change", (event) => {
      if (!preview) return;
      const target = event.target;
      if (target instanceof HTMLSelectElement && target.id === "schedulePrintOrientation") {
        preview.orientationMode = target.value;
        renderPages();
        return;
      }
      if (!(target instanceof HTMLInputElement)) return;
      if (target.id === "schedulePrintRowsPerPage") {
        preview.rowsPerPage = clampInteger(target.value, pageSettings(orientation()).rowsPerPage, PRINT_LIMITS.rowsPerPage);
        renderPages();
        return;
      }
      if (target.id === "schedulePrintDatesPerPage") {
        const fallback = pageSettings(orientation()).datesPerPage;
        preview.datesPerPage = clampInteger(target.value, fallback, PRINT_LIMITS.datesPerPage);
        renderPages();
      }
    });
    window.addEventListener("afterprint", () => document.body.classList.remove("schedule-printing"));
  }

  return {
    openRangeDialog,
    bindEvents
  };
})();

function openSchedulePrintRangeDialog() {
  return schedulePrintFeature.openRangeDialog();
}

function bindSchedulePrintEvents() {
  schedulePrintFeature.bindEvents();
}
;

/* ===== renderer-main-pages.js ===== */
/* 首頁與今日訂餐頁渲染。
 * 由 renderer.js 拆分；不變更畫面內容或操作規則。
 */

function renderHomeDashboard() {
  const homeCard = document.getElementById("homeCard");
  if (!homeCard) return;
  if (!isLoggedIn()) {
    homeCard.innerHTML = "";
    return;
  }
  const actorGroup = getActorGroup();
  const showMeal = actorGroup?.mealEnabled && actorGroup?.status === "active";
  homeCard.innerHTML = `
    <header class="home-topbar">
      <div class="home-brand-mark">
        <svg class="home-brand-filter" width="0" height="0" aria-hidden="true" focusable="false"><defs><filter id="homeBrandContrast" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="-0.11745 0.11186 0 0 1.00559  -1.14613 1.13484 0 0 1.01128  -1.06833 1.12569 0 0 0.94265  0 0 0 1 0"/></filter></defs></svg>
        <img class="home-brand-logo" src="https://www.fyh1971.com/archive/image/weblogo/LOGO-3.png" alt="福圓號 SINCE1971" referrerpolicy="no-referrer">
      </div>
      <div class="home-header-actions">
        <div class="home-language-control">${renderLanguageControl()}</div>
        <details class="home-account-menu">
          <summary class="home-account-trigger" aria-label="帳號選單">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"></path></svg>
            <span class="home-account-name">${escapeHtml(getCurrentProfileName() || "使用者")}</span>
            <svg class="home-account-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>
          </summary>
          <div class="home-account-options">
            <button type="button" data-open-change-password="true">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="16" r="3"></circle><path d="m10 14 10-10 2 2-2 2 1 1-3 3-2-2-4 4"></path></svg>
              修改密碼
            </button>
            <button type="button" id="homeSignOutButton">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4H5v16h6M14 8l4 4-4 4M9 12h9"></path></svg>
              登出
            </button>
          </div>
        </details>
      </div>
    </header>
    <main class="home-main">
      <div class="home-action-grid${showMeal ? " home-action-grid-with-meal" : ""}">
      <button class="home-action-card" type="button" data-home-action="schedule">
        <span class="home-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2.5"></rect><path d="M7 3v4M17 3v4M3 10h18"></path><circle cx="8" cy="14" r=".7"></circle><circle cx="12" cy="14" r=".7"></circle><circle cx="16" cy="14" r=".7"></circle><circle cx="8" cy="18" r=".7"></circle><circle cx="12" cy="18" r=".7"></circle><circle cx="16" cy="18" r=".7"></circle></svg></span>
        <span class="home-action-title">班表</span>
      </button>
      ${showMeal ? `<button class="home-action-card" type="button" data-home-action="meal">
        <span class="home-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><g transform="rotate(-40 12 12)"><ellipse cx="7" cy="5.5" rx="3" ry="4.25"></ellipse><path d="M7 9.7V21"></path></g><g transform="rotate(40 12 12)"><path d="M14 2v7c0 2 1.3 3 3 3s3-1 3-3V2M17 2v19"></path></g></svg></span>
        <span class="home-action-title">訂餐</span>
      </button>` : ""}
      <button class="home-action-card" type="button" data-home-action="records">
        <span class="home-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="M12 6.5V12l4.5 2.7"></path></svg></span>
        <span class="home-action-title">簽到簿</span>
      </button>
    </div>
    </main>
    <svg class="home-bottom-waves" aria-hidden="true" viewBox="0 0 1000 160" preserveAspectRatio="none">
      <path d="M0 92 C210 17 353 153 552 120 C738 91 830 32 1000 0 V160 H0Z" fill="#f2dfd0"/>
      <path d="M0 124 C205 60 337 166 554 151 C735 139 895 66 1000 47 V160 H0Z" fill="#e9d1bd" opacity=".73"/>
      <path d="M0 147 C190 113 345 172 577 157 C746 145 887 111 1000 80 V160 H0Z" fill="#dcc0a9" opacity=".27"/>
    </svg>
  `;
}

function renderMealPage() {
  const mealCard = document.getElementById("mealCard");
  if (!mealCard) {
    return;
  }
  if (!isLoggedIn()) {
    mealCard.innerHTML = "";
    return;
  }
  const canAdminMeal = hasAnyGroupPermission("meal_admin");
  const canOrder = getActorGroup()?.mealEnabled && getActorGroup()?.status === "active";
  const status = mealOrderState.status;
  const products = status?.products || [];
  const showEmptyProducts = Boolean(status) && !mealOrderState.loading && products.length === 0;
  const orders = status?.orders || [];
  const pendingItems = Array.isArray(mealOrderState.pendingItems) ? mealOrderState.pendingItems : null;
  const orderQuantityMap = pendingItems
    ? new Map(pendingItems.map((item) => [item.productId, Number(item.quantity || 0)]))
    : new Map(orders.map((item) => [item.product_id, Number(item.quantity || 0)]));
  const orderNoteMap = pendingItems
    ? new Map(pendingItems.map((item) => [item.productId, item.note || ""]))
    : new Map(orders.map((item) => [item.product_id, item.note || ""]));
  const disabled = mealOrderState.loading || !status?.orderingOpen || !status?.attendance?.clock_in_at;
  const unavailableReason = !status
    ? ""
    : status.mealEnabled === false
      ? "此群組未開放訂餐"
      : !status.attendance?.clock_in_at
        ? "今日需先完成上班打卡才能訂餐"
        : !status.orderingOpen
          ? `今日訂餐已於 ${status.cutoffTime} 截止`
          : "";
  mealCard.innerHTML = `
    <div class="clock-page-header">
      <div>
        <p class="home-eyebrow">訂餐</p>
        <h1>${escapeHtml(getCurrentProfileName() || "使用者")}</h1>
        <p class="home-subtitle">訂餐日期：${escapeHtml(status?.orderDate || getTodayDateString())}，截止時間：${escapeHtml(status?.cutoffTime || "--:--")}</p>
      </div>
      ${renderHomeIconButton()}
    </div>
    ${canAdminMeal ? `
      <div class="meal-tabs" role="tablist" aria-label="訂餐頁分頁">
        ${canOrder ? `<button class="ghost-btn page-tab-btn ${mealPageTab === "order" ? "active" : ""}" type="button" role="tab" aria-selected="${mealPageTab === "order" ? "true" : "false"}" data-meal-tab="order">今日訂餐</button>` : ""}
        <button class="ghost-btn page-tab-btn ${mealPageTab === "stats" ? "active" : ""}" type="button" role="tab" aria-selected="${mealPageTab === "stats" ? "true" : "false"}" data-meal-tab="stats">訂餐統計</button>
        <button class="ghost-btn page-tab-btn ${mealPageTab === "settings" ? "active" : ""}" type="button" role="tab" aria-selected="${mealPageTab === "settings" ? "true" : "false"}" data-meal-tab="settings">訂餐設定</button>
      </div>
    ` : ""}
    ${canAdminMeal && mealPageTab === "settings" ? renderMealSettingsSection() : canAdminMeal && mealPageTab === "stats" ? renderMealReportSection() : `
    <section class="records-section meal-order-section">
      ${mealOrderState.error ? `<div class="auth-error clock-error">${escapeHtml(mealOrderState.error)}</div>` : ""}
    ${unavailableReason ? `<div class="auth-error clock-error">${escapeHtml(unavailableReason)}</div>` : ""}
    ${products.length ? `
      <div class="records-table-wrap meal-order-table-wrap">
        <table class="meal-order-table">
          <thead><tr><th>商品</th><th class="meal-price-col">價格</th><th class="meal-quantity-col">數量</th><th>備註</th></tr></thead>
          <tbody>
        ${products.map((product) => `
          <tr>
            <td>${escapeHtml(product.name || "")}${product.is_active === false ? "（已停用）" : ""}</td>
            <td><span class="meal-product-price">$${Number(product.price || 0).toFixed(0)}</span></td>
            <td><input type="number" min="0" step="1" value="${orderQuantityMap.get(product.id) || 0}" data-meal-product-id="${escapeHtml(product.id)}" data-meal-product-price="${Number(product.price || 0)}" ${disabled ? "disabled" : ""}></td>
            <td><input type="text" placeholder="此品項備註" value="${escapeHtml(orderNoteMap.get(product.id) || "")}" data-meal-note-product-id="${escapeHtml(product.id)}" ${disabled ? "disabled" : ""}></td>
          </tr>
        `).join("")}
          </tbody>
        </table>
      </div>
      <div class="meal-summary-row">
        <span data-meal-live-summary>目前合計 ${Number(status?.summary?.totalQuantity || 0)} 份，$${Number(status?.summary?.totalAmount || 0).toFixed(0)}</span>
        <button class="btn-primary" type="button" data-save-today-meal="true" ${disabled ? "disabled" : ""}>儲存訂餐</button>
      </div>
    ` : showEmptyProducts ? '<div class="empty-state">目前沒有可訂購的商品</div>' : ""}
    </section>
    `}
  `;
  applyMealInputLimits();
}
;

/* ===== renderer-records-views.js ===== */
/* 個人記錄、簽到審核、訂餐統計與訂餐設定畫面。
 * 每種畫面只保留一份正式實作。
 */

function formatRecordDateTime(value) {
  return value ? formatClockTime(value) : "-";
}

function renderHomeIconButton() {
  return `<button class="settings-icon-btn page-home-btn" type="button" data-home-action="home" aria-label="返回首頁" title="返回首頁"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button>`;
}

function renderRecordsTabs() {
  const tabs = [
    ["personal", "個人記錄", true],
    ["review", "簽到審核", hasAnyGroupPermission("attendance_review")],
    ["attachments", "附檔管理", hasAnyGroupPermission("attendance_review")]
  ].filter((tab) => tab[2]);
  if (!tabs.some((tab) => tab[0] === recordsState.activeTab)) recordsState.activeTab = "personal";
  return `<div class="record-tabs" role="tablist" aria-label="簽到簿分頁">${tabs.map(([id, label]) => `<button class="ghost-btn page-tab-btn ${recordsState.activeTab === id ? "active" : ""}" type="button" role="tab" aria-selected="${recordsState.activeTab === id ? "true" : "false"}" data-records-tab="${id}">${label}</button>`).join("")}</div>`;
}

function memberOptions(selectedValue, members = state.members) {
  return `<option value="">全部人員</option>${(members || []).map((member) => `<option value="${escapeHtml(member.id)}" ${selectedValue === member.id ? "selected" : ""}>${escapeHtml(member.full_name || member.name || member.employee_code || member.code || "")}</option>`).join("")}`;
}

function departmentOptions(selectedValue) {
  return `<option value="">全部單位</option>${state.departments.map((department) => `<option value="${escapeHtml(department.id)}" ${selectedValue === department.id ? "selected" : ""}>${escapeHtml(department.name)}</option>`).join("")}`;
}

function renderRecordsDateSortButton(direction, scope) {
  const normalized = direction === "asc" ? "asc" : "desc";
  const arrow = normalized === "asc" ? "↑" : "↓";
  const label = normalized === "asc" ? "升冪" : "降冪";
  return `<button class="records-date-sort-btn" type="button" data-record-date-sort="${scope}" aria-label="日期${label}，點擊切換排序" title="日期${label}，點擊切換排序">日期 <span aria-hidden="true">${arrow}</span></button>`;
}

function attendanceReviewGroupOptions(selectedValue) {
  const groups = typeof getSelectableGroups === "function" ? getSelectableGroups() : [];
  return `<option value="">全部群組</option>${groups.map((group) => `<option value="${escapeHtml(group.id)}" ${selectedValue === group.id ? "selected" : ""}>${escapeHtml(group.name)}</option>`).join("")}`;
}

function renderRecordDateCell(dateString) {
  const normalized = String(dateString || "");
  const date = toDateObject(normalized);
  const weekday = date ? getScheduleWeekdayLabel(date.getDay()) : "";
  return `<span class="records-date-value">${escapeHtml(normalized)}</span>${weekday ? `<span class="records-date-weekday">${escapeHtml(weekday)}</span>` : ""}`;
}


function findSegmentItem(segment) {
    const itemId = String(segment?.itemId || "");
    if (!itemId) return null;
    if (segment.category === "shift") return (state.shifts || []).find((item) => item.id === itemId) || null;
    if (segment.category === "leave") return (state.leaves || []).find((item) => item.id === itemId) || null;
    if (segment.category === "overtime") return (state.overtime || []).find((item) => item.id === itemId) || null;
    return null;
  }

function normalizeScheduleSegments(record) {
    const source = Array.isArray(record?.scheduleSegments) ? record.scheduleSegments : [];
    if (source.length) return source.slice(0, 3);
    if (!record?.shiftName) return [];
    const shift = (state.shifts || []).find((item) => item.name === record.shiftName) || null;
    return [{
      category: "shift",
      itemId: shift?.id || "",
      name: record.shiftName,
      color: shift?.color || "#888780",
      textColor: shift?.textColor || ""
    }];
  }

function renderScheduleIcon(record) {
    const segments = normalizeScheduleSegments(record);
    if (!segments.length) return '<div class="cell-inner personal-record-schedule-cell"></div>';
    const hasShift = segments.some((segment) => segment.category === "shift");
    return `<div class="cell-inner personal-record-schedule-cell">${segments.map((segment) => {
      const item = findSegmentItem(segment);
      const color = item?.color || segment.color || (segment.category === "overtime" ? "#D85A30" : "#888780");
      const itemText = item ? getItemTextColor(item, color) : (segment.textColor || textColor(color));
      const segmentCode = String(segment.code || item?.code || "");
      const specialLeaveText = segment.category === "leave" && segmentCode === "0047" && hasShift;
      const regularHolidayWorkClass = segment.category === "leave" && segmentCode === "0036" && hasShift
        ? " regular-holiday-work-seg"
        : "";
      const foreground = specialLeaveText ? "rgb(112, 112, 112)" : itemText;
      const name = item?.name || segment.name || (segment.category === "overtime" ? "加班" : "");
      return `<div class="seg${regularHolidayWorkClass}" style="background-color:${escapeHtml(color)};color:${escapeHtml(foreground)}"><span class="seg-label ${getScheduleSegmentSizeClass({ name }, segments.length)}">${escapeHtml(name)}</span></div>`;
    }).join("")}</div>`;
  }

function attendanceLocationName(location) {
  if (!location || typeof location !== "object") return "";
  return location.name || location.address || location.source || "";
}

function renderPunchLine(label, value, location) {
  if (!value) return "";
  const place = attendanceLocationName(location);
  return `<div class="attendance-punch-line"><span>${escapeHtml(label)} ${escapeHtml(formatRecordDateTime(value))}</span>${place ? `<small>${escapeHtml(place)}</small>` : ""}</div>`;
}

function renderPersonalClockCell(record) {
  const today = record.date === getTodayDateString();
  const editable = today && record.editable !== false && !record.reviewed;
  const lines = [
    renderPunchLine("上班", record.clockIn, record.clockInLocation),
    renderPunchLine("下班", record.clockOut, record.clockOutLocation)
  ].filter(Boolean);
  const buttons = editable ? `<div class="attendance-clock-buttons">
    ${record.clockIn ? "" : `<button class="ghost-btn compact-btn" type="button" data-personal-clock-action="clock_in" data-personal-clock-date="${escapeHtml(record.date)}">上班打卡</button>`}
    ${record.clockOut ? "" : `<button class="ghost-btn compact-btn" type="button" data-personal-clock-action="clock_out" data-personal-clock-date="${escapeHtml(record.date)}">下班打卡</button>`}
  </div>` : "";
  return `<div class="attendance-clock-stack">${lines.join("")}${buttons}</div>`;
}

function renderPersonalHoursInput(record, field) {
  const value = field === "regularHours" && record.clockIn && record.clockOut
    ? 8
    : getPersonalAttendanceValue(record, field);
  const editable = field !== "regularHours" && record.editable !== false && !record.reviewed;
  const displayValue = value === null || value === undefined ? "" : escapeHtml(String(value));
  if (!editable) return `<span class="attendance-hours-value">${displayValue}</span>`;
  return `<input class="attendance-hours-input" type="number" min="0" step="0.5" inputmode="decimal" value="${displayValue}" data-personal-attendance-field="${field}" data-personal-attendance-date="${escapeHtml(record.date)}">`;
}

function renderPersonalNoteInput(record) {
  const value = String(getPersonalAttendanceValue(record, "note") ?? "");
  const overtimeValue = Number(getPersonalAttendanceValue(record, "overtimeHours") || 0);
  const noteRequired = Number.isFinite(overtimeValue) && overtimeValue > 0;
  const showRequiredHint = noteRequired && !value.trim();
  const editable = record.editable !== false && !record.reviewed;
  if (!editable) return escapeHtml(value);
  const requiredAttrs = noteRequired
    ? ' required aria-required="true" placeholder="填寫加班時數時，備註為必填"'
    : "";
  return `<div class="attendance-note-editor"><input class="attendance-note-input" type="text" list="personalAttendanceCommonNotes" value="${escapeHtml(value)}" data-personal-attendance-field="note" data-personal-attendance-date="${escapeHtml(record.date)}"${requiredAttrs}>${showRequiredHint ? '<small class="attendance-note-required-hint">填寫加班時數時，備註為必填</small>' : ""}</div>`;
}

function renderReviewStatus(reviewed) {
  return `<span class="attendance-review-status ${reviewed ? "is-reviewed" : "is-unreviewed"}">${reviewed ? "已審" : "未審"}</span>`;
}

function renderPersonalRecordsSection() {
  ensureRecordsState();
  const filters = recordsState.personalFilters;
  const page = Number(recordsState.personalPage || 1);
  const pageSize = Number(recordsState.personalPageSize || 50);
  const total = Number(recordsState.personalTotal || 0);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return `<section class="records-section">
    <div class="records-admin-toolbar personal-record-toolbar">
      <div class="records-admin-filters personal-record-filters">
        <label class="records-admin-field"><span>開始日期</span><input type="date" value="${escapeHtml(filters.fromDate || "")}" data-personal-record-filter="fromDate" lang="zh-TW"></label>
        <label class="records-admin-field"><span>結束日期</span><input type="date" value="${escapeHtml(filters.toDate || "")}" data-personal-record-filter="toDate" lang="zh-TW"></label>
      </div>
    </div>
    ${attendanceState.error ? `<div class="auth-error">${escapeHtml(attendanceState.error)}</div>` : ""}
    <datalist id="personalAttendanceCommonNotes">${(recordsState.commonAttendanceNotes || []).map((note) => `<option value="${escapeHtml(note)}"></option>`).join("")}</datalist>
    <div class="records-table-wrap"><table class="records-table personal-record-table attendance-ledger-table">
      <thead><tr><th class="personal-record-date-col">${renderRecordsDateSortButton(filters.sortDirection, "personal")}</th><th class="personal-schedule-icon-col">圖示</th><th class="personal-record-shift-col">班別</th><th class="personal-record-clock-col">打卡時間</th><th class="personal-record-hours-col">上班時數</th><th class="personal-record-hours-col">加班時數</th><th class="personal-record-note-col">備註</th><th class="personal-record-attachment-col">附檔</th><th class="personal-record-review-col">審核</th></tr></thead>
      <tbody>${(recordsState.personal || []).map((record) => `<tr class="${record.date === getTodayDateString() ? "is-today-row" : ""}">
        <td class="personal-record-date-col">${renderRecordDateCell(record.date)}</td>
        <td class="personal-schedule-icon-col">${renderScheduleIcon(record)}</td>
        <td class="personal-record-shift-col">${escapeHtml(record.shiftName || "-")}<br><span>${escapeHtml(record.shiftTime || "")}</span></td>
        <td class="personal-record-clock-col">${renderPersonalClockCell(record)}</td>
        <td class="personal-record-hours-col">${renderPersonalHoursInput(record, "regularHours")}</td>
        <td class="personal-record-hours-col">${renderPersonalHoursInput(record, "overtimeHours")}</td>
        <td class="personal-record-note-col">${renderPersonalNoteInput(record)}</td>
        <td class="personal-record-attachment-col">${renderAttachmentCell(record.ownerId || attachmentOwner(),record.date,!record.reviewed && record.editable!==false,record.attachmentCount)}</td>
        <td class="personal-record-review-col">${renderReviewStatus(record.reviewed)}</td>
      </tr>`).join("") || '<tr><td colspan="9">沒有資料</td></tr>'}</tbody>
    </table></div>
    <div class="records-filter-row records-pagination"><button class="ghost-btn compact-btn" type="button" data-personal-record-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>上一頁</button><span>共 ${total} 筆，第 ${page} / ${pages} 頁</span><button class="ghost-btn compact-btn" type="button" data-personal-record-page="${page + 1}" ${page >= pages ? "disabled" : ""}>下一頁</button></div>
  </section>`;
}

function renderMealReportSection() {
    ensureRecordsState();
    const report = recordsState.mealStats || {};
    const filters = recordsState.mealFilters;
    const view = recordsState.mealReportView || "detail";
    const page = Number(report.page || recordsState.mealPage || 1);
    const pageSize = Number(report.pageSize || 50);
    const total = Number(report.total || 0);
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const allDetails = Array.isArray(report.exportDetails) ? report.exportDetails : (report.details || []);
    const details = report.details || [];
    const withWarningNote = (row) => [row.note || "", row.clockDeletedWarning ? "上班打卡已刪除" : ""].filter(Boolean).join("；");
    const itemRows = Array.from(allDetails.reduce((map, row) => {
      const key = `${row.productName || ""}:${Number(row.unitPrice || 0)}`;
      const current = map.get(key) || { productName: row.productName || "", quantity: 0, unitPrice: Number(row.unitPrice || 0), amount: 0 };
      current.quantity += Number(row.quantity || 0);
      current.amount += Number(row.amount || 0);
      map.set(key, current);
      return map;
    }, new Map()).values()).sort((a, b) => String(a.productName).localeCompare(String(b.productName)));
    const memberRows = (Array.isArray(report.memberSummary) ? report.memberSummary : [])
      .slice()
      .sort((a, b) => String(a.employeeName).localeCompare(String(b.employeeName)));
    const table = view === "item"
      ? `<div class="records-table-wrap"><table class="records-table"><thead><tr><th>品項</th><th>數量</th><th>單價</th><th>小計</th></tr></thead><tbody>${itemRows.map((row) => `<tr><td>${escapeHtml(row.productName)}</td><td>${Number(row.quantity || 0)}</td><td>$${Number(row.unitPrice || 0).toFixed(0)}</td><td>$${Number(row.amount || 0).toFixed(0)}</td></tr>`).join("") || '<tr><td colspan="4">沒有訂餐資料</td></tr>'}</tbody></table></div>`
      : view === "member"
        ? `<div class="records-table-wrap"><table class="records-table"><thead><tr><th>姓名</th><th>訂餐日數</th><th>金額</th><th>自付額</th></tr></thead><tbody>${memberRows.map((row) => `<tr><td>${escapeHtml(row.employeeName)}</td><td>${Number(row.days || 0)}</td><td>$${Number(row.amount || 0).toFixed(0)}</td><td>$${Number(row.selfPay || 0).toFixed(0)}</td></tr>`).join("") || '<tr><td colspan="4">沒有訂餐資料</td></tr>'}</tbody></table></div>`
        : `<div class="records-table-wrap"><table class="records-table"><thead><tr><th>日期</th><th>單位</th><th>員工</th><th>品項</th><th>數量</th><th>單價</th><th>小計</th><th>備註</th></tr></thead><tbody>${details.map((row) => `<tr><td>${escapeHtml(row.date || "")}</td><td>${escapeHtml(row.departmentName || "")}</td><td>${escapeHtml(row.employeeName || "")}</td><td>${escapeHtml(row.productName || "")}</td><td>${Number(row.quantity || 0)}</td><td>$${Number(row.unitPrice || 0).toFixed(0)}</td><td>$${Number(row.amount || 0).toFixed(0)}</td><td>${escapeHtml(withWarningNote(row))}</td></tr>`).join("") || '<tr><td colspan="8">沒有訂餐資料</td></tr>'}</tbody></table></div>`;
    return `<section class="records-section">
      <div class="meal-admin-toolbar meal-report-toolbar">
        <div class="meal-toolbar-fields meal-report-fields">
          <label class="meal-toolbar-field meal-field-from">
            <span>開始日期</span>
            <input type="date" value="${escapeHtml(filters.fromDate)}" data-meal-report-filter="fromDate" lang="zh-TW">
          </label>
          <label class="meal-toolbar-field meal-field-to">
            <span>結束日期</span>
            <input type="date" value="${escapeHtml(filters.toDate)}" data-meal-report-filter="toDate" lang="zh-TW">
          </label>
          <label class="meal-toolbar-field meal-field-department">
            <span>單位</span>
            <select data-meal-report-filter="departmentId">${departmentOptions(filters.departmentId)}</select>
          </label>
          <label class="meal-toolbar-field meal-field-member">
            <span>人員</span>
            <select data-meal-report-filter="memberId">${memberOptions(filters.memberId)}</select>
          </label>
          <label class="meal-toolbar-field meal-field-view">
            <span>報表內容</span>
            <select data-meal-report-view>
              <option value="detail" ${view === "detail" ? "selected" : ""}>明細</option>
              <option value="item" ${view === "item" ? "selected" : ""}>品項</option>
              <option value="member" ${view === "member" ? "selected" : ""}>人員</option>
            </select>
          </label>
          <div class="meal-toolbar-field meal-field-export">
            <span aria-hidden="true">操作</span>
            <button class="ghost-btn" type="button" data-export-meal-report="true">匯出 Excel</button>
          </div>
        </div>
      </div>
      ${report.error ? `<div class="auth-error">${escapeHtml(report.error)}</div>` : ""}
      <div class="meal-stats-grid"><div><span>總數量</span><strong>${Number(report.totals?.quantity || 0)}</strong></div><div><span>總金額</span><strong>$ ${Number(report.totals?.amount || 0).toFixed(0)}</strong></div></div>
      ${table}
      ${view === "detail" ? `<div class="records-filter-row records-pagination"><button class="ghost-btn compact-btn" type="button" data-meal-report-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>上一頁</button><span>共 ${total} 筆，第 ${page} / ${pages} 頁</span><button class="ghost-btn compact-btn" type="button" data-meal-report-page="${page + 1}" ${page >= pages ? "disabled" : ""}>下一頁</button></div>` : ""}
    </section>`;
  }

function formatHours(value) {
    const hours = Number(value || 0);
    return Number.isFinite(hours) ? String(hours) : "0";
  }

function formatPunchTime(value) {
    return value ? formatClockTime(value) : "-";
  }

function renderAttendanceReviewToggleIcon(reviewed) {
  return reviewed
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4m0 4h.01"></path><path d="M10.3 4.7 3.9 16a2 2 0 0 0 1.7 3h12.8a2 2 0 0 0 1.7-3L13.7 4.7a2 2 0 0 0-3.4 0Z"></path></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4L19 6"></path></svg>';
}

function renderAttendanceReviewPagination(review) {
  const page = Number(review.page || 1);
  const pageSize = Number(review.pageSize || 50);
  const total = Number(review.total || 0);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return `<div class="records-filter-row records-pagination">
    <button class="ghost-btn compact-btn" type="button" data-attendance-review-page="${page - 1}" ${(page <= 1 || review.loading) ? "disabled" : ""}>上一頁</button>
    <span>共 ${total} 筆，第 ${page} / ${pages} 頁</span>
    <button class="ghost-btn compact-btn" type="button" data-attendance-review-page="${page + 1}" ${(page >= pages || review.loading) ? "disabled" : ""}>下一頁</button>
  </div>`;
}

function renderAttendanceReviewSection() {
  const review = ensureAttendanceReviewState();
  const filters = review.filters;
  const rows = review.rows || [];
  return `<section class="records-section">
    <div class="records-admin-toolbar overtime-review-toolbar attendance-review-toolbar">
      <div class="records-admin-filters overtime-review-filters attendance-review-filters">
        <label class="records-admin-field"><span>開始日期</span><input type="date" value="${escapeHtml(filters.fromDate || "")}" data-attendance-review-filter="fromDate" lang="zh-TW"></label>
        <label class="records-admin-field"><span>結束日期</span><input type="date" value="${escapeHtml(filters.toDate || "")}" data-attendance-review-filter="toDate" lang="zh-TW"></label>
        <label class="records-admin-field"><span>群組</span><select data-attendance-review-filter="groupId">${attendanceReviewGroupOptions(filters.groupId)}</select></label>
        <label class="records-admin-field"><span>人員</span><select data-attendance-review-filter="memberId">${memberOptions(filters.memberId, review.members)}</select></label>
        <label class="records-admin-field"><span>異常</span><select data-attendance-review-filter="issueType"><option value="" ${!filters.issueType ? "selected" : ""}>全部顯示</option>${(review.issueTypes || []).map((type) => `<option value="${escapeHtml(type)}" ${filters.issueType === type ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}</select></label>
        <label class="records-admin-field"><span>狀態</span><select data-attendance-review-filter="status">
          <option value="unreviewed" ${filters.status === "unreviewed" ? "selected" : ""}>未審</option>
          <option value="reviewed" ${filters.status === "reviewed" ? "selected" : ""}>已審</option>
          <option value="all" ${filters.status === "all" ? "selected" : ""}>全部</option>
        </select></label>
      </div>
      <div class="records-admin-actions overtime-review-actions attendance-review-actions">
        <button class="ghost-btn compact-btn" type="button" data-attendance-common-notes="true">常用備註</button>
        <button class="primary-btn compact-btn" type="button" data-attendance-review-batch="reviewed">批次審核</button>
        <button class="ghost-btn compact-btn" type="button" data-attendance-review-batch="returned">批次退回</button>
        <details class="attendance-review-export-menu">
          <summary class="ghost-btn compact-btn">匯出</summary>
          <div class="attendance-review-export-options">
            <button class="ghost-btn compact-btn" type="button" data-export-special-attendance="true">特殊出勤</button>
            <button class="ghost-btn compact-btn" type="button" data-export-attendance-review="true">匯出加班</button>
            <button class="ghost-btn compact-btn" type="button" data-export-attendance-ledger="true">匯出簽到簿</button>
            <button class="ghost-btn compact-btn" type="button" data-print-attendance-review="true">列印簽到簿</button>
          </div>
        </details>
      </div>
    </div>
    ${review.error ? `<div class="auth-error">${escapeHtml(review.error)}</div>` : ""}
    <div class="records-table-wrap">
      <table class="records-table attendance-review-table">
        <thead><tr><th class="attendance-review-check-col"><input type="checkbox" data-attendance-review-check-all></th><th class="attendance-review-date-col">${renderRecordsDateSortButton(filters.sortDirection, "review")}</th><th class="attendance-review-employee-col">員工</th><th class="attendance-schedule-icon-col">圖示</th><th class="attendance-review-shift-col">班別</th><th class="attendance-review-clock-col">打卡時間</th><th class="attendance-review-hours-col">上班時數</th><th class="attendance-review-hours-col">加班時數</th><th class="attendance-review-note-col">備註</th><th class="attendance-review-attachment-col">附檔</th><th class="attendance-review-issue-col">異常</th><th class="attendance-review-status-col">狀態</th><th class="attendance-review-operation-col">操作</th></tr></thead>
        <tbody>${rows.map((row) => {
          const token = `${row.user_id}:${row.work_date}`;
          return `<tr>
            <td class="attendance-review-check-col"><input type="checkbox" data-attendance-review-check="${escapeHtml(token)}"></td>
            <td class="attendance-review-date-col">${renderRecordDateCell(row.work_date)}</td>
            <td class="attendance-review-employee-col">${escapeHtml(row.employee_name || "")}</td>
            <td class="attendance-schedule-icon-col">${renderScheduleIcon(row)}</td>
            <td class="attendance-review-shift-col">${escapeHtml(row.shiftName || "-")}<br><span>${escapeHtml(row.shiftTime || "")}</span></td>
            <td class="attendance-review-clock-col">${renderPunchLine("上班", row.clock_in_at, row.clock_in_location) || "-"}${renderPunchLine("下班", row.clock_out_at, row.clock_out_location)}</td>
            <td class="attendance-review-hours-col">${row.regularHours === null || row.regularHours === undefined ? "" : escapeHtml(String(row.regularHours))}</td>
            <td class="attendance-review-hours-col">${row.overtimeHours === null || row.overtimeHours === undefined ? "" : escapeHtml(String(row.overtimeHours))}</td>
            <td class="attendance-review-note-col">${escapeHtml(row.note || "")}</td>
            <td class="attendance-review-attachment-col">${renderAttachmentCell(row.user_id,row.work_date,false)}</td>
            <td class="attendance-review-issue-col">${escapeHtml((row.issues || []).join("、"))}</td>
            <td class="attendance-review-status-col">${renderReviewStatus(row.reviewed)}</td>
            <td class="attendance-review-operation-col"><div class="attendance-review-row-actions">
              <button class="settings-icon-btn attendance-review-action-btn" type="button" data-edit-attendance-review="${escapeHtml(token)}" aria-label="編輯" title="編輯"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10a2 2 0 0 0-4-4L4 16v4z"></path><path d="M13.5 6.5l4 4"></path></svg></button>
              <button class="settings-icon-btn attendance-review-action-btn attendance-review-toggle ${row.reviewed ? "is-set-unreviewed" : "is-set-reviewed"}" type="button" data-toggle-attendance-review="${escapeHtml(token)}" data-reviewed="${row.reviewed ? "true" : "false"}" aria-label="${row.reviewed ? "設為未審" : "設為已審"}" title="${row.reviewed ? "設為未審" : "設為已審"}">${renderAttendanceReviewToggleIcon(row.reviewed)}</button>
              ${row.id ? `<button class="settings-icon-btn attendance-review-action-btn" type="button" data-view-attendance-history="${escapeHtml(row.id)}" aria-label="歷程" title="歷程"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"></path><path d="M3 4v5h5"></path><path d="M12 7v5l3 2"></path></svg></button>` : ""}
            </div></td>
          </tr>`;
        }).join("") || '<tr><td colspan="13">沒有資料</td></tr>'}</tbody>
      </table>
    </div>
    ${renderAttendanceReviewPagination(review)}
  </section>`;
}

function renderMealSettingsSection() {
    const mealAdmin = recordsState.mealAdmin;
    const subsidy = Number(mealAdmin.settings?.company_subsidy || 55);
    return `<section class="records-section">
      <div class="meal-admin-toolbar meal-settings-toolbar">
        <div class="meal-toolbar-fields meal-settings-fields">
          <label class="meal-toolbar-field meal-settings-toolbar-label">
            <span>群組</span>
            <select data-meal-settings-group>${getAllGroups().filter((group) => hasGroupPermission(group.id, "meal_admin")).map((group) =>
              `<option value="${escapeHtml(group.id)}" ${group.id === mealAdmin.groupId ? "selected" : ""}>${escapeHtml(group.name)}</option>`).join("")}</select>
          </label>
          <label class="meal-toolbar-field meal-settings-toolbar-label">
            <span>截止時間</span>
            <input type="time" value="${escapeHtml(String(mealAdmin.settings?.daily_cutoff_time || "10:30").slice(0, 5))}" data-meal-cutoff-time>
          </label>
          <label class="meal-toolbar-field meal-settings-toolbar-label">
            <span>公司補助（元）</span>
            <input type="number" min="1" step="1" inputmode="numeric" pattern="[1-9][0-9]*" value="${escapeHtml(String(subsidy))}" data-meal-company-subsidy data-last-valid-company-subsidy="${escapeHtml(String(subsidy))}">
          </label>
        </div>
        <div class="meal-toolbar-actions">
          <button class="ghost-btn" type="button" data-add-meal-product="true">新增商品</button>
          <button class="primary-btn" type="button" data-save-meal-settings="true" ${mealAdmin.loading || mealAdmin.error ? "disabled" : ""}>儲存設定</button>
        </div>
      </div>
      ${mealAdmin.error ? `<div class="auth-error">${escapeHtml(mealAdmin.error)}</div>` : ""}
      <div class="meal-settings-table-wrap">
        <table class="meal-settings-table">
          <thead><tr><th class="meal-settings-drag-col"></th><th class="meal-settings-name-col">品項</th><th class="meal-settings-name-col">越文名稱</th><th class="meal-settings-price-col">價格</th><th class="meal-settings-active-col">啟用</th><th class="meal-settings-operation-col">操作</th></tr></thead>
          <tbody>${mealAdmin.products.map((product, index) => `<tr data-meal-product-row="${index}">
            <td class="meal-settings-drag-col"><span class="meal-drag-handle" draggable="true" title="拖曳排序" aria-label="拖曳排序">≡</span></td>
            <td class="meal-settings-name-col"><input type="text" value="${escapeHtml(product.name || "")}" data-meal-product-field="name"></td>
            <td class="meal-settings-name-col"><input type="text" maxlength="60" value="${escapeHtml(product.nameVi || product.name_vi || "")}" data-meal-product-field="nameVi" placeholder="可留空"></td>
            <td class="meal-settings-price-col"><input type="number" min="0" step="1" value="${escapeHtml(String(product.price || 0))}" data-meal-product-field="price"></td>
            <td class="meal-settings-active-col"><input type="checkbox" ${product.is_active !== false ? "checked" : ""} data-meal-product-field="isActive"><input type="hidden" value="${escapeHtml(product.id || "")}" data-meal-product-field="id"></td>
            <td class="meal-settings-operation-col"><button class="settings-icon-btn settings-icon-btn-danger" type="button" data-delete-meal-product="${escapeHtml(String(index))}" aria-label="刪除" title="刪除"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"></path><path d="M9 7V4h6v3"></path><path d="M7 7l1 13h8l1-13"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg></button></td>
          </tr>`).join("") || '<tr><td colspan="5">尚無商品</td></tr>'}</tbody>
        </table>
      </div>
    </section>`;
  }
;

/* ===== renderer-modal-navigation.js ===== */
/* 彈窗、返回鍵與設定頁重新開啟控制。
 * 由 renderer.js 拆分；維持既有全域 bundle 執行方式。
 */

function closeModal() {
  modalContext = {};
  document.getElementById("modalRoot").innerHTML = "";
  hideLeaveTooltip();
}

function hasClosableModal() {
  return Boolean(document.querySelector("#modalRoot .modal-overlay"));
}

function pushAppBackHistoryGuard() {
  if (!window.history?.pushState) {
    return;
  }
  if (!window.history.state || window.history.state.schedulerBackGuard !== true) {
    window.history.replaceState(APP_BACK_HISTORY_STATE, "", window.location.href);
  }
  window.history.pushState(APP_BACK_HISTORY_STATE, "", window.location.href);
}

function handleAppBackNavigation() {
  if (hasClosableModal()) {
    closeModal();
  } else {
    appView = "home";
    renderAll();
  }
  pushAppBackHistoryGuard();
}

function reopenModalFromContext(context) {
  if (!context || typeof context !== "object") {
    return;
  }
  if (context.category === "department-settings") {
    departmentSettingsView = "department";
    openDepartmentSettings();
    restoreSettingsScroll(context);
    return;
  }
  if (context.category === "member-settings") {
    openMemberSettings();
    restoreSettingsScroll(context);
    return;
  }
  if (context.category === "list-settings") {
    openListSettings(context.listCategory);
    restoreSettingsScroll(context);
  }
}

function setModal(content) {
  const root = document.getElementById("modalRoot");
  root.innerHTML = content;
  refreshLocalization(root);
}
;

/* ===== renderer-schedule-ordering.js ===== */
/* 班表單位與人員拖曳排序、捲動位置保存及排序持久化。
 * 由 renderer.js 拆分；維持既有全域 bundle 與功能行為。
 */

function getReorderedVisibleIds(visibleIds, draggedId, targetId, insertAfter) {
  if (!draggedId || !targetId || draggedId === targetId || !visibleIds.includes(draggedId) || !visibleIds.includes(targetId)) {
    return visibleIds;
  }
  const reorderedIds = visibleIds.filter((id) => id !== draggedId);
  const targetIndex = reorderedIds.indexOf(targetId);
  if (targetIndex < 0) {
    return visibleIds;
  }
  reorderedIds.splice(targetIndex + (insertAfter ? 1 : 0), 0, draggedId);
  return reorderedIds;
}

function applyVisibleOrderById(items, visibleIds) {
  const orderedQueue = visibleIds.slice();
  const orderedById = new Map(items.map((item) => [item.id, item]));
  const visibleIdSet = new Set(visibleIds);
  return items.map((item) => {
    if (!visibleIdSet.has(item.id)) {
      return item;
    }
    const nextId = orderedQueue.shift();
    return orderedById.get(nextId) || item;
  });
}

function captureScheduleViewport() {
  return { scrollX: window.scrollX || 0, scrollY: window.scrollY || 0 };
}

function restoreScheduleViewport(viewport) {
  requestAnimationFrame(() => {
    window.scrollTo(viewport?.scrollX || 0, viewport?.scrollY || 0);
    syncStickyHeaderScroll();
  });
}

function getScheduleTableOrderIds(category) {
  const items = category === "department" ? state.departments : state.members;
  return items.filter((item) => !item.deleted).map((item) => item.id);
}

async function persistScheduleTableOrder(category) {
  try {
    await window.schedulerApi.reorderSettings(category, getScheduleTableOrderIds(category));
    return true;
  } catch (error) {
    setSaveStatus(`排序儲存失敗：${error.message}`);
    return false;
  }
}

async function persistScheduleTableMemberDepartment(member, previousEmployeeCode = "") {
  if (!member) {
    return false;
  }
  try {
    await window.schedulerApi.syncMemberProfile(member, previousEmployeeCode || member.code || "");
    return true;
  } catch (error) {
    setSaveStatus(`人員單位儲存失敗：${error.message}`);
    return false;
  }
}

async function finishScheduleTableOrderChange(viewport, category) {
  renderAll();
  restoreScheduleViewport(viewport);
  return persistScheduleTableOrder(category);
}

async function reorderScheduleTableDepartment(draggedId, targetId, insertAfter = false) {
  const visibleIds = getVisibleTableGroups().map(({ department }) => department.id);
  const nextVisibleIds = getReorderedVisibleIds(visibleIds, draggedId, targetId, insertAfter);
  if (nextVisibleIds.join("|") === visibleIds.join("|")) {
    return false;
  }
  const viewport = captureScheduleViewport();
  state.departments = applyVisibleOrderById(state.departments, nextVisibleIds);
  await finishScheduleTableOrderChange(viewport, "department");
  return true;
}

async function reorderScheduleTableMember(draggedMemberId, targetMemberId, insertAfter = false) {
  const draggedMember = state.members.find((member) => member.id === draggedMemberId);
  const targetMember = state.members.find((member) => member.id === targetMemberId);
  if (!draggedMember || !targetMember || draggedMemberId === targetMemberId) {
    return false;
  }

  const targetDepartmentId = getMemberHomeDeptId(targetMember);
  if (!targetDepartmentId) {
    return false;
  }

  const remainingMembers = state.members.filter((member) => member.id !== draggedMemberId);
  const targetIndex = remainingMembers.findIndex((member) => member.id === targetMemberId);
  if (targetIndex < 0) {
    return false;
  }

  const previousDepartmentId = getMemberHomeDeptId(draggedMember);
  const movedMember = {
    ...draggedMember,
    deptId: targetDepartmentId
  };
  remainingMembers.splice(targetIndex + (insertAfter ? 1 : 0), 0, movedMember);
  state.members = remainingMembers;
  currentMember = resolveCurrentMember();
  clearScheduleRangeSelection();
  renderAll();
  if (previousDepartmentId !== targetDepartmentId) {
    await persistScheduleTableMemberDepartment(movedMember, draggedMember.code);
  }
  await persistScheduleTableOrder("member");
  return true;
}

async function moveScheduleTableMemberToDepartment(memberId, departmentId) {
  const draggedMember = state.members.find((member) => member.id === memberId);
  const targetDepartment = state.departments.find((department) => department.id === departmentId);
  if (!draggedMember || !targetDepartment || getMemberHomeDeptId(draggedMember) === departmentId) {
    return false;
  }

  const viewport = captureScheduleViewport();
  const remainingMembers = state.members.filter((member) => member.id !== memberId);
  const departmentOrder = new Map(state.departments.map((department, index) => [department.id, index]));
  let insertionIndex = -1;

  for (let index = remainingMembers.length - 1; index >= 0; index -= 1) {
    if (getMemberHomeDeptId(remainingMembers[index]) === departmentId) {
      insertionIndex = index + 1;
      break;
    }
  }

  if (insertionIndex < 0) {
    const targetOrder = departmentOrder.get(departmentId) ?? Number.MAX_SAFE_INTEGER;
    insertionIndex = remainingMembers.findIndex((member) => {
      const memberOrder = departmentOrder.get(getMemberHomeDeptId(member)) ?? Number.MAX_SAFE_INTEGER;
      return memberOrder > targetOrder;
    });
    if (insertionIndex < 0) insertionIndex = remainingMembers.length;
  }

  const movedMember = { ...draggedMember, deptId: departmentId };
  remainingMembers.splice(insertionIndex, 0, movedMember);
  state.members = remainingMembers;
  currentMember = resolveCurrentMember();
  clearScheduleRangeSelection();
  renderAll();
  restoreScheduleViewport(viewport);
  await persistScheduleTableMemberDepartment(movedMember, draggedMember.code);
  await persistScheduleTableOrder("member");
  return true;
}
;

/* ===== renderer-schedule-keyboard.js ===== */
/* 班表欄列、範圍選取與鍵盤剪貼簿控制。
 * 由 renderer.js 拆分；維持既有全域 bundle 執行方式。
 */


let scheduleRangeAutoScrollController = null;
let scheduleHeaderColumnAutoScrollController = null;

function getScheduleRangeAutoScrollBounds() {
  const tableWrap = document.getElementById("tableWrap");
  if (!(tableWrap instanceof HTMLElement)) return null;
  const rect = tableWrap.getBoundingClientRect();
  const rootStyle = getComputedStyle(document.documentElement);
  const frozenWidth = parseFloat(rootStyle.getPropertyValue("--schedule-frozen-width")) || 0;
  const stickyHeader = document.getElementById("tableStickyHeader");
  const stickyBottom = stickyHeader?.getBoundingClientRect?.().bottom || 0;
  return {
    left: Math.min(rect.right, rect.left + frozenWidth),
    right: rect.right,
    top: Math.max(rect.top, stickyBottom, 0),
    bottom: Math.min(rect.bottom, window.innerHeight || document.documentElement.clientHeight || rect.bottom)
  };
}

function updateScheduleRangeFocusAtPointer(pointer, tableWrap) {
  if (!pointer || !tableWrap || typeof document.elementFromPoint !== "function") return;
  const rect = tableWrap.getBoundingClientRect();
  const rootStyle = getComputedStyle(document.documentElement);
  const frozenWidth = parseFloat(rootStyle.getPropertyValue("--schedule-frozen-width")) || 0;
  const stickyHeader = document.getElementById("tableStickyHeader");
  const stickyBottom = stickyHeader?.getBoundingClientRect?.().bottom || 0;
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || rect.bottom;
  const sampleX = Math.min(rect.right - 2, Math.max(rect.left + frozenWidth + 2, pointer.x));
  const sampleY = Math.min(
    Math.min(rect.bottom - 2, viewportHeight - 2),
    Math.max(Math.max(rect.top + 2, stickyBottom + 2), pointer.y)
  );
  const target = document.elementFromPoint(sampleX, sampleY);
  const cell = target instanceof Element ? target.closest("#mainTable .cell") : null;
  if (!(cell instanceof HTMLElement) || !cell.dataset.memberId || !cell.dataset.date) return;
  setScheduleRangeSelection(scheduleRangeSelection.anchor, getScheduleCellPoint(cell));
}

function applyScheduleRangeAutoScroll({ deltaX, deltaY, pointer }) {
  const tableWrap = document.getElementById("tableWrap");
  if (!(tableWrap instanceof HTMLElement)) return false;
  let changed = false;
  const maxScrollLeft = Math.max(0, tableWrap.scrollWidth - tableWrap.clientWidth);
  const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, tableWrap.scrollLeft + deltaX));
  if (Math.abs(nextScrollLeft - tableWrap.scrollLeft) > 0.1) {
    tableWrap.scrollLeft = nextScrollLeft;
    syncStickyHeaderScroll();
    changed = true;
  }
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
  const pageHeight = Math.max(document.documentElement.scrollHeight || 0, document.body?.scrollHeight || 0);
  const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;
  const maxScrollY = Math.max(0, pageHeight - viewportHeight);
  const nextScrollY = Math.min(maxScrollY, Math.max(0, currentScrollY + deltaY));
  if (Math.abs(nextScrollY - currentScrollY) > 0.1) {
    window.scrollTo(window.scrollX || 0, nextScrollY);
    changed = true;
  }
  if (changed) updateScheduleRangeFocusAtPointer(pointer, tableWrap);
  return changed;
}

function getScheduleRangeAutoScrollController() {
  if (!scheduleRangeAutoScrollController) {
    scheduleRangeAutoScrollController = createFixedEdgeAutoScrollController({
      isActive: () => scheduleDragSelecting && Boolean(scheduleRangeSelection),
      getBounds: getScheduleRangeAutoScrollBounds,
      onStep: applyScheduleRangeAutoScroll,
      horizontal: true,
      vertical: true,
      edgeSize: 56,
      speedX: 24,
      speedY: 18
    });
  }
  return scheduleRangeAutoScrollController;
}

function scheduleRangeAutoScroll(x, y) {
  getScheduleRangeAutoScrollController().updatePointer(x, y);
}

function stopScheduleRangeAutoScroll() {
  scheduleRangeAutoScrollController?.stop();
}


function getScheduleHeaderColumnAutoScrollBounds() {
  const tableWrap = document.getElementById("tableWrap");
  const stickyHeader = document.getElementById("tableStickyHeader");
  if (!(tableWrap instanceof HTMLElement) || !(stickyHeader instanceof HTMLElement)) return null;
  const rect = tableWrap.getBoundingClientRect();
  const headerRect = stickyHeader.getBoundingClientRect();
  const rootStyle = getComputedStyle(document.documentElement);
  const frozenWidth = parseFloat(rootStyle.getPropertyValue("--schedule-frozen-width")) || 0;
  return {
    left: Math.min(rect.right, rect.left + frozenWidth),
    right: rect.right,
    top: headerRect.top,
    bottom: headerRect.bottom
  };
}

function updateScheduleHeaderColumnFocusAtPointer(pointer) {
  if (!pointer || typeof document.elementFromPoint !== "function") return;
  const tableWrap = document.getElementById("tableWrap");
  const stickyHeader = document.getElementById("tableStickyHeader");
  if (!(tableWrap instanceof HTMLElement) || !(stickyHeader instanceof HTMLElement)) return;
  const rect = tableWrap.getBoundingClientRect();
  const headerRect = stickyHeader.getBoundingClientRect();
  const rootStyle = getComputedStyle(document.documentElement);
  const frozenWidth = parseFloat(rootStyle.getPropertyValue("--schedule-frozen-width")) || 0;
  const sampleX = Math.min(rect.right - 2, Math.max(rect.left + frozenWidth + 2, pointer.x));
  const sampleY = Math.min(headerRect.bottom - 2, Math.max(headerRect.top + 2, pointer.y));
  const target = document.elementFromPoint(sampleX, sampleY);
  const column = target instanceof Element ? target.closest("[data-schedule-column]") : null;
  if (!(column instanceof HTMLElement)) return;
  const col = Number(column.dataset.scheduleColumn);
  if (Number.isInteger(col)) selectScheduleColumn(col, true);
}

function applyScheduleHeaderColumnAutoScroll({ deltaX, pointer }) {
  const tableWrap = document.getElementById("tableWrap");
  if (!(tableWrap instanceof HTMLElement)) return false;
  const maxScrollLeft = Math.max(0, tableWrap.scrollWidth - tableWrap.clientWidth);
  const nextScrollLeft = Math.min(maxScrollLeft, Math.max(0, tableWrap.scrollLeft + deltaX));
  if (Math.abs(nextScrollLeft - tableWrap.scrollLeft) <= 0.1) return false;
  tableWrap.scrollLeft = nextScrollLeft;
  syncStickyHeaderScroll();
  updateScheduleHeaderColumnFocusAtPointer(pointer);
  return true;
}

function getScheduleHeaderColumnAutoScrollController() {
  if (!scheduleHeaderColumnAutoScrollController) {
    scheduleHeaderColumnAutoScrollController = createFixedEdgeAutoScrollController({
      isActive: () => scheduleHeaderDragSelection?.type === "column",
      getBounds: getScheduleHeaderColumnAutoScrollBounds,
      onStep: applyScheduleHeaderColumnAutoScroll,
      horizontal: true,
      vertical: false,
      edgeSize: 56,
      speedX: 24
    });
  }
  return scheduleHeaderColumnAutoScrollController;
}

function scheduleHeaderColumnAutoScroll(x, y) {
  getScheduleHeaderColumnAutoScrollController().updatePointer(x, y);
}

function stopScheduleHeaderColumnAutoScroll() {
  scheduleHeaderColumnAutoScrollController?.stop();
}

function beginScheduleHeaderColumnSelection(event) {
  if (event.button !== 0) {
    return;
  }
  const target = event.target instanceof Element ? event.target.closest("[data-schedule-column]") : null;
  if (!(target instanceof HTMLElement) || !canEditSchedule() || state.tableView !== "member" || state.selected.type) {
    return;
  }
  const col = Number(target.dataset.scheduleColumn);
  if (!Number.isInteger(col)) {
    return;
  }
  selectScheduleColumn(col, event.shiftKey);
  scheduleHeaderDragSelection = { type: "column" };
  scheduleHeaderColumnAutoScroll(event.clientX, event.clientY);
  event.preventDefault();
}

function updateScheduleHeaderColumnSelection(event) {
  if (scheduleHeaderDragSelection?.type !== "column") return;
  if (typeof event.buttons === "number" && (event.buttons & 1) === 0) {
    endScheduleRangeSelection();
    return;
  }
  scheduleHeaderColumnAutoScroll(event.clientX, event.clientY);
  const target = event.target instanceof Element ? event.target.closest("[data-schedule-column]") : null;
  if (!(target instanceof HTMLElement)) return;
  const col = Number(target.dataset.scheduleColumn);
  if (Number.isInteger(col)) selectScheduleColumn(col, true);
}

function selectScheduleRowFromMemberCell(cell, extend = false) {
  const row = Number(cell?.dataset?.rowIndex);
  return Number.isInteger(row) && selectScheduleRow(row, extend);
}

function beginScheduleRangeSelection(event) {
  if (event.button !== 0) {
    return;
  }
  const cell = getScheduleCellFromEvent(event);
  if (!cell) {
    return;
  }
  const point = getScheduleCellPoint(cell);
  if (event.shiftKey && isValidScheduleCellPoint(scheduleRangeSelection?.anchor)) {
    setScheduleRangeSelection(scheduleRangeSelection.anchor, point);
  } else {
    setScheduleRangeSelection(point);
  }
  scheduleDragSelecting = true;
  scheduleSuppressNextCellClick = true;
  scheduleRangeAutoScroll(event.clientX, event.clientY);
  event.preventDefault();
}

function updateScheduleRangeSelection(event) {
  if (!scheduleDragSelecting || !scheduleRangeSelection) return;
  if (typeof event.buttons === "number" && (event.buttons & 1) === 0) {
    endScheduleRangeSelection();
    return;
  }
  scheduleRangeAutoScroll(event.clientX, event.clientY);
  const cell = getScheduleCellFromEvent(event);
  if (cell) setScheduleRangeSelection(scheduleRangeSelection.anchor, getScheduleCellPoint(cell));
}

function handleScheduleRangeSelectionMouseLeave(event) {
  if (scheduleHeaderDragSelection?.type === "column" && typeof event.buttons === "number" && (event.buttons & 1) === 1) {
    scheduleHeaderColumnAutoScroll(event.clientX, event.clientY);
    return;
  }
  if (scheduleDragSelecting && typeof event.buttons === "number" && (event.buttons & 1) === 1) {
    scheduleRangeAutoScroll(event.clientX, event.clientY);
    return;
  }
  endScheduleRangeSelection();
}

function endScheduleRangeSelection() {
  scheduleDragSelecting = false;
  scheduleHeaderDragSelection = null;
  stopScheduleRangeAutoScroll();
  stopScheduleHeaderColumnAutoScroll();
}

function clearSelectedChip() {
  if (!state.selected.type) {
    return false;
  }
  state.selected = { type: null, id: null };
  clearScheduleRangeSelection();
  renderToolbar();
  renderTable();
  return true;
}

async function handleScheduleGridKeydown(event) {
  if (event.key === "Escape"
    && !document.querySelector("#modalRoot .modal-overlay")
    && !isTypingTarget(event.target)
    && canEditSchedule()
    && clearSelectedChip()) {
    event.preventDefault();
    return;
  }
  if (document.querySelector("#modalRoot .modal-overlay")
    || isTypingTarget(event.target)
    || !canEditSchedule()) {
    return;
  }
  const key = event.key.toLowerCase();
  if ((event.ctrlKey || event.metaKey) && (key === "z" || key === "y")) {
    event.preventDefault();
    const redoRequested = key === "y" || event.shiftKey;
    await (redoRequested ? redoSchedule() : undoSchedule());
    return;
  }
  if (state.tableView !== "member" || !scheduleRangeSelection) {
    return;
  }
  if (key === "delete" || key === "backspace") {
    event.preventDefault();
    await clearSelectedScheduleCells().catch(error => showInfoMessage(error.message));
    return;
  }
  if (!event.ctrlKey && !event.metaKey) {
    return;
  }
  if (key === "c") {
    event.preventDefault();
    copyScheduleRangeToClipboard();
    return;
  }
  if (key === "x") {
    event.preventDefault();
    if (!copyScheduleRangeToClipboard()) {
      return;
    }
    await clearSelectedScheduleCells().catch(error => showInfoMessage(error.message));
    return;
  }
  if (key === "v") {
    event.preventDefault();
    await pasteScheduleClipboard().catch(error => showInfoMessage(error.message));
    return;
  }
}
;

/* ===== renderer-attendance-page.js ===== */
/* 簽到簿表格內的定位與上、下班打卡控制。 */

function formatClockTime(value) {
  if (!value) return "--:--";
  return new Intl.DateTimeFormat("zh-TW", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Taipei"
  }).format(new Date(value));
}

function getBrowserPosition() {
  const userAgent = navigator.userAgent || "";
  const isTablet = /iPad|Tablet|Silk/i.test(userAgent)
    || (/Android/i.test(userAgent) && !/Mobile|Mobi/i.test(userAgent));
  const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches;
  const narrowTouch = !isTablet && coarsePointer && navigator.maxTouchPoints > 0
    && Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight) <= 820;
  const isPhone = Boolean(navigator.userAgentData?.mobile || narrowTouch
    || (!isTablet && /Android|iPhone|iPod|Windows Phone|Mobi|Mobile/i.test(userAgent)));
  if (!isPhone) return Promise.resolve({});
  if (!navigator.geolocation) {
    return Promise.resolve({ geolocationError: "手機瀏覽器無法使用定位，請開啟定位服務或改用支援定位的瀏覽器" });
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy
      }),
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? "手機定位權限未開啟，請允許瀏覽器定位後再打卡"
          : error.code === error.TIMEOUT
            ? "手機定位逾時，請到空曠處或重新開啟定位後再打卡"
            : "手機無法取得 GPS 定位，請確認定位服務已開啟";
        resolve({ geolocationError: message });
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

function attendanceClockFailureReason(error) {
  const message = String(error?.message || error || "").trim();
  if (!message) return "無法取得失敗原因，請重新嘗試或洽管理員";
  if (/Failed to fetch|NetworkError|Load failed|Network request failed|fetch failed|ERR_CONNECTION_RESET|HTTP 50[234]/i.test(message)) {
    return "無法連線到打卡服務，請檢查網路後重試";
  }
  if (/HTTP 40[13]|Invalid JWT|JWT expired|Unauthorized/i.test(message)) {
    return "登入狀態已失效，請重新登入";
  }
  if (/HTTP 429/i.test(message)) return "打卡請求過於頻繁，請稍後再試";
  return message;
}

async function submitAttendanceClock(action, workDate) {
  if (!isLoggedIn()) {
    openSignInDialog();
    return;
  }
  if (workDate !== getTodayDateString()) {
    showInfoMessage("只能在今天的紀錄列打卡");
    return;
  }
  if (attendanceState.saving) return;
  const label = action === "clock_in" ? "上班" : "下班";
  const confirmed = await confirmAction("確定要" + label + "打卡嗎？");
  if (!confirmed) return;
  attendanceState = { saving: true, error: "" };
  renderAll();
  try {
    const position = await getBrowserPosition();
    const response = await window.schedulerApi.clockAttendance(action, position);
    if (response?.ok === false) {
      throw new Error(response.message || "打卡服務未接受本次打卡");
    }
  } catch (error) {
    attendanceState = { saving: false, error: attendanceClockFailureReason(error) };
    showInfoMessage(label + "打卡失敗：" + attendanceState.error);
    renderAll();
    return;
  }
  attendanceState = { saving: false, error: "" };
  try {
    await loadRecordsPage();
    showInfoMessage(label + "打卡完成");
  } catch (error) {
    showInfoMessage(label + "打卡已完成，但畫面更新失敗，請重新整理確認紀錄");
    renderAll();
  }
}
;

/* ===== renderer-meal-page.js ===== */
/* 今日訂餐資料讀取、即時計算與儲存控制。
 * 由 renderer.js 拆分；維持既有全域 bundle 執行方式。
 */

const MEAL_QUANTITY_ERROR = "訂餐數量只能輸入 0 或正整數";
const MEAL_SUBSIDY_ERROR = "公司補助只能輸入正整數";

function isMealQuantityInput(target) {
    return target instanceof HTMLInputElement && Boolean(target.dataset.mealProductId);
  }

function isCompanySubsidyInput(target) {
    return target instanceof HTMLInputElement && target.dataset.mealCompanySubsidy !== undefined;
  }

function rejectInput(input, event, message) {
    event?.preventDefault?.();
    event?.stopImmediatePropagation?.();
    input.setCustomValidity(message);
    input.reportValidity();
  }

function rejectQuantityInput(input, event) {
    rejectInput(input, event, MEAL_QUANTITY_ERROR);
  }

function validateMealOrderItems(items) {
    const products = mealOrderState.status?.products || [];
    const oldOrders = mealOrderState.status?.orders || [];
    for (const item of items) {
      if (!Number.isFinite(item.quantity) || item.quantity < 0 || !Number.isInteger(item.quantity)) {
        throw new Error("訂餐數量必須是 0 或正整數");
      }
      const product = products.find((row) => row.id === item.productId);
      const oldOrder = oldOrders.find((row) => row.product_id === item.productId);
      if (product?.is_active === false && item.quantity > Number(oldOrder?.quantity || 0)) {
        throw new Error("停用品項只能減少或取消，不可增加數量");
      }
    }
  }

function applyMealInputLimits() {
    const products = mealOrderState.status?.products || [];
    const orders = mealOrderState.status?.orders || [];
    document.querySelectorAll("[data-meal-product-id]").forEach((input) => {
      if (!(input instanceof HTMLInputElement)) return;
      input.min = "0";
      input.step = "1";
      input.inputMode = "numeric";
      input.pattern = "[0-9]*";
      input.dataset.lastValidMealQuantity = /^\d+$/.test(input.value) ? input.value : "0";
      input.setCustomValidity("");

      const product = products.find((row) => row.id === input.dataset.mealProductId);
      const oldOrder = orders.find((row) => row.product_id === input.dataset.mealProductId);
      if (product?.is_active === false) {
        input.max = String(Number(oldOrder?.quantity || 0));
        input.title = `停用品項最多保留原訂數量 ${Number(oldOrder?.quantity || 0)}`;
      }
    });
  }

function syncCurrentGroupMealAvailability(status) {
  if (typeof status?.mealEnabled !== "boolean") return;
  const actorGroup = getActorGroup();
  if (actorGroup) actorGroup.mealEnabled = status.mealEnabled;
}

async function loadTodayMealOrder() {
  if (!isLoggedIn()) {
    return;
  }
  const loadSequence = ++mealOrderLoadSequence;
  mealOrderState = { ...mealOrderState, loading: true, error: "" };
  renderAll();
  try {
    const status = await window.schedulerApi.getTodayMealOrder();
    if (loadSequence !== mealOrderLoadSequence) return;
    syncCurrentGroupMealAvailability(status);
    mealOrderState = { loading: false, status, error: "" };
  } catch (error) {
    if (loadSequence !== mealOrderLoadSequence) return;
    mealOrderState = { loading: false, status: null, error: error.message || "讀取訂餐狀態失敗" };
  }
  renderAll();
}

function readMealOrderItems() {
  return Array.from(document.querySelectorAll("[data-meal-product-id]")).map((input) => {
    const productId = input.dataset.mealProductId || "";
    const noteInput = document.querySelector(`[data-meal-note-product-id="${CSS.escape(productId)}"]`);
    return {
      productId,
      quantity: Number(input.value || 0),
      note: noteInput?.value || ""
    };
  });
}

function getMealOrderLiveSummary() {
  return Array.from(document.querySelectorAll("[data-meal-product-id]")).reduce((summary, input) => {
    const quantity = Math.max(0, Math.floor(Number(input.value || 0) || 0));
    const price = Number(input.dataset.mealProductPrice || 0) || 0;
    summary.quantity += quantity;
    summary.amount += quantity * price;
    return summary;
  }, { quantity: 0, amount: 0 });
}

function updateMealOrderLiveSummary() {
  const summaryElement = document.querySelector("[data-meal-live-summary]");
  if (!summaryElement) return;
  const summary = getMealOrderLiveSummary();
  summaryElement.textContent = `目前合計 ${summary.quantity} 份，${summary.amount.toFixed(0)}`;
  refreshLocalization(summaryElement);
}

async function saveTodayMealOrder() {
    if (mealOrderState.loading) return;
    const items = readMealOrderItems();
    try {
      validateMealOrderItems(items);
    } catch (error) {
      mealOrderState = { ...mealOrderState, error: error.message || "訂餐資料錯誤" };
      renderAll();
      return;
    }

    const hadOrder = (mealOrderState.status?.orders || []).length > 0;
    const cancelling = hadOrder && !items.some((item) => item.quantity > 0);
    if (cancelling) {
      const confirmed = await confirmAction("所有品項都是 0，確定要取消今日整張訂單嗎？");
      if (!confirmed) return;
    }

    // 儲存期間重新渲染時沿用本次輸入，避免成功提示出現前欄位跳回舊值。
    mealOrderState = { ...mealOrderState, loading: true, error: "", pendingItems: items };
    renderAll();
    try {
      const status = await window.schedulerApi.saveTodayMealOrder({ items });
      syncCurrentGroupMealAvailability(status);
      mealOrderState = { loading: false, status, error: "", pendingItems: null };
      showInfoMessage(cancelling ? "今日訂餐已取消" : "訂餐已儲存");
    } catch (error) {
      mealOrderState = { ...mealOrderState, loading: false, error: error.message || "儲存訂餐失敗" };
    }
    renderAll();
  }
;

/* ===== renderer-records-page.js ===== */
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
;

/* ===== renderer-attachments.js ===== */
/* 簽到附件共用介面與操作。正式檔案權限一律由 attendance-attachments Edge Function 驗證。 */
let pendingAttendanceFiles=[];
let attachmentWorkDate="";
// 使用統一詞庫翻譯動態更新的上傳進度、操作結果與錯誤訊息。
function attachmentTranslate(message){
  const text=String(message??"");
  return window.fyhI18n?.translate?.(text)??text;
}
function ensureAttachmentState(){
  ensureRecordsState();
  recordsState.attachmentCounts ||= {};
  recordsState.attachmentManager ||= {
    loaded:false,loading:false,rows:[],total:0,page:1,pageSize:50,usage:{usedBytes:0,limitBytes:21474836480},
    filters:{fromDate:addDaysToDateString(getTodayDateString(),-30),toDate:getTodayDateString()},error:""
  };
  return recordsState.attachmentManager;
}
function attachmentOwner(){return window.schedulerApi.getAuthContext()?.session?.user?.id||"";}
function attachmentSize(bytes){
  const n=Number(bytes)||0;
  return n>=1073741824?(n/1073741824).toFixed(2)+" GB"
    :n>=1048576?(n/1048576).toFixed(2)+" MB":(n/1024).toFixed(1)+" KB";
}
function attachmentIcon(kind){
  if(kind==="upload")return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 17v3h16v-3"/></svg>';
  if(kind==="clip")return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 11.5-8.5 8.5a6 6 0 0 1-8.5-8.5L13 2.5a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8l8.4-8.4"/></svg>';
  if(kind==="view")return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.2"/><path d="m15.4 15.4 5.2 5.2"/></svg>';
  if(kind==="delete")return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-.8 13H6.8L6 7m4 4v6m4-6v6"/></svg>';
  return "";
}
function attachmentActionButton(action,id){
  const attr=escapeHtml(id);
  if(action==="view")return '<button class="settings-icon-btn attachment-action-btn" type="button" aria-label="查看／下載" data-att-view="'+attr+'">'+attachmentIcon("view")+'</button>';
  if(action==="delete")return '<button class="settings-icon-btn attachment-action-btn" type="button" aria-label="刪除" data-att-delete="'+attr+'">'+attachmentIcon("delete")+'</button>';
  return "";
}
function renderAttachmentCell(owner,date,editable,serverCount){
  ensureAttachmentState();
  const count=Number.isInteger(serverCount) && serverCount>=0
    ? serverCount
    : (recordsState.attachmentCounts[owner+":"+date]||0);
  return '<span class="attachment-cell">'
    +(editable?'<button class="settings-icon-btn attachment-icon-btn" type="button" aria-label="上傳檔案" data-att-upload="'+escapeHtml(date)+'">'+attachmentIcon("upload")+'</button>':"")
    +(count?'<button class="settings-icon-btn attachment-icon-btn" type="button" aria-label="查看附件" data-att-day="'+escapeHtml(owner+":"+date)+'">'+attachmentIcon("clip")+'<sup>'+count+'</sup></button>':"")
    +'</span>';
}
async function refreshAttachmentCounts(rows,personal){
  const owner=attachmentOwner();
  ensureAttachmentState();
  const days=(rows||[]).map(x=>({ownerId:personal?owner:x.user_id,date:personal?x.date:x.work_date}))
    .filter(x=>x.ownerId&&x.date&&!Object.prototype.hasOwnProperty.call(recordsState.attachmentCounts,x.ownerId+":"+x.date));
  if(!days.length)return false;
  try{
    const r=await window.schedulerApi.getAttachmentCounts(days);
    ensureAttachmentState();
    for(const x of days)recordsState.attachmentCounts[x.ownerId+":"+x.date]=r.counts?.[x.ownerId+":"+x.date]||0;
    return true;
  }catch(error){console.warn("附件數量載入失敗",error);return false;}
}
async function loadAttachmentManager(render=true){
  if(!hasAnyGroupPermission("attendance_review"))return;
  const s=ensureAttachmentState();s.loading=true;s.error="";
  if(render)renderAll();
  try{
    const r=await window.schedulerApi.getAttachmentManager({...s.filters,page:s.page});
    Object.assign(s,{...r,loaded:true,loading:false,error:""});
  }catch(error){s.loading=false;s.error=error.message||"附件清單載入失敗";}
  if(render)renderAll();
}
function renderAttachmentManager(){
  const s=ensureAttachmentState(),u=s.usage||{},bytes=Number(u.usedBytes)||0,limit=Number(u.limitBytes)||21474836480;
  const pct=Math.min(100,bytes/limit*100);
  return '<section class="records-section attachment-manager">'
    +'<div class="attachment-usage"><div><b>附件儲存用量</b><span>'+attachmentSize(bytes)+' / '+attachmentSize(limit)+'（'+pct.toFixed(1)+'%）</span></div>'
    +'<div class="attachment-progress" role="progressbar" aria-valuenow="'+Math.round(pct)+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+pct+'%;background:'+(pct>=90?'#b44b41':pct>=80?'#bb891d':'#4387ba')+'"></span></div>'
    +'<small><span>剩餘</span> '+attachmentSize(Math.max(0,limit-bytes))+'</small></div>'
    +'<div class="records-admin-toolbar"><div class="records-admin-filters attachment-manager-filters">'
    +'<label class="records-admin-field"><span>開始日期</span><input type="date" value="'+escapeHtml(s.filters.fromDate)+'" data-att-filter="fromDate" lang="zh-TW"></label>'
    +'<label class="records-admin-field"><span>結束日期</span><input type="date" value="'+escapeHtml(s.filters.toDate)+'" data-att-filter="toDate" lang="zh-TW"></label>'
    +'</div><div class="records-admin-actions"><button type="button" class="ghost-btn compact-btn" data-att-batch>整批刪除</button></div></div>'
    +(s.error?'<p class="auth-error">'+escapeHtml(s.error)+'</p>':'')
    +'<div class="records-table-wrap"><table class="records-table attachment-manager-table"><thead><tr>'
    +'<th><input type="checkbox" data-att-check-all aria-label="全選本頁"></th><th>日期</th><th>員工</th><th>檔案</th><th>說明</th><th>大小</th><th>操作</th></tr></thead><tbody>'
    +(s.rows||[]).map(r=>'<tr><td><input type="checkbox" data-att-check="'+escapeHtml(r.id)+'"></td><td>'+renderRecordDateCell(r.work_date)+'</td><td>'+escapeHtml(r.employee_name)+'</td><td>'+escapeHtml(r.original_name)+'</td><td class="attachment-manager-description">'+escapeHtml(r.description||"")+'</td><td>'+attachmentSize(r.size_bytes)+'</td><td><div class="attachment-manager-actions">'+attachmentActionButton("view",r.id)+attachmentActionButton("delete",r.id)+'</div></td></tr>').join("")
    +(!(s.rows||[]).length?'<tr><td colspan="7">沒有檔案</td></tr>':"")+'</tbody></table></div>'
    +'<div class="records-filter-row records-pagination"><button class="ghost-btn compact-btn" data-att-page="'+(s.page-1)+'" '+(s.page<=1?'disabled':'')+'>上一頁</button>'
    +'<span>共 '+s.total+' 筆，第 '+s.page+' / '+Math.max(1,Math.ceil(s.total/s.pageSize))+' 頁</span>'
    +'<button class="ghost-btn compact-btn" data-att-page="'+(s.page+1)+'" '+(s.page*s.pageSize>=s.total?'disabled':'')+'>下一頁</button></div>'
    +(s.loading?'<p>載入中...</p>':'')+'</section>';
}
function updateAttachmentPending(){
  const list=document.getElementById("attachmentPendingFiles");if(!list)return;
  list.innerHTML=pendingAttendanceFiles.map((f,i)=>'<div class="attachment-pending-row"><span>'+escapeHtml(f.name)+'（'+attachmentSize(f.size)+'）</span><button type="button" class="ghost-btn compact-btn" data-att-remove="'+i+'">移除</button></div>').join("")||'<span>尚未選擇檔案</span>';
  window.fyhI18n?.refresh?.(list);
}
// 以副檔名限制選取，避免瀏覽器的 accept 或拖曳功能放入不支援的格式。
const attachmentAllowedExtensions=["jpg","jpeg","png","webp","gif","heic","heif","pdf","txt","csv","doc","docx","xls","xlsx","zip"];
const attachmentAcceptedTypes=attachmentAllowedExtensions.map(ext=>"."+ext).join(",");
function attachmentFileIssue(file){
  const extension=String(file?.name||"").split(".").pop().toLowerCase();
  if(!attachmentAllowedExtensions.includes(extension))return "格式不支援";
  if(!Number.isInteger(file.size)||file.size<1||file.size>10485760)return "檔案必須介於 1 B 至 10 MB";
  return "";
}
function addAttachmentFiles(files){
  const selected=[...(files||[])];
  const rejected=[],accepted=[];
  let remaining=5-pendingAttendanceFiles.length;
  for(const file of selected){
    const issue=attachmentFileIssue(file);
    if(issue)rejected.push(file.name+"（"+attachmentTranslate(issue)+"）");
    else if(remaining===0)rejected.push(file.name+"（"+attachmentTranslate("每次最多五個檔案")+"）");
    else {accepted.push(file);remaining--;}
  }
  if(accepted.length)pendingAttendanceFiles.push(...accepted);
  updateAttachmentPending();
  const status=document.getElementById("attachmentStatus");
  if(status)status.textContent=rejected.length
    ?attachmentTranslate("以下檔案未加入：")+rejected.join("、")
    :"";
}
function openAttachmentUpload(date){
  const record=(recordsState.personal||[]).find(x=>x.date===date);
  if(!record||record.reviewed||record.editable===false){showInfoMessage(attachmentTranslate("該日期已審核或不能修改"));return;}
  attachmentWorkDate=date;pendingAttendanceFiles=[];
  openEntityListModal({
    title:"上傳附件｜"+date,
    hideFooterClose:true,
    suppressCloseTooltip:true,
    headerButtons:'<button class="btn-primary" type="button" data-att-submit>存檔</button>',
    body:'<div class="attachment-form"><label class="form-row">說明（選填）<textarea id="attachmentDesc" maxlength="1000" rows="2"></textarea></label>'
    +'<div class="attachment-picker"><button class="ghost-btn" type="button" data-att-camera>拍照</button><button class="ghost-btn" type="button" data-att-choose>選擇檔案（可多選）</button></div>'
    +'<input id="attachmentCamera" type="file" accept="image/*" capture="environment" hidden>'
    +'<input id="attachmentFiles" type="file" multiple accept="'+attachmentAcceptedTypes+'" hidden>'
    +'<div class="attachment-drop" id="attachmentDrop">也可以將檔案拖曳至此</div><div id="attachmentPendingFiles">尚未選擇檔案</div><p id="attachmentStatus"></p></div>'
  });
}
async function saveAttachmentUpload(){
  if(!pendingAttendanceFiles.length){showInfoMessage(attachmentTranslate("請先選擇檔案"));return;}
  const button=document.querySelector("[data-att-submit]");
  const status=document.getElementById("attachmentStatus");if(button)button.disabled=true;
  let count=0;try{
    for(const f of pendingAttendanceFiles){
      if(status)status.textContent=attachmentTranslate("正在上傳 "+(count+1)+" / "+pendingAttendanceFiles.length+"："+f.name);
      await window.schedulerApi.uploadAttendanceAttachment(attachmentWorkDate,document.getElementById("attachmentDesc")?.value||"",f);count++;
    }
    closeModal();
    showInfoMessage(attachmentTranslate("已成功上傳 "+count+" 個附件"));
  }catch(error){
    const message=attachmentTranslate("已成功 "+count+" 個，上傳中斷："+attachmentTranslate(error?.message||"未知錯誤"));
    if(status)status.textContent=message;
    // 上傳錯誤不能只藏在視窗文字中，員工必須能清楚看到失敗原因。
    showInfoMessage(message);
    pendingAttendanceFiles=pendingAttendanceFiles.slice(count);updateAttachmentPending();
  }finally{
    if(button?.isConnected)button.disabled=false;
    await loadRecordsPage(false);
    // 即使個人紀錄的筆數批次查詢失敗，也要直接讀取當天的附件結果。
    try{
      const result=await window.schedulerApi.getAttachmentDay(attachmentOwner(),attachmentWorkDate);
      ensureAttachmentState();
      recordsState.attachmentCounts[attachmentOwner()+":"+attachmentWorkDate]=(result.rows||[]).length;
    }catch(error){
      console.warn("附件已送出，但同步當日附件數量失敗",error);
      showInfoMessage(attachmentTranslate("附件已送出，更新附檔欄失敗：")+attachmentTranslate(error?.message||"請重新整理頁面"));
    }
    renderAll();
  }
}
async function openAttachmentDay(owner,date){
  try{
    const result=await window.schedulerApi.getAttachmentDay(owner,date);
    // 本人／審核權限由後端驗證，避免依賴個人紀錄的暫存資料。
    const editable=result.canEdit===true;
    const rows=result.rows||[];
    openEntityListModal({
      title:"附檔｜"+date,
      modalClass:"modal modal-wide attachment-day-modal",
      hideFooterClose:true,
      suppressCloseTooltip:true,
      headerButtons:editable&&rows.length
        ?'<button class="btn-primary" type="button" data-att-save-all>儲存</button>'
        :"",
      body:'<div class="attachment-day-list">'
        +rows.map(file=>{
          const id=escapeHtml(file.id);
          return '<div class="attachment-day-row">'
            +'<div class="attachment-file-heading">'
            +'<div class="attachment-file-meta"><strong>'+escapeHtml(file.original_name)+'</strong><small>'+attachmentSize(file.size_bytes)+'</small></div>'
            +'<div class="attachment-file-actions">'+attachmentActionButton("view",file.id)
            +(editable?attachmentActionButton("delete",file.id):"")+'</div></div>'
            +(editable?'<input type="text" maxlength="1000" aria-label="'+escapeHtml(file.original_name)+'的說明" value="'+escapeHtml(file.description||"")+'" data-att-description="'+id+'" data-att-original-description="'+escapeHtml(file.description||"")+'">'
              :'<div class="attachment-file-description">'+escapeHtml(file.description||"")+'</div>')
            +'</div>';
        }).join("")
        +(!rows.length?'<p>沒有附件</p>':"")+'</div>'
    });
  }catch(error){showInfoMessage(attachmentTranslate(error.message||"無法讀取附件"));}
}
async function saveAttachmentDayDescriptions(button){
  const inputs=[...document.querySelectorAll("#modalRoot .attachment-day-list [data-att-description]")];
  const updates=inputs.filter(input=>input.value!==input.dataset.attOriginalDescription);
  if(button)button.disabled=true;
  const failures=[];
  let saved=0;
  try{
    for(const input of updates){
      try{
        await window.schedulerApi.editAttendanceAttachment(input.dataset.attDescription,input.value);
        input.dataset.attOriginalDescription=input.value;
        saved++;
      }catch(error){
        failures.push(input.closest(".attachment-day-row")?.querySelector(".attachment-file-meta strong")?.textContent||input.dataset.attDescription);
      }
    }
    if(failures.length){
      // 保存失敗仍保留編輯視窗，讓使用者修正後再次送出。
      showInfoMessage(attachmentTranslate("已儲存 "+saved+" 個附件說明；以下 "+failures.length+" 個失敗，請重試："+failures.join("、")));
      return;
    }
    // 全部成功（或沒有內容異動）立即關閉，不另顯示成功／確認視窗。
    closeModal();
  }finally{
    if(button?.isConnected)button.disabled=false;
  }
}
// 圖片預覽是附檔清單的下一層，返回時直接還原原視窗 DOM，
 // 保留尚未存檔的說明與捲動位置，不重新載入或覆蓋使用者輸入。
let attachmentPreviewOrigin=null;
function restoreAttachmentPreviewOrigin(){
  if(!attachmentPreviewOrigin)return;
  const original=attachmentPreviewOrigin;
  attachmentPreviewOrigin=null;
  const root=document.getElementById("modalRoot");
  if(!root)return;
  root.replaceChildren(original.node);
  modalContext=original.context;
}
async function openAttachmentPreview(id){
  try{
    const r=await window.schedulerApi.getAttachmentView(id);
    if(/^image\/(jpeg|png|webp|gif)$/.test(r.mime)){
      const root=typeof document!=="undefined"?document.getElementById("modalRoot"):null;
      const previous=root?.querySelector(".attachment-day-list")?root.firstElementChild:null;
      const previousContext=typeof modalContext==="undefined"?{}:modalContext;
      openEntityListModal({title:r.name,hideFooterClose:true,suppressCloseTooltip:true,body:'<div class="attachment-preview"><img alt="'+escapeHtml(r.name)+'" src="'+escapeHtml(r.url)+'"></div>'});
      attachmentPreviewOrigin=previous?{node:previous,context:previousContext}:null;
      if(attachmentPreviewOrigin){
        const closeButton=root.querySelector(".modal-close-btn[data-close-button]");
        if(closeButton){
          delete closeButton.dataset.closeButton;
          closeButton.dataset.attPreviewBack="";
          closeButton.setAttribute("aria-label",attachmentTranslate("返回附檔"));
        }
      }
    }else{
      const a=document.createElement("a");a.href=r.url;a.download=r.name;a.rel="noopener";document.body.appendChild(a);a.click();a.remove();
    }
  }catch(error){showInfoMessage(attachmentTranslate(error?.message||"無法讀取附件"));}
}
async function removeAttachments(ids){
  if(!ids.length){showInfoMessage(attachmentTranslate("請勾選檔案"));return;}
  const s=ensureAttachmentState(),bytes=(s.rows||[]).filter(x=>ids.includes(x.id)).reduce((n,x)=>n+Number(x.size_bytes),0);
  if(!await confirmAction(attachmentTranslate("確定要刪除 "+ids.length+" 個檔案（"+attachmentSize(bytes)+"）嗎？此操作無法復原。")))return;
  try{
    const r=await window.schedulerApi.deleteAttendanceAttachments(ids),failed=(r.results||[]).filter(x=>!x.ok);
    showInfoMessage(attachmentTranslate(failed.length?"有 "+failed.length+" 個刪除失敗："+failed.map(x=>attachmentTranslate(x.error)).join("；"):"附件已刪除"));
    closeModal();
    await Promise.all([loadRecordsPage(false),loadAttachmentManager(false),...(ensureAttendanceReviewState().loaded?[loadAttendanceReview(false)]:[])]);
    renderAll();
  }catch(error){showInfoMessage(attachmentTranslate(error?.message||"無法讀取附件"));}
}
function bindAttachmentEvents(){
  document.addEventListener("change",e=>{
    const t=e.target;
    if(t?.id==="attachmentCamera"||t?.id==="attachmentFiles"){addAttachmentFiles(t.files);t.value="";}
    if(t?.dataset?.attFilter){const s=ensureAttachmentState();s.filters[t.dataset.attFilter]=t.value;s.page=1;void loadAttachmentManager();}
    if(t?.dataset?.attCheckAll!==undefined)document.querySelectorAll("[data-att-check]").forEach(x=>x.checked=t.checked);
  });
  document.addEventListener("dragover",e=>{if(e.target.closest?.("#attachmentDrop"))e.preventDefault();});
  document.addEventListener("drop",e=>{if(e.target.closest?.("#attachmentDrop")){e.preventDefault();addAttachmentFiles(e.dataTransfer.files);}});
  document.addEventListener("click",async e=>{
    const t=e.target.closest("button");if(!t)return;
    if(t.dataset.attUpload){openAttachmentUpload(t.dataset.attUpload);return;}
    if(t.dataset.attDay){const [owner,date]=t.dataset.attDay.split(":");await openAttachmentDay(owner,date);return;}
    if(t.dataset.attCamera!==undefined){document.getElementById("attachmentCamera")?.click();return;}
    if(t.dataset.attChoose!==undefined){document.getElementById("attachmentFiles")?.click();return;}
    if(t.dataset.attRemove!==undefined){pendingAttendanceFiles.splice(Number(t.dataset.attRemove),1);updateAttachmentPending();return;}
    if(t.dataset.attSubmit!==undefined){await saveAttachmentUpload();return;}
    if(t.dataset.attPreviewBack!==undefined){restoreAttachmentPreviewOrigin();return;}
    if(t.dataset.attView){await openAttachmentPreview(t.dataset.attView);return;}
    if(t.dataset.attDelete){await removeAttachments([t.dataset.attDelete]);return;}
    if(t.dataset.attBatch!==undefined){await removeAttachments([...document.querySelectorAll("[data-att-check]:checked")].map(x=>x.dataset.attCheck));return;}
    if(t.dataset.attPage){const s=ensureAttachmentState();s.page=Number(t.dataset.attPage);if(s.page>0)await loadAttachmentManager();return;}
    if(t.dataset.attSaveAll!==undefined){await saveAttachmentDayDescriptions(t);return;}
  });
}
;

/* ===== renderer-records-events.js ===== */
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
;

/* ===== renderer-runtime-helpers.js ===== */
/* 執行狀態、單位、人員、班別與目錄查詢共用工具。
 * 由固定建置清單載入。
 */

function setSaveStatus(message, saving = false) {
  latestSaveStatus = message;
  isSaving = saving;
}

function getLocalizedName(item, chineseFallback = "") {
  const chineseName = String(chineseFallback || item?.name || "");
  const vietnameseName = String(item?.nameVi || "").trim();
  return window.fyhI18n?.isVietnamese?.() && vietnameseName ? vietnameseName : chineseName;
}

function getDepartmentName(deptId) {
  const department = state.departments.find((item) => item.id === deptId);
  return department ? getLocalizedName(department) : "未指定單位";
}

function getSalaryTypeLabel(member) {
  return member?.payByDay ? "日薪" : "月薪";
}

function normalizeRestWeekday(value) {
  const numericValue = Number(value);
  return Number.isInteger(numericValue) && numericValue >= 0 && numericValue <= 6 ? numericValue : 0;
}

function getRestWeekdayLabel(value) {
  return REST_WEEKDAY_OPTIONS.find((option) => option.value === normalizeRestWeekday(value))?.label || "週日";
}

function getDepartmentSummary(deptId) {
  return getDepartmentName(deptId);
}

function getMemberScheduleShiftIds(member) {
  const validShiftIds = new Set(state.shifts.filter((shift) => !shift.hiddenFromToolbar).map((shift) => shift.id));
  return (Array.isArray(member?.scheduleShiftIds) ? member.scheduleShiftIds : [])
    .map((shiftId) => String(shiftId || ""))
    .filter((shiftId, index, list) => validShiftIds.has(shiftId) && list.indexOf(shiftId) === index);
}

function getMemberHomeDeptId(member) {
  return member?.deptId || "";
}

function getMemberScheduleShiftNames(member) {
  const shiftMap = new Map(state.shifts.map((shift) => [shift.id, getLocalizedName(shift)]));
  const names = getMemberScheduleShiftIds(member).map((shiftId) => shiftMap.get(shiftId)).filter(Boolean);
  return names.length ? names.join("、") : "未指定";
}

function renderMemberScheduleShiftPills(member) {
  const shiftMap = new Map(state.shifts.map((shift) => [shift.id, getLocalizedName(shift)]));
  const names = getMemberScheduleShiftIds(member).map((shiftId) => shiftMap.get(shiftId)).filter(Boolean);
  if (!names.length) {
    return "-";
  }
  return names.map((name) => `<span class="member-shift-pill">${escapeHtml(name)}</span>`).join("");
}

function getMemberShiftPriority(member, shiftId) {
  const index = getMemberScheduleShiftIds(member).indexOf(shiftId);
  return index === -1 ? Infinity : index;
}

function memberCanScheduleShift(member, shiftId) {
  return Number.isFinite(getMemberShiftPriority(member, shiftId));
}

function getMembersForScheduleShift(shiftId) {
  return state.members
    .filter((member) => isMemberCurrentlyActive(member) && memberCanScheduleShift(member, shiftId))
    .sort((a, b) => getMemberShiftPriority(a, shiftId) - getMemberShiftPriority(b, shiftId) || a.name.localeCompare(b.name));
}

function shiftAllowsDepartment(shift, deptId) {
  return Boolean(shift?.applicableDeptId && shift.applicableDeptId === deptId);
}

function getItemList(category) {
  if (category === "shift") return state.shifts;
  if (category === "leave") return state.leaves;
  return state.overtime;
}

function getItem(category, id) {
  return getItemList(category).find((item) => item.id === id);
}

function getItemTextColor(item, fallback = "#000000") {
  if (!item) {
    return autoLeaveTextColor(fallback);
  }
  if (item.textColor) {
    return item.textColor;
  }
  return autoLeaveTextColor(item.color || fallback);
}

function getLeaveLabel(leave) {
  if (!leave) {
    return "";
  }
  const name = getLocalizedName(leave);
  return leave.code ? `${leave.code} ${name}` : name;
}
;

/* ===== renderer-page-data.js ===== */
/* 頁面資料載入生命週期。
 * 首頁只載入身分與權限；班表資料在第一次進入班表時載入。
 * 不覆寫 schedulerApi，也不攔截事件。
 */

let scheduleApplicationLoaded = false;
let scheduleApplicationLoading = null;

// 僅保存目前分頁的位置，不儲存班表、簽到或權限等業務資料。
const LAST_PAGE_STATE_KEY = "fyh.lastPage.v1";

function readSavedPageState() {
  if (!isLoggedIn()) return null;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(LAST_PAGE_STATE_KEY) || "null");
    if (saved?.userId !== String(currentUser.id)) return null;
    if (saved.view === "schedule") return { view: "schedule" };
    if (saved.view === "records") {
      return {
        view: "records",
        tab: ["personal", "review", "attachments"].includes(saved.tab) ? saved.tab : "personal"
      };
    }
  } catch {
    // 瀏覽器限制儲存空間時沿用一般首頁流程。
  }
  return null;
}

function saveCurrentPageState() {
  if (!isLoggedIn()) return;
  try {
    window.sessionStorage.setItem(LAST_PAGE_STATE_KEY, JSON.stringify({
      userId: String(currentUser.id),
      view: ["schedule", "records"].includes(appView) ? appView : "home",
      tab: appView === "records" ? recordsState.activeTab : "personal"
    }));
  } catch {
    // 儲存頁面位置失敗不應阻礙操作。
  }
}

function clearSavedPageState() {
  try {
    window.sessionStorage.removeItem(LAST_PAGE_STATE_KEY);
  } catch {
    // sessionStorage 不可用時仍正常登出。
  }
}

function getScheduleLoadingIndicator() {
  let overlay = document.getElementById("schedulePageLoading");
  if (overlay) return overlay;
  overlay = document.createElement("div");
  overlay.id = "schedulePageLoading";
  overlay.className = "schedule-page-loading";
  overlay.hidden = true;
  overlay.setAttribute("role", "status");
  overlay.setAttribute("aria-live", "polite");
  overlay.setAttribute("aria-label", "班表載入中");
  overlay.innerHTML = '<div class="schedule-page-loading-indicator" aria-hidden="true"><span class="schedule-page-loading-spinner"></span></div>';
  document.body.appendChild(overlay);
  return overlay;
}

async function showScheduleLoadingIndicator() {
  const overlay = getScheduleLoadingIndicator();
  overlay.hidden = false;
  await new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
}

function hideScheduleLoadingIndicator() {
  const overlay = document.getElementById("schedulePageLoading");
  if (overlay) overlay.hidden = true;
}

function clearScheduleApplicationState() {
  scheduleApplicationLoaded = false;
  scheduleApplicationLoading = null;
  groupFeatureState.entityMap = { departments: [], members: [], shifts: [], leaves: [], overtime: [], archiveRanges: [] };
  groupFeatureState.catalog.departments = [];
  groupFeatureState.catalog.members = [];
  groupFeatureState.catalog.shifts = [];
  groupFeatureState.catalog.schedule = {};
  groupFeatureState.initialized = false;
  hideScheduleLoadingIndicator();
}

async function initializeAuthenticatedHome(authContext) {
  if (!applyAuthContext(authContext)) return false;
  const savedPage = readSavedPageState();

  state = createEmptyState();
  resetLoadedUserRuntimeState();
  clearScheduleApplicationState();
  const [nextAppInfo, accessBundle] = await Promise.all([
    window.schedulerApi.getAppInfo(),
    window.schedulerApi.getGroupAccessBundle()
  ]);
  appInfo = nextAppInfo;
  groupFeatureState.bundle = accessBundle && typeof accessBundle === "object"
    ? accessBundle
    : { actor: {}, groups: [], roles: [] };
  groupFeatureState.currentGroupId = chooseCurrentGroupId();
  appView = "home";
  authModalOpen = false;
  authErrorMessage = "";

  // Session 恢復後才按需載入先前頁面；權限已變更時不可回到無權限的頁籤。
  if (savedPage?.view === "schedule" && getSelectableGroups().length > 0) {
    try {
      await ensureScheduleApplicationLoaded();
      resetToolbarCollapseOnScheduleEntry();
      appView = "schedule";
    } catch (error) {
      showInfoMessage(`恢復班表頁失敗：${error.message || error}`);
    }
  } else if (savedPage?.view === "records") {
    appView = "records";
    const canReview = hasAnyGroupPermission("attendance_review");
    recordsState.activeTab = canReview || savedPage.tab === "personal" ? savedPage.tab : "personal";
    if (recordsState.activeTab === "review") {
      await loadAttendanceReview(false);
    } else if (recordsState.activeTab === "attachments") {
      await loadAttachmentManager(false);
    } else {
      await loadRecordsPage(false);
    }
  }
  return true;
}

async function ensureScheduleApplicationLoaded() {
  if (scheduleApplicationLoaded) return true;
  if (scheduleApplicationLoading) return scheduleApplicationLoading;

  scheduleApplicationLoading = (async () => {
    try {
      const payload = await window.schedulerApi.loadState();
      await loadGroupAccessData(payload);
      state = initializeGroupPermissionState(payload);
      resetScheduleWindowToToday();
      await ensureVisibleScheduleLoaded();
      currentMember = resolveCurrentMember();
      scheduleApplicationLoaded = true;
      return true;
    } catch (error) {
      scheduleApplicationLoaded = false;
      throw error;
    } finally {
      scheduleApplicationLoading = null;
    }
  })();

  return scheduleApplicationLoading;
}
;

/* ===== renderer-records-actions.js ===== */
/* 簽到簿、簽到審核與訂餐設定操作。 */

function timeValueFromIso(value) {
  return value ? formatClockTime(value) : "";
}

function findAttendanceReviewRow(token) {
  const [userId, workDate] = String(token || "").split(":");
  return ensureAttendanceReviewState().rows.find((row) => row.user_id === userId && row.work_date === workDate)
    || { user_id: userId, work_date: workDate };
}

function attendanceReviewLocationOptions(row, location) {
  const review = ensureAttendanceReviewState();
  const groupId = String(row?.groupId || "").trim();
  const currentId = String(location?.departmentId || "").trim();
  const departments = (review.departments || [])
    .filter((department) => groupId && String(department.group_id || department.groupId || "").trim() === groupId)
    .map((department) => ({ id: String(department.id || "").trim(), name: String(department.name || "").trim() }))
    .filter((department) => department.id);
  // 已不屬於現行班別的歷史地點保留為提示，避免儲存其他欄位時誤改地點。
  const hasCurrentOption = departments.some((department) => department.id === currentId);
  const oldName = String(location?.name || location?.address || currentId || "").trim();
  const placeholder = hasCurrentOption ? ""
    : `<option value="" selected>${escapeHtml(oldName ? `保留原地點：${oldName}` : "未指定地點")}</option>`;
  return placeholder + departments
    .map((department) => `<option value="${escapeHtml(department.id)}" ${department.id === currentId ? "selected" : ""}>${escapeHtml(department.name || department.id)}</option>`)
    .join("");
}

function openAttendanceReviewEditModal(token) {
  const row = findAttendanceReviewRow(token);
  if (row.updatedAt === undefined || (row.id && !row.updatedAt)) {
    showInfoMessage("簽到紀錄已異動，請重新載入");
    return;
  }
  openEntityListModal({
    title: "編輯簽到紀錄",
    modalClass: "modal attendance-edit-modal",
    hideFooterClose: true,
    body: `<div class="form-grid two-col">
      <div class="form-row"><label>上班時間</label><input id="reviewClockInTime" type="time" value="${escapeHtml(timeValueFromIso(row.clock_in_at))}"></div>
      <div class="form-row"><label>下班時間</label><input id="reviewClockOutTime" type="time" value="${escapeHtml(timeValueFromIso(row.clock_out_at))}"></div>
      <div class="form-row"><label>上班地點</label><select id="reviewClockInLocation">${attendanceReviewLocationOptions(row, row.clock_in_location)}</select></div>
      <div class="form-row"><label>下班地點</label><select id="reviewClockOutLocation">${attendanceReviewLocationOptions(row, row.clock_out_location)}</select></div>
      <div class="form-row"><label>上班時數</label><input id="reviewRegularHours" type="number" min="0" step="0.5" value="${row.regularHours === null || row.regularHours === undefined ? "" : escapeHtml(String(row.regularHours))}"></div>
      <div class="form-row"><label>加班時數</label><input id="reviewOvertimeHours" type="number" min="0" step="0.5" value="${row.overtimeHours === null || row.overtimeHours === undefined ? "" : escapeHtml(String(row.overtimeHours))}"></div>
      <div class="form-row form-row-wide"><label>備註</label><textarea id="reviewAttendanceNote" rows="4">${escapeHtml(row.note || "")}</textarea></div>
      <div class="form-row form-row-wide"><label>本次異動原因</label><textarea id="reviewAttendanceReason" rows="2" placeholder="選填，會保存於修改歷程"></textarea></div>
    </div><div id="reviewSaveError" role="alert"></div>`,
    footerButtons: `<button class="btn-cancel" type="button" data-close-button="true">取消</button><button class="btn-primary" type="button" data-save-attendance-review="${escapeHtml(token)}" data-review-version="${escapeHtml(row.updatedAt ?? "")}">儲存</button>`
  });
}

async function saveAttendanceReviewEdit(button) {
  if (button.disabled) return;
  const [userId, workDate] = button.dataset.saveAttendanceReview.split(":");
  const version = button.dataset.reviewVersion;
  const alert = document.getElementById("reviewSaveError");
  alert.textContent = "";
  button.disabled = true;
  try {
    await window.schedulerApi.saveAttendanceReviewRecord({
      userId, workDate,
      expectedUpdatedAt: version === "" ? null : version,
      clockInTime: document.getElementById("reviewClockInTime")?.value || "",
      clockOutTime: document.getElementById("reviewClockOutTime")?.value || "",
      clockInLocationDepartmentId: document.getElementById("reviewClockInLocation")?.value || "",
      clockOutLocationDepartmentId: document.getElementById("reviewClockOutLocation")?.value || "",
      regularHours: document.getElementById("reviewRegularHours")?.value ?? "",
      overtimeHours: document.getElementById("reviewOvertimeHours")?.value ?? "",
      note: document.getElementById("reviewAttendanceNote")?.value || "",
      reason: document.getElementById("reviewAttendanceReason")?.value || ""
    });
    if (button.isConnected) closeModal();
    await Promise.all([loadAttendanceReview(false), loadRecordsPage(false)]);
    renderAll();
    showInfoMessage("簽到資料已更新，狀態已回到未審");
  } catch (error) {
    alert.textContent = window.fyhI18n.translate(error.message || "儲存簽到資料失敗");
  } finally {
    button.disabled = false;
  }
}

function normalizeAttendanceCommonNotes(value) {
  const source = Array.isArray(value) ? value : String(value || "").split(/\r?\n/);
  return [...new Set(source.map((note) => String(note || "").trim()).filter(Boolean))];
}

function openAttendanceCommonNotesModal() {
  const notes = normalizeAttendanceCommonNotes(ensureRecordsState().commonAttendanceNotes || []);
  openEntityListModal({
    title: "常用備註",
    hideFooterClose: true,
    body: `<div class="form-row"><label>每個備註請用換行分隔</label><textarea id="attendanceCommonNotesInput" rows="10" placeholder="每行一個常用備註">${escapeHtml(notes.join("\n"))}</textarea></div>`,
    footerButtons: `<button class="btn-cancel" type="button" data-close-button="true">取消</button><button class="btn-primary" type="button" data-save-attendance-common-notes="true">儲存</button>`
  });
}

async function saveAttendanceCommonNotes() {
  const input = document.getElementById("attendanceCommonNotesInput");
  const notes = normalizeAttendanceCommonNotes(input?.value || "");
  try {
    const result = await window.schedulerApi.saveAttendanceCommonNotes({ notes });
    ensureRecordsState().commonAttendanceNotes = normalizeAttendanceCommonNotes(result?.commonNotes || notes);
    closeModal();
    renderAll();
    showInfoMessage("常用備註已儲存");
  } catch (error) {
    setSaveStatus(`儲存常用備註失敗：${error.message}`);
  }
}

function findPersonalAttendanceRecord(workDate) {
  return (ensureRecordsState().personal || []).find((record) => record.date === workDate)
    || { date: workDate };
}

function personalAttendanceHasOvertime(value) {
  const hours = Number(value || 0);
  return Number.isFinite(hours) && hours > 0;
}

function focusPersonalAttendanceNote(workDate) {
  requestAnimationFrame(() => {
    const input = Array.from(document.querySelectorAll('[data-personal-attendance-field="note"]'))
      .find((element) => element.dataset.personalAttendanceDate === workDate);
    input?.focus();
  });
}

async function savePersonalAttendanceInput(input) {
  if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) return;
  const field = input.dataset.personalAttendanceField || "";
  const workDate = input.dataset.personalAttendanceDate || "";
  const submittedValue = input.value;
  setPersonalAttendanceDraft(workDate, field, submittedValue);
  const record = findPersonalAttendanceRecord(workDate);
  if (field === "overtimeHours" && personalAttendanceHasOvertime(submittedValue)) {
    const noteValue = String(getPersonalAttendanceValue(record, "note") ?? "").trim();
    if (!noteValue) {
      const scrollSnapshot = captureRecordsScrollPosition();
      renderAll();
      restoreRecordsScrollPosition(scrollSnapshot);
      showInfoMessage("填寫加班時數時，備註為必填");
      focusPersonalAttendanceNote(workDate);
      return;
    }
  }
  if (field === "note" && !String(submittedValue || "").trim()
    && personalAttendanceHasOvertime(getPersonalAttendanceValue(record, "overtimeHours"))) {
    showInfoMessage("填寫加班時數時，備註為必填");
    focusPersonalAttendanceNote(workDate);
    return;
  }
  try {
    await window.schedulerApi.savePersonalAttendanceDay({ field, workDate, value: submittedValue });
    clearPersonalAttendanceDraft(workDate, field, submittedValue);
    if (field === "note" && String(submittedValue || "").trim()) {
      const current = ensureRecordsState();
      const overtimeKey = personalAttendanceDraftKey(workDate, "overtimeHours");
      if (Object.prototype.hasOwnProperty.call(current.personalDrafts, overtimeKey)) {
        const pendingOvertime = current.personalDrafts[overtimeKey];
        if (personalAttendanceHasOvertime(pendingOvertime)) {
          await window.schedulerApi.savePersonalAttendanceDay({
            field: "overtimeHours",
            workDate,
            value: pendingOvertime
          });
          clearPersonalAttendanceDraft(workDate, "overtimeHours", pendingOvertime);
        }
      }
    }
    await loadRecordsPage(false);
    const scrollSnapshot = captureRecordsScrollPosition();
    renderAll();
    restoreRecordsScrollPosition(scrollSnapshot);
  } catch (error) {
    showInfoMessage(error.message || "儲存簽到資料失敗");
  }
}

function attendanceReviewToken(row) {
  return `${row?.user_id || ""}:${row?.work_date || ""}`;
}

function applyAttendanceReviewSetResult(tokens, reviewed, result = {}) {
  const tokenSet = new Set((Array.isArray(tokens) ? tokens : [tokens]).map(String).filter(Boolean));
  const review = ensureAttendanceReviewState();
  const currentRows = Array.isArray(review.rows) ? review.rows : [];
  const serverRecords = new Map((Array.isArray(result.records) ? result.records : [])
    .map((row) => [attendanceReviewToken(row), row]));
  const movingOutOfCurrentFilter = (review.filters.status === "unreviewed" && reviewed)
    || (review.filters.status === "reviewed" && !reviewed);
  const matchedCount = currentRows.filter((row) => tokenSet.has(attendanceReviewToken(row))).length;
  const updatedRows = currentRows.map((row) => {
    const token = attendanceReviewToken(row);
    if (!tokenSet.has(token)) return row;
    const serverRecord = serverRecords.get(token) || {};
    return {
      ...row,
      id: serverRecord.id || row.id || "",
      reviewed,
      reviewedAt: reviewed ? (serverRecord.reviewedAt || result.reviewedAt || row.reviewedAt || null) : null
    };
  });
  const nextRows = movingOutOfCurrentFilter
    ? updatedRows.filter((row) => !tokenSet.has(attendanceReviewToken(row)))
    : updatedRows;
  const nextTotal = movingOutOfCurrentFilter
    ? Math.max(0, Number(review.total || 0) - matchedCount)
    : Number(review.total || 0);
  const pageSize = Math.max(1, Number(review.pageSize || 50));
  const pageCount = Math.max(1, Math.ceil(nextTotal / pageSize));
  const nextPage = Math.min(Number(review.page || 1), pageCount);

  recordsState = {
    ...recordsState,
    attendanceReview: {
      ...review,
      rows: nextRows,
      total: nextTotal,
      page: nextPage
    }
  };

  const actorId = window.schedulerApi.getAuthContext?.()?.profile?.id || "";
  if (actorId && Array.isArray(recordsState.personal)) {
    recordsState = {
      ...recordsState,
      personal: recordsState.personal.map((record) => tokenSet.has(`${actorId}:${record.date || ""}`)
        ? { ...record, reviewed }
        : record)
    };
  }
  return nextPage !== Number(review.page || 1)
    || (movingOutOfCurrentFilter && nextRows.length < Math.min(pageSize, nextTotal - (nextPage - 1) * pageSize));
}

async function setAttendanceReviewed(token, reviewed) {
  try {
    const result = await window.schedulerApi.setAttendanceReviewed({ token, reviewed });
    const pageChanged = applyAttendanceReviewSetResult([token], reviewed, result);
    if (pageChanged) await loadAttendanceReview(false);
    renderAll();
    showInfoMessage(reviewed ? "已設為已審" : "已退回未審");
  } catch (error) {
    showInfoMessage(error.message || "審核操作失敗");
  }
}

async function batchReviewAttendance(mode) {
  const tokens = Array.from(document.querySelectorAll("[data-attendance-review-check]:checked"))
    .map((item) => item.dataset.attendanceReviewCheck)
    .filter(Boolean);
  if (!tokens.length) {
    showInfoMessage("請先勾選簽到紀錄");
    return;
  }
  const reviewed = mode === "reviewed";
  const confirmed = await confirmAction(`確定要將 ${tokens.length} 筆紀錄${reviewed ? "設為已審" : "退回未審"}嗎？`);
  if (!confirmed) return;
  try {
    const result = await window.schedulerApi.setAttendanceReviewed({ tokens, reviewed });
    const pageChanged = applyAttendanceReviewSetResult(tokens, reviewed, result);
    if (pageChanged) await loadAttendanceReview(false);
    renderAll();
    showInfoMessage(reviewed ? "批次審核已完成" : "批次退回已完成");
  } catch (error) {
    showInfoMessage(error.message || "批次審核失敗");
  }
}

function attendanceHistoryActionLabel(value) {
  const labels = {
    clock_in: "上班打卡",
    clock_out: "下班打卡",
    employee_regularHours: "修改上班時數",
    employee_overtimeHours: "修改加班時數",
    employee_note: "修改備註",
    admin_edit: "主管修正",
    reviewed: "設為已審",
    returned: "設為未審",
    unreviewed: "設為未審"
  };
  return labels[String(value || "")] || String(value || "異動紀錄");
}

function attendanceHistoryLocationLabel(location) {
  if (!location || typeof location !== "object") return "未指定";
  return String(location.name || location.departmentId || "未指定");
}

function attendanceHistoryChangeSummary(log = {}) {
  const before = log.before_data && typeof log.before_data === "object" ? log.before_data : {};
  const after = log.after_data && typeof log.after_data === "object" ? log.after_data : {};
  const parts = [];
  if (String(before.clock_in_at || "") !== String(after.clock_in_at || "")) {
    parts.push(`上班 ${before.clock_in_at ? formatClockTime(before.clock_in_at) : "未填"} → ${after.clock_in_at ? formatClockTime(after.clock_in_at) : "未填"}`);
  }
  if (String(before.clock_out_at || "") !== String(after.clock_out_at || "")) {
    parts.push(`下班 ${before.clock_out_at ? formatClockTime(before.clock_out_at) : "未填"} → ${after.clock_out_at ? formatClockTime(after.clock_out_at) : "未填"}`);
  }
  if (attendanceHistoryLocationLabel(before.clock_in_location) !== attendanceHistoryLocationLabel(after.clock_in_location)) {
    parts.push(`上班地點 ${attendanceHistoryLocationLabel(before.clock_in_location)} → ${attendanceHistoryLocationLabel(after.clock_in_location)}`);
  }
  if (attendanceHistoryLocationLabel(before.clock_out_location) !== attendanceHistoryLocationLabel(after.clock_out_location)) {
    parts.push(`下班地點 ${attendanceHistoryLocationLabel(before.clock_out_location)} → ${attendanceHistoryLocationLabel(after.clock_out_location)}`);
  }
  if (before.regular_minutes !== after.regular_minutes) {
    parts.push(`上班時數 ${before.regular_minutes == null ? "未填" : Number(before.regular_minutes) / 60} → ${after.regular_minutes == null ? "未填" : Number(after.regular_minutes) / 60}`);
  }
  if (before.overtime_minutes !== after.overtime_minutes) {
    parts.push(`加班時數 ${before.overtime_minutes == null ? "未填" : Number(before.overtime_minutes) / 60} → ${after.overtime_minutes == null ? "未填" : Number(after.overtime_minutes) / 60}`);
  }
  if (String(before.note || "") !== String(after.note || "")) parts.push("備註已修改");
  return parts.join("；") || "-";
}

async function openAttendanceHistoryModal(recordId) {
  try {
    const result = await window.schedulerApi.getAttendanceHistory(recordId);
    openEntityListModal({
      title: "簽到修改歷程",
      body: `<div class="records-table-wrap"><table class="records-table"><thead><tr><th>時間</th><th>異動類型</th><th>變更內容</th><th>原因</th><th>操作人</th><th>操作</th></tr></thead><tbody>${(result.logs || []).map((log) => `<tr><td>${formatRecordDateTime(log.created_at)}</td><td>${escapeHtml(attendanceHistoryActionLabel(log.action))}</td><td>${escapeHtml(attendanceHistoryChangeSummary(log))}</td><td>${escapeHtml(log.reason || "")}</td><td>${escapeHtml(log.operator_name || "")}</td><td><button class="settings-icon-btn settings-icon-btn-danger" type="button" data-delete-attendance-history="${escapeHtml(log.id)}" data-history-record-id="${escapeHtml(recordId)}" aria-label="刪除歷程" title="刪除歷程"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M6 6l1 14h10l1-14"></path><path d="M10 10v7"></path><path d="M14 10v7"></path></svg></button></td></tr>`).join("") || '<tr><td colspan="6">沒有歷程</td></tr>'}</tbody></table></div>`
    });
  } catch (error) {
    setSaveStatus(`讀取歷程失敗：${error.message}`);
  }
}

async function deleteAttendanceHistoryLog(button) {
  const logId = String(button?.dataset.deleteAttendanceHistory || "");
  const recordId = String(button?.dataset.historyRecordId || "");
  if (!logId || !recordId || button.disabled) return;
  if (!await confirmAction("確定刪除此筆簽到修改歷程？刪除後無法復原。")) return;
  button.disabled = true;
  try {
    await window.schedulerApi.deleteAttendanceHistory(recordId, logId);
    await openAttendanceHistoryModal(recordId);
  } catch (error) {
    button.disabled = false;
    showInfoMessage(error.message || "刪除簽到歷程失敗");
  }
}

async function exportSpecialAttendance() {
  if (!hasAnyGroupPermission("attendance_review")) {
    showInfoMessage("沒有簽到審核權限");
    return;
  }
  const filters = { ...ensureAttendanceReviewState().filters, status: "all", issueType: "" };
  if (!filters.fromDate || !filters.toDate || filters.fromDate > filters.toDate) {
    showInfoMessage("請確認特殊出勤匯出的開始日期及結束日期");
    return;
  }
  try {
    setSaveStatus("正在準備特殊出勤資料...", true);
    // 後端依群組權限篩選；匯出不受畫面分頁及審核狀態限制。
    const first = await window.schedulerApi.getAttendanceReviewList({ ...filters, page: 1, includeAllRows: true });
    const total = Math.max(0, Number(first.total || 0));
    const pageSize = Math.max(1, Number(first.pageSize || 50));
    const rows = Array.isArray(first.rows) ? [...first.rows] : [];
    for (let page = 2; page <= Math.ceil(total / pageSize); page += 1) {
      const pageResult = await window.schedulerApi.getAttendanceReviewList({ ...filters, page });
      if (Array.isArray(pageResult.rows)) rows.push(...pageResult.rows);
    }
    const workbook = await window.schedulerBrowserExporter.createSpecialAttendanceWorkbook(rows.slice(0, total), first.members || []);
    if (!workbook) {
      showInfoMessage("所選期間沒有可匯出的特殊出勤班別");
      return;
    }
    const fileName = `特殊出勤_${filters.fromDate.replaceAll("-", "")}-${filters.toDate.replaceAll("-", "")}.xlsx`;
    await downloadScheduleWorkbook(workbook, fileName);
  } catch (error) {
    showInfoMessage(`匯出特殊出勤失敗：${error.message || error}`);
  } finally {
    setSaveStatus("");
  }
}

async function exportAttendanceLedger() {
  if (!hasAnyGroupPermission("attendance_review")) {
    showInfoMessage("沒有簽到審核權限");
    return;
  }
  const review = ensureAttendanceReviewState();
  if (review.loading) {
    showInfoMessage("簽到審核資料仍在載入中");
    return;
  }
  const filters = { ...review.filters };
  try {
    setSaveStatus("正在準備簽到簿資料...", true);
    // 與列印簽到簿共用同一組篩選、排序與完整分頁資料。
    const rows = await loadAllAttendanceReviewPrintRows(filters);
    if (!rows.length) {
      showInfoMessage("目前篩選條件沒有可匯出的簽到簿資料");
      return;
    }
    const workbook = await window.schedulerBrowserExporter.createAttendanceReviewWorkbook(rows);
    const filename = "簽到簿_" + String(filters.fromDate || "").replaceAll("-", "")
      + "-" + String(filters.toDate || "").replaceAll("-", "") + ".xlsx";
    await downloadScheduleWorkbook(workbook, filename);
  } catch (error) {
    showInfoMessage("匯出簽到簿失敗：" + (error?.message || error));
  } finally {
    setSaveStatus("");
  }
}

async function exportAttendanceReview() {
  const filters = ensureAttendanceReviewState().filters;
  try {
    setSaveStatus("正在準備加班資料...", true);
    const result = await window.schedulerApi.exportAttendanceReview({
      fromDate: filters.fromDate,
      toDate: filters.toDate,
      memberId: filters.memberId,
      groupId: filters.groupId
    });
    setSaveStatus("");
    const highlighted = Array.isArray(result.highlightedMissingShift) ? result.highlightedMissingShift : [];
    if (highlighted.length) {
      showInfoMessage(`已匯出 ${highlighted.length} 筆缺少有效班別時間的加班紀錄，Excel 已以粉紅底色標示；開始時間為當天 00:00，結束時間依加班時數推算，請人工核對。`);
    } else if (result.empty) {
      showInfoMessage("所選期間沒有可匯出的加班資料");
    }
  } catch (error) {
    setSaveStatus("");
    showInfoMessage(`匯出加班失敗：${error.message || error}`);
  }
}

async function cancelMealFromRecords() {
  const confirmed = await confirmAction("確定要取消今日整張訂單嗎？");
  if (!confirmed) return;
  try {
    await window.schedulerApi.cancelTodayMealOrder();
    await loadRecordsPage();
    showInfoMessage("今日訂餐已取消");
  } catch (error) {
    showInfoMessage(error.message || "取消訂餐失敗");
  }
}

function readMealAdminProducts() {
  return Array.from(document.querySelectorAll("[data-meal-product-row]")).map((row) => ({
    id: row.querySelector('[data-meal-product-field="id"]')?.value || "",
    name: row.querySelector('[data-meal-product-field="name"]')?.value || "",
    nameVi: row.querySelector('[data-meal-product-field="nameVi"]')?.value?.trim() || "",
    price: Number(row.querySelector('[data-meal-product-field="price"]')?.value || 0),
    isActive: Boolean(row.querySelector('[data-meal-product-field="isActive"]')?.checked),
    is_active: Boolean(row.querySelector('[data-meal-product-field="isActive"]')?.checked)
  })).filter((item) => item.name.trim());
}

function commitMealProductOrderFromDom() {
  recordsState.mealAdmin.products = readMealAdminProducts();
  renderAll();
}

async function deleteMealProduct(button) {
    const row = button.closest("[data-meal-product-row]");
    if (!(row instanceof HTMLTableRowElement)) return;
    const productId = row.querySelector('[data-meal-product-field="id"]')?.value || "";
    const productName = row.querySelector('[data-meal-product-field="name"]')?.value?.trim() || "此品項";
    const rowIndex = Number(row.dataset.mealProductRow || button.dataset.deleteMealProduct || -1);

    if (!productId) {
      if (rowIndex >= 0) recordsState.mealAdmin.products.splice(rowIndex, 1);
      renderAll();
      return;
    }

    const confirmed = await confirmAction(`確定刪除「${productName}」嗎？已有訂餐記錄的品項不能刪除，只能取消啟用。`);
    if (!confirmed) return;
    try {
      await window.schedulerApi.deleteMealProduct(productId, recordsState.mealAdmin.groupId);
      await loadMealAdminSettings(false);
      renderAll();
      showInfoMessage("品項已刪除");
    } catch (error) {
      showInfoMessage(error.message || "刪除品項失敗");
    }
  }

async function saveMealSettingsFromPage() {
    const subsidyInput = document.querySelector("[data-meal-company-subsidy]");
    const rawSubsidy = subsidyInput instanceof HTMLInputElement ? subsidyInput.value.trim() : "";
    if (!/^[1-9]\d*$/.test(rawSubsidy)) {
      if (subsidyInput instanceof HTMLInputElement) rejectInput(subsidyInput, null, MEAL_SUBSIDY_ERROR);
      return;
    }
    try {
      await window.schedulerApi.saveMealAdminSettings({
        groupId: recordsState.mealAdmin.groupId,
        dailyCutoffTime: document.querySelector("[data-meal-cutoff-time]")?.value || "10:30",
        companySubsidy: Number(rawSubsidy),
        products: readMealAdminProducts()
      });
      await loadMealAdminSettings(false);
      await loadTodayMealOrder();
      showInfoMessage("訂餐設定已儲存");
    } catch (error) {
      setSaveStatus(`訂餐設定儲存失敗：${error.message}`);
    }
  }

/* 簽到審核列印：依目前篩選條件載入全部結果，A4 直式，預設每頁 40 筆。 */
const ATTENDANCE_REVIEW_PRINT_DEFAULT_PAGE_SIZE = 40;
const ATTENDANCE_REVIEW_PRINT_PAGE_SIZE_LIMITS = [1, 60];
const ATTENDANCE_REVIEW_PRINT_CONTENT_HEIGHT_MM = 289;
const ATTENDANCE_REVIEW_PRINT_HEADER_HEIGHT_MM = 6;
const ATTENDANCE_REVIEW_PRINT_BASE_ROW_HEIGHT_MM = 7;
const ATTENDANCE_REVIEW_PRINT_PREVIEW_ID = "attendanceReviewPrintPreview";
const ATTENDANCE_REVIEW_PRINT_STYLE_ID = "attendanceReviewPrintStyles";
const ATTENDANCE_REVIEW_PRINT_PAGE_STYLE_ID = "attendanceReviewPrintPageStyle";

function normalizeAttendanceReviewPrintPageSize(value) {
  const [min, max] = ATTENDANCE_REVIEW_PRINT_PAGE_SIZE_LIMITS;
  const size = Number.parseInt(value, 10);
  if (!Number.isFinite(size)) return ATTENDANCE_REVIEW_PRINT_DEFAULT_PAGE_SIZE;
  return Math.min(max, Math.max(min, size));
}

function attendanceReviewPrintChunks(rows, size = ATTENDANCE_REVIEW_PRINT_DEFAULT_PAGE_SIZE) {
  const pages = [];
  for (let index = 0; index < rows.length; index += size) pages.push(rows.slice(index, index + size));
  return pages;
}

function attendanceReviewPrintPageStyle(pageSize) {
  const rowHeight = Math.min(
    ATTENDANCE_REVIEW_PRINT_BASE_ROW_HEIGHT_MM,
    (ATTENDANCE_REVIEW_PRINT_CONTENT_HEIGHT_MM - ATTENDANCE_REVIEW_PRINT_HEADER_HEIGHT_MM) / pageSize
  );
  const scale = Math.max(0.65, Math.min(1, rowHeight / ATTENDANCE_REVIEW_PRINT_BASE_ROW_HEIGHT_MM));
  const cellMaxHeight = Math.max(3.1, rowHeight - 0.8);
  return [
    `--attendance-review-print-row-height:${rowHeight.toFixed(2)}mm`,
    `--attendance-review-print-cell-max-height:${cellMaxHeight.toFixed(2)}mm`,
    `--attendance-review-print-font-size:${(9 * scale).toFixed(2)}px`,
    `--attendance-review-print-secondary-font-size:${(8 * scale).toFixed(2)}px`,
    `--attendance-review-print-icon-height:${Math.max(2.8, 4 * scale).toFixed(2)}mm`,
    `--attendance-review-print-pad-y:${Math.max(0.12, 0.25 * scale).toFixed(2)}mm`,
    `--attendance-review-print-pad-x:${Math.max(0.25, 0.5 * scale).toFixed(2)}mm`
  ].join(";");
}

function attendanceReviewPrintLocation(location) {
  return attendanceLocationName(location);
}

function renderAttendanceReviewPrintClock(row) {
  const clockIn = row.clock_in_at ? formatClockTime(row.clock_in_at) : "-";
  const clockOut = row.clock_out_at ? formatClockTime(row.clock_out_at) : "-";
  const inLocation = attendanceReviewPrintLocation(row.clock_in_location);
  const outLocation = attendanceReviewPrintLocation(row.clock_out_location);
  return `<div class="attendance-review-print-clock">
    <div class="attendance-punch-line"><span>上班 ${escapeHtml(clockIn)}</span>${inLocation ? `<small>${escapeHtml(inLocation)}</small>` : ""}</div>
    <div class="attendance-punch-line"><span>下班 ${escapeHtml(clockOut)}</span>${outLocation ? `<small>${escapeHtml(outLocation)}</small>` : ""}</div>
  </div>`;
}

function renderAttendanceReviewPrintTable(rows) {
  return `<table class="records-table attendance-review-table attendance-review-print-table">
    <colgroup>
      <col class="ar-print-date"><col class="ar-print-employee"><col class="ar-print-icon"><col class="ar-print-shift">
      <col class="ar-print-clock"><col class="ar-print-hours"><col class="ar-print-hours"><col class="ar-print-note">
      <col class="ar-print-issue"><col class="ar-print-status">
    </colgroup>
    <thead><tr><th>日期</th><th>員工</th><th>圖示</th><th>班別</th><th>打卡時間</th><th>上班<br>時數</th><th>加班<br>時數</th><th>備註</th><th>異常</th><th>狀態</th></tr></thead>
    <tbody>${rows.map((row) => `<tr>
      <td class="attendance-review-print-date-col">${renderRecordDateCell(row.work_date)}</td>
      <td><div class="attendance-review-print-cell">${escapeHtml(row.employee_name || "")}</div></td>
      <td class="attendance-review-print-icon">${renderScheduleIcon(row)}</td>
      <td><div class="attendance-review-print-cell">${escapeHtml(row.shiftName || "-")}${row.shiftTime ? `<small>${escapeHtml(row.shiftTime)}</small>` : ""}</div></td>
      <td>${renderAttendanceReviewPrintClock(row)}</td>
      <td><div class="attendance-review-print-cell attendance-review-print-center">${row.regularHours === null || row.regularHours === undefined ? "" : escapeHtml(String(row.regularHours))}</div></td>
      <td><div class="attendance-review-print-cell attendance-review-print-center">${row.overtimeHours === null || row.overtimeHours === undefined ? "" : escapeHtml(String(row.overtimeHours))}</div></td>
      <td><div class="attendance-review-print-cell">${escapeHtml(row.note || "")}</div></td>
      <td><div class="attendance-review-print-cell">${escapeHtml((row.issues || []).join("、"))}</div></td>
      <td class="attendance-review-status-col">${renderReviewStatus(row.reviewed)}</td>
    </tr>`).join("")}</tbody>
  </table>`;
}

function ensureAttendanceReviewPrintStyles() {
  if (document.getElementById(ATTENDANCE_REVIEW_PRINT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = ATTENDANCE_REVIEW_PRINT_STYLE_ID;
  style.textContent = `
    #${ATTENDANCE_REVIEW_PRINT_PREVIEW_ID}{position:fixed;inset:0;z-index:1300;overflow:auto;background:#e9e5dd;color:#2f2923}
    .attendance-review-print-toolbar{position:sticky;top:0;z-index:3;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:58px;padding:10px 16px;border-bottom:1px solid #ddd4c7;background:#fffdf8;box-sizing:border-box}
    .attendance-review-print-toolbar>div{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .attendance-review-print-toolbar label{display:flex;align-items:center;gap:5px;white-space:nowrap}
    .attendance-review-print-toolbar input{width:72px;min-height:38px;padding:6px 10px;border:1px solid #ddd4c7;border-radius:12px;background:#fff;box-sizing:border-box}
    .attendance-review-print-pages{padding:16px}
    .attendance-review-print-page{width:210mm;height:297mm;margin:0 auto 16px;padding:4mm;background:#fff;box-sizing:border-box;overflow:hidden;box-shadow:0 8px 26px #0002}
    .attendance-review-print-table{width:100%;border-collapse:collapse;table-layout:fixed;line-height:1.12}
    .attendance-review-print-table col.ar-print-date{width:17mm}.attendance-review-print-table col.ar-print-employee{width:16mm}.attendance-review-print-table col.ar-print-icon{width:11mm}.attendance-review-print-table col.ar-print-shift{width:18mm}
    .attendance-review-print-table col.ar-print-clock{width:38mm}.attendance-review-print-table col.ar-print-hours{width:11mm}.attendance-review-print-table col.ar-print-note{width:27mm}.attendance-review-print-table col.ar-print-issue{width:28mm}.attendance-review-print-table col.ar-print-status{width:10mm}
    .attendance-review-print-table th,.attendance-review-print-table td{box-sizing:border-box;border:1px solid #d8d0c5;vertical-align:middle;overflow:hidden}
    .attendance-review-print-table th{height:6mm;padding:.2mm .35mm;background:#f7f3ed;text-align:center;font-weight:900;white-space:nowrap}
    .attendance-review-print-table tbody tr,.attendance-review-print-table tbody td{height:7mm;max-height:7mm}
    .attendance-review-print-table td{padding:.12mm .3mm}
    .attendance-review-print-cell{display:-webkit-box;max-height:4.05mm;overflow:hidden;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere}
    .attendance-review-print-cell small{display:block;line-height:1.08;color:#5e554d}
    .attendance-review-print-center{text-align:center;-webkit-line-clamp:1;white-space:nowrap}
    .attendance-review-print-clock span{display:block;white-space:nowrap}.attendance-review-print-clock small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .attendance-review-print-icon{padding:.15mm!important}
    .attendance-review-print-icon .personal-record-schedule-cell{height:var(--attendance-review-print-icon-height,4mm)!important;min-height:0!important;border-radius:.7mm!important;overflow:hidden}
    .attendance-review-print-icon .seg{min-height:0!important}.attendance-review-print-icon .seg-label{font-size:var(--attendance-review-print-secondary-font-size,8px)!important;line-height:1!important}
    /* 列印版沿用簽到審核頁的表格、色彩與狀態視覺；主次字級一致，每頁超過 40 筆時同步縮放。 */
    .attendance-review-print-page{background:var(--panel);color:var(--text);font-family:"Microsoft JhengHei UI","PingFang TC",sans-serif}
    .attendance-review-print-table{width:100%;min-width:0!important;border-collapse:collapse;table-layout:fixed;color:var(--text);font-size:var(--attendance-review-print-font-size,9px);line-height:1.12;background:transparent}
    .attendance-review-print-table th,.attendance-review-print-table td{height:var(--attendance-review-print-row-height,7mm);max-height:var(--attendance-review-print-row-height,7mm);padding:var(--attendance-review-print-pad-y,.25mm) var(--attendance-review-print-pad-x,.5mm);border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--text);text-align:center;vertical-align:middle;font-size:var(--attendance-review-print-font-size,9px)}
    .attendance-review-print-table th{height:6mm;max-height:6mm;color:var(--muted);font-weight:800;background:rgba(248,243,231,.72);white-space:nowrap}
    /* 列印表格主文字統一，覆蓋簽到頁既有欄位內字級。 */
    .attendance-review-print-table :is(th,td,td div,td span,td small,th span){font-size:var(--attendance-review-print-font-size,9px)!important;line-height:1.12}
    .attendance-review-print-table .attendance-review-print-cell{max-height:var(--attendance-review-print-cell-max-height,6.2mm);line-height:1.12}
    .attendance-review-print-table .attendance-review-print-cell small{color:var(--muted);font-size:var(--attendance-review-print-secondary-font-size,8px)!important}
    .attendance-review-print-table .attendance-review-print-date-col .records-date-value{display:block;white-space:nowrap;line-height:1.1}
    .attendance-review-print-table .attendance-review-print-date-col .records-date-weekday{display:block;margin-top:.2mm;color:var(--text);font-size:var(--attendance-review-print-secondary-font-size,8px)!important;font-weight:700;line-height:1.1}
    .attendance-review-print-table .attendance-review-print-clock{display:flex;flex-direction:column;justify-content:center;gap:0;max-height:var(--attendance-review-print-cell-max-height,6.2mm);overflow:hidden;line-height:1.08}
    .attendance-review-print-table .attendance-punch-line{display:flex;align-items:center;justify-content:center;gap:1mm;min-width:0;white-space:nowrap;line-height:1.12}
    .attendance-review-print-table .attendance-punch-line small{display:block;max-width:23mm;overflow:hidden;color:var(--muted);font-size:var(--attendance-review-print-secondary-font-size,8px)!important;line-height:1.08;text-overflow:ellipsis;white-space:nowrap}
    .attendance-review-print-table .attendance-review-status{min-width:0;padding:.15mm .7mm;border-radius:999px;font-size:var(--attendance-review-print-font-size,9px)!important;line-height:1.12;font-weight:700}
    .attendance-review-print-table .attendance-review-status.is-unreviewed{background:#fff4d6;color:#8a5a00;border:1px solid #efc66a}
    .attendance-review-print-table .attendance-review-status.is-reviewed{background:#e8f7ef;color:#176b45;border:1px solid #8bc9aa}
    .attendance-review-print-table .attendance-review-status-col{text-align:center}
    @media(max-width:760px){.attendance-review-print-toolbar{align-items:flex-start;flex-direction:column}.attendance-review-print-pages{padding:8px}.attendance-review-print-page{margin-left:0;margin-right:0}}
    @media print{
      html,body{background:#fff!important}
      body.attendance-review-printing>*:not(#${ATTENDANCE_REVIEW_PRINT_PREVIEW_ID}){display:none!important}
      body.attendance-review-printing #${ATTENDANCE_REVIEW_PRINT_PREVIEW_ID}{position:static;overflow:visible;background:#fff}
      body.attendance-review-printing .attendance-review-print-toolbar{display:none!important}
      body.attendance-review-printing .attendance-review-print-pages{padding:0}
      body.attendance-review-printing .attendance-review-print-page{margin:0;box-shadow:none;break-after:page;page-break-after:always;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body.attendance-review-printing .attendance-review-print-page:last-child{break-after:auto;page-break-after:auto}
    }
  `;
  document.head.appendChild(style);
}

async function loadAllAttendanceReviewPrintRows(filters) {
  const first = await window.schedulerApi.getAttendanceReviewList({ ...filters, page: 1, includeAllRows: true });
  const total = Math.max(0, Number(first.total || 0));
  const pageSize = Math.max(1, Number(first.pageSize || 50));
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const rows = Array.isArray(first.rows) ? [...first.rows] : [];
  for (let page = 2; page <= pageCount; page += 1) {
    const result = await window.schedulerApi.getAttendanceReviewList({ ...filters, page });
    if (Array.isArray(result.rows)) rows.push(...result.rows);
  }
  return rows.slice(0, total);
}

function closeAttendanceReviewPrintPreview() {
  document.getElementById(ATTENDANCE_REVIEW_PRINT_PREVIEW_ID)?.remove();
  document.body.classList.remove("attendance-review-printing");
}

function renderAttendanceReviewPrintPages(root, rows, pageSize) {
  const normalizedSize = normalizeAttendanceReviewPrintPageSize(pageSize);
  const pagesRoot = root.querySelector(".attendance-review-print-pages");
  if (!pagesRoot) return;
  const style = attendanceReviewPrintPageStyle(normalizedSize);
  const pages = attendanceReviewPrintChunks(rows, normalizedSize);
  pagesRoot.innerHTML = pages.map((pageRows) => `<section class="attendance-review-print-page" style="${style}">${renderAttendanceReviewPrintTable(pageRows)}</section>`).join("");
  const input = root.querySelector("[data-attendance-review-print-page-size]");
  if (input instanceof HTMLInputElement) input.value = String(normalizedSize);
  refreshLocalization(pagesRoot);
}

function openAttendanceReviewPrintPreview(rows, filters) {
  ensureAttendanceReviewPrintStyles();
  closeAttendanceReviewPrintPreview();
  const root = document.createElement("section");
  root.id = ATTENDANCE_REVIEW_PRINT_PREVIEW_ID;
  root.innerHTML = `<div class="attendance-review-print-toolbar">
    <div><strong>簽到審核列印預覽</strong><span>${escapeHtml(filters.fromDate || "")} ～ ${escapeHtml(filters.toDate || "")}</span><span>共 ${rows.length} 筆</span></div>
    <div><span style="font-weight:800">A4 直式</span><label>每頁筆數 <input type="number" min="1" max="60" step="1" inputmode="numeric" value="${ATTENDANCE_REVIEW_PRINT_DEFAULT_PAGE_SIZE}" data-attendance-review-print-page-size></label><button class="ghost-btn" type="button" data-attendance-review-print-close>返回</button><button class="primary-btn" type="button" data-attendance-review-print-now>列印</button></div>
  </div><div class="attendance-review-print-pages"></div>`;
  document.body.appendChild(root);
  renderAttendanceReviewPrintPages(root, rows, ATTENDANCE_REVIEW_PRINT_DEFAULT_PAGE_SIZE);
  refreshLocalization(root);
  root.querySelector("[data-attendance-review-print-page-size]")?.addEventListener("change", (event) => {
    renderAttendanceReviewPrintPages(root, rows, event.currentTarget?.value);
  });
  root.querySelector("[data-attendance-review-print-close]")?.addEventListener("click", closeAttendanceReviewPrintPreview);
  root.querySelector("[data-attendance-review-print-now]")?.addEventListener("click", () => {
    let pageStyle = document.getElementById(ATTENDANCE_REVIEW_PRINT_PAGE_STYLE_ID);
    if (!pageStyle) {
      pageStyle = document.createElement("style");
      pageStyle.id = ATTENDANCE_REVIEW_PRINT_PAGE_STYLE_ID;
      document.head.appendChild(pageStyle);
    }
    pageStyle.textContent = "@page{size:A4 portrait;margin:0}";
    document.body.classList.add("attendance-review-printing");
    window.addEventListener("afterprint", () => document.body.classList.remove("attendance-review-printing"), { once: true });
    requestAnimationFrame(() => window.print());
  });
}

async function printAttendanceReview(button) {
  if (!hasAnyGroupPermission("attendance_review")) {
    showInfoMessage("沒有簽到審核權限");
    return;
  }
  const review = ensureAttendanceReviewState();
  if (review.loading) {
    showInfoMessage("簽到審核資料仍在載入中");
    return;
  }
  const filters = { ...review.filters };
  const originalText = button?.textContent || "列印";
  if (button) {
    button.disabled = true;
    button.textContent = "準備列印…";
  }
  try {
    const rows = await loadAllAttendanceReviewPrintRows(filters);
    if (!rows.length) {
      showInfoMessage("目前篩選條件沒有可列印資料");
      return;
    }
    openAttendanceReviewPrintPreview(rows, filters);
  } catch (error) {
    showInfoMessage(`準備簽到審核列印失敗：${error?.message || error}`);
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = originalText;
    }
  }
}
;

/* ===== renderer-app-shell.js ===== */
/* 簽到簿、主視圖切換與全畫面渲染協調。 */

function renderRecordsPage() {
  const recordsCard = document.getElementById("recordsCard");
  if (!recordsCard) return;
  if (!isLoggedIn()) {
    recordsCard.innerHTML = "";
    return;
  }
  const activeSection = recordsState.activeTab === "review"
    ? renderAttendanceReviewSection()
    : recordsState.activeTab === "attachments" ? renderAttachmentManager() : renderPersonalRecordsSection();
  recordsCard.innerHTML = `
    <div class="clock-page-header">
      <div>
        <p class="home-eyebrow">簽到簿</p>
        <h1>${escapeHtml(getCurrentProfileName() || "使用者")}</h1>
      </div>
      ${renderHomeIconButton()}
    </div>
    ${renderRecordsTabs()}
    ${recordsState.error ? `<div class="auth-error clock-error">${escapeHtml(recordsState.error)}</div>` : ""}
    ${activeSection}
    ${recordsState.loading ? '<p class="clock-loading">讀取中，請稍候...</p>' : ""}
  `;
}

function syncAppView() {
  const loggedIn = isLoggedIn();
  const homeCard = document.getElementById("homeCard");
  const mealCard = document.getElementById("mealCard");
  const recordsCard = document.getElementById("recordsCard");
  const scheduleCard = document.getElementById("scheduleCard");
  const toolbarCard = document.querySelector(".toolbar-card");
  const showSchedule = loggedIn && appView === "schedule";
  const showToolbar = showSchedule && canUseScheduleToolbar();
  if (homeCard) homeCard.hidden = !loggedIn || appView !== "home";
  if (mealCard) mealCard.hidden = !loggedIn || appView !== "meal";
  if (recordsCard) recordsCard.hidden = !loggedIn || appView !== "records";
  if (scheduleCard) scheduleCard.hidden = !showSchedule;
  if (toolbarCard) toolbarCard.hidden = !showToolbar;
  document.body.classList.toggle("is-authenticated", loggedIn);
  document.body.classList.toggle("is-home-view", loggedIn && appView === "home");
  document.body.classList.toggle("is-meal-view", loggedIn && appView === "meal");
  document.body.classList.toggle("is-records-view", loggedIn && appView === "records");
  document.body.classList.toggle("is-schedule-view", showSchedule);
  saveCurrentPageState();
}

function renderAll() {
  prepareLocalizationData();
  renderHeader();
  renderToolbar();
  renderHomeDashboard();
  renderMealPage();
  renderRecordsPage();
  renderTable();
  syncPermissionUi();
  syncAppView();
  syncSchedulePreviewActions();
  renderAuthGate();
  refreshLocalization(document.body);
}
;

/* ===== renderer-persistence.js ===== */
/* 班表狀態整理、延遲儲存與強制儲存。
 * 由 renderer.js 最終拆分；維持既有全域 bundle 與功能行為。
 */

function ensureScheduleSlot(memberId, day) {
  const key = getScheduleKeyForDateString(memberId, normalizeScheduleDateInput(day));
  if (!key) {
    return null;
  }
  if (!state.schedule[key]) {
    state.schedule[key] = { shift: null, leave: null, overtime: null };
  }
  return state.schedule[key];
}

function pruneEmptySchedule() {
  Object.keys(state.schedule).forEach((key) => {
    const slot = state.schedule[key];
    if (!slot || (!slot.shift && !slot.leave && !slot.overtime)) {
      delete state.schedule[key];
    }
  });
}


function queueSave() {
  if (!canManageSchedule()) {
    return;
  }
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  void forceSave();
}

async function forceSave() {
  if (!canManageSchedule()) return false;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  try {
    await window.schedulerApi.saveSchedulerPreferences(state);
    return true;
  } catch (error) {
    setSaveStatus(`儲存失敗：${error.message}`);
    return false;
  }
}
;

/* ===== renderer-schedule-selection-actions.js ===== */
/* 班表工具列選取與套用到儲存格的操作。
 * 由固定建置清單載入。
 */

function clearLeaveFromSlot(slot) {
  if (!slot) {
    return;
  }
  slot.leave = null;
  slot.leaveMeta = null;
}

function clearOvertimeFromSlot(slot) {
  if (!slot) {
    return;
  }
  slot.overtime = null;
  slot.overtimeMeta = null;
}

async function applySelectionToCell(memberId, day) {
  const dateString = normalizeScheduleDateInput(day);
  if (isArchivedDate(dateString) || isDeletedScheduleMember(memberId)) return;
  if (!canEditSchedule()) {
    return;
  }
  const member = state.members.find((item) => item.id === memberId);
  if (!member || !isMemberActiveOnDateString(member, dateString)) {
    return;
  }
  if (!state.selected.type) {
    return;
  }
  const previousSchedule = deepClone(state.schedule || {});
  const slot = ensureScheduleSlot(memberId, dateString);
  if (!slot) {
    return;
  }
  const { type, id } = state.selected;
  if (type === "leave") {
    const leave = getItem("leave", id);
    if (!leave) {
      return;
    }
    try {
      if (slot.leave === id) {
        clearLeaveFromSlot(slot);
        await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
        return;
      } else if (shouldPromptLeaveDetail(leave, null)) {
        openLeaveAssignmentModal(memberId, dateString, id);
        return;
      } else {
        slot.leave = id;
        slot.leaveMeta = {
          allDay: defaultLeaveIsAllDay(leave),
          startTime: "",
          endTime: "",
          reason: ""
        };
      }
      await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
    } catch (error) {
      showInfoMessage(`設定請假失敗：${formatSchedulerError(error, "設定失敗")}`);
    }
    return;
  }
  if (type === "shift") {
    const nextShiftId = slot.shift === id ? null : id;
    slot.shift = nextShiftId;
    try {
      await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
    } catch (error) {
      showInfoMessage(`設定班別失敗：${formatSchedulerError(error, "設定失敗")}`);
    }
    return;
  }
  if (type === "overtime") {
    const nextOvertimeId = slot.overtime === id ? null : id;
    try {
      if (nextOvertimeId) {
        const overtime = getItem("overtime", nextOvertimeId) || state.overtime[0];
        slot.overtime = nextOvertimeId;
        slot.overtimeMeta = {
          startTime: slot.overtimeMeta?.startTime || overtime?.startTime || "",
          endTime: slot.overtimeMeta?.endTime || overtime?.endTime || "",
          useRest1: slot.overtimeMeta?.useRest1 ?? Boolean(overtime?.useRest1),
          rest1StartTime: slot.overtimeMeta?.rest1StartTime || overtime?.rest1StartTime || "",
          rest1EndTime: slot.overtimeMeta?.rest1EndTime || overtime?.rest1EndTime || "",
          useRest2: slot.overtimeMeta?.useRest2 ?? Boolean(overtime?.useRest2),
          rest2StartTime: slot.overtimeMeta?.rest2StartTime || overtime?.rest2StartTime || "",
          rest2EndTime: slot.overtimeMeta?.rest2EndTime || overtime?.rest2EndTime || "",
          reason: slot.overtimeMeta?.reason || ""
        };
      } else {
        clearOvertimeFromSlot(slot);
      }
      await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
    } catch (error) {
      showInfoMessage(`設定加班失敗：${formatSchedulerError(error, "設定失敗")}`);
    }
    return;
  }
  if (type === "cancel-shift") {
    slot.shift = null;
    try {
      await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
    } catch (error) {
      showInfoMessage(`清除班別失敗：${formatSchedulerError(error, "清除失敗")}`);
    }
    return;
  }
  if (type === "cancel-leave") {
    try {
      clearLeaveFromSlot(slot);
      await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
    } catch (error) {
      showInfoMessage(`清除請假失敗：${formatSchedulerError(error, "清除失敗")}`);
    }
    return;
  }
  if (type === "cancel-overtime") {
    try {
      clearOvertimeFromSlot(slot);
      await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
    } catch (error) {
      showInfoMessage(`清除加班失敗：${formatSchedulerError(error, "清除失敗")}`);
    }
    return;
  }
}

function selectChip(type, id) {
  if (!canEditSchedule()) {
    return;
  }
  clearScheduleRangeSelection();
  if (state.selected.type === type && state.selected.id === id) {
    clearSelectedChip();
    return;
  } else {
    state.selected = { type, id };
  }
  renderToolbar();
  renderTable();
}

function removeAssignmentsByItem(category, id) {
  Object.values(state.schedule).forEach((slot) => {
    if (slot[category] === id) {
      slot[category] = null;
      if (category === "leave") {
        slot.leaveMeta = null;
      }
    }
  });
  pruneEmptySchedule();
}
;

/* ===== renderer-schedule-assignment-modals.js ===== */
/* 通用實體視窗、請假與加班指派表單。
 * 由 renderer.js 最終拆分；維持既有全域 bundle 與功能行為。
 */

function openEntityListModal(config) {
  const headerButtons = config.headerButtons || "";
  const headerActionBlock = headerButtons
    ? `<div class="modal-header-actions">${headerButtons}</div>`
    : '<div class="modal-header-actions"></div>';
  const closeButton = `
    <div class="modal-header-close">
      <button class="settings-icon-btn modal-close-btn" type="button" data-close-button="true" aria-label="關閉" ${config.suppressCloseTooltip ? "" : 'title="關閉"'}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12"></path>
          <path d="M18 6l-12 12"></path>
        </svg>
      </button>
    </div>
  `;
  const showFooter = !config.hideFooterClose || config.footerButtons;
  setModal(`
    <div class="modal-overlay" data-close-modal="true">
      <div class="${config.modalClass || "modal modal-wide"}">
        <div class="modal-header">
          <h3>${escapeHtml(config.title)}</h3>
          <div class="modal-header-tools">
            ${headerActionBlock}
            ${closeButton}
          </div>
        </div>
        <div class="modal-body">
          ${config.description ? `<p class="modal-description">${escapeHtml(config.description)}</p>` : ""}
          ${config.body}
        </div>
        ${showFooter ? `
          <div class="modal-footer">
            ${config.hideFooterClose ? "" : '<button class="btn-cancel" type="button" data-close-button="true">關閉</button>'}
            ${config.footerButtons || ""}
          </div>
        ` : ""}
      </div>
    </div>
  `);
}

function openDateRangeActionModal({
  title,
  startDate,
  endDate,
  startId,
  endId,
  actionButton
}) {
  openEntityListModal({
    title,
    modalClass: "modal modal-member-form",
    body: `<div class="form-grid">
      <div class="form-row"><label for="${escapeHtml(startId)}">開始日期</label><input id="${escapeHtml(startId)}" type="date" value="${escapeHtml(startDate)}" lang="zh-TW"></div>
      <div class="form-row"><label for="${escapeHtml(endId)}">結束日期</label><input id="${escapeHtml(endId)}" type="date" value="${escapeHtml(endDate)}" lang="zh-TW"></div>
    </div>`,
    footerButtons: actionButton,
    hideFooterClose: true
  });
}

function syncLeaveAssignmentModalUi() {
  const allDay = document.getElementById("leaveAssignmentAllDay")?.checked;
  const reasonEnabled = document.getElementById("leaveAssignmentReasonEnabled")?.checked;
  const timeSection = document.getElementById("leaveAssignmentTimeSection");
  const reasonSection = document.getElementById("leaveAssignmentReasonSection");
  const reasonInput = document.getElementById("leaveAssignmentReason");

  if (timeSection) {
    timeSection.style.display = allDay ? "none" : "";
  }
  setTimeInputDisabled("leaveAssignmentStartTime", Boolean(allDay));
  setTimeInputDisabled("leaveAssignmentEndTime", Boolean(allDay));
  if (reasonSection) {
    reasonSection.style.display = reasonEnabled ? "" : "none";
  }
  if (reasonInput) {
    if (reasonEnabled) {
      reasonInput.disabled = false;
      reasonInput.removeAttribute("disabled");
      reasonInput.readOnly = false;
      reasonInput.style.pointerEvents = "auto";
    } else {
      reasonInput.disabled = true;
      reasonInput.setAttribute("disabled", "disabled");
      reasonInput.style.pointerEvents = "none";
    }
  }
}

function syncOvertimeFormUi() {
  const useRest1 = Boolean(document.getElementById("overtimeUseRest1")?.checked);
  const useRest2 = Boolean(document.getElementById("overtimeUseRest2")?.checked);
  const rest1Fields = document.getElementById("overtimeRest1Fields");
  const rest2Fields = document.getElementById("overtimeRest2Fields");
  const rest2Toggle = document.getElementById("overtimeUseRest2");
  const rest1Inputs = ["overtimeRest1StartTime", "overtimeRest1EndTime"];
  const rest2Inputs = ["overtimeRest2StartTime", "overtimeRest2EndTime"];

  if (rest1Fields) {
    rest1Fields.style.display = useRest1 ? "" : "none";
  }
  rest1Inputs.forEach((id) => setTimeInputDisabled(id, !useRest1));

  if (!useRest1) {
    if (rest2Toggle) {
      rest2Toggle.checked = false;
      rest2Toggle.disabled = true;
    }
    if (rest2Fields) {
      rest2Fields.style.display = "none";
    }
    rest2Inputs.forEach((id) => setTimeInputDisabled(id, true));
    return;
  }

  if (rest2Toggle) {
    rest2Toggle.disabled = false;
  }
  if (rest2Fields) {
    rest2Fields.style.display = useRest2 ? "" : "none";
  }
  rest2Inputs.forEach((id) => setTimeInputDisabled(id, !useRest2));
}

function openLeaveAssignmentModal(memberId, day, leaveId) {
  const dateString = normalizeScheduleDateInput(day);
  const member = state.members.find((item) => item.id === memberId);
  const leave = getItem("leave", leaveId);
  if (!member || !leave) {
    return;
  }

  const slot = getSlot(memberId, dateString);
  const existingMeta = slot?.leave === leaveId ? slot.leaveMeta || null : null;
  const defaultAllDay = existingMeta?.allDay ?? defaultLeaveIsAllDay(leave);
  const reasonEnabled = existingMeta?.reasonEnabled ?? leave.requiresReason;
  const startTime = existingMeta?.startTime || "";
  const endTime = existingMeta?.endTime || "";
  const reason = existingMeta?.reason || "";

  modalContext = {
    category: "leave-assignment",
    memberId,
    day: dateString,
    leaveId
  };
  openEntityListModal({
    title: "休假明細",
    modalClass: "modal modal-form-compact",
    headerButtons: `<button class="btn-primary" type="button" data-save-leave-assignment="true">儲存</button>`,
    hideFooterClose: true,
    body: `
      <div class="form-row">
        <label>假別</label>
        <div class="readonly-pill">${escapeHtml(member.name)} · ${escapeHtml(formatDateTextFromIso(dateString))} · ${escapeHtml(getLeaveLabel(leave))}</div>
      </div>
      <div class="form-row checkbox-row checkbox-row-left">
        <label>
          <input id="leaveAssignmentAllDay" type="checkbox" ${defaultAllDay ? "checked" : ""}>
          整天
        </label>
      </div>
      <div class="form-grid" id="leaveAssignmentTimeSection" style="${defaultAllDay ? "display:none;" : ""}">
        <div class="form-row">
          <label for="leaveAssignmentStartTime">開始時間</label>
          ${timeInputMarkup("leaveAssignmentStartTime", startTime, defaultAllDay)}
        </div>
        <div class="form-row">
          <label for="leaveAssignmentEndTime">結束時間</label>
          ${timeInputMarkup("leaveAssignmentEndTime", endTime, defaultAllDay)}
        </div>
      </div>
      <div class="form-row checkbox-row checkbox-row-left">
        <label>
          <input id="leaveAssignmentReasonEnabled" type="checkbox" ${reasonEnabled ? "checked" : ""}>
          原因
        </label>
      </div>
      <div class="form-row" id="leaveAssignmentReasonSection" style="${reasonEnabled ? "" : "display:none;"}">
        <label for="leaveAssignmentReason">原因內容</label>
        <input id="leaveAssignmentReason" type="text" maxlength="60" value="${escapeHtml(reason)}" ${reasonEnabled ? "" : "disabled"} placeholder="請輸入原因">
      </div>
    `
  });
  syncLeaveAssignmentModalUi();
}

async function saveLeaveAssignmentFromModal() {
  const { memberId, day, leaveId } = modalContext;
  const allDay = document.getElementById("leaveAssignmentAllDay")?.checked !== false;
  const reasonEnabled = Boolean(document.getElementById("leaveAssignmentReasonEnabled")?.checked);
  const startTime = readTimeInputValue("leaveAssignmentStartTime");
  const endTime = readTimeInputValue("leaveAssignmentEndTime");
  if (!allDay && !isValidTimeRange(startTime, endTime)) {
    reportValidationError("開始時間必須早於結束時間");
    return;
  }

  try {
    const dateString = normalizeScheduleDateInput(day);
    const previousSchedule = deepClone(state.schedule || {});
    const slot = ensureScheduleSlot(memberId, dateString);
    const leave = getItem("leave", leaveId);
    if (!slot || !leave) {
      throw new Error("找不到班表格子或假別");
    }
    slot.leave = leaveId;
    slot.leaveMeta = {
      leaveCode: leave.code || "",
      displayName: leave.name,
      displayColor: leave.color || "",
      displayTextColor: getItemTextColor(leave, leave.color),
      allDay,
      startTime: allDay ? "" : startTime,
      endTime: allDay ? "" : endTime,
      reasonEnabled,
      reason: reasonEnabled ? (document.getElementById("leaveAssignmentReason")?.value.trim() || "") : ""
    };
    closeModal();
    await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
  } catch (error) {
    reportValidationError(`儲存休假失敗：${formatSchedulerError(error, "儲存失敗")}`);
  }
}

function openOvertimeAssignmentModal(memberId, day) {
  const dateString = normalizeScheduleDateInput(day);
  const member = state.members.find((item) => item.id === memberId);
  const slot = getSlot(memberId, dateString);
  const overtimeMeta = slot?.overtimeMeta || null;
  if (!member || !slot?.overtime) {
    return;
  }
  modalContext = {
    category: "overtime-assignment",
    memberId,
    day: dateString
  };
  openEntityListModal({
    title: "修改加班",
    modalClass: "modal modal-form-compact",
    body: `
      <div class="form-row">
        <label>人員</label>
        <div class="readonly-pill">${escapeHtml(member.name)} · ${escapeHtml(formatDateTextFromIso(dateString))}</div>
      </div>
      <div class="form-grid">
        <div class="form-row">
          <label for="scheduleOvertimeStartTime">加班開始</label>
          ${timeInputMarkup("scheduleOvertimeStartTime", overtimeMeta?.startTime || "")}
        </div>
        <div class="form-row">
          <label for="scheduleOvertimeEndTime">加班結束</label>
          ${timeInputMarkup("scheduleOvertimeEndTime", overtimeMeta?.endTime || "")}
        </div>
      </div>
      <div class="form-section">
        <div class="form-row checkbox-row">
          <label class="overtime-use-label">
            <input id="scheduleOvertimeUseRest1" type="checkbox" ${overtimeMeta?.useRest1 ? "checked" : ""}>
            使用休息1
          </label>
        </div>
        <div class="form-grid" id="scheduleOvertimeRest1Fields" style="${overtimeMeta?.useRest1 ? "" : "display:none;"}">
          <div class="form-row">
            <label for="scheduleOvertimeRest1StartTime">休息1開始</label>
            ${timeInputMarkup("scheduleOvertimeRest1StartTime", overtimeMeta?.rest1StartTime || "", !overtimeMeta?.useRest1)}
          </div>
          <div class="form-row">
            <label for="scheduleOvertimeRest1EndTime">休息1結束</label>
            ${timeInputMarkup("scheduleOvertimeRest1EndTime", overtimeMeta?.rest1EndTime || "", !overtimeMeta?.useRest1)}
          </div>
        </div>
      </div>
      <div class="form-section">
        <div class="form-row checkbox-row">
          <label class="overtime-use-label">
            <input id="scheduleOvertimeUseRest2" type="checkbox" ${overtimeMeta?.useRest1 && overtimeMeta?.useRest2 ? "checked" : ""} ${overtimeMeta?.useRest1 ? "" : "disabled"}>
            使用休息2
          </label>
        </div>
        <div class="form-grid" id="scheduleOvertimeRest2Fields" style="${overtimeMeta?.useRest1 && overtimeMeta?.useRest2 ? "" : "display:none;"}">
          <div class="form-row">
            <label for="scheduleOvertimeRest2StartTime">休息2開始</label>
            ${timeInputMarkup("scheduleOvertimeRest2StartTime", overtimeMeta?.rest2StartTime || "", !(overtimeMeta?.useRest1 && overtimeMeta?.useRest2))}
          </div>
          <div class="form-row">
            <label for="scheduleOvertimeRest2EndTime">休息2結束</label>
            ${timeInputMarkup("scheduleOvertimeRest2EndTime", overtimeMeta?.rest2EndTime || "", !(overtimeMeta?.useRest1 && overtimeMeta?.useRest2))}
          </div>
        </div>
      </div>
    `,
    footerButtons: '<button class="btn-primary" type="button" data-save-overtime-assignment="true">儲存</button>'
  });
  syncScheduleOvertimeFormUi();
}

async function saveOvertimeAssignmentFromModal() {
  const { memberId, day } = modalContext;
  const startTime = readTimeInputValue("scheduleOvertimeStartTime");
  const endTime = readTimeInputValue("scheduleOvertimeEndTime");
  const useRest1 = Boolean(document.getElementById("scheduleOvertimeUseRest1")?.checked);
  const useRest2 = Boolean(document.getElementById("scheduleOvertimeUseRest2")?.checked) && useRest1;
  const rest1StartTime = readTimeInputValue("scheduleOvertimeRest1StartTime");
  const rest1EndTime = readTimeInputValue("scheduleOvertimeRest1EndTime");
  const rest2StartTime = readTimeInputValue("scheduleOvertimeRest2StartTime");
  const rest2EndTime = readTimeInputValue("scheduleOvertimeRest2EndTime");
  if (!memberId || !day) {
    reportValidationError("請確認加班資料");
    return;
  }
  if (!isValidTimeRange(startTime, endTime)) {
    reportValidationError("加班開始時間必須早於加班結束時間");
    return;
  }
  if (useRest1 && !isValidTimeRange(rest1StartTime, rest1EndTime)) {
    reportValidationError("休息1開始時間必須早於結束時間");
    return;
  }
  if (useRest2 && !isValidTimeRange(rest2StartTime, rest2EndTime)) {
    reportValidationError("休息2開始時間必須早於結束時間");
    return;
  }
  try {
    const dateString = normalizeScheduleDateInput(day);
    const slot = getSlot(memberId, dateString);
    const overtime = getItem("overtime", slot?.overtime) || state.overtime[0];
    if (!slot || !overtime) {
      throw new Error("找不到班表格子或加班類型");
    }
    const previousSchedule = deepClone(state.schedule || {});
    slot.overtime = overtime.id;
    slot.overtimeMeta = {
      displayName: overtime.name || "加班",
      displayColor: overtime.color || "#D85A30",
      displayTextColor: getItemTextColor(overtime, overtime.color || "#D85A30"),
      startTime,
      endTime,
      useRest1,
      rest1StartTime: useRest1 ? rest1StartTime : "",
      rest1EndTime: useRest1 ? rest1EndTime : "",
      useRest2,
      rest2StartTime: useRest2 ? rest2StartTime : "",
      rest2EndTime: useRest2 ? rest2EndTime : "",
      reason: slot.overtimeMeta?.reason || ""
    };
    closeModal();
    await finishScheduleCellMutationWithUndo(memberId, dateString, previousSchedule);
  } catch (error) {
    reportValidationError(`儲存加班失敗：${formatSchedulerError(error, "儲存失敗")}`);
  }
}

function syncScheduleOvertimeFormUi() {
  const useRest1 = Boolean(document.getElementById("scheduleOvertimeUseRest1")?.checked);
  const useRest2 = Boolean(document.getElementById("scheduleOvertimeUseRest2")?.checked) && useRest1;
  const rest1Fields = document.getElementById("scheduleOvertimeRest1Fields");
  const rest2Fields = document.getElementById("scheduleOvertimeRest2Fields");
  const rest2Toggle = document.getElementById("scheduleOvertimeUseRest2");

  if (rest1Fields) {
    rest1Fields.style.display = useRest1 ? "" : "none";
  }
  setTimeInputDisabled("scheduleOvertimeRest1StartTime", !useRest1);
  setTimeInputDisabled("scheduleOvertimeRest1EndTime", !useRest1);

  if (rest2Toggle) {
    rest2Toggle.disabled = !useRest1;
    if (!useRest1) {
      rest2Toggle.checked = false;
    }
  }
  if (rest2Fields) {
    rest2Fields.style.display = useRest2 ? "" : "none";
  }
  setTimeInputDisabled("scheduleOvertimeRest2StartTime", !useRest2);
  setTimeInputDisabled("scheduleOvertimeRest2EndTime", !useRest2);
}
;

/* ===== renderer-schedule-compliance-settings.js ===== */
/* 月週設定與例休檢查畫面。
 * 由固定建置清單載入；設定儲存使用明確的領域 API。
 */

function formatDateTextFromIso(dateString) {
  const date = toDateObject(dateString);
  if (!date) {
    return dateString || "";
  }
  return `${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}`;
}

function formatWeekRangeText(startDate, endDate) {
  return `${formatDateTextFromIso(startDate)} - ${formatDateTextFromIso(endDate)}`;
}

function getScheduleSlotByDateString(memberId, dateString) {
  const date = toDateObject(dateString);
  if (!date) {
    return null;
  }
  return state.schedule[scheduleKey(memberId, date.getFullYear(), date.getMonth(), date.getDate())] || null;
}

function getVisibleScheduleWeeks() {
  const visibleDates = getVisibleDates();
  const weeks = [];
  for (let index = 0; index < visibleDates.length; index += 7) {
    const dates = visibleDates.slice(index, index + 7);
    if (dates.length) {
      weeks.push({
        startDate: dates[0],
        endDate: dates[dates.length - 1],
        dates
      });
    }
  }
  return weeks;
}

function buildRestComplianceCalendars(weeks) {
  const checker = window.restCompliance;
  if (!checker) {
    return [];
  }
  const dateRange = [...new Set(weeks.flatMap((week) => week.dates))];
  const visibleStartDate = dateRange[0] || getTodayDateString();
  const visibleEndDate = dateRange[dateRange.length - 1] || visibleStartDate;
  const slidingDateRange = enumerateDateRange(
    addDaysToDateString(visibleStartDate, -7),
    visibleEndDate
  );

  return state.members.map((member) => {
    const buildDay = (dateString) => {
      const slot = getScheduleSlotByDateString(member.id, dateString);
      const leave = getItem("leave", slot?.leave);
      return {
        date: dateString,
        active: isMemberActiveOnDateString(member, dateString),
        leaveCode: leave?.code || "",
        hasShift: Boolean(slot?.shift),
        hasOvertime: Boolean(slot?.overtime)
      };
    };
    const days = dateRange.map(buildDay);
    return {
      memberId: member.id,
      memberName: member.name,
      memberCode: member.code || "",
      hireDate: member.hireDate || "",
      leaveDate: member.leaveDate || "",
      days,
      slidingDays: slidingDateRange.map(buildDay)
    };
  }).filter((member) => member.days.some((day) => day.active));
}

function openWeekStartSettingModal() {
  if (!requireCommonUiPermission("settings", "週期設定")) {
    return;
  }
  openEntityListModal({
    title: "週期設定",
    modalClass: "modal modal-wide",
    body: `
      <div class="form-grid">
        <div class="form-row">
          <label for="eightWeekStartSetting">八週起算日</label>
          <input id="eightWeekStartSetting" type="date" value="${escapeHtml(getConfiguredEightWeekAnchorDate())}" lang="zh-TW">
        </div>
        <div class="form-row">
          <label for="weekStartSetting">每週起算日</label>
          <select id="weekStartSetting">${WEEK_START_OPTIONS.map((option) => (
            `<option value="${option.value}" ${option.value === getConfiguredWeekStart() ? "selected" : ""}>${option.label}</option>`
          )).join("")}</select>
        </div>
        <div class="form-row">
          <label for="monthStartSetting">每月起算日</label>
          <select id="monthStartSetting">${Array.from({ length: 31 }, (_, index) => {
            const day = index + 1;
            return `<option value="${day}" ${day === getConfiguredMonthStartDay() ? "selected" : ""}>${day} 日</option>`;
          }).join("")}</select>
        </div>
      </div>
      <div class="result-item">
        <div class="result-title">說明</div>
        <div class="result-detail">班表預設顯示今天所在的八週週期；週期由八週起算日往前後每 56 天推算。</div>
      </div>
    `,
    headerButtons: '<button class="btn-primary" type="button" data-save-week-start="true">儲存設定</button>',
    hideFooterClose: true
  });
}

async function saveWeekStartSettingFromModal() {
  const weekValue = Number(document.getElementById("weekStartSetting")?.value || 0);
  const monthValue = Number(document.getElementById("monthStartSetting")?.value || 1);
  const eightWeekStartDate = document.getElementById("eightWeekStartSetting")?.value || getTodayDateString();
  state.rules.weekStart = Number.isInteger(weekValue) && weekValue >= 0 && weekValue <= 6 ? weekValue : 0;
  state.rules.monthStartDay = Number.isInteger(monthValue) && monthValue >= 1 && monthValue <= 31 ? monthValue : 1;
  state.rules.eightWeekStartDate = toDateObject(eightWeekStartDate) ? eightWeekStartDate : getTodayDateString();
  state.scheduleStartDate = getEightWeekCycleStartForDate(getTodayDateString());
  syncVisibleDatePartsFromStart();
  closeModal();
  renderAll();
  await forceSave();
}

function openRestComplianceModal() {
  if (!requireCurrentGroupUiPermission("schedule_manage", "例休檢查")) {
    return;
  }
  const checker = window.restCompliance;
  if (!checker) {
    showInfoMessage("例休檢查模組尚未載入");
    return;
  }

  const complianceWeeks = getVisibleScheduleWeeks();
  const complianceStartDate = complianceWeeks[0]?.startDate || getTodayDateString();
  const complianceEndDate = complianceWeeks[complianceWeeks.length - 1]?.endDate || complianceStartDate;
  const result = checker.checkRestCompliance({
    year: state.year,
    month: state.month,
    weeks: complianceWeeks,
    weekStart: getConfiguredWeekStart(),
    maxConsecutiveWorkDays: Math.max(1, Number(state.rules?.maxConsecutiveWorkDays) || 6),
    reportStartDate: complianceStartDate,
    reportEndDate: complianceEndDate,
    memberCalendars: buildRestComplianceCalendars(complianceWeeks)
  });
  const issueCount = result.issues.length;
  const errorCount = result.issues.filter((issue) => issue.severity === "error").length;
  const warningCount = result.issues.filter((issue) => issue.severity === "warning").length;
  const groupedIssues = result.issues.reduce((groups, issue) => {
    const key = issue.memberId || `${issue.memberCode || ""}-${issue.memberName || ""}`;
    if (!groups.has(key)) {
      groups.set(key, {
        memberId: issue.memberId,
        memberName: issue.memberName,
        memberCode: issue.memberCode || "",
        issues: []
      });
    }
    groups.get(key).issues.push(issue);
    return groups;
  }, new Map());
  const summaryCards = `
    <div class="compliance-summary-grid">
      <div class="result-item">
        <div class="result-title">檢查範圍</div>
        <div class="result-detail">${escapeHtml(formatWeekRangeText(complianceStartDate, complianceEndDate))}</div>
      </div>
      <div class="result-item ${issueCount ? "warning" : "success"}">
        <div class="result-title">檢查結果</div>
        <div class="result-detail">${issueCount ? `${errorCount} 筆缺漏，${warningCount} 筆待確認` : "目前未發現缺少例假"}</div>
      </div>
    </div>
  `;
  const notes = `
    <div class="result-item">
      <div class="result-title">檢查說明</div>
      <div class="result-detail compliance-check-note">
        <div>目前檢查畫面顯示的 8 週，每 7 天為一週。</div>
        <div>到職日或離職日落在該週時，每週例假／休息日檢查會略過，改檢查「未在職日＋例假＋休息日」是否至少 2 天。</div>
        <div>這版只檢查系統內已標記的「例假 0036」；空白未排班不自動視為例假。</div>
      </div>
    </div>
  `;
  const issuesMarkup = issueCount
    ? `
      <div class="compliance-check-list">
        ${Array.from(groupedIssues.values()).map((group) => `
          <div class="result-item ${group.issues.some((issue) => issue.severity === "error") ? "error" : "warning"} compliance-member-group">
            <div class="compliance-member-head">
              <div class="result-title compliance-member-name">${escapeHtml(group.memberName || group.memberId)}</div>
              <div class="result-detail compliance-member-summary">
                <span>缺漏：${group.issues.filter((issue) => issue.severity === "error").length} 筆</span>
                <span>待確認：${group.issues.filter((issue) => issue.severity === "warning").length} 筆</span>
              </div>
            </div>
            <div class="result-detail">
              ${group.issues.map((issue) => `
                <div>${issue.type === "regular_holiday_work" && issue.date
                  ? `${escapeHtml(formatDateTextFromIso(issue.date))}｜${escapeHtml(issue.message)}`
                  : `${escapeHtml(formatWeekRangeText(issue.weekStart, issue.weekEnd))}｜${escapeHtml(issue.message)}`
                }${issue.streakStartDate ? `｜連續區間：${escapeHtml(formatDateTextFromIso(issue.streakStartDate))} - ${escapeHtml(formatDateTextFromIso(issue.date || issue.streakStartDate))}` : ""}</div>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </div>
    `
    : `
      <div class="result-item success">
        <div class="result-title">檢查完成</div>
        <div class="result-detail">目前依系統標記，顯示的 8 週未發現例假缺漏。</div>
      </div>
    `;

  openEntityListModal({
    title: "例休檢查",
    modalClass: "modal modal-wide compliance-check-modal",
    body: `${summaryCards}${notes}${issuesMarkup}`,
    hideFooterClose: true
  });
}
;

/* ===== renderer-auth-actions.js ===== */
/* 登入與登出操作。
 * 由 renderer.js 最終拆分；維持既有全域 bundle 與功能行為。
 */

function getSignInErrorMessage(error) {
  const rawMessage = String(error?.message || "").trim();
  let errorCode = "";
  let message = rawMessage;

  if (rawMessage.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawMessage);
      errorCode = String(parsed?.error_code || parsed?.code || "").trim().toLowerCase();
      message = String(
        parsed?.message
        || parsed?.msg
        || parsed?.error_description
        || parsed?.error
        || rawMessage
      ).trim();
    } catch {
      // 非 JSON 訊息直接沿用原文。
    }
  }

  if (errorCode === "invalid_credentials" || /invalid login credentials|invalid_credentials/i.test(message)) {
    return "工號或密碼有誤";
  }
  return message || "登入失敗，請稍後再試";
}

function getSignInInputError(loginAccount, password) {
  const employeeCode = String(loginAccount ?? "");
  if (!employeeCode || !password) {
    return "請輸入工號與密碼";
  }
  if (employeeCode !== employeeCode.trim() || !/^[A-Za-z0-9._-]+$/.test(employeeCode)) {
    return "工號格式錯誤";
  }
  return "";
}

async function handleSignIn() {
  const loginAccount = document.getElementById("loginAccount")?.value || "";
  const password = document.getElementById("loginPassword")?.value || "";
  const inputError = getSignInInputError(loginAccount, password);
  if (inputError) {
    authErrorMessage = inputError;
    renderAuthGate();
    return;
  }
  try {
    authErrorMessage = "";
    const authContext = await window.schedulerApi.signIn(loginAccount, password);
    closeSignInDialog();
    await initializeAuthenticatedHome(authContext);
    renderAll();
    syncCoreActionsMenu();
  } catch (error) {
    authErrorMessage = getSignInErrorMessage(error);
    renderAuthGate();
  }
}

async function handleSignOut() {
  await window.schedulerApi.signOut();
  authErrorMessage = "";
  authPromptMessage = "";
  authModalOpen = false;
  clearAuthIdentity();
  resetLoadedUserRuntimeState();
  closeModal();
  closeCoreActionsMenu();
  await loadApp();
}
;

/* ===== renderer-export-actions.js ===== */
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
;

/* ===== renderer-events-toolbar.js ===== */
/* 工具列、班表捲動與篩選事件。
 * 由 renderer.js 最終拆分；事件註冊順序與原行為不變。
 */

function closeFunctionMenuTouchSections(menu, except = null) {
  menu.querySelectorAll(".core-actions-menu-category.touch-open").forEach((category) => {
    if (category === except) return;
    category.classList.remove("touch-open");
    category.querySelector(":scope > .core-actions-menu-trigger")?.setAttribute("aria-expanded", "false");
  });
}

async function runFunctionMenuAction(action) {
  if (action === "week-start-settings") return openWeekStartSettingModal();
  if (action === "auto-schedule-preview") return previewAutoSchedule();
  if (action === "auto-fill-schedule-preview") return openAutoFillSchedulePeriodModal();
  if (action === "print-schedule") return openSchedulePrintRangeDialog();
  if (action === "export-schedule") return openExportPeriodDialog("schedule");
  if (action === "export-workday") return openExportPeriodDialog("workday");
  if (action === "export-sap") return openExportPeriodDialog("sap");
  if (action === "export-leave") return openExportPeriodDialog("leave");
  if (action === "statistics-workday") return openExportPeriodDialog("workday-statistics");
  if (action === "statistics-headcount") return openHeadcountStatisticsDialog();
}

function bindCoreActionsMenuEvents() {
  const menu = document.getElementById("coreActionsMenu");
  if (!menu) return;
  const touchLikePointer = window.matchMedia("(hover: none), (pointer: coarse)");
  menu.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element ? event.target.closest(".core-actions-menu-trigger") : null;
    if (trigger && touchLikePointer.matches) {
      event.preventDefault();
      event.stopPropagation();
      const category = trigger.closest(".core-actions-menu-category");
      if (!category) return;
      const opening = !category.classList.contains("touch-open");
      closeFunctionMenuTouchSections(menu, category);
      category.classList.toggle("touch-open", opening);
      trigger.setAttribute("aria-expanded", opening ? "true" : "false");
      if (opening) trigger.focus({ preventScroll: true });
      return;
    }
    const button = event.target instanceof Element ? event.target.closest("button[data-function-menu-action]") : null;
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const action = button.dataset.functionMenuAction || "";
    closeCoreActionsMenu();
    void runFunctionMenuAction(action);
  });
  document.addEventListener("click", (event) => {
    if (event.target instanceof Node && menu.contains(event.target)) return;
    closeFunctionMenuTouchSections(menu);
  });
}

function bindStaticToolbarEvents() {
  const bindClick = (id, handler) => {
    const element = document.getElementById(id);
    if (element) {
      element.addEventListener("click", handler);
    }
  };

  bindScheduleHistoryControls();
  bindSchedulePreviewActions();
  bindAutoFillScheduleControls();
  bindCoreActionsMenuEvents();

  bindClick("coreActionsToggle", (event) => {
    event.stopPropagation();
    if (!isLoggedIn()) {
      openSignInDialog();
      return;
    }
    toggleCoreActionsMenu();
  });
  bindClick("toolbarCollapseToggle", (event) => {
    event.stopPropagation();
    toggleToolbarCollapse();
    positionSchedulePreviewActions();
  });
  bindClick("scheduleEditToggle", (event) => {
    event.stopPropagation();
    toggleScheduleEditMode();
  });
  bindClick("autoScheduleApplyButton", async (event) => {
    const button = event.currentTarget;
    if (button.disabled) return;
    button.disabled = true;
    try { await applyAutoSchedulePreview(); }
    catch (error) { showInfoMessage(`套用失敗：${error.message || error}`); }
    finally { button.disabled = false; }
  });
  bindClick("autoScheduleCancelButton", () => cancelAutoSchedulePreview());
  bindClick("prevPeriodButton", async () => changeSchedulePeriodWeeks(-8));
  bindClick("prevWeekButton", () => scrollScheduleByWeeks(-1));
  bindClick("nextWeekButton", () => scrollScheduleByWeeks(1));
  bindClick("nextPeriodButton", async () => changeSchedulePeriodWeeks(8));
  bindClick("tablePrevWeekButton", () => scrollScheduleByWeeks(-1));
  bindClick("tableNextWeekButton", () => scrollScheduleByWeeks(1));
  bindClick("deptSettingsButton", openDepartmentSettings);
  bindClick("shiftSettingsButton", () => openListSettings("shift"));
  bindClick("leaveSettingsButton", () => openListSettings("leave"));
  bindClick("overtimeSettingsButton", () => openListSettings("overtime"));
  bindClick("restComplianceButton", () => {
    closeCoreActionsMenu();
    openRestComplianceModal();
  });
}

function bindScheduleViewportEvents() {
  const tableWrap = document.getElementById("tableWrap");
  if (tableWrap) {
    tableWrap.addEventListener("scroll", () => {
      syncStickyHeaderScroll();
      syncScheduleWeekNavigationButtons();
    }, { passive: true });
  }
  const topScrollbar = document.getElementById("tableTopScrollbar");
  if (topScrollbar) {
    topScrollbar.addEventListener("scroll", scrollScheduleHorizontallyFromTopScrollbar, { passive: true });
  }
  const tableStickyHeader = document.getElementById("tableStickyHeader");
  if (tableStickyHeader) {
    tableStickyHeader.addEventListener("wheel", scrollScheduleHorizontallyFromHeader, { passive: false });
  }
  window.addEventListener("resize", () => {
    syncScheduleColumnWidths();
    syncStickyHeaderLayout();
    syncStickyHeaderScroll();
    syncScheduleWeekNavigationButtons();
    if (!toolbarCollapseInitialized) {
      initializeToolbarCollapse();
    }
    syncToolbarCollapseUi();
    positionSchedulePreviewActions();
  });
}

function bindScheduleFilterEvents() {
  const deptFilter = document.getElementById("deptFilter");
  if (deptFilter) {
    deptFilter.addEventListener("change", async (event) => {
      state.deptFilter = event.target.value;
      renderToolbar();
      renderTable();
      await forceSave();
    });
  }
  const tableDeptScopeFilter = document.getElementById("tableDeptScopeFilter");
  if (tableDeptScopeFilter) {
    tableDeptScopeFilter.addEventListener("change", async (event) => {
      state.tableDeptScopeFilter = event.target.value;
      renderToolbar();
      renderTable();
      await forceSave();
    });
  }
  const tableViewSelect = document.getElementById("tableViewSelect");
  if (tableViewSelect) {
    tableViewSelect.addEventListener("change", async (event) => {
      const value = event.target.value;
      state.tableView = value === "shift" ? "shift" : "member";
      state.tableStatsVisible = value === "member-stats";
      clearScheduleRangeSelection();
      renderToolbar();
      renderTable();
      await forceSave();
    });
  }
}
;

/* ===== renderer-events-session.js ===== */
/* 班表選取、鍵盤、返回鍵與 Session 逾時事件。
 * 由 renderer.js 最終拆分；事件註冊順序與原行為不變。
 */

function bindScheduleSessionEvents() {
  document.body.addEventListener("mousedown", beginScheduleHeaderColumnSelection);
  document.body.addEventListener("mousemove", updateScheduleHeaderColumnSelection);
  document.body.addEventListener("mousedown", beginScheduleRangeSelection);
  document.body.addEventListener("mousemove", updateScheduleRangeSelection);
  document.body.addEventListener("mousemove", updateSelectedScheduleItemPointerPreview);
  document.body.addEventListener("mouseup", endScheduleRangeSelection);
  document.body.addEventListener("mouseleave", (event) => {
    handleScheduleRangeSelectionMouseLeave(event);
    hideSelectedScheduleItemPointerPreview();
  });
  window.addEventListener("blur", () => {
    endScheduleRangeSelection();
    hideSelectedScheduleItemPointerPreview();
  });
  document.addEventListener("keydown", handleScheduleGridKeydown);
  window.addEventListener("popstate", handleAppBackNavigation);
  window.addEventListener("scheduler-session-expired", async () => {
    authErrorMessage = "登入已逾時，請重新登入";
    authPromptMessage = "";
    authModalOpen = true;
    clearAuthIdentity();
    resetLoadedUserRuntimeState();
    managerDirectoryLoaded = false;
    managerDirectoryLoading = null;
    state = createEmptyState();
    groupFeatureState.bundle = { actor: {}, groups: [], roles: [] };
    clearScheduleApplicationState();
    appView = "home";
    closeModal();
    closeCoreActionsMenu();
    renderAll();
  });
}
;

/* ===== renderer-events-click.js ===== */
/* 按鈕、儲存格與雙擊的委派事件。
 * 由 renderer.js 最終拆分；事件註冊順序與原行為不變。
 */

let toolbarRapidEditKey = "";
let toolbarRapidEditAt = 0;
let toolbarRapidEditOpenedAt = 0;

function openToolbarChipEditor(type, id) {
  if (!id || (type !== "shift" && type !== "leave")) return false;
  if (!canEditToolbarCatalogItem(type)) return false;
  toolbarRapidEditOpenedAt = Date.now();
  if (canEditSchedule()) {
    state.selected = { type, id };
    renderToolbar();
    renderTable();
  }
  if (type === "shift") openShiftFormModal("edit", id);
  else openNamedColorFormModal("leave", "edit", id);
  return true;
}

function handleToolbarChipClick(type, id) {
  if (!id || (type !== "shift" && type !== "leave")) return false;
  const now = Date.now();
  const key = `${type}:${id}`;
  const rapidSecondClick = key === toolbarRapidEditKey && now - toolbarRapidEditAt <= 550;
  toolbarRapidEditKey = key;
  toolbarRapidEditAt = now;
  if (!rapidSecondClick) return false;
  toolbarRapidEditKey = "";
  toolbarRapidEditAt = 0;
  return openToolbarChipEditor(type, id);
}

async function openScheduleMemberEditor(memberId) {
  if (!memberId || !canManageMembersInCurrentGroup()) {
    return;
  }
  await ensureManagerDirectoryLoaded();
  openMemberForm("edit", memberId);
}

function getUiActionPermissionRequirement(target) {
  const departmentAction = target.dataset.openDepartmentSettings
    || target.dataset.openAddDepartment
    || target.dataset.editDepartment
    || target.dataset.saveDepartment
    || target.dataset.deleteDepartment
    || target.dataset.exportDepartments
    || target.dataset.importDepartments;
  if (departmentAction) return { scope: "group", permission: "department_settings", label: "單位設定" };

  const memberAction = target.dataset.openMemberSettings
    || target.dataset.openAddMember
    || target.dataset.toggleScheduleShifts
    || target.dataset.editMember
    || target.dataset.saveMember
    || target.dataset.deleteMember
    || target.dataset.resetMemberPassword
    || target.dataset.exportMembers
    || target.dataset.importMembers;
  if (memberAction) return { scope: "group", permission: "schedule_manage", label: "人員管理" };

  if (target.dataset.editLeaveAssignment || target.dataset.editOvertimeAssignment
      || target.dataset.saveLeaveAssignment || target.dataset.saveOvertimeAssignment
      || target.dataset.generateAutoSchedule) {
    return { scope: "group", permission: "schedule_manage", label: "班表管理" };
  }

  if (target.dataset.saveWeekStart) return { scope: "common", permission: "settings", label: "週期設定" };

  const catalogCategory = target.dataset.deleteCategory
    || target.dataset.openAdd
    || target.dataset.editItem
    || target.dataset.exportSettings
    || target.dataset.importSettings
    || (target.dataset.saveNamedItem ? target.dataset.saveNamedItem.split(":")[0] : "")
    || (target.dataset.saveShift ? "shift" : "");
  if (catalogCategory === "shift") return { scope: "group", permission: "schedule_manage", label: "班別設定" };
  if (catalogCategory === "leave" || catalogCategory === "overtime") {
    return { scope: "common", permission: "leave_settings", label: "假別設定" };
  }
  return null;
}

function allowUiActionByPermission(target) {
  const requirement = getUiActionPermissionRequirement(target);
  if (!requirement) return true;
  return requirement.scope === "common"
    ? requireCommonUiPermission(requirement.permission, requirement.label)
    : requireCurrentGroupUiPermission(requirement.permission, requirement.label);
}

function bindDelegatedClickEvents() {
  document.body.addEventListener("click", async (event) => {
    const target = event.target.closest("button, td");
    if (!target) {
      return;
    }
    if (target.dataset.openSignIn) {
      closeCoreActionsMenu();
      openSignInDialog();
      return;
    }
    if (target.dataset.closeAuthGate) {
      closeSignInDialog();
      return;
    }
    if (target.dataset.authSignIn) {
      await handleSignIn();
      return;
    }
    if (target.id === "signOutButton" || target.id === "authGateSignOutButton") {
      closeCoreActionsMenu();
      await handleSignOut();
      return;
    }
    if (target.id === "homeSignOutButton") {
      await handleSignOut();
      return;
    }
    if (target.dataset.homeAction) {
      closeCoreActionsMenu();
      if (target.dataset.homeAction === "home") {
        appView = "home";
        renderAll();
        return;
      }
      if (target.dataset.homeAction === "schedule") {
        const firstLoad = !scheduleApplicationLoaded;
        target.disabled = true;
        target.setAttribute("aria-busy", "true");
        if (firstLoad) await showScheduleLoadingIndicator();
        try {
          await ensureScheduleApplicationLoaded();
          resetToolbarCollapseOnScheduleEntry();
          appView = "schedule";
          renderAll();
        } catch (error) {
          showInfoMessage(`讀取班表失敗：${error.message || error}`);
        } finally {
          if (firstLoad) hideScheduleLoadingIndicator();
          target.disabled = false;
          target.removeAttribute("aria-busy");
        }
        return;
      }
      if (target.dataset.homeAction === "meal") {
        appView = "meal";
        const group = getActorGroup();
        mealPageTab = group?.mealEnabled && group.status === "active" ? "order" : "stats";
        if (mealPageTab === "stats") await loadMealReport();
        else await loadTodayMealOrder();
        return;
      }
      if (target.dataset.homeAction === "records") {
        appView = "records";
        await loadRecordsPage();
        return;
      }
      const comingSoon = {
      };
      showInfoMessage(comingSoon[target.dataset.homeAction] || "此功能尚未開放");
      return;
    }
    if (target.dataset.personalClockAction) {
      await submitAttendanceClock(target.dataset.personalClockAction, target.dataset.personalClockDate || "");
      return;
    }
    if (target.dataset.saveTodayMeal) {
      await saveTodayMealOrder();
      return;
    }
    if (target.dataset.mealTab) {
      mealPageTab = ["settings", "stats"].includes(target.dataset.mealTab) ? target.dataset.mealTab : "order";
      if (mealPageTab === "settings") {
        await loadMealAdminSettings(false);
      } else if (mealPageTab === "stats") {
        await loadMealReport(false);
      } else {
        mealOrderState = { ...mealOrderState, status: null, error: "" };
        await loadTodayMealOrder();
      }
      renderAll();
      return;
    }
    if (target.dataset.recordsTab) {
      const nextTab = target.dataset.recordsTab;
      recordsState.activeTab = nextTab;
      if (nextTab === "review" && hasAnyGroupPermission("attendance_review") && !ensureAttendanceReviewState().loaded) {
        await loadAttendanceReview();
      } else if (nextTab === "attachments" && hasAnyGroupPermission("attendance_review")) {
        await loadAttachmentManager();
      } else {
        renderAll();
      }
      return;
    }
    if (target.dataset.loadMealReport) {
      await loadMealReport();
      return;
    }
    if (target.dataset.exportMealReport) {
      const result = await window.schedulerApi.exportMealReport(recordsState.mealStats);
      if (result.empty) showInfoMessage("目前沒有可匯出的訂餐資料");
      return;
    }
    if (target.dataset.runPeriodExport) {
      await runPeriodExport(target.dataset.runPeriodExport);
      return;
    }
    if (target.dataset.runHeadcountStatistics) {
      runHeadcountStatistics();
      return;
    }
    if (target.dataset.editAttendanceReview) {
      openAttendanceReviewEditModal(target.dataset.editAttendanceReview);
      return;
    }
    if (target.dataset.saveAttendanceReview) {
      await saveAttendanceReviewEdit(target);
      return;
    }
    if (target.dataset.toggleAttendanceReview) {
      await setAttendanceReviewed(target.dataset.toggleAttendanceReview, target.dataset.reviewed !== "true");
      return;
    }
    if (target.dataset.viewAttendanceHistory) {
      await openAttendanceHistoryModal(target.dataset.viewAttendanceHistory);
      return;
    }
    if (target.dataset.deleteAttendanceHistory) {
      await deleteAttendanceHistoryLog(target);
      return;
    }
    if (target.dataset.addMealProduct) {
      recordsState.mealAdmin.products = [...recordsState.mealAdmin.products, { id: "", name: "", price: 0, is_active: true }];
      renderAll();
      return;
    }
    if (target.dataset.deleteMealProduct !== undefined) {
      await deleteMealProduct(target);
      return;
    }
    if (target.dataset.saveMealSettings) {
      await saveMealSettingsFromPage();
      return;
    }
    if (target.id === "coreActionsToggle") {
      return;
    }
    if (target.dataset.closeButton) {
      const returnTo = modalContext.returnTo || null;
      closeModal();
      reopenModalFromContext(returnTo);
      return;
    }
    if (target instanceof HTMLElement && target.dataset.tableMemberId && target.dataset.rowIndex && canEditSchedule()) {
      selectScheduleRowFromMemberCell(target, event.shiftKey);
      return;
    }
    const cellTarget = target instanceof Element ? target.closest(".cell") : null;
    if (cellTarget instanceof HTMLElement) {
      if (scheduleSuppressNextCellClick) {
        scheduleSuppressNextCellClick = false;
        return;
      }
      if (cellTarget.dataset.readonly) {
        return;
      }
      if (cellTarget.classList.contains("inactive-cell")) {
        return;
      }
      const memberId = cellTarget.dataset.memberId;
      const dateString = cellTarget.dataset.date || "";
      if (!state.selected.type) {
        const slot = getSlot(memberId, dateString);
        if (canEditSchedule() && slot?.overtime) {
          openOvertimeAssignmentModal(memberId, dateString);
          return;
        }
      }
      await applySelectionToCell(memberId, dateString);
      return;
    }
    if (!allowUiActionByPermission(target)) return;
    if (target.dataset.openDepartmentSettings) {
      await openDepartmentSettings();
      return;
    }
    if (target.dataset.openMemberSettings) {
      await openMemberSettings();
      return;
    }
    if (target.dataset.openChangePassword) {
      closeCoreActionsMenu();
      openChangePasswordModal();
      return;
    }
    if (target.dataset.resetMemberPassword) {
      await resetMemberPasswordFromModal(target.dataset.resetMemberPassword);
      return;
    }
    if (target.dataset.chipType !== undefined) {
      const chipType = target.dataset.chipType || "";
      const chipId = target.dataset.chipId || "";
      if (handleToolbarChipClick(chipType, chipId)) return;
      if (canEditSchedule()) selectChip(chipType, chipId || null);
      return;
    }
    if (target.dataset.openItemColor) {
      target.parentElement?.querySelector(`[data-item-color-input="${target.dataset.openItemColor}"]`)?.click();
      return;
    }
    if (target.dataset.setAutoItemText !== undefined) {
      modalTextColorAuto = true;
      modalTextColor = autoLeaveTextColor(modalColor);
      syncNamedColorUi();
      return;
    }
    if (target.dataset.color) {
      modalColor = target.dataset.color;
      syncNamedColorUi();
      return;
    }

    if (target.dataset.deleteCategory) {
      await deleteListItem(target.dataset.deleteCategory, target.dataset.deleteId);
      return;
    }
    if (target.dataset.editLeaveAssignment) {
      const [memberId, dateString] = target.dataset.editLeaveAssignment.split(":");
      const slot = getSlot(memberId, dateString);
      hideLeaveTooltip();
      if (slot?.leave) {
        openLeaveAssignmentModal(memberId, dateString, slot.leave);
      }
      return;
    }
    if (target.dataset.editOvertimeAssignment) {
      const [memberId, dateString] = target.dataset.editOvertimeAssignment.split(":");
      hideLeaveTooltip();
      openOvertimeAssignmentModal(memberId, dateString);
      return;
    }
    if (target.dataset.generateAutoSchedule) {
      await generateAutoSchedulePreviewFromModal();
      return;
    }
    if (target.dataset.openAdd === "shift") openShiftFormModal("add");
    if (target.dataset.openAdd === "leave") openNamedColorFormModal("leave", "add");
    if (target.dataset.openAdd === "overtime") openNamedColorFormModal("overtime", "add");
    if (target.dataset.editItem === "shift") openShiftFormModal("edit", target.dataset.editId);
    if (target.dataset.editItem === "leave") openNamedColorFormModal("leave", "edit", target.dataset.editId);
    if (target.dataset.editItem === "overtime") openNamedColorFormModal("overtime", "edit", target.dataset.editId);
    if (target.dataset.saveShift) await saveShiftFromModal(target.dataset.saveShift);
    if (target.dataset.saveNamedItem) {
      const [category, mode] = target.dataset.saveNamedItem.split(":");
      await saveNamedColorItem(category, mode);
    }
    if (target.dataset.saveWeekStart) {
      await saveWeekStartSettingFromModal();
    }
    if (target.dataset.saveLeaveAssignment) saveLeaveAssignmentFromModal();
    if (target.dataset.saveOvertimeAssignment) {
      await saveOvertimeAssignmentFromModal();
      return;
    }
    if (target.dataset.saveChangePassword) {
      await saveChangedPassword();
      return;
    }

    if (target.dataset.openAddDepartment) openDepartmentForm("add");
    if (target.dataset.toggleScheduleShifts) {
      const list = document.getElementById("memberScheduleShiftList");
      if (list) {
        list.hidden = !list.hidden;
      }
      return;
    }
    if (target.dataset.editDepartment) openDepartmentForm("edit", target.dataset.editDepartment);
    if (target.dataset.saveDepartment) {
      await saveDepartment(target.dataset.saveDepartment);
      return;
    }
    if (target.dataset.deleteDepartment) {
      await deleteDepartment(target.dataset.deleteDepartment);
      return;
    }

    if (target.dataset.openAddMember) openMemberForm("add");
    if (target.dataset.exportDepartments) {
      await exportDepartmentsFromSettings();
      return;
    }
    if (target.dataset.importDepartments) {
      await importDepartmentsFromSettings();
      return;
    }
    if (target.dataset.exportMembers) {
      await exportMembersFromSettings();
      return;
    }
    if (target.dataset.importMembers) {
      await importMembersFromSettings();
      return;
    }
    if (target.dataset.exportSettings) {
      await exportListSettings(target.dataset.exportSettings);
      return;
    }
    if (target.dataset.importSettings) {
      await importListSettings(target.dataset.importSettings);
      return;
    }
    if (target.dataset.editMember) {
      openMemberForm("edit", target.dataset.editMember);
      return;
    }
    if (target.dataset.saveMember) {
      await saveMember(target.dataset.saveMember);
      return;
    }
    if (target.dataset.deleteMember) {
      await deleteMember(target.dataset.deleteMember);
    }
  });

  document.body.addEventListener("dblclick", async (event) => {
    const toolbarChip = event.target.closest('#shiftChips [data-chip-type="shift"][data-chip-id], #leaveChips [data-chip-type="leave"][data-chip-id]');
    if (toolbarChip) {
      event.preventDefault();
      event.stopPropagation();
      if (Date.now() - toolbarRapidEditOpenedAt > 700) {
        openToolbarChipEditor(toolbarChip.dataset.chipType || "", toolbarChip.dataset.chipId || "");
      }
      return;
    }
    const shiftMember = event.target.closest("[data-shift-schedule-member]");
    if (shiftMember) {
      const memberId = shiftMember.dataset.shiftScheduleMember || "";
      if (memberId) {
        await openScheduleMemberEditor(memberId);
      }
      return;
    }
    const target = event.target.closest("[data-table-member-id], [data-table-department-id]");
    if (!target) return;
    const memberId = target.dataset.tableMemberId;
    if (memberId) {
      await openScheduleMemberEditor(memberId);
      return;
    }
    const deptId = target.dataset.tableDepartmentId;
    if (deptId && canManageDepartmentsInCurrentGroup()) {
      openDepartmentForm("edit", deptId);
    }
  });
}
;

/* ===== renderer-events-form.js ===== */
/* 輸入欄位與選單異動的委派事件。
 * 由 renderer.js 最終拆分；事件註冊順序與原行為不變。
 */

function bindDelegatedFormEvents() {
  document.body.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
      return;
    }
    if (target.dataset.memberSettingsFilterField === "name") {
      memberSettingsFilters.name = target.value || "";
      refreshMemberSettingsList();
      return;
    }
    if (isMealQuantityInput(target)) {
      const raw = target.value.trim();
      if (raw !== "" && !/^\d+$/.test(raw)) {
        target.value = target.dataset.lastValidMealQuantity || "0";
        rejectQuantityInput(target, event);
        return;
      }
      target.setCustomValidity("");
      target.dataset.lastValidMealQuantity = raw || "0";
      updateMealOrderLiveSummary();
      return;
    }
    if (isCompanySubsidyInput(target)) {
      const raw = target.value.trim();
      if (raw !== "" && !/^[1-9]\d*$/.test(raw)) {
        target.value = target.dataset.lastValidCompanySubsidy || "55";
        rejectInput(target, event, MEAL_SUBSIDY_ERROR);
        return;
      }
      target.setCustomValidity("");
      if (raw) target.dataset.lastValidCompanySubsidy = raw;
      return;
    }
    if (target.id === "shiftName") {
      syncNamedColorUi();
      return;
    }
    if (target.id === "leaveCatalogName") {
      syncNamedColorUi();
      return;
    }
    if (target.id === "namedItemName") {
      syncNamedColorUi();
      return;
    }
    if (target.dataset.itemColorInput === "bg") {
      modalColor = target.value;
      if (modalTextColorAuto) {
        modalTextColor = autoLeaveTextColor(modalColor);
      }
      syncNamedColorUi();
      return;
    }
    if (target.dataset.itemColorInput === "text") {
      modalTextColor = target.value;
      modalTextColorAuto = false;
      syncNamedColorUi();
    }
  });

  document.body.addEventListener("change", (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.id === "fyhLanguageSelect") {
      setApplicationLanguage(target.value);
      return;
    }
    if (target instanceof HTMLSelectElement && target.matches("[data-schedule-condition-member-select]")) {
      refreshScheduleConditionMemberSelects();
      return;
    }
    if (target instanceof HTMLSelectElement && target.dataset.memberSettingsFilterField) {
      const field = target.dataset.memberSettingsFilterField;
      memberSettingsFilters[field] = target.value || (field === "employment" ? "active" : "all");
      openMemberSettings();
      return;
    }
    if (!(target instanceof HTMLInputElement)) {
      return;
    }
    const toggleMap = {
      overtimeUseRest1: ["overtimeRest1StartTime", "overtimeRest1EndTime"],
      overtimeUseRest2: ["overtimeRest2StartTime", "overtimeRest2EndTime"]
    };
    if (target.id === "leaveAssignmentAllDay" || target.id === "leaveAssignmentReasonEnabled") {
      syncLeaveAssignmentModalUi();
      return;
    }
    if (target.id === "scheduleOvertimeUseRest1" || target.id === "scheduleOvertimeUseRest2") {
      syncScheduleOvertimeFormUi();
      return;
    }
    if (target.id === "overtimeUseRest1" || target.id === "overtimeUseRest2") {
      syncOvertimeFormUi();
      return;
    }
    if (target.closest("#memberScheduleShiftList")) {
      moveChangedScheduleShiftOptionToSelectionOrder(target);
      syncScheduleShiftSelectorRanks();
      syncScheduleShiftSummary();
      return;
    }
    const targets = toggleMap[target.id];
    if (!targets) {
      return;
    }
    targets.forEach((id) => {
      const input = document.getElementById(id);
      if (input) {
        input.disabled = !target.checked;
      }
    });
  });

  document.addEventListener("keydown", (event) => {
    const input = event.target;
    if (isMealQuantityInput(input) && ["-", "+", ".", ",", "e", "E"].includes(event.key)) {
      rejectQuantityInput(input, event);
    }
    if (isCompanySubsidyInput(input) && ["-", "+", ".", ",", "e", "E"].includes(event.key)) {
      rejectInput(input, event, MEAL_SUBSIDY_ERROR);
    }
  }, true);

  document.addEventListener("beforeinput", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !String(event.inputType || "").startsWith("insert")) return;
    if (event.inputType === "insertFromPaste") return;
    const start = Number.isInteger(input.selectionStart) ? input.selectionStart : input.value.length;
    const end = Number.isInteger(input.selectionEnd) ? input.selectionEnd : start;
    const nextValue = `${input.value.slice(0, start)}${event.data || ""}${input.value.slice(end)}`;
    if (isMealQuantityInput(input) && !/^\d*$/.test(nextValue)) rejectQuantityInput(input, event);
    if (isCompanySubsidyInput(input) && !/^(?:|[1-9]\d*)$/.test(nextValue)) rejectInput(input, event, MEAL_SUBSIDY_ERROR);
  }, true);

  document.addEventListener("paste", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const pasted = event.clipboardData?.getData("text")?.trim() || "";
    if (isMealQuantityInput(input) && !/^\d+$/.test(pasted)) rejectQuantityInput(input, event);
    if (isCompanySubsidyInput(input) && !/^[1-9]\d*$/.test(pasted)) rejectInput(input, event, MEAL_SUBSIDY_ERROR);
  }, true);
}
;

/* ===== renderer-events-tooltip.js ===== */
/* 班表請假與加班提示框事件。
 * 由 renderer.js 最終拆分；事件註冊順序與原行為不變。
 */

function bindScheduleTooltipEvents() {
  document.body.addEventListener("mouseover", (event) => {
    const target = event.target.closest("[data-hover-schedule-detail]");
    if (!target) {
      return;
    }
    const [memberId, day, category] = target.dataset.hoverScheduleDetail.split(":");
    if (leaveTooltipTimer) {
      clearTimeout(leaveTooltipTimer);
      leaveTooltipTimer = null;
    }
    showScheduleTooltip(memberId, day, category, target.getBoundingClientRect());
  });

  document.body.addEventListener("mouseout", (event) => {
    const target = event.target.closest("[data-hover-schedule-detail]");
    if (!target) {
      return;
    }
    const related = event.relatedTarget;
    if (related instanceof HTMLElement && (related.closest("[data-hover-schedule-detail]") || related.closest("#leaveTooltipRoot"))) {
      return;
    }
    scheduleHideLeaveTooltip();
  });
}
;

/* ===== renderer-events-drag.js ===== */
/* 班表、設定、人員與訂餐品項拖曳事件。
 * 由 renderer.js 最終拆分；事件註冊順序與原行為不變。
 */


let generalDragAutoScrollController = null;
let generalDragScrollContainer = null;

function isScheduleTableOrderDragging() {
  return Boolean(dragScheduleTableDeptId || dragScheduleTableMemberId);
}

function isGeneralSortableDragging() {
  return Boolean(
    dragScheduleTableDeptId
    || dragScheduleTableMemberId
    || dragScheduleShiftId
    || dragMemberId
    || dragMealProductIndex
    || dragSortItemId
  );
}

function getScheduleTableOrderAutoScrollBounds() {
  const tableWrap = document.getElementById("tableWrap");
  if (!(tableWrap instanceof HTMLElement)) return null;
  const rect = tableWrap.getBoundingClientRect();
  const stickyHeader = document.getElementById("tableStickyHeader");
  const stickyBottom = stickyHeader?.getBoundingClientRect?.().bottom || 0;
  return {
    left: rect.left,
    right: rect.right,
    top: Math.max(rect.top, stickyBottom, 0),
    bottom: Math.min(rect.bottom, window.innerHeight || document.documentElement.clientHeight || rect.bottom)
  };
}

function getGeneralDragAutoScrollBounds() {
  return isScheduleTableOrderDragging()
    ? getScheduleTableOrderAutoScrollBounds()
    : getVerticalDragScrollBounds(generalDragScrollContainer);
}

function refreshGeneralDragPreviewAtPointer(pointer) {
  if (!pointer || typeof document.elementFromPoint !== "function") return;
  const target = document.elementFromPoint(pointer.x, pointer.y);
  if (!(target instanceof Element)) return;
  const canDragScheduleOrder = canEditSchedule() && state.tableView !== "shift";

  const tableDepartment = target.closest("[data-table-department-id]");
  if (tableDepartment && dragScheduleTableDeptId && canDragScheduleOrder) {
    markScheduleTableOrderTarget(tableDepartment, pointer.y);
    return;
  }
  const tableMember = target.closest("[data-table-member-id]");
  if (tableMember && dragScheduleTableMemberId && canDragScheduleOrder && tableMember.dataset.tableMemberId !== dragScheduleTableMemberId) {
    markScheduleTableOrderTarget(tableMember, pointer.y);
    return;
  }
  const scheduleShiftOption = target.closest("[data-schedule-shift-option]");
  if (scheduleShiftOption && dragScheduleShiftId) {
    previewScheduleShiftOption(scheduleShiftOption, pointer.y);
    return;
  }
  const emptyDepartmentTarget = target.closest("[data-table-empty-department-id]");
  if (emptyDepartmentTarget && dragScheduleTableMemberId && canDragScheduleOrder) {
    markDragPreviewTarget(emptyDepartmentTarget);
    return;
  }
  const memberTarget = target.closest("[data-drop-member]");
  if (memberTarget && dragMemberId) {
    previewDepartmentMember(memberTarget, pointer.y);
    return;
  }
  const mealProductRow = target.closest("[data-meal-product-row]");
  if (mealProductRow && dragMealProductIndex) {
    const draggedElement = document.querySelector(`[data-meal-product-row="${cssEscapeValue(dragMealProductIndex)}"]`);
    if (draggedElement instanceof HTMLElement) {
      draggedElement.classList.add("drag-preview-active");
      moveDragPreviewElement(draggedElement, mealProductRow, pointer.y);
    }
    return;
  }
  const sortItem = target.closest("[data-sort-item]");
  if (sortItem && dragSortItemId && dragSortCategory === (sortItem.dataset.sortCategory || "")) {
    previewSortableSettingsItem(sortItem, pointer.y);
  }
}

function applyGeneralDragAutoScroll({ deltaY, pointer }) {
  const changed = scrollVerticalDragTarget(
    isScheduleTableOrderDragging() ? null : generalDragScrollContainer,
    deltaY
  );
  if (changed) refreshGeneralDragPreviewAtPointer(pointer);
  return changed;
}

function getGeneralDragAutoScrollController() {
  if (!generalDragAutoScrollController) {
    generalDragAutoScrollController = createFixedEdgeAutoScrollController({
      isActive: isGeneralSortableDragging,
      getBounds: getGeneralDragAutoScrollBounds,
      onStep: applyGeneralDragAutoScroll,
      horizontal: false,
      vertical: true,
      edgeSize: 56,
      speedY: 18
    });
  }
  return generalDragAutoScrollController;
}

function updateGeneralDragAutoScroll(event) {
  if (!isGeneralSortableDragging()) return;
  if (!isScheduleTableOrderDragging()) {
    generalDragScrollContainer = findNearestVerticalDragScrollContainer(event.target);
  }
  getGeneralDragAutoScrollController().updatePointer(event.clientX, event.clientY);
}

function stopGeneralDragAutoScroll() {
  generalDragAutoScrollController?.stop();
  generalDragScrollContainer = null;
}

function bindDragAndDropEvents() {
  document.body.addEventListener("dragstart", (event) => {
    const tableDepartment = event.target.closest("[data-table-department-id]");
    const canDragScheduleOrder = canEditSchedule() && state.tableView !== "shift";
    if (tableDepartment && canDragScheduleOrder) {
      dragScheduleTableDeptId = tableDepartment.dataset.tableDepartmentId || "";
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", dragScheduleTableDeptId);
      return;
    }
    const tableMember = event.target.closest("[data-table-member-id]");
    if (tableMember && canDragScheduleOrder) {
      dragScheduleTableMemberId = tableMember.dataset.tableMemberId || "";
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", dragScheduleTableMemberId);
      return;
    }
    const scheduleShiftOption = event.target.closest("[data-schedule-shift-option]");
    if (scheduleShiftOption) {
      dragScheduleShiftId = scheduleShiftOption.dataset.scheduleShiftOption || "";
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", dragScheduleShiftId);
      return;
    }
    const card = event.target.closest("[data-member-card]");
    if (card) {
      dragMemberId = card.dataset.memberCard || "";
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", dragMemberId);
      return;
    }
    const mealProductRow = event.target.closest("[data-meal-product-row]");
    if (mealProductRow) {
      if (!event.target.closest(".meal-drag-handle")) {
        event.preventDefault();
        return;
      }
      dragMealProductIndex = mealProductRow.dataset.mealProductRow || "";
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", dragMealProductIndex);
      return;
    }
    const sortItem = event.target.closest("[data-sort-item]");
    if (sortItem) {
      if (!event.target.closest(".settings-order-drag-handle")) {
        event.preventDefault();
        return;
      }
      dragSortItemId = sortItem.dataset.sortItem || "";
      dragSortCategory = sortItem.dataset.sortCategory || "";
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", dragSortItemId);
      return;
    }
  });

  document.body.addEventListener("dragover", (event) => {
    updateGeneralDragAutoScroll(event);
    const tableDepartment = event.target.closest("[data-table-department-id]");
    const canDragScheduleOrder = canEditSchedule() && state.tableView !== "shift";
    if (tableDepartment && dragScheduleTableDeptId && canDragScheduleOrder) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      markScheduleTableOrderTarget(tableDepartment, event.clientY);
      return;
    }
    const tableMember = event.target.closest("[data-table-member-id]");
    if (tableMember && dragScheduleTableMemberId && canDragScheduleOrder && tableMember.dataset.tableMemberId !== dragScheduleTableMemberId) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      markScheduleTableOrderTarget(tableMember, event.clientY);
      return;
    }
    const scheduleShiftOption = event.target.closest("[data-schedule-shift-option]");
    if (scheduleShiftOption && dragScheduleShiftId) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      previewScheduleShiftOption(scheduleShiftOption, event.clientY);
      return;
    }
    const emptyDepartmentTarget = event.target.closest("[data-table-empty-department-id]");
    if (emptyDepartmentTarget && dragScheduleTableMemberId && canDragScheduleOrder) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      markDragPreviewTarget(emptyDepartmentTarget);
      return;
    }
    const memberTarget = event.target.closest("[data-drop-member]");
    if (memberTarget && dragMemberId) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      previewDepartmentMember(memberTarget, event.clientY);
      return;
    }
    const mealProductRow = event.target.closest("[data-meal-product-row]");
    if (mealProductRow && dragMealProductIndex) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const draggedElement = document.querySelector(`[data-meal-product-row="${cssEscapeValue(dragMealProductIndex)}"]`);
      if (draggedElement instanceof HTMLElement) {
        draggedElement.classList.add("drag-preview-active");
        moveDragPreviewElement(draggedElement, mealProductRow, event.clientY);
      }
      return;
    }
    const sortItem = event.target.closest("[data-sort-item]");
    if (sortItem && dragSortItemId && dragSortCategory === (sortItem.dataset.sortCategory || "")) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      previewSortableSettingsItem(sortItem, event.clientY);
      return;
    }
    const dropZone = event.target.closest("[data-drop-department]");
    if (!dropZone || !dragMemberId) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  });

  document.body.addEventListener("drop", async (event) => {
    stopGeneralDragAutoScroll();
    const tableDepartment = event.target.closest("[data-table-department-id]");
    const canDragScheduleOrder = canEditSchedule() && state.tableView !== "shift";
    if (tableDepartment && dragScheduleTableDeptId && canDragScheduleOrder) {
      event.preventDefault();
      await reorderScheduleTableDepartment(dragScheduleTableDeptId, tableDepartment.dataset.tableDepartmentId || "", getScheduleTableOrderInsertAfter(tableDepartment, event.clientY));
      clearDragPreviewState();
      dragScheduleTableDeptId = "";
      return;
    }
    const tableMember = event.target.closest("[data-table-member-id]");
    if (tableMember && dragScheduleTableMemberId && canDragScheduleOrder) {
      event.preventDefault();
      await reorderScheduleTableMember(dragScheduleTableMemberId, tableMember.dataset.tableMemberId || "", getScheduleTableOrderInsertAfter(tableMember, event.clientY));
      clearDragPreviewState();
      dragScheduleTableMemberId = "";
      return;
    }
    const scheduleShiftOption = event.target.closest("[data-schedule-shift-option]");
    if (scheduleShiftOption && dragScheduleShiftId) {
      event.preventDefault();
      syncScheduleShiftSelectorRanks();
      syncScheduleShiftSummary();
      clearDragPreviewState();
      dragScheduleShiftId = "";
      return;
    }
    const emptyDepartmentTarget = event.target.closest("[data-table-empty-department-id]");
    if (emptyDepartmentTarget && dragScheduleTableMemberId && canDragScheduleOrder) {
      event.preventDefault();
      const memberId = dragScheduleTableMemberId;
      const departmentId = emptyDepartmentTarget.dataset.tableEmptyDepartmentId || "";
      clearDragPreviewState();
      dragScheduleTableMemberId = "";
      try {
        await moveScheduleTableMemberToDepartment(memberId, departmentId);
      } catch (error) {
        setSaveStatus(`移動人員失敗：${error.message}`);
        renderAll();
      }
      return;
    }
    const memberTarget = event.target.closest("[data-drop-member]");
    if (memberTarget && dragMemberId) {
      event.preventDefault();
      if (dragPreviewElement?.dataset.memberCard === dragMemberId) {
        commitDepartmentMemberOrderFromDom();
      } else {
        await moveMemberToDepartment(
          dragMemberId,
          memberTarget.dataset.dropDepartment || "",
          memberTarget.dataset.dropMember || ""
        );
      }
      clearDragPreviewState();
      dragMemberId = "";
      return;
    }
    const mealProductRow = event.target.closest("[data-meal-product-row]");
    if (mealProductRow && dragMealProductIndex) {
      event.preventDefault();
      commitMealProductOrderFromDom();
      clearDragPreviewState();
      dragMealProductIndex = "";
      return;
    }
    const sortItem = event.target.closest("[data-sort-item]");
    if (sortItem && dragSortItemId && dragSortCategory === (sortItem.dataset.sortCategory || "")) {
      event.preventDefault();
      commitSortedListFromDom(dragSortCategory);
      clearDragPreviewState();
      dragSortItemId = "";
      dragSortCategory = "";
      return;
    }
    const dropZone = event.target.closest("[data-drop-department]");
    if (!dropZone || !dragMemberId) {
      return;
    }
    event.preventDefault();
    await moveMemberToDepartment(dragMemberId, dropZone.dataset.dropDepartment);
    clearDragPreviewState();
    dragMemberId = "";
  });

  document.body.addEventListener("dragend", () => {
    stopGeneralDragAutoScroll();
    clearDragPreviewState();
    dragMemberId = "";
    dragScheduleShiftId = "";
    dragSortItemId = "";
    dragSortCategory = "";
    dragScheduleTableDeptId = "";
    dragScheduleTableMemberId = "";
    dragMealProductIndex = "";
  });
  window.addEventListener("blur", stopGeneralDragAutoScroll);
}
;

/* ===== renderer-drag-scroll-preserve.js ===== */
/* 拖曳排序期間保存視窗與表格捲動位置。 */
let dragScrollSnapshot = null;
let dragScrollRestoreUntil = 0;

const DRAG_SCROLL_SELECTORS = [
  "[data-sort-item]",
  "[data-member-card]",
  "[data-schedule-shift-option]",
  "[data-meal-product-row]",
  "[data-table-member-id]",
  "[data-table-department-id]",
  "[data-group-row]",
  "[data-permission-role-id]"
].join(",");

function getDragScrollKey(element, index) {
  if (!(element instanceof HTMLElement)) return `scroll-${index}`;
  const classKey = Array.from(element.classList).filter((name) => /scroll|body|wrap/.test(name)).join(".");
  return classKey ? `.${classKey}` : `scroll-${index}`;
}

function collectDragScrollableElements() {
  const modal = document.querySelector("#modalRoot .modal-overlay");
  const scope = modal || document;
  return Array.from(scope.querySelectorAll(".modal-body, .settings-table-scroll, .member-table-scroll, .department-settings-table-wrap, .settings-table-wrap, .member-table-wrap, .table-wrap"))
    .filter((element) => element instanceof HTMLElement)
    .filter((element) => element.scrollHeight > element.clientHeight + 1 || element.scrollWidth > element.clientWidth + 1);
}

function captureDragScrollPosition() {
  dragScrollSnapshot = {
    windowX: window.scrollX,
    windowY: window.scrollY,
    entries: collectDragScrollableElements().map((element, index) => ({
      key: getDragScrollKey(element, index),
      top: element.scrollTop,
      left: element.scrollLeft
    }))
  };
  dragScrollRestoreUntil = Date.now() + 1500;
}

function findDragScrollableElement(key, index) {
  if (key.startsWith(".")) {
    const selector = key.split(".").filter(Boolean).map((part) => `.${CSS.escape(part)}`).join("");
    const found = document.querySelector(`#modalRoot ${selector}, ${selector}`);
    if (found instanceof HTMLElement) return found;
  }
  return collectDragScrollableElements()[index] || null;
}

function restoreDragScrollPosition() {
  if (!dragScrollSnapshot || Date.now() > dragScrollRestoreUntil) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.scrollTo(dragScrollSnapshot.windowX, dragScrollSnapshot.windowY);
    dragScrollSnapshot.entries.forEach((entry, index) => {
      const element = findDragScrollableElement(entry.key, index);
      if (element) {
        element.scrollTop = entry.top;
        element.scrollLeft = entry.left;
      }
    });
  }));
}

function bindDragScrollPreservation() {
  document.addEventListener("dragstart", (event) => {
    const target = event.target instanceof Element ? event.target.closest(DRAG_SCROLL_SELECTORS) : null;
    if (target) captureDragScrollPosition();
  }, true);
  document.addEventListener("drop", () => {
    if (!dragScrollSnapshot) return;
    dragScrollRestoreUntil = Date.now() + 1500;
    restoreDragScrollPosition();
    setTimeout(restoreDragScrollPosition, 0);
    setTimeout(restoreDragScrollPosition, 80);
    setTimeout(restoreDragScrollPosition, 220);
  }, true);
  const modalRoot = document.getElementById("modalRoot");
  if (modalRoot) new MutationObserver(restoreDragScrollPosition).observe(modalRoot, { childList: true, subtree: true });
}
;

/* ===== renderer-events.js ===== */
/* 全域事件註冊總控。
 * 由 renderer.js 最終拆分；只協調各責任模組。
 */

function bindCoreMenuDismissEvent() {
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Node)) {
      return;
    }
    const menu = document.getElementById("coreActionsMenu");
    const toggle = document.getElementById("coreActionsToggle");
    if (!menu || !toggle) {
      return;
    }
    if (menu.contains(target) || toggle.contains(target)) {
      return;
    }
    closeCoreActionsMenu();
  });
}

function bindEvents() {
  if (eventsBound) {
    return;
  }
  eventsBound = true;
  bindGroupFeatureEvents();
  bindStaticToolbarEvents();
  bindScheduleViewportEvents();
  bindScheduleFilterEvents();
  bindSchedulePrintEvents();
  bindScheduleSessionEvents();
  bindDelegatedClickEvents();
  bindDelegatedFormEvents();
  bindRecordsEvents();
  bindScheduleTooltipEvents();
  bindDragAndDropEvents();
  bindDragScrollPreservation();
  bindCoreMenuDismissEvent();
}
;

/* ===== renderer.js ===== */
let state = createEmptyState();
let modalColor = COLORS[0].hex;
let modalTextColor = "#ffffff";
let modalTextColorAuto = true;
let modalContext = {};
let saveTimer = null;
let isSaving = false;
let latestSaveStatus = "";
let appInfo = null;
let dragMemberId = "";
let dragScheduleShiftId = "";
let leaveTooltipTimer = null;
let coreActionsOpen = false;
let appView = "home";
const APP_BACK_HISTORY_STATE = { schedulerBackGuard: true };
let departmentSettingsView = "department";
let authenticated = false;
let currentUser = null;
let currentProfile = null;
let currentMember = null;
let managerDirectoryLoaded = false;
let managerDirectoryLoading = null;
let attendanceState = createAttendanceState();
let mealOrderState = createMealOrderState();
let mealOrderLoadSequence = 0;
let mealPageTab = "order";
let recordsState = createRecordsState();
let memberSettingsFilters = {
  name: "",
  department: "all",
  role: "all",
  employment: "active",
  salaryType: "all"
};
let authErrorMessage = "";
let authPromptMessage = "";
let authModalOpen = false;
let eventsBound = false;
let dragSortItemId = "";
let dragSortCategory = "";
let dragPreviewElement = null;
let dragScheduleTableDeptId = "";
let dragScheduleTableMemberId = "";
let dragMealProductIndex = "";
let toolbarCollapsed = false;
let toolbarCollapseInitialized = false;
let measureTextContext = null;
let scheduleEditEnabled = false;
let scheduleRangeSelection = null;
let scheduleDragSelecting = false;
let scheduleHeaderDragSelection = null;
let scheduleSuppressNextCellClick = false;
let scheduleClipboard = null;

let scheduleUndoStack = [];
let scheduleRedoStack = [];
let autoSchedulePreview = null;

async function loadApp() {
  managerDirectoryLoaded = false;
  managerDirectoryLoading = null;
  bindEvents();
  pushAppBackHistoryGuard();
  authErrorMessage = "";
  try {
    const authContext = await window.schedulerApi.initializeAuth();
    if (!authContext?.authenticated || !authContext?.user) {
      clearAuthIdentity();
      state = createEmptyState();
      resetLoadedUserRuntimeState();
      clearScheduleApplicationState();
      appView = "home";
      authModalOpen = true;
      renderAll();
      syncCoreActionsMenu();
      return;
    }
    await initializeAuthenticatedHome(authContext);
  } catch (error) {
    setSaveStatus(`載入失敗：${error.message}`);
    authErrorMessage = error.message || "載入失敗";
    state = createEmptyState();
    clearAuthIdentity();
    resetLoadedUserRuntimeState();
    clearScheduleApplicationState();
    renderAll();
    syncCoreActionsMenu();
    return;
  }
  renderAll();
  syncCoreActionsMenu();
}

loadApp();
;
