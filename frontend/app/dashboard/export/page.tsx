"use client";

import { useEffect, useMemo, useState } from "react";
import { finselorApi, type Transaction } from "@/lib/api";
import {
  formatCurrency,
  formatDateShort,
  getErrorMessage,
  getMonthLabel,
  triggerBlobDownload,
} from "@/lib/utils";
import { useToast } from "@/components/Toast";
import { MonthPicker } from "@/components/MonthPicker";
import { DownloadIcon, ShieldIcon } from "@/components/Icons";

export default function ExportPage() {
  const { toast } = useToast();
  const now = new Date();

  const [format, setFormat] = useState<"csv" | "xlsx">("xlsx");
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [previewItems, setPreviewItems] = useState<Transaction[]>([]);
  const [previewTotal, setPreviewTotal] = useState(0);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    finselorApi.transactions
      .list({
        month,
        year,
        page: 1,
        per_page: 100,
      })
      .then((res) => {
        if (!active) return;
        setPreviewItems(res.items);
        setPreviewTotal(res.total);
      })
      .catch(() => {
        if (!active) return;
        setPreviewItems([]);
        setPreviewTotal(0);
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });
    return () => {
      active = false;
    };
  }, [month, year]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of previewItems) {
      if (t.category.trx_type === "INCOME") income += Number(t.amount);
      else expense += Number(t.amount);
    }
    return { income, expense, surplus: income - expense };
  }, [previewItems]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const { blob, filename } = await finselorApi.exportData.downloadTransactions(
        format,
        month,
        year
      );
      triggerBlobDownload(blob, filename);
      toast(`Downloaded ${filename}`);
    } catch (err: unknown) {
      toast(getErrorMessage(err, "Export failed"), "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Export Data</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--color-text-secondary)" }}>
            Download clean monthly transaction reports in Excel or CSV format
          </p>
        </div>
        <MonthPicker
          month={month}
          year={year}
          onChange={(m, y) => {
            setMonth(m);
            setYear(y);
          }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Export Controls */}
        <div className="lg:col-span-5 glass-card p-6 sm:p-7 space-y-6">
          <div>
            <label
              className="block text-sm font-medium mb-3"
              style={{ color: "var(--color-text-secondary)" }}
            >
              File Format
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormat("xlsx")}
                className="p-4 rounded-xl text-left transition-all cursor-pointer"
                style={{
                  background:
                    format === "xlsx" ? "var(--color-income-bg)" : "var(--color-surface-100)",
                  border: `2px solid ${
                    format === "xlsx" ? "var(--color-income)" : "transparent"
                  }`,
                }}
              >
                <div
                  className="font-semibold text-sm"
                  style={{
                    color: format === "xlsx" ? "var(--color-income)" : "var(--color-text-primary)",
                  }}
                >
                  Excel (.xlsx)
                </div>
                <div className="text-xs mt-1" style={{ color: "var(--color-text-muted)" }}>
                  Formatted with summary totals
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFormat("csv")}
                className="p-4 rounded-xl text-left transition-all cursor-pointer"
                style={{
                  background:
                    format === "csv" ? "var(--color-accent-glow)" : "var(--color-surface-100)",
                  border: `2px solid ${
                    format === "csv" ? "var(--color-accent)" : "transparent"
                  }`,
                }}
              >
                <div
                  className="font-semibold text-sm"
                  style={{
                    color: format === "csv" ? "var(--color-accent)" : "var(--color-text-primary)",
                  }}
                >
                  CSV (.csv)
                </div>
                <div className="text-xs mt-1" style={{ color: "var(--color-text-muted)" }}>
                  Universal spreadsheet format
                </div>
              </button>
            </div>
          </div>

          <div
            className="p-3.5 rounded-xl text-xs flex items-start gap-2.5"
            style={{
              background: "var(--color-ai-bg)",
              border: "1px solid var(--color-ai-border)",
              color: "var(--color-text-secondary)",
            }}
          >
            <ShieldIcon size={16} className="shrink-0 mt-0.5" style={{ color: "var(--color-accent)" }} />
            <span>
              Dates are ISO-normalized, categories match master data, and currency amounts are validated before export.
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting}
            className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-sm"
          >
            {exporting ? (
              <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
            ) : (
              <DownloadIcon size={17} />
            )}
            <span>
              {exporting
                ? "Preparing File..."
                : `Download ${getMonthLabel(month, year)} (${format.toUpperCase()})`}
            </span>
          </button>
        </div>

        {/* Period Preview */}
        <div className="lg:col-span-7 glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold">Report Preview</h2>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                {getMonthLabel(month, year)} · {previewTotal} {previewTotal === 1 ? "record" : "records"}
              </p>
            </div>
          </div>

          {loadingPreview ? (
            <div className="py-12 flex justify-center">
              <div className="spinner" />
            </div>
          ) : previewItems.length === 0 ? (
            <div className="py-12 text-center text-sm" style={{ color: "var(--color-text-muted)" }}>
              No transactions recorded for {getMonthLabel(month, year)}. Exporting will still produce a valid empty report.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl" style={{ background: "var(--color-surface-100)" }}>
                  <div className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                    Income
                  </div>
                  <div className="text-sm font-bold tabular-nums mt-0.5" style={{ color: "var(--color-income)" }}>
                    {formatCurrency(totals.income)}
                  </div>
                </div>
                <div className="p-3 rounded-xl" style={{ background: "var(--color-surface-100)" }}>
                  <div className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                    Expenses
                  </div>
                  <div className="text-sm font-bold tabular-nums mt-0.5" style={{ color: "var(--color-expense)" }}>
                    {formatCurrency(totals.expense)}
                  </div>
                </div>
                <div className="p-3 rounded-xl" style={{ background: "var(--color-surface-100)" }}>
                  <div className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                    Surplus
                  </div>
                  <div className="text-sm font-bold tabular-nums mt-0.5">
                    {formatCurrency(totals.surplus)}
                  </div>
                </div>
              </div>

              <div className="divide-y" style={{ borderColor: "var(--color-border)" }}>
                {previewItems.slice(0, 5).map((item) => {
                  const isIncome = item.category.trx_type === "INCOME";
                  return (
                    <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{item.category.name}</div>
                        <div className="text-xs truncate" style={{ color: "var(--color-text-muted)" }}>
                          {formatDateShort(item.trx_date)}
                          {item.notes ? ` · ${item.notes}` : ""}
                        </div>
                      </div>
                      <div
                        className="font-semibold tabular-nums shrink-0"
                        style={{ color: isIncome ? "var(--color-income)" : "var(--color-expense)" }}
                      >
                        {isIncome ? "+" : "-"}
                        {formatCurrency(Number(item.amount))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {previewTotal > 5 && (
                <p className="text-xs text-center" style={{ color: "var(--color-text-muted)" }}>
                  Showing 5 of {previewTotal} records included in the export
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
