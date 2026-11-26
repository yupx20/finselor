"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { finselorApi, type DashboardData } from "@/lib/api";
import {
  CHART_COLORS,
  formatCompact,
  formatCurrency,
  formatDateShort,
  getErrorMessage,
  getMonthLabel,
} from "@/lib/utils";
import { MonthPicker } from "@/components/MonthPicker";
import {
  PiggyBankIcon,
  PlusIcon,
  SparklesIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  WalletIcon,
} from "@/components/Icons";

export default function DashboardPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [breakdownMode, setBreakdownMode] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (m: number, y: number) => {
    setLoading(true);
    setError("");
    try {
      const res = await finselorApi.dashboard.get(m, y);
      setData(res);
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Failed to load dashboard"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    finselorApi.dashboard
      .get(month, year)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError("");
      })
      .catch((err: unknown) => {
        if (active) setError(getErrorMessage(err, "Failed to load dashboard"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, year]);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center">
          <div className="spinner mx-auto mb-3" />
          <p className="text-sm" style={{ color: "var(--color-text-muted)" }}>
            Loading your finances...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center glass-card p-8 max-w-md">
          <p className="text-base font-medium mb-4" style={{ color: "var(--color-expense)" }}>
            {error}
          </p>
          <button
            type="button"
            onClick={() => void loadDashboard(month, year)}
            className="btn-primary"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { summary, income_breakdown, expense_breakdown, recent_transactions, monthly_trend } = data;
  const totalIncome = Number(summary.total_income);
  const totalExpense = Number(summary.total_expense);
  const surplus = Number(summary.surplus);
  const savingsRate = totalIncome > 0 ? Math.round((surplus / totalIncome) * 100) : 0;

  const activeBreakdown =
    breakdownMode === "EXPENSE" ? expense_breakdown : income_breakdown;
  const breakdownTotal = activeBreakdown.reduce((acc, item) => acc + Number(item.total), 0);

  const trendChartData =
    monthly_trend && monthly_trend.length > 0
      ? monthly_trend.map((p) => ({
          label: p.label,
          Income: Number(p.income),
          Expenses: Number(p.expense),
        }))
      : [
          {
            label: getMonthLabel(month, year).slice(0, 6),
            Income: totalIncome,
            Expenses: totalExpense,
          },
        ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Financial Overview</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--color-text-secondary)" }}>
            {getMonthLabel(summary.month, summary.year)} · {summary.transaction_count} transactions
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthPicker
            month={month}
            year={year}
            onChange={(m, y) => {
              setMonth(m);
              setYear(y);
            }}
          />
          <Link href="/dashboard/transactions" className="btn-primary inline-flex items-center gap-2">
            <PlusIcon size={16} />
            <span>Add Entry</span>
          </Link>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 stagger-children">
        <div className="glass-card stat-card income p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium" style={{ color: "var(--color-text-secondary)" }}>
              Total Income
            </span>
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: "var(--color-income-bg)", color: "var(--color-income)" }}
            >
              <TrendingUpIcon size={18} />
            </div>
          </div>
          <div className="text-2xl font-bold tabular-nums" style={{ color: "var(--color-income)" }}>
            {formatCurrency(totalIncome)}
          </div>
          <p className="text-xs mt-1.5" style={{ color: "var(--color-text-muted)" }}>
            {income_breakdown.length} active income {income_breakdown.length === 1 ? "source" : "sources"}
          </p>
        </div>

        <div className="glass-card stat-card expense p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium" style={{ color: "var(--color-text-secondary)" }}>
              Total Expenses
            </span>
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: "var(--color-expense-bg)", color: "var(--color-expense)" }}
            >
              <TrendingDownIcon size={18} />
            </div>
          </div>
          <div className="text-2xl font-bold tabular-nums" style={{ color: "var(--color-expense)" }}>
            {formatCurrency(totalExpense)}
          </div>
          <p className="text-xs mt-1.5" style={{ color: "var(--color-text-muted)" }}>
            {totalIncome > 0
              ? `${Math.min(Math.round((totalExpense / totalIncome) * 100), 999)}% of monthly income`
              : `${expense_breakdown.length} expense categories`}
          </p>
        </div>

        <div className="glass-card stat-card surplus p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium" style={{ color: "var(--color-text-secondary)" }}>
              Monthly Surplus
            </span>
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: "var(--color-accent-glow)", color: "var(--color-accent)" }}
            >
              <WalletIcon size={18} />
            </div>
          </div>
          <div
            className="text-2xl font-bold tabular-nums"
            style={{ color: surplus >= 0 ? "var(--color-income)" : "var(--color-expense)" }}
          >
            {formatCurrency(surplus)}
          </div>
          <p className="text-xs mt-1.5" style={{ color: "var(--color-text-muted)" }}>
            {totalIncome > 0 ? `${savingsRate}% savings rate` : "No income recorded yet"}
          </p>
        </div>
      </div>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link
          href="/dashboard/transactions"
          className="glass-card px-4 py-3 flex items-center gap-3 hover:translate-y-[-1px]"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--color-surface-100)", color: "var(--color-accent)" }}>
            <WalletIcon size={16} />
          </div>
          <div>
            <div className="text-sm font-semibold">Manage Cashflow</div>
            <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>Filter, search & log entries</div>
          </div>
        </Link>
        <Link
          href="/dashboard/savings"
          className="glass-card px-4 py-3 flex items-center gap-3 hover:translate-y-[-1px]"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--color-surface-100)", color: "var(--color-accent)" }}>
            <PiggyBankIcon size={16} />
          </div>
          <div>
            <div className="text-sm font-semibold">Savings Targets</div>
            <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>Track goals & add deposits</div>
          </div>
        </Link>
        <Link
          href="/dashboard/advisor"
          className="glass-card px-4 py-3 flex items-center gap-3 hover:translate-y-[-1px]"
        >
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--color-ai-bg)", color: "var(--color-ai)" }}>
            <SparklesIcon size={16} />
          </div>
          <div>
            <div className="text-sm font-semibold">AI Investment Plan</div>
            <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>Allocate {formatCompact(Math.max(0, surplus))} surplus</div>
          </div>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 6-Month Cashflow Trend */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold">6-Month Cashflow Trend</h2>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                Income vs. expenses across recent months
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendChartData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#5A615C", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: "#5A615C", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => formatCompact(v)}
                />
                <Tooltip
                  contentStyle={{
                    background: "#FFFFFF",
                    border: "1px solid rgba(31,36,33,0.1)",
                    borderRadius: 12,
                    color: "#1F2421",
                    boxShadow: "0 6px 18px rgba(0,0,0,0.08)",
                  }}
                  formatter={(value) => [formatCurrency(Number(value ?? 0)), ""]}
                />
                <Bar dataKey="Income" fill="#4F7D4E" radius={[6, 6, 0, 0]} maxBarSize={26} />
                <Bar dataKey="Expenses" fill="#B94A48" radius={[6, 6, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Breakdown Donut */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-semibold">Category Breakdown</h2>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                {breakdownMode === "EXPENSE" ? "Where your money goes" : "Where your income comes from"}
              </p>
            </div>
            <div
              className="inline-flex rounded-lg p-0.5 text-xs font-medium"
              style={{ background: "var(--color-surface-100)" }}
            >
              <button
                type="button"
                onClick={() => setBreakdownMode("EXPENSE")}
                className="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                style={{
                  background: breakdownMode === "EXPENSE" ? "#FFFFFF" : "transparent",
                  color: breakdownMode === "EXPENSE" ? "var(--color-text-primary)" : "var(--color-text-muted)",
                  boxShadow: breakdownMode === "EXPENSE" ? "var(--shadow-sm)" : "none",
                }}
              >
                Expenses
              </button>
              <button
                type="button"
                onClick={() => setBreakdownMode("INCOME")}
                className="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                style={{
                  background: breakdownMode === "INCOME" ? "#FFFFFF" : "transparent",
                  color: breakdownMode === "INCOME" ? "var(--color-text-primary)" : "var(--color-text-muted)",
                  boxShadow: breakdownMode === "INCOME" ? "var(--shadow-sm)" : "none",
                }}
              >
                Income
              </button>
            </div>
          </div>

          {activeBreakdown.length > 0 ? (
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <div className="w-44 h-44 shrink-0 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activeBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      dataKey="total"
                      nameKey="category_name"
                    >
                      {activeBreakdown.map((item, index) => (
                        <Cell
                          key={item.category_name}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: "#FFFFFF",
                        border: "1px solid rgba(31,36,33,0.1)",
                        borderRadius: 10,
                        color: "#1F2421",
                      }}
                      formatter={(value) => [formatCurrency(Number(value ?? 0)), ""]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
                    Total
                  </span>
                  <span className="text-sm font-bold tabular-nums">
                    {formatCompact(breakdownTotal)}
                  </span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-2.5 max-h-48 overflow-y-auto pr-1">
                {activeBreakdown.map((item, i) => {
                  const color = CHART_COLORS[i % CHART_COLORS.length];
                  return (
                    <div key={item.category_name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />
                          <span className="truncate">{item.category_name}</span>
                        </span>
                        <span className="font-semibold tabular-nums ml-2">{item.percentage}%</span>
                      </div>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-100)" }}>
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(item.percentage, 100)}%`, background: color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="h-44 flex items-center justify-center text-sm" style={{ color: "var(--color-text-muted)" }}>
              No {breakdownMode.toLowerCase()} recorded for this month
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Recent Transactions</h2>
          <Link
            href="/dashboard/transactions"
            className="text-sm font-semibold hover:underline"
            style={{ color: "var(--color-accent)" }}
          >
            View All →
          </Link>
        </div>

        {recent_transactions.length > 0 ? (
          <div className="divide-y" style={{ borderColor: "var(--color-border)" }}>
            {recent_transactions.map((trx) => {
              const isIncome = trx.category.trx_type === "INCOME";
              return (
                <div
                  key={trx.id}
                  className="flex items-center gap-3.5 py-3 px-2 rounded-xl transition-colors hover:bg-black/[0.02]"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: isIncome ? "var(--color-income-bg)" : "var(--color-expense-bg)",
                      color: isIncome ? "var(--color-income)" : "var(--color-expense)",
                    }}
                  >
                    {isIncome ? <TrendingUpIcon size={17} /> : <TrendingDownIcon size={17} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{trx.category.name}</div>
                    <div className="text-xs truncate" style={{ color: "var(--color-text-muted)" }}>
                      {formatDateShort(trx.trx_date)}
                      {trx.notes ? ` · ${trx.notes}` : ""}
                    </div>
                  </div>
                  <div
                    className="text-sm font-semibold tabular-nums shrink-0"
                    style={{ color: isIncome ? "var(--color-income)" : "var(--color-expense)" }}
                  >
                    {isIncome ? "+" : "-"}
                    {formatCurrency(Number(trx.amount))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-10 text-center" style={{ color: "var(--color-text-muted)" }}>
            <p className="text-base font-medium mb-1">No transactions for {getMonthLabel(month, year)}</p>
            <p className="text-sm mb-4">Start tracking by adding your first entry</p>
            <Link href="/dashboard/transactions" className="btn-primary inline-flex items-center gap-2">
              <PlusIcon size={16} />
              Add Transaction
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
