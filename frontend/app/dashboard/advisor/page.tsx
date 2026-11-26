"use client";

import { useCallback, useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import {
  finselorApi,
  type AIAdvisorResponse,
  type AILogEntry,
  type RiskProfile,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  CHART_COLORS,
  formatCurrency,
  formatDate,
  getErrorMessage,
  getMonthLabel,
} from "@/lib/utils";
import { useToast } from "@/components/Toast";
import { MonthPicker } from "@/components/MonthPicker";
import {
  HistoryIcon,
  RefreshIcon,
  ShieldIcon,
  SparklesIcon,
} from "@/components/Icons";

const RISK_PROFILES: RiskProfile[] = ["Conservative", "Moderate", "Aggressive"];

const RISK_BADGE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  Conservative: {
    bg: "var(--color-income-bg)",
    text: "var(--color-income)",
    border: "var(--color-income-border)",
  },
  Moderate: {
    bg: "var(--color-accent-glow)",
    text: "var(--color-accent)",
    border: "var(--color-ai-border)",
  },
  Aggressive: {
    bg: "var(--color-expense-bg)",
    text: "var(--color-expense)",
    border: "var(--color-expense-border)",
  },
};

export default function AdvisorPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const now = new Date();

  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [selectedRisk, setSelectedRisk] = useState<RiskProfile>(
    (user?.risk_profile as RiskProfile) || "Moderate"
  );
  const [data, setData] = useState<AIAdvisorResponse | null>(null);
  const [history, setHistory] = useState<AILogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    try {
      const logs = await finselorApi.advisor.history();
      setHistory(logs);
    } catch {
      // History is secondary; ignore silently
    }
  }, []);

  useEffect(() => {
    let active = true;
    finselorApi.advisor
      .history()
      .then((logs) => {
        if (active) setHistory(logs);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchRecommendation = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await finselorApi.advisor.recommend({
        risk_profile: selectedRisk,
        month,
        year,
      });
      setData(res);
      toast(`Generated ${res.risk_profile} portfolio allocation`);
      await loadHistory();
    } catch (err: unknown) {
      setData(null);
      setError(
        getErrorMessage(
          err,
          "Failed to generate recommendation. Make sure the selected month has a positive surplus."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const inspectHistoryEntry = (entry: AILogEntry) => {
    setData({
      surplus_basis: Number(entry.surplus_basis),
      risk_profile: entry.raw_response.risk_profile || selectedRisk,
      allocations: entry.raw_response.allocations || [],
      market_analysis: entry.raw_response.market_analysis || "",
      risk_notes: entry.raw_response.risk_notes || "",
      disclaimer: entry.raw_response.disclaimer || "",
    });
    setError("");
  };

  const badgeStyle = RISK_BADGE_COLORS[data?.risk_profile ?? selectedRisk] || RISK_BADGE_COLORS.Moderate;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Investment Advisor</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--color-text-secondary)" }}>
            Simulate asset allocations based on your monthly surplus and risk tolerance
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

      {/* Strategy Controls */}
      <div className="glass-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--color-text-muted)" }}>
            Risk Profile Strategy
          </div>
          <div className="flex flex-wrap gap-2">
            {RISK_PROFILES.map((profile) => {
              const active = selectedRisk === profile;
              const style = RISK_BADGE_COLORS[profile];
              return (
                <button
                  key={profile}
                  type="button"
                  onClick={() => setSelectedRisk(profile)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                  style={{
                    background: active ? style.bg : "var(--color-surface-100)",
                    color: active ? style.text : "var(--color-text-secondary)",
                    border: `1.5px solid ${active ? style.border : "transparent"}`,
                  }}
                >
                  {profile}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void fetchRecommendation()}
            disabled={loading}
            className="btn-primary inline-flex items-center gap-2 px-6 py-2.5"
          >
            {loading ? (
              <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
            ) : data ? (
              <RefreshIcon size={16} />
            ) : (
              <SparklesIcon size={16} />
            )}
            <span>
              {loading
                ? "Analyzing..."
                : data
                  ? "Regenerate Plan"
                  : `Generate for ${getMonthLabel(month, year)}`}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div
          className="p-4 rounded-xl text-sm"
          style={{
            background: "var(--color-expense-bg)",
            color: "var(--color-expense)",
            border: "1px solid var(--color-expense-border)",
          }}
        >
          {error}
        </div>
      )}

      {/* Initial CTA */}
      {!data && !loading && (
        <div
          className="glass-card p-8 sm:p-10 text-center relative overflow-hidden"
          style={{ border: "1px solid var(--color-ai-border)" }}
        >
          <div className="absolute top-0 left-0 right-0 h-1" style={{ background: "var(--gradient-primary)" }} />
          <div
            className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center"
            style={{ background: "var(--color-ai-bg)", color: "var(--color-accent)" }}
          >
            <SparklesIcon size={28} />
          </div>
          <h2 className="text-xl font-semibold mb-2">Ready to allocate your monthly surplus?</h2>
          <p className="text-sm mb-5 max-w-lg mx-auto" style={{ color: "var(--color-text-secondary)" }}>
            Choose a risk profile above and generate a diversified allocation across stocks, mutual funds, bonds, emergency reserves, forex, and crypto.
          </p>
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs"
            style={{ background: "var(--color-surface-100)", color: "var(--color-text-muted)" }}
          >
            <ShieldIcon size={14} style={{ color: "var(--color-accent)" }} />
            <span>Privacy-first: Only anonymized surplus & risk level are analyzed</span>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="glass-card p-12 text-center">
          <div className="spinner mx-auto mb-4" />
          <p className="text-base font-medium">Calculating optimal allocation...</p>
          <p className="text-xs mt-1" style={{ color: "var(--color-text-muted)" }}>
            Matching {selectedRisk.toLowerCase()} risk weights to your {getMonthLabel(month, year)} surplus
          </p>
        </div>
      )}

      {/* Results */}
      {data && !loading && (
        <div className="space-y-6">
          <div
            className="glass-card p-4 flex flex-wrap items-center gap-4"
            style={{ border: "1px solid var(--color-ai-border)" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-sm" style={{ color: "var(--color-text-muted)" }}>
                Surplus Basis:
              </span>
              <span className="font-bold tabular-nums" style={{ color: "var(--color-income)" }}>
                {formatCurrency(Number(data.surplus_basis))}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm" style={{ color: "var(--color-text-muted)" }}>
                Strategy:
              </span>
              <span
                className="badge"
                style={{
                  background: badgeStyle.bg,
                  color: badgeStyle.text,
                  border: `1px solid ${badgeStyle.border}`,
                }}
              >
                {data.risk_profile}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Donut Chart + Legend */}
            <div className="glass-card p-6">
              <h2 className="text-lg font-semibold mb-4">Portfolio Allocation</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.allocations}
                      cx="50%"
                      cy="50%"
                      innerRadius={64}
                      outerRadius={102}
                      paddingAngle={3}
                      dataKey="percentage"
                      nameKey="asset_class"
                    >
                      {data.allocations.map((alloc, index) => (
                        <Cell
                          key={alloc.asset_class}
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
                      formatter={(value, _name, props) => [
                        `${value ?? 0}% (${formatCurrency(Number(props?.payload?.amount ?? 0))})`,
                        props?.payload?.asset_class ?? "",
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                {data.allocations.map((alloc, i) => (
                  <div key={alloc.asset_class} className="flex items-center gap-2 text-xs">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
                    />
                    <span className="truncate flex-1" style={{ color: "var(--color-text-secondary)" }}>
                      {alloc.asset_class}
                    </span>
                    <span className="font-semibold tabular-nums">{alloc.percentage}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Allocation Breakdown */}
            <div className="glass-card p-6">
              <h2 className="text-lg font-semibold mb-4">Allocation Details</h2>
              <div className="space-y-3">
                {data.allocations.map((alloc, i) => {
                  const color = CHART_COLORS[i % CHART_COLORS.length];
                  return (
                    <div
                      key={alloc.asset_class}
                      className="p-3.5 rounded-xl space-y-1.5"
                      style={{ background: "var(--color-surface-100)" }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ background: color }} />
                          <span className="font-semibold text-sm truncate">{alloc.asset_class}</span>
                        </div>
                        <span className="text-sm font-bold tabular-nums shrink-0" style={{ color: "var(--color-income)" }}>
                          {formatCurrency(Number(alloc.amount))}
                        </span>
                      </div>
                      <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                        {alloc.rationale}
                      </p>
                      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-200)" }}>
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(alloc.percentage, 100)}%`, background: color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card p-6">
              <h2 className="text-base font-semibold mb-2">Market Momentum</h2>
              <p className="text-sm leading-relaxed" style={{ color: "var(--color-text-secondary)" }}>
                {data.market_analysis}
              </p>
            </div>
            <div className="glass-card p-6">
              <h2 className="text-base font-semibold mb-2">Risk Management Notes</h2>
              <p className="text-sm leading-relaxed" style={{ color: "var(--color-text-secondary)" }}>
                {data.risk_notes}
              </p>
            </div>
          </div>

          <div
            className="p-4 rounded-xl text-xs text-center"
            style={{
              background: "var(--color-surface-100)",
              color: "var(--color-text-muted)",
              border: "1px solid var(--color-border)",
            }}
          >
            <strong>Disclaimer:</strong> {data.disclaimer}
          </div>
        </div>
      )}

      {/* Recommendation Audit History */}
      {history.length > 0 && (
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <HistoryIcon size={18} style={{ color: "var(--color-accent)" }} />
            <h2 className="text-base font-semibold">Recent Recommendation History</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {history.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => inspectHistoryEntry(entry)}
                className="p-3.5 rounded-xl text-left transition-colors cursor-pointer hover:bg-black/[0.03]"
                style={{
                  background: "var(--color-surface-100)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-semibold" style={{ color: "var(--color-accent)" }}>
                    {entry.raw_response.risk_profile || "Recommendation"}
                  </span>
                  <span className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                    {formatDate(entry.generated_at)}
                  </span>
                </div>
                <div className="text-sm font-bold tabular-nums">
                  Surplus: {formatCurrency(Number(entry.surplus_basis))}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
