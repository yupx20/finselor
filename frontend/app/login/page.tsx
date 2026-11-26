"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { DATA_MODE } from "@/lib/api";
import { getErrorMessage } from "@/lib/utils";
import {
  BrandMark,
  EyeIcon,
  EyeOffIcon,
  ShieldIcon,
  SparklesIcon,
} from "@/components/Icons";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const { login, loginAsDemo } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Invalid email or password"));
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError("");
    setDemoLoading(true);
    try {
      await loginAsDemo();
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Could not sign into demo account"));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-10"
      style={{
        background:
          "radial-gradient(circle at top right, rgba(79, 125, 78, 0.12), transparent 45%), linear-gradient(135deg, #F8F7F3 0%, #F2EFE6 100%)",
      }}
    >
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-8 items-center animate-fade-in">
        {/* Left editorial intro */}
        <div className="md:col-span-6 space-y-6 text-center md:text-left">
          <div className="inline-flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white"
              style={{
                background: "var(--gradient-primary)",
                boxShadow: "var(--shadow-glow-blue)",
              }}
            >
              <BrandMark size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--color-accent)" }}>
                Finselor
              </h1>
              <p className="text-xs font-medium" style={{ color: "var(--color-text-muted)" }}>
                Smart Personal Finance Manager
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Clarity over every rupiah you earn and save.
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: "var(--color-text-secondary)" }}>
              Track monthly cash flow, monitor savings targets, and receive tailored asset allocation guidance built on your real surplus.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="glass-card p-3.5">
              <div className="text-xs font-semibold mb-1 flex items-center gap-1.5" style={{ color: "var(--color-accent)" }}>
                <SparklesIcon size={14} /> AI Portfolio Advisor
              </div>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                Risk-matched allocation with anonymized prompts
              </p>
            </div>
            <div className="glass-card p-3.5">
              <div className="text-xs font-semibold mb-1 flex items-center gap-1.5" style={{ color: "var(--color-accent)" }}>
                <ShieldIcon size={14} /> {DATA_MODE === "local" ? "Instant Demo Ready" : "API Connected"}
              </div>
              <p className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                {DATA_MODE === "local"
                  ? "Runs offline in your browser with sample data"
                  : "Synced with FastAPI & PostgreSQL"}
              </p>
            </div>
          </div>
        </div>

        {/* Right Login Card */}
        <div className="md:col-span-6">
          <div className="glass-card p-7 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-semibold">Welcome back</h2>
                <p className="text-xs mt-0.5" style={{ color: "var(--color-text-muted)" }}>
                  Sign in to access your financial workspace
                </p>
              </div>
              <span
                className="badge"
                style={{
                  background: "var(--color-ai-bg)",
                  color: "var(--color-accent)",
                  border: "1px solid var(--color-ai-border)",
                }}
              >
                {DATA_MODE === "local" ? "Demo Mode" : "Live API"}
              </span>
            </div>

            {error && (
              <div
                className="mb-4 p-3 rounded-xl text-sm"
                style={{
                  background: "var(--color-expense-bg)",
                  color: "var(--color-expense)",
                  border: "1px solid var(--color-expense-border)",
                }}
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  className="input-field"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    className="input-field pr-10"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: "var(--color-text-muted)" }}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                  </button>
                </div>
              </div>

              <button
                id="login-submit"
                type="submit"
                className="btn-primary w-full flex items-center justify-center gap-2 py-2.5"
                disabled={loading || demoLoading}
              >
                {loading && <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />}
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1" style={{ background: "var(--color-border)" }} />
              <span className="text-xs" style={{ color: "var(--color-text-muted)" }}>
                or
              </span>
              <div className="h-px flex-1" style={{ background: "var(--color-border)" }} />
            </div>

            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading || demoLoading}
              className="btn-secondary w-full flex items-center justify-center gap-2 py-2.5"
            >
              {demoLoading && <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />}
              <SparklesIcon size={16} style={{ color: "var(--color-accent)" }} />
              {demoLoading ? "Opening Demo..." : "Try Demo Account"}
            </button>

            <p className="mt-3 text-[11px] text-center" style={{ color: "var(--color-text-muted)" }}>
              Credentials: <span className="font-medium">demo@finselor.com</span> /{" "}
              <span className="font-medium">demo1234</span>
            </p>

            <div className="mt-5 pt-4 border-t text-center text-sm" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}>
              Don&apos;t have an account?{" "}
              <Link
                href="/register"
                className="font-semibold hover:underline"
                style={{ color: "var(--color-accent)" }}
              >
                Create one
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
