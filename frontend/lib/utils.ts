import axios from "axios";
import type { Transaction } from "./types";

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const CHART_COLORS = [
  "#5B8C5A", // sage green
  "#C0524D", // muted red
  "#B8860B", // warm amber
  "#6B8FA3", // dusty blue
  "#A67B5B", // warm brown
  "#7BAB7A", // light green
  "#8B7D6B", // taupe
  "#C4956A", // sand
  "#6A8C69", // forest
  "#9B8EA7", // muted lavender
  "#D4A574", // caramel
  "#7CA982", // fern
];

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1)}K`;
  return amount.toString();
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateShort(dateStr: string): string {
  const date = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function getMonthLabel(month: number, year: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getDaysRemaining(deadlineDate: string | null): number | null {
  if (!deadlineDate) return null;
  const target = new Date(`${deadlineDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function buildCsvBlob(transactions: Transaction[]): Blob {
  const escapeCsv = (val: string | number | null) => {
    const str = String(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = [
    ["Date", "Type", "Category", "Amount", "Notes"].join(","),
    ...transactions.map((t) =>
      [
        escapeCsv(t.trx_date),
        escapeCsv(t.category.trx_type),
        escapeCsv(t.category.name),
        escapeCsv(Number(t.amount)),
        escapeCsv(t.notes ?? ""),
      ].join(",")
    ),
  ];

  return new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
