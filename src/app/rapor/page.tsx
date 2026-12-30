"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Printer,
  Loader2,
  Award,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useEnhancements } from "@/context/EnhancementsContext";
import { computeMonthlySheetReport } from "@/lib/calculations";
import { MONTHS_ID, isoTimestampToLocalDate } from "@/lib/utils";
import { IntegratedSheetCanvas } from "@/components/sheet/IntegratedSheetCanvas";
import { exportSheetAsPdf, exportSheetAsPng } from "@/lib/export/visualExport";
import { exportIntegratedWorkbook } from "@/lib/export/excelExport";

export default function RaporPage() {
  const { state, showToast } = useAppData();
  const { dailyWins } = useEnhancements();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [exporting, setExporting] = useState<string | null>(null);

  const sheetRef = useRef<HTMLDivElement>(null);

  const report = useMemo(
    () => computeMonthlySheetReport(state, year, month),
    [state, year, month]
  );

  const ym = `${year}-${String(month).padStart(2, "0")}`;

  // Kumpulkan Catatan Kemenangan Kecil dari rentang bulan yang dipilih (tanggal lokal)
  const monthlyWins = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of state.dailyCheckins) {
      const localDate = isoTimestampToLocalDate(c.checkin_date);
      if (localDate.startsWith(ym) && c.evening_note?.trim()) {
        map.set(localDate, c.evening_note.trim());
      }
    }
    for (const [dateKey, text] of Object.entries(dailyWins)) {
      if (dateKey.startsWith(ym) && text.trim()) {
        map.set(dateKey, text.trim());
      }
    }
    return Array.from(map.entries())
      .map(([date, text]) => ({ date, text }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.dailyCheckins, dailyWins, ym]);

  async function handleExportPng() {
    if (!sheetRef.current) return;
    setExporting("png");
    try {
      await exportSheetAsPng(sheetRef.current, `RutinFlow-IntegrateSheet-${ym}.png`);
      showToast("PNG High-Res berhasil diunduh");
    } catch {
      showToast("Gagal membuat PNG, coba lagi");
    } finally {
      setExporting(null);
    }
  }

  async function handleExportPdf() {
    if (!sheetRef.current) return;
    setExporting("pdf");
    try {
      await exportSheetAsPdf(sheetRef.current, `RutinFlow-IntegrateSheet-${ym}.pdf`);
      showToast("PDF 1 halaman berhasil diunduh");
    } catch {
      showToast("Gagal membuat PDF, coba gunakan tombol Cetak");
    } finally {
      setExporting(null);
    }
  }

  async function handleExportExcel() {
    setExporting("excel");
    try {
      await exportIntegratedWorkbook(state, report);
      showToast("Excel (.xlsx) multi-sheet & formula berhasil diunduh");
    } catch {
      showToast("Gagal membuat file Excel");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Toolbar (hidden when printing) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Rapor &amp; Integrate Sheet
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Seluruh data habit, tugas kerjaan/kuliah, goals, mood, tidur, dan
            waktu fokus terintegrasi otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold dark:text-slate-100"
          >
            {MONTHS_ID.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold dark:text-slate-100"
          >
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(
              (y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              )
            )}
          </select>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            {exporting === "pdf" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            Export PDF
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            {exporting === "png" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ImageIcon className="w-4 h-4" />
            )}
            Export PNG
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            {exporting === "excel" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            Export Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            title="Cetak langsung via browser"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Preview Container (preserves exact 1280px layout on mobile & desktop for crisp export!) */}
      <div className="overflow-x-auto pb-4">
        <IntegratedSheetCanvas
          ref={sheetRef}
          report={report}
          profile={state.profile}
          dailyWins={monthlyWins}
        />
      </div>

      {/* Ringkasan Catatan Kemenangan Kecil (Responsif Light/Dark Mode) */}
      <section className="no-print bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-extrabold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Catatan Kemenangan Kecil — {MONTHS_ID[month - 1]} {year}
          </h2>
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 px-2.5 py-0.5 rounded-full">
            {monthlyWins.length} catatan
          </span>
        </div>

        {monthlyWins.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">
            Belum ada catatan kemenangan kecil di bulan ini. Tulis dari kartu
            Check-in Mood di halaman Beranda.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {monthlyWins.map((win) => (
              <div
                key={win.date}
                className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 space-y-1"
              >
                <span className="inline-block text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                  {win.date}
                </span>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">
                  ✨ {win.text}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
