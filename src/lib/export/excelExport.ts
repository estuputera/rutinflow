import ExcelJS from "exceljs";
import type { AppDataState } from "@/types";
import type { MonthlySheetReport } from "@/lib/calculations";
import {
  CATEGORY_META,
  isoTimestampToLocalDate,
  MONTHS_ID,
  MOOD_META,
  WEEK_PASTEL_COLORS,
} from "@/lib/utils";

function hexToArgb(hex: string): string {
  return `FF${hex.replace("#", "").toUpperCase()}`;
}

function colLetter(colNum: number): string {
  let temp = colNum;
  let letter = "";
  while (temp > 0) {
    const rem = (temp - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    temp = Math.floor((temp - 1) / 26);
  }
  return letter;
}

export async function exportIntegratedWorkbook(
  state: AppDataState,
  report: MonthlySheetReport
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "RutinFlow";
  wb.created = new Date();

  const monthName = MONTHS_ID[report.month - 1];
  const ym = `${report.year}-${String(report.month).padStart(2, "0")}`;

  // =========================================================================
  // SHEET 1: INTEGRATED SHEET (Gaya integratesheet.png + Formula Hidup)
  // =========================================================================
  const ws = wb.addWorksheet("Integrated Sheet", {
    views: [{ showGridLines: true }],
  });

  // Title Banner
  ws.mergeCells(1, 1, 1, report.daysInMonth + 5);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `RutinFlow Tracker Pro — ${monthName} ${report.year} (${state.profile.display_name})`;
  titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FF059669" } };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 28;

  // KPI Summary Row
  const kpis = [
    ["Daily Habits %", `${report.dailyHabitsPct}% (${report.dailyHabitsDone}/${report.dailyHabitsTotalGoal})`],
    ["Weekly Goals %", `${report.weeklyPct}% (${report.weeklyDone}/${report.weeklyTotal})`],
    ["Monthly Goals %", `${report.monthlyPct}% (${report.monthlyDone}/${report.monthlyTotal})`],
    ["Best Streak", `${report.bestOverallStreak} hari`],
    ["Avg Sleep", `${report.avgSleepHours} jam`],
    ["Total Fokus", `${report.totalFocusHours} jam`],
  ];
  kpis.forEach(([label, val], idx) => {
    const colStart = idx * 4 + 1;
    ws.mergeCells(3, colStart, 3, colStart + 3);
    ws.mergeCells(4, colStart, 4, colStart + 3);
    const lCell = ws.getCell(3, colStart);
    const vCell = ws.getCell(4, colStart);
    lCell.value = label;
    lCell.font = { bold: true, size: 9, color: { argb: "FF475569" } };
    lCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDF1F4" } };
    lCell.alignment = { horizontal: "center" };
    vCell.value = val;
    vCell.font = { bold: true, size: 11, color: { argb: "FF0F172A" } };
    vCell.alignment = { horizontal: "center" };
  });

  // Week Header Row (Row 6) & Day Header Row (Row 7)
  ws.getCell(6, 1).value = "DAILY HABITS";
  ws.getCell(6, 1).font = { bold: true, size: 10 };
  ws.getCell(6, 1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDF1F4" } };
  ws.getColumn(1).width = 28;

  for (let w = 0; w < 5; w++) {
    const startDay = w * 7 + 1;
    const endDay = Math.min(report.daysInMonth, (w + 1) * 7);
    if (startDay > report.daysInMonth) break;
    const c1 = 1 + startDay;
    const c2 = 1 + endDay;
    ws.mergeCells(6, c1, 6, c2);
    const wCell = ws.getCell(6, c1);
    wCell.value = WEEK_PASTEL_COLORS[w].name;
    wCell.font = { bold: true, size: 9, color: { argb: "FF1E293B" } };
    wCell.alignment = { horizontal: "center" };
    wCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: hexToArgb(WEEK_PASTEL_COLORS[w].hex) },
    };
  }

  for (let d = 1; d <= report.daysInMonth; d++) {
    const col = 1 + d;
    ws.getColumn(col).width = 4;
    const cell = ws.getCell(7, col);
    cell.value = d;
    cell.font = { bold: true, size: 9 };
    cell.alignment = { horizontal: "center" };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
  }

  // Right Progress Columns (GOAL, DONE, %, STREAK)
  const goalCol = report.daysInMonth + 2;
  const doneCol = report.daysInMonth + 3;
  const pctCol = report.daysInMonth + 4;
  const streakCol = report.daysInMonth + 5;

  [
    [goalCol, "GOAL", 8],
    [doneCol, "DONE", 8],
    [pctCol, "%", 9],
    [streakCol, "STREAK", 9],
  ].forEach(([c, text, width]) => {
    const colNum = c as number;
    ws.getColumn(colNum).width = width as number;
    const cell = ws.getCell(7, colNum);
    cell.value = text as string;
    cell.font = { bold: true, size: 9 };
    cell.alignment = { horizontal: "center" };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFDF1F4" } };
  });

  // Habit Rows with Live Excel Formulas!
  const firstHabitRow = 8;
  const lastDayColLetter = colLetter(1 + report.daysInMonth);
  const goalColLetter = colLetter(goalCol);
  const doneColLetter = colLetter(doneCol);

  report.habitRows.forEach((hr, idx) => {
    const r = firstHabitRow + idx;
    const nameCell = ws.getCell(r, 1);
    nameCell.value = hr.habit.title;
    nameCell.font = { size: 10 };

    hr.dailyChecks.forEach((checked, dIdx) => {
      const cell = ws.getCell(r, 2 + dIdx);
      const wIdx = Math.min(4, Math.floor(dIdx / 7));
      cell.value = checked ? "✓" : "";
      cell.alignment = { horizontal: "center" };
      if (checked) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: hexToArgb(WEEK_PASTEL_COLORS[wIdx].hex) },
        };
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      }
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });

    ws.getCell(r, goalCol).value = hr.goal;
    ws.getCell(r, goalCol).alignment = { horizontal: "center" };

    // Live COUNTIF formula
    ws.getCell(r, doneCol).value = {
      formula: `COUNTIF(B${r}:${lastDayColLetter}${r},"✓")`,
      result: hr.done,
    };
    ws.getCell(r, doneCol).alignment = { horizontal: "center" };
    ws.getCell(r, doneCol).font = { bold: true };

    // Live Percentage formula
    const pctCell = ws.getCell(r, pctCol);
    pctCell.value = {
      formula: `IF(${goalColLetter}${r}>0,${doneColLetter}${r}/${goalColLetter}${r},0)`,
      result: hr.goal > 0 ? hr.done / hr.goal : 0,
    };
    pctCell.numFmt = "0%";
    pctCell.alignment = { horizontal: "center" };

    ws.getCell(r, streakCol).value = hr.bestStreak;
    ws.getCell(r, streakCol).alignment = { horizontal: "center" };
  });

  // Daily Total Row using COUNTIF
  const lastHabitRow = firstHabitRow + Math.max(0, report.habitRows.length - 1);
  const totalRow = lastHabitRow + 1;
  ws.getCell(totalRow, 1).value = "Total Selesai Harian";
  ws.getCell(totalRow, 1).font = { bold: true, size: 10 };
  for (let d = 1; d <= report.daysInMonth; d++) {
    const colL = colLetter(1 + d);
    const cell = ws.getCell(totalRow, 1 + d);
    cell.value = {
      formula: `COUNTIF(${colL}${firstHabitRow}:${colL}${lastHabitRow},"✓")`,
      result: report.dailyBars[d - 1]?.doneCount ?? 0,
    };
    cell.font = { bold: true, size: 9 };
    cell.alignment = { horizontal: "center" };
  }
  ws.getCell(totalRow, goalCol).value = {
    formula: `SUM(${goalColLetter}${firstHabitRow}:${goalColLetter}${lastHabitRow})`,
    result: report.dailyHabitsTotalGoal,
  };
  ws.getCell(totalRow, doneCol).value = {
    formula: `SUM(${doneColLetter}${firstHabitRow}:${doneColLetter}${lastHabitRow})`,
    result: report.dailyHabitsDone,
  };

  // Mood & Sleep Strips below
  const moodRow = totalRow + 2;
  const focusRow = totalRow + 3;
  const sleepRow = totalRow + 4;
  ws.getCell(moodRow, 1).value = "Mood Harian";
  ws.getCell(moodRow, 1).font = { bold: true };
  ws.getCell(focusRow, 1).value = "Kategori Fokus Dominan";
  ws.getCell(focusRow, 1).font = { bold: true };
  ws.getCell(sleepRow, 1).value = "Jam Tidur (Hours)";
  ws.getCell(sleepRow, 1).font = { bold: true };

  report.dailyBars.forEach((b, i) => {
    const c = 2 + i;
    ws.getCell(moodRow, c).value = b.mood ? MOOD_META[b.mood].label : "";
    ws.getCell(moodRow, c).alignment = { horizontal: "center" };
    ws.getCell(moodRow, c).font = { size: 8 };

    ws.getCell(focusRow, c).value = b.dominantCategory
      ? CATEGORY_META[b.dominantCategory].label
      : "";
    ws.getCell(focusRow, c).alignment = { horizontal: "center" };
    ws.getCell(focusRow, c).font = { size: 8 };

    if (b.sleepHours !== null) {
      const sCell = ws.getCell(sleepRow, c);
      sCell.value = b.sleepHours;
      sCell.alignment = { horizontal: "center" };
      sCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb:
            b.sleepHours >= 7
              ? "FFE3F4FC"
              : b.sleepHours >= 6
              ? "FFFDF6DC"
              : "FFFDE8EE",
        },
      };
    }
  });
  ws.getCell(sleepRow, doneCol).value = {
    formula: `IFERROR(AVERAGE(B${sleepRow}:${lastDayColLetter}${sleepRow}),0)`,
    result: report.avgSleepHours,
  };
  ws.getCell(sleepRow, doneCol).numFmt = "0.0";

  // =========================================================================
  // SHEET 2: TUGAS (KERJAAN, KULIAH & PRIBADI)
  // =========================================================================
  const wsTasks = wb.addWorksheet("Tugas Kerjaan & Kuliah");
  wsTasks.columns = [
    { header: "Tanggal", key: "date", width: 14 },
    { header: "Jam", key: "time", width: 10 },
    { header: "Judul Tugas", key: "title", width: 38 },
    { header: "Kategori", key: "category", width: 14 },
    { header: "Mata Kuliah / Proyek", key: "tag", width: 22 },
    { header: "Prioritas", key: "priority", width: 12 },
    { header: "Estimasi (m)", key: "minutes", width: 14 },
    { header: "Status", key: "status", width: 14 },
  ];
  wsTasks.getRow(1).font = { bold: true };
  state.tasks
    .filter((t) => t.scheduled_date.startsWith(ym))
    .forEach((t) => {
      wsTasks.addRow({
        date: t.scheduled_date,
        time: t.scheduled_time || "-",
        title: t.title,
        category: CATEGORY_META[t.category].label,
        tag: t.context_tag || "-",
        priority: t.priority.toUpperCase(),
        minutes: t.estimated_minutes,
        status: t.is_completed ? "Selesai" : "Belum",
      });
    });

  // =========================================================================
  // SHEET 3: TIME BLOCKING & FOKUS
  // =========================================================================
  const wsFocus = wb.addWorksheet("Time Block & Fokus");
  wsFocus.columns = [
    { header: "Tanggal", key: "date", width: 14 },
    { header: "Kategori", key: "category", width: 14 },
    { header: "Mode", key: "mode", width: 14 },
    { header: "Durasi (Menit)", key: "duration", width: 16 },
    { header: "Tugas Terkait", key: "task", width: 36 },
  ];
  wsFocus.getRow(1).font = { bold: true };
  state.focusSessions
    .filter((f) => isoTimestampToLocalDate(f.started_at).startsWith(ym))
    .forEach((f) => {
      const task = state.tasks.find((t) => t.id === f.task_id);
      wsFocus.addRow({
        date: isoTimestampToLocalDate(f.started_at),
        category: CATEGORY_META[f.category].label,
        mode: f.mode,
        duration: f.duration_minutes,
        task: task?.title || "Sesi Fokus Umum",
      });
    });

  // =========================================================================
  // SHEET 4: GOALS & REFLEKSI
  // =========================================================================
  const wsGoals = wb.addWorksheet("Goals & Refleksi");
  wsGoals.columns = [
    { header: "Tipe", key: "scope", width: 16 },
    { header: "Minggu", key: "week", width: 10 },
    { header: "Kategori", key: "category", width: 14 },
    { header: "Target / Catatan", key: "title", width: 48 },
    { header: "Status", key: "status", width: 14 },
  ];
  wsGoals.getRow(1).font = { bold: true };
  state.goals
    .filter((g) => g.year === report.year && g.month === report.month)
    .forEach((g) => {
      wsGoals.addRow({
        scope: g.scope === "monthly" ? "Monthly Goal" : "Weekly Goal",
        week: g.week_number ? `Week ${g.week_number}` : "-",
        category: CATEGORY_META[g.category].label,
        title: g.title,
        status: g.is_completed ? "Tercapai" : "Berjalan",
      });
    });
  report.moodReflections.forEach((content) => {
    wsGoals.addRow({
      scope: "Mood Reflection",
      week: "-",
      category: "-",
      title: content,
      status: "Catatan",
    });
  });
  report.monthlyLearnings.forEach((content) => {
    wsGoals.addRow({
      scope: "Monthly Learning",
      week: "-",
      category: "-",
      title: content,
      status: "Catatan",
    });
  });

  // Trigger Browser Download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `RutinFlow-IntegrateSheet-${ym}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
