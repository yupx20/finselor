"use client";

import { getMonthLabel } from "@/lib/utils";
import { ChevronLeftIcon, ChevronRightIcon } from "./Icons";

interface MonthPickerProps {
  month: number;
  year: number;
  onChange: (month: number, year: number) => void;
}

export function MonthPicker({ month, year, onChange }: MonthPickerProps) {
  const step = (delta: number) => {
    const total = year * 12 + (month - 1) + delta;
    onChange((total % 12) + 1, Math.floor(total / 12));
  };

  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl p-1"
      style={{
        background: "var(--color-bg-secondary)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
      }}
    >
      <button
        type="button"
        onClick={() => step(-1)}
        className="p-1.5 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
        style={{ color: "var(--color-text-secondary)" }}
        aria-label="Previous month"
      >
        <ChevronLeftIcon size={16} />
      </button>
      <span className="px-3 text-sm font-semibold min-w-[132px] text-center tabular-nums">
        {getMonthLabel(month, year)}
      </span>
      <button
        type="button"
        onClick={() => step(1)}
        className="p-1.5 rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
        style={{ color: "var(--color-text-secondary)" }}
        aria-label="Next month"
      >
        <ChevronRightIcon size={16} />
      </button>
    </div>
  );
}
