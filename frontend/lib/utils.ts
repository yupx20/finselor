/**
 * Format a number as Indonesian Rupiah currency.
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format a number with compact notation (e.g., 15M, 3.5K).
 */
export function formatCompact(amount: number): string {
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(1)}B`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(1)}K`;
  return amount.toString();
}

/**
 * Format a date string to a readable format.
 */
export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Format a date string to a short format (e.g., "Jul 15").
 */
export function formatDateShort(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/**
 * Get the current month name.
 */
export function getCurrentMonthName(): string {
  return new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

/**
 * Chart color palette for consistent styling.
 */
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

/**
 * Get today's date formatted as YYYY-MM-DD for input fields.
 */
export function getTodayISO(): string {
  return new Date().toISOString().split("T")[0];
}
