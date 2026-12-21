(() => {

    (() => {
      let provider = null;
      const authMethodNames = new Set(["initializeAuth", "signIn", "signOut"]);

      const sanitizeAuthContext = (context) => {
        const source = context && typeof context === "object" ? context : {};
        const rawUser = source.user || source.session?.user || null;
        const user = rawUser && typeof rawUser === "object"
          ? Object.freeze({
              id: String(rawUser.id || ""),
              email: String(rawUser.email || "")
            })
          : null;
        const profile = source.profile && typeof source.profile === "object"
          ? Object.freeze({ ...source.profile })
          : null;
        const authenticated = Boolean(user?.id);
        return Object.freeze({
          authenticated,
          user: authenticated ? user : null,
          profile: authenticated ? profile : null
        });
      };

      const isRecoverableAuthError = (error) => {
        const message = String(error?.message || error || "");
        return /(?:\bHTTP 401\b|unauthorized|\bjwt\b.*\b(?:expired|invalid)\b|\b(?:expired|invalid)\b.*\bjwt\b|\btoken\b.*\bexpired\b)/i.test(message);
      };

      const createFacade = (value) => {
        if (!value || typeof value !== "object") return null;

        const authProvider = Object.freeze({
          initialize: (...args) => value.initializeAuth(...args),
          getCurrentContext: (...args) => value.getAuthContext(...args),
          login: (...args) => value.signIn(...args),
          logout: (...args) => value.signOut(...args),
          changePassword: (...args) => value.changePassword(...args)
        });

        const retryBackendOnce = async (member, args, originalError) => {
          if (!isRecoverableAuthError(originalError)) throw originalError;
          const auth = sanitizeAuthContext(await authProvider.initialize());
          if (!auth.authenticated) {
            throw new Error("登入已失效，請重新登入");
          }
          return member.apply(value, args);
        };

        const callBackendWithAuthRecovery = (member, args) => {
          try {
            const result = member.apply(value, args);
            if (result && typeof result.then === "function") {
              return result.catch((error) => retryBackendOnce(member, args, error));
            }
            return result;
          } catch (error) {
            if (!isRecoverableAuthError(error)) throw error;
            return retryBackendOnce(member, args, error);
          }
        };

        const facade = {};
        for (const [name, member] of Object.entries(value)) {
          if (typeof member !== "function") {
            facade[name] = member;
            continue;
          }
          if (name === "getAuthContext") {
            facade[name] = (...args) => sanitizeAuthContext(authProvider.getCurrentContext(...args));
            continue;
          }
          if (name === "initializeAuth") {
            facade[name] = async (...args) => sanitizeAuthContext(await authProvider.initialize(...args));
            continue;
          }
          if (name === "signIn") {
            facade[name] = async (...args) => sanitizeAuthContext(await authProvider.login(...args));
            continue;
          }
          if (name === "signOut") {
            facade[name] = async (...args) => sanitizeAuthContext(await authProvider.logout(...args));
            continue;
          }
          if (name === "getAppInfo") {
            facade[name] = async (...args) => {
              const info = await member.apply(value, args);
              return Object.freeze({
                databasePath: "福園號資料服務",
                backend: "fyh-api",
                updatedAt: info?.updatedAt || null
              });
            };
            continue;
          }
          if (name === "changePassword") {
            facade[name] = (...args) => callBackendWithAuthRecovery(authProvider.changePassword, args);
            continue;
          }
          facade[name] = (...args) => callBackendWithAuthRecovery(member, args);
        }
        Object.defineProperty(facade, "backendContractVersion", {
          value: 1,
          enumerable: false,
          configurable: false,
          writable: false
        });
        return Object.freeze(facade);
      };

      Object.defineProperty(window, "schedulerApi", {
        configurable: true,
        enumerable: true,
        get: () => provider,
        set: (value) => {
          provider = createFacade(value);
        }
      });
    })();
  
;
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
        const rest1Start = isStore ? "11:30" : addMinutesToClockTime(actualStart, 4 * 60);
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
function shiftMonth(m,i){
  return new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+i,1)).toISOString().slice(0,7)
}
const firstMonth='2026-10'
function reportMonths(end){
  const months=[]
  for(let k=end;k>=firstMonth;k=shiftMonth(k,-1)) months.push(k)
  return months
}
function sum(rows){
  const total={a:0,n:0,b:0,c:0,d:0}
  for(const row of rows)for(const key of Object.keys(total))total[key]+=row[key]
  const {a,n,b,c,d}=total
  return {...total,u:n?100*a/n:null,v:b?100*(b-c-d)/b:null}
}
function compareHours(rows,offset){
  const pairs=rows.map(r=>r.hours.slice(offset,offset+2)).filter(pair=>pair.length===2&&pair.every(Number.isFinite))
  if(!pairs.length)return null
  const total=i=>pairs.reduce((s,p)=>s+Math.round(100*p[i]),0)
  const before=total(0),after=total(1)
  return {count:pairs.length,before:before/100,after:after/100,saved:(before-after)/100,rate:before?100*(before-after)/before:null}
}

function attendanceTotals(rows){
  const totals={regular:0,overtime:0,leave:0,incomplete:0,gps:0,ip:0,unknown:0}
  const issues={},byCode=new Map()
  for(const {stats} of rows){
    for(const key of Object.keys(totals))totals[key]+=stats[key]
    for(const item of stats.leaveTypes??[]){
      const current=byCode.get(item.code)
      if(current)current.minutes+=item.minutes
      else byCode.set(item.code,{...item})
    }
    for(const [name,count] of Object.entries(stats.issues))issues[name]=(issues[name]??0)+count
  }
  const leaveTypes=[...byCode.values()].sort((a,b)=>a.position-b.position||a.code.localeCompare(b.code))
  return {...totals,leaveTypes,issues,issueCount:Object.values(issues).reduce((a,b)=>a+b,0)}
}

;
const fmt=n=>n.toLocaleString('zh-TW',{maximumFractionDigits:2}),pct=n=>n==null?'—':n.toFixed(1)+'%',esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const orange='#bf5a24',green='#23786c',gold='#eba745'
const icons=['M15 21v-2a6 6 0 0 0-12 0v2M9 3a4 4 0 1 0 .01 0M16 4q6 3 0 7M18 14q4 1 4 7','M3 5h18v16H3zM3 10h18M7 3v4m10-4v4M7 14h2m4 0h3M7 17h2','M21 12a9 9 0 1 1-9-9q3 0 5 1M8 11l4 4 9-10','M12 3a9 9 0 1 0 .01 0M12 7v6l4 2']
function render(){
const {month,team,scope,summary,cards,trend,ring,work,detail,foot}=Object.fromEntries([...view.querySelectorAll('[id]')].map(el=>[el.id,el]))
const m=month.value,t=team.value,list=k=>data.filter(r=>r.month===k&&(!t||r.group===t)),rows=list(m),s=sum(rows),{a,n,b,c,d,u,v}=s
scope.textContent=m+' · '+team.selectedOptions[0].text
summary.textContent=m+'-01 至 '+cutoff+' ｜ '+fmt(a)+' 人有打卡紀錄，'+fmt(b-c-d)+' 班打卡完整。'
cards.innerHTML=[['有打卡紀錄',fmt(a)+'<em>人</em>','共 '+fmt(n)+' 人有排班'],['排班班次',fmt(b)+'<em>班</em>',rows.length+' 個群組'],['打卡完整率',pct(v),fmt(c+d)+' 班打卡不完整'],['打卡人數占比',pct(u),'有打卡紀錄／排班人數']].map(([name,num,sub],i)=>'<article class="metric"><div class="row">'+name+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i]+'"/></svg></div><strong>'+num+'</strong><small>'+sub+'</small></article>').join('')
let dates=reportMonths(m).slice(0,6).reverse(),series=dates.map(k=>sum(list(k)))
let low=Math.max(0,Math.min(80,Math.floor((Math.min(...series.map(o=>o.v??100))-2)/10)*10)),x=i=>dates.length===1?320:56+i*530/(dates.length-1),y=z=>26+(100-z)*150/(100-low)
let svg='<svg class="chart" viewBox="0 0 638 225" role="img" aria-label="打卡完整率趨勢" font-size="13" fill="#736457">'
for(let i=0;i<=4;i++){let z=low+i*(100-low)/4;svg+='<path d="M47 '+y(z)+'H618" stroke="#e8e1d7" stroke-dasharray="4 4"/><text x="41" y="'+(y(z)+5)+'" text-anchor="end">'+z+'%</text>'}
dates.forEach((k,i)=>svg+='<text x="'+x(i)+'" y="219" text-anchor="middle">'+k.slice(5)+' 月</text>')
let path='',dots=''
series.forEach((o,i)=>{
  if(o.v==null)return
  const X=x(i),Y=y(o.v)
  path+=(series[i-1]?.v!=null?'L':'M')+X+' '+Y
  dots+='<circle cx="'+X+'" cy="'+Y+'" r="5" stroke="white" stroke-width="2" fill="'+green+'"/><text text-anchor="middle" x="'+X+'" y="'+(Y-11)+'" fill="'+green+'" font-weight="600">'+pct(o.v)+'</text>'
})
svg+='<path d="'+path+'" fill="none" stroke="'+green+'" stroke-width="3" stroke-linejoin="round"/>'+dots
trend.innerHTML=svg+'</svg>'
const totals=attendanceTotals(rows)
const colors=[orange,green,gold,'#546794','#925083','#548fa2','#89582c','#749348','#bf6b83','#68605b']
const parts=Object.entries(totals.issues).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).map(([label,n],i)=>[label,n,colors[i]])
let offset=0
ring.innerHTML='<svg viewBox="0 0 180 180" role="img" aria-label="打卡異常項目分布"><circle cx="90" cy="90" r="73" fill="none" stroke="#eee9df" stroke-width="19"/>'+parts.map(([l,k,col])=>{let p=k*100/totals.issueCount;offset+=p;return '<circle cx="90" cy="90" r="73" fill="none" stroke="'+col+'" stroke-width="19" pathLength="100" stroke-dasharray="'+p+' 100" stroke-dashoffset="'+(p-offset)+'" transform="rotate(-90 90 90)"/>'}).join('')+'<text x="90" y="91" text-anchor="middle" font-size="30" font-weight="700" fill="#382b24">'+fmt(totals.issueCount)+'</text><text x="90" y="114" text-anchor="middle" font-size="14" fill="#786b60">異常次數</text></svg><div class="keys">'+parts.map(([l,k,col])=>'<div class="row"><span class="legend"><i class="dot" style="--c:'+col+'"></i>'+esc(l)+'</span><b>'+fmt(k)+'</b></div>').join('')+'</div>'
const statLine=(title,value)=>'<div class="row"><span>'+esc(title)+'</span><b>'+fmt(value)+'</b></div>'
const fullNames=new Map([['特','特休'],['事','事假'],['病','病假'],['喪','喪假'],['公','公假'],['生理','生理假'],['國定','國定假日'],['颱風','颱風假'],['曠','曠職']])
const breakdown=totals.leaveTypes.map(item=>statLine(fullNames.get(item.name)??item.name,item.minutes/60)).join('')
view.querySelector('#durations').innerHTML=statLine('上班',totals.regular/60)+statLine('加班',totals.overtime/60)+statLine('請假合計',totals.leave/60)+
  (breakdown?'<div class="leave-detail">'+breakdown+'</div>':'')+
  (totals.incomplete?'<small>另有 '+fmt(totals.incomplete)+' 筆請假缺少起訖時間，未計入。</small>':'')
view.querySelector('#methods').innerHTML=statLine('GPS',totals.gps)+statLine('IP',totals.ip)+statLine('人工／未記錄',totals.unknown)
view.querySelector('#issueCount').textContent=fmt(totals.issueCount)+' 次'
view.querySelector('#issues').innerHTML=parts.map(([k,n])=>statLine(k,n)).join('')||'<small>無異常</small>'
work.innerHTML=['排班','算薪','審核'].map((label,i)=>{
  const h=compareHours([rows[0].company],i*2)
  if(!h)return '<div class="effort"><b>'+label+'</b>　尚未填報</div>'
  const {before,after,saved,rate}=h
  const bars=[['導入前',before,'#cbb5a0'],['導入後',after,green]].map(([title,hours,color])=>
    '<span>'+title+'</span><div class="track"><div style="width:'+hours*100/Math.max(before,after,0.01)+'%;background:'+color+'"></div></div><b>'+fmt(hours)+'</b>').join('')
  const effect=saved===0?'工時持平':(saved>0?'節省 ':'增加 ')+fmt(Math.abs(saved))+' 小時'+(rate==null?'':'（'+pct(Math.abs(rate))+'）')
  return '<div class="effort"><div class="row"><b>'+label+'</b><strong>'+effect+'</strong></div><div class="hours">'+bars+'</div></div>'
}).join('')
detail.innerHTML=rows.map(r=>{let o=sum([r]);return '<tr><td>'+esc(r.name)+'</td><td>'+fmt(o.a)+' / '+fmt(o.n)+'</td><td>'+fmt(o.b)+'</td><td>'+pct(o.v)+'</td><td>'+fmt(o.c)+'</td><td>'+fmt(o.d)+'</td></tr>'}).join('')
foot.textContent='來源：福圓號班表與打卡 ｜ 統計至 '+cutoff+' ｜ 含補登，按目前人員歸屬統計。導入前後工時由管理員填報。'
}

;
const api=window.schedulerApi,view=document.getElementById('view'),message=document.getElementById('message'),actions=document.getElementById('actions')
let data=[],cutoff='',revision=0
function clearReport(){
  revision++
  const editor=document.getElementById("editor")
  editor.close()
  editor.replaceChildren()
  data=[]
  document.getElementById('info').close()
  actions.replaceChildren()
  view.replaceChildren()
}
function login(note=''){
  clearReport()
  message.textContent=note
  view.innerHTML='<article id="gate"><h2>登入排班系統成效月報</h2><p class="muted">使用福圓號工號，限有報表權限的群組。</p><form><label>工號<input required autocomplete="username"></label><label>密碼<input type="password" required autocomplete="current-password"></label><button class="primary">登入查看</button></form></article>'
  const form=view.querySelector('form'),ticket=revision
  form.onsubmit=async event=>{
    event.preventDefault()
    const [user,password,button]=form.elements
    button.disabled=true
    try{
      await api.signIn(user.value,password.value)
      if(ticket===revision)await loadReport()
    }catch{
      if(ticket===revision)message.textContent='登入失敗，請確認工號、密碼及網路連線。'
    }finally{password.value='';button.disabled=false}
  }
}
function yesterday(){
  return new Date(Math.floor((Date.now()+8*3600000)/86400000)*86400000-86400000).toISOString().slice(0,10)
}
async function loadReport(selected='',filter=''){
  clearReport()
  const ticket=revision,until=yesterday(),m=selected||until.slice(0,7)
  message.textContent='正在核對權限並讀取班表…'
  try{
    const {actor,groups}=await api.getGroupAccessBundle()
    if(ticket!==revision)return
    actions.innerHTML='<button id="logout">登出</button>'
    document.getElementById('logout').onclick=async()=>{clearReport();try{await api.signOut()}finally{login()}}
    const allowed=groups.filter(g=>g.status==='active'&&actor.groupPermissions?.[g.id]?.includes('attendance_review'))
    if(!allowed.length){message.textContent='目前帳號沒有啟用群組的報表權限。';return}
    const months=reportMonths(until.slice(0,7))
    if(!months.includes(m)){message.textContent='報表自 2026 年 10 月開始。';return}
    const results=await api.readReportMonths(m+'-01')
    if(ticket!==revision)return
    data=results.filter(row=>allowed.some(g=>g.id===row.group))
    const current=data.filter(r=>r.month===m)
    if(!current.length)throw Error('資料讀取失敗')
    const company={month:m,hours:current[0].hours,revision:current[0].revision}
    for(const row of current)row.company=company
    cutoff=m===months[0]?until:new Date(Date.parse(shiftMonth(m,1)+'-01')-86400000).toISOString().slice(0,10)
    view.replaceChildren(document.getElementById('dashboard').content.cloneNode(true))
    const month=view.querySelector('#month'),team=view.querySelector('#team')
    month.replaceChildren(...months.map(k=>new Option(k.replace('-',' 年 ')+' 月',k)))
    month.value=m
    team.replaceChildren(new Option('全部授權群組',''),...current.map(g=>new Option(g.name,g.group)))
    team.value=current.some(g=>g.group===filter)?filter:''
    team.onchange=render
    month.onchange=()=>loadReport(month.value,team.value)
    const controls=[
      ['指標說明',()=>document.getElementById('info').showModal()],
      ['重新整理',()=>loadReport(m,team.value)],
      ['列印 / 存成 PDF',()=>window.print()]
    ]
    if(actor.commonPermissions?.includes('settings')){
      controls.unshift(['填報工時',()=>editHours(company,ticket)])
    }
    actions.replaceChildren(...controls.map(([label,handler])=>{
      const button=document.createElement('button')
      button.textContent=label
      if(label==='填報工時')button.className='primary'
      button.onclick=handler
      return button
    }),document.getElementById('logout'))
    render()
    message.textContent=''
  }catch(err){
    if(ticket!==revision)return
    clearReport()
    message.textContent='報告讀取失敗，請確認登入狀態、群組權限或網路後重試。'
    view.innerHTML='<button onclick="location.reload()">重新載入</button>'
  }
}
window.addEventListener('scheduler-session-expired',()=>login('登入已逾時，請重新登入。'))
window.addEventListener('pagehide',clearReport)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('scheduler.supabase.session.')&&!e.newValue)location.reload()})
api.initializeAuth().then(({profile})=>profile?loadReport():login()).catch(()=>login('請重新登入。'))

function editHours(company,ticket){
  const dialog=document.getElementById('editor')
  dialog.innerHTML='<div class="row"><h2>'+company.month+'　填報工時</h2><button type="button" aria-label="關閉">✕</button></div>'+
    '<p>每月工時以 0.5 小時為單位，未統計時兩欄留空。</p>'
  dialog.querySelector('button').onclick=()=>dialog.close()
  const form=document.createElement('form')
  form.innerHTML='<fieldset><legend>全公司共用</legend>'+
    ['排班','算薪','審核'].map((task,i)=>'<div class="pair"><b>'+task+'</b>'+['導入前','導入後'].map((title,j)=>
      '<label>'+title+'<input type="number" inputmode="decimal" min="0" max="999999.5" step="0.5" value="'+(company.hours[2*i+j]??'')+'"></label>').join('')+'</div>').join('')+ '</fieldset>'+
    '<p role="alert"></p><button class="primary">儲存</button>'
  dialog.append(form)
  const save=form.querySelector('button'),note=form.querySelector('p')
  form.onsubmit=async event=>{
    event.preventDefault()
    const hours=[...form.querySelectorAll('input')].map(el=>el.value===''?null:el.valueAsNumber)
    if(hours.some((v,i)=>i%2===0&&(v==null)!==(hours[i+1]==null))){
      note.textContent='請成對填寫導入前與導入後工時。';return
    }
    save.disabled=true
    note.textContent='儲存中…'
    try{
      if(ticket!==revision)return
      if(hours.some((v,i)=>v!==company.hours[i])){
        const next=await api.saveReportWorkHours(null,company.month+'-01',hours,company.revision)
        if(ticket!==revision)return
        if(!Number.isInteger(next))throw Error()
        company.hours=hours
        company.revision=next
        render()
      }
      if(dialog.contains(form))dialog.close()
    }catch{
      note.textContent='工時未儲存，請重新整理並確認最新資料、權限與連線。'
    }finally{save.disabled=false}
  }
  dialog.showModal()
}

})();
