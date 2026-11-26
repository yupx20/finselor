"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { finselorApi, type SavingsGoal } from "@/lib/api";
import {
  formatCompact,
  formatCurrency,
  formatDate,
  getDaysRemaining,
  getErrorMessage,
} from "@/lib/utils";
import { useToast } from "@/components/Toast";
import { ConfirmDialog, Modal } from "@/components/Modal";
import { EditIcon, PiggyBankIcon, PlusIcon, TrashIcon } from "@/components/Icons";

const DEPOSIT_PRESETS = [100_000, 500_000, 1_000_000, 2_500_000];

export default function SavingsPage() {
  const { toast } = useToast();

  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formTarget, setFormTarget] = useState("");
  const [formDeadline, setFormDeadline] = useState("");

  const [depositGoal, setDepositGoal] = useState<SavingsGoal | null>(null);
  const [depositAmount, setDepositAmount] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const loadGoals = useCallback(async () => {
    try {
      const list = await finselorApi.savings.list();
      setGoals(list);
    } catch (err: unknown) {
      toast(getErrorMessage(err, "Failed to load savings goals"), "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    finselorApi.savings
      .list()
      .then((list) => {
        if (active) setGoals(list);
      })
      .catch((err: unknown) => {
        if (active) toast(getErrorMessage(err, "Failed to load savings goals"), "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const portfolioSummary = useMemo(() => {
    const totalSaved = goals.reduce((acc, g) => acc + Number(g.current_amount), 0);
    const totalTarget = goals.reduce((acc, g) => acc + Number(g.target_amount), 0);
    const completed = goals.filter((g) => g.progress_percentage >= 100).length;
    const overallPct =
      totalTarget > 0 ? Math.min(Math.round((totalSaved / totalTarget) * 1000) / 10, 100) : 0;
    return { totalSaved, totalTarget, completed, overallPct };
  }, [goals]);

  const openCreate = () => {
    setEditingId(null);
    setFormTitle("");
    setFormTarget("");
    setFormDeadline("");
    setFormError("");
    setShowModal(true);
  };

  const openEdit = (goal: SavingsGoal) => {
    setEditingId(goal.id);
    setFormTitle(goal.title);
    setFormTarget(String(goal.target_amount));
    setFormDeadline(goal.deadline_date || "");
    setFormError("");
    setShowModal(true);
  };

  const openDeposit = (goal: SavingsGoal) => {
    setDepositGoal(goal);
    setDepositAmount("");
    setFormError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError("");

    try {
      const payload = {
        title: formTitle.trim(),
        target_amount: parseFloat(formTarget),
        deadline_date: formDeadline || null,
      };

      if (editingId) {
        await finselorApi.savings.update(editingId, payload);
        toast("Savings goal updated");
      } else {
        await finselorApi.savings.create(payload);
        toast("Savings goal created");
      }

      setShowModal(false);
      await loadGoals();
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, "Failed to save goal"));
    } finally {
      setSaving(false);
    }
  };

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositGoal) return;
    setSaving(true);
    setFormError("");

    try {
      await finselorApi.savings.deposit(depositGoal.id, parseFloat(depositAmount));
      toast(`Added ${formatCurrency(parseFloat(depositAmount))} to ${depositGoal.title}`);
      setDepositGoal(null);
      await loadGoals();
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, "Failed to add deposit"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await finselorApi.savings.remove(deleteTarget.id);
      toast("Savings goal removed");
      setDeleteTarget(null);
      await loadGoals();
    } catch (err: unknown) {
      toast(getErrorMessage(err, "Failed to delete goal"), "error");
    } finally {
      setSaving(false);
    }
  };

  const getProgressColor = (progress: number) => {
    if (progress >= 100) return "var(--color-income)";
    if (progress >= 55) return "var(--color-accent)";
    return "#C98A2C";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Savings Goals</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--color-text-secondary)" }}>
            Set clear milestones and track every deposit toward your targets
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary inline-flex items-center gap-2">
          <PlusIcon size={16} />
          <span>New Goal</span>
        </button>
      </div>

      {/* Portfolio Summary Strip */}
      {goals.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="glass-card p-4">
            <div className="text-xs font-medium" style={{ color: "var(--color-text-muted)" }}>
              Total Saved
            </div>
            <div className="text-lg font-bold tabular-nums mt-1" style={{ color: "var(--color-income)" }}>
              {formatCurrency(portfolioSummary.totalSaved)}
            </div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs font-medium" style={{ color: "var(--color-text-muted)" }}>
              Combined Target
            </div>
            <div className="text-lg font-bold tabular-nums mt-1">
              {formatCurrency(portfolioSummary.totalTarget)}
            </div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs font-medium" style={{ color: "var(--color-text-muted)" }}>
              Overall Progress
            </div>
            <div className="text-lg font-bold tabular-nums mt-1" style={{ color: "var(--color-accent)" }}>
              {portfolioSummary.overallPct}%
            </div>
          </div>
          <div className="glass-card p-4">
            <div className="text-xs font-medium" style={{ color: "var(--color-text-muted)" }}>
              Goals Achieved
            </div>
            <div className="text-lg font-bold tabular-nums mt-1">
              {portfolioSummary.completed} / {goals.length}
            </div>
          </div>
        </div>
      )}

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <PiggyBankIcon size={44} className="mx-auto mb-3 opacity-60" style={{ color: "var(--color-accent)" }} />
          <p className="text-lg font-semibold mb-1">No savings goals yet</p>
          <p className="text-sm mb-6" style={{ color: "var(--color-text-muted)" }}>
            Create an emergency fund, gadget upgrade, or travel target to start tracking.
          </p>
          <button type="button" onClick={openCreate} className="btn-primary">
            Create Your First Goal
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger-children">
          {goals.map((goal) => {
            const remaining = Math.max(0, Number(goal.target_amount) - Number(goal.current_amount));
            const daysLeft = getDaysRemaining(goal.deadline_date);
            const achieved = goal.progress_percentage >= 100;

            return (
              <div key={goal.id} className="glass-card p-6 flex flex-col">
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-lg truncate">{goal.title}</h3>
                    {goal.deadline_date ? (
                      <div className="flex items-center gap-2 mt-1 text-xs" style={{ color: "var(--color-text-muted)" }}>
                        <span>Due {formatDate(goal.deadline_date)}</span>
                        {daysLeft !== null && !achieved && (
                          <span
                            className="px-2 py-0.5 rounded-full font-medium"
                            style={{
                              background:
                                daysLeft < 0 ? "var(--color-expense-bg)" : "var(--color-surface-100)",
                              color:
                                daysLeft < 0 ? "var(--color-expense)" : "var(--color-text-secondary)",
                            }}
                          >
                            {daysLeft < 0
                              ? `${Math.abs(daysLeft)}d overdue`
                              : daysLeft === 0
                                ? "Due today"
                                : `${daysLeft}d left`}
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs mt-1" style={{ color: "var(--color-text-muted)" }}>
                        No deadline set
                      </p>
                    )}
                  </div>
                  <div
                    className="text-xs font-bold px-2.5 py-1 rounded-full tabular-nums shrink-0"
                    style={{
                      color: getProgressColor(goal.progress_percentage),
                      background: achieved ? "var(--color-income-bg)" : "var(--color-accent-glow)",
                    }}
                  >
                    {goal.progress_percentage}%
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="progress-bar-track" style={{ height: 10 }}>
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: `${Math.min(goal.progress_percentage, 100)}%`,
                        background: getProgressColor(goal.progress_percentage),
                      }}
                    />
                  </div>
                </div>

                {/* Amounts */}
                <div className="flex justify-between text-sm mb-4">
                  <div>
                    <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                      Saved
                    </div>
                    <div className="font-semibold tabular-nums" style={{ color: "var(--color-income)" }}>
                      {formatCurrency(Number(goal.current_amount))}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                      Target
                    </div>
                    <div className="font-semibold tabular-nums">
                      {formatCurrency(Number(goal.target_amount))}
                    </div>
                  </div>
                </div>

                <div
                  className="text-center text-xs font-medium mb-4 py-2 px-3 rounded-xl tabular-nums"
                  style={{
                    background: achieved ? "var(--color-income-bg)" : "var(--color-surface-100)",
                    color: achieved ? "var(--color-income)" : "var(--color-text-secondary)",
                  }}
                >
                  {achieved ? "Goal achieved!" : `${formatCurrency(remaining)} remaining`}
                </div>

                <div className="flex gap-2 mt-auto">
                  <button
                    type="button"
                    onClick={() => openDeposit(goal)}
                    className="btn-primary flex-1 text-sm py-2"
                  >
                    + Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(goal)}
                    className="btn-secondary text-sm py-2 px-3"
                    title="Edit goal"
                    aria-label="Edit goal"
                  >
                    <EditIcon size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(goal)}
                    className="btn-danger text-sm py-2 px-3"
                    title="Delete goal"
                    aria-label="Delete goal"
                  >
                    <TrashIcon size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Goal Modal */}
      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? "Edit Savings Goal" : "New Savings Goal"}
        subtitle="Define your target amount and optional target date"
      >
        {formError && (
          <div
            className="mb-4 p-3 rounded-xl text-sm"
            style={{
              background: "var(--color-expense-bg)",
              color: "var(--color-expense)",
              border: "1px solid var(--color-expense-border)",
            }}
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--color-text-secondary)" }}>
              Goal Title
            </label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g., Emergency Fund"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--color-text-secondary)" }}>
              Target Amount (IDR)
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              className="input-field tabular-nums"
              placeholder="50000000"
              value={formTarget}
              onChange={(e) => setFormTarget(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--color-text-secondary)" }}>
              Deadline (optional)
            </label>
            <input
              type="date"
              className="input-field"
              value={formDeadline}
              onChange={(e) => setFormDeadline(e.target.value)}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Update Goal" : "Create Goal"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Deposit Modal */}
      <Modal
        open={!!depositGoal}
        onClose={() => setDepositGoal(null)}
        title={`Deposit to ${depositGoal?.title ?? "Goal"}`}
        subtitle={
          depositGoal
            ? `Remaining to target: ${formatCurrency(Math.max(0, Number(depositGoal.target_amount) - Number(depositGoal.current_amount)))}`
            : undefined
        }
      >
        {formError && (
          <div
            className="mb-4 p-3 rounded-xl text-sm"
            style={{
              background: "var(--color-expense-bg)",
              color: "var(--color-expense)",
              border: "1px solid var(--color-expense-border)",
            }}
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleDeposit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--color-text-secondary)" }}>
              Deposit Amount (IDR)
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              className="input-field tabular-nums"
              placeholder="1000000"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              required
              autoFocus
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {DEPOSIT_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setDepositAmount(String((Number(depositAmount) || 0) + amt))}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors hover:bg-black/10"
                  style={{
                    background: "var(--color-surface-100)",
                    color: "var(--color-text-secondary)",
                  }}
                >
                  +{formatCompact(amt)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setDepositGoal(null)} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1" disabled={saving}>
              {saving ? "Adding..." : "Add Deposit"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Savings Goal"
        message={`Remove "${deleteTarget?.title}"? Saved progress records for this goal will be deleted.`}
        confirmLabel="Delete"
        loading={saving}
      />
    </div>
  );
}
