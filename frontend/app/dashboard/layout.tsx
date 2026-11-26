"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { DATA_MODE, finselorApi } from "@/lib/api";
import { useToast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/Modal";
import {
  BrandMark,
  DashboardIcon,
  DownloadIcon,
  LogOutIcon,
  PiggyBankIcon,
  RefreshIcon,
  SparklesIcon,
  WalletIcon,
} from "@/components/Icons";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Home", Icon: DashboardIcon },
  { href: "/dashboard/transactions", label: "Transactions", shortLabel: "Cashflow", Icon: WalletIcon },
  { href: "/dashboard/savings", label: "Savings Goals", shortLabel: "Savings", Icon: PiggyBankIcon },
  { href: "/dashboard/advisor", label: "AI Advisor", shortLabel: "Advisor", Icon: SparklesIcon },
  { href: "/dashboard/export", label: "Export Data", shortLabel: "Export", Icon: DownloadIcon },
] as const;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isAuthenticated, logout } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const normalizedPath = pathname.replace(/\/$/, "") || "/";

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="spinner" />
      </div>
    );
  }

  const handleSignOut = () => {
    logout();
    router.push("/login");
  };

  const handleResetDemo = () => {
    finselorApi.resetLocalDemo();
    setConfirmResetOpen(false);
    toast("Demo dataset restored to initial sample data");
    window.location.reload();
  };

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside
        className="hidden md:flex md:flex-col md:w-64 border-r fixed h-full z-30"
        style={{
          background: "var(--gradient-sidebar)",
          borderColor: "var(--color-border)",
        }}
      >
        <div className="p-5 border-b flex items-center justify-between" style={{ borderColor: "var(--color-border)" }}>
          <Link href="/dashboard" className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
              style={{ background: "var(--gradient-primary)" }}
            >
              <BrandMark size={18} />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight block leading-none" style={{ color: "var(--color-accent)" }}>
                Finselor
              </span>
              <span className="text-[11px]" style={{ color: "var(--color-text-muted)" }}>
                {DATA_MODE === "local" ? "Demo Mode" : "Live API"}
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-3.5 space-y-1">
          {NAV_ITEMS.map(({ href, label, Icon }) => {
            const isActive = normalizedPath === href;
            return (
              <Link
                key={href}
                href={href}
                className={`sidebar-link ${isActive ? "active" : ""}`}
              >
                <Icon size={19} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t space-y-2" style={{ borderColor: "var(--color-border)" }}>
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
              style={{ background: "var(--color-surface-200)", color: "var(--color-accent)" }}
            >
              {user?.full_name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold truncate">{user?.full_name}</div>
              <div className="text-xs truncate" style={{ color: "var(--color-text-muted)" }}>
                {user?.risk_profile} Profile
              </div>
            </div>
          </div>

          {DATA_MODE === "local" && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="w-full text-left sidebar-link cursor-pointer"
              style={{ color: "var(--color-text-secondary)" }}
            >
              <RefreshIcon size={16} />
              <span>Reset Demo Data</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full text-left sidebar-link cursor-pointer"
            style={{ color: "var(--color-text-muted)" }}
          >
            <LogOutIcon size={17} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header
        className="md:hidden fixed top-0 left-0 right-0 z-30 border-b px-4 py-2.5 flex items-center justify-between"
        style={{ background: "var(--color-bg-secondary)", borderColor: "var(--color-border)" }}
      >
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
            style={{ background: "var(--gradient-primary)" }}
          >
            <BrandMark size={16} />
          </div>
          <span className="text-base font-bold" style={{ color: "var(--color-accent)" }}>
            Finselor
          </span>
        </Link>
        <div className="flex items-center gap-1">
          {DATA_MODE === "local" && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="p-2 rounded-lg"
              style={{ color: "var(--color-text-secondary)" }}
              aria-label="Reset demo data"
            >
              <RefreshIcon size={18} />
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="p-2 rounded-lg"
            style={{ color: "var(--color-text-muted)" }}
            aria-label="Sign out"
          >
            <LogOutIcon size={18} />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t flex"
        style={{ background: "var(--color-bg-secondary)", borderColor: "var(--color-border)" }}
      >
        {NAV_ITEMS.map(({ href, shortLabel, Icon }) => {
          const isActive = normalizedPath === href;
          return (
            <Link
              key={href}
              href={href}
              className="flex-1 flex flex-col items-center py-2 text-[10px] font-medium transition-colors"
              style={{ color: isActive ? "var(--color-accent)" : "var(--color-text-muted)" }}
            >
              <Icon size={18} />
              <span className="mt-0.5">{shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 p-4 sm:p-6 lg:p-8 mt-14 md:mt-0 mb-16 md:mb-0 max-w-7xl w-full">
        {children}
      </main>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={handleResetDemo}
        title="Reset Demo Data"
        message="This will restore the sample transactions, savings goals, and AI recommendation history to their default state."
        confirmLabel="Reset Data"
        danger={false}
      />
    </div>
  );
}
