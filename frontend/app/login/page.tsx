"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/utils";
import { BrandMark, EyeIcon, EyeOffIcon } from "@/components/Icons";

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
      className="min-h-screen flex flex-col justify-between px-4 py-8"
      style={{
        background:
          "radial-gradient(circle at top right, rgba(79, 125, 78, 0.1), transparent 45%), linear-gradient(135deg, #F8F7F3 0%, #F2EFE6 100%)",
      }}
    >
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md animate-fade-in">
          <div className="text-center mb-6">
            <div
              className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-3 text-white"
              style={{
                background: "var(--gradient-primary)",
                boxShadow: "var(--shadow-glow-blue)",
              }}
            >
              <BrandMark size={24} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--color-accent)" }}>
              Finselor
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--color-text-secondary)" }}>
              Personal Finance Manager
            </p>
          </div>

          <div className="glass-card p-7 sm:p-8">
            <h2 className="text-lg font-semibold mb-5">Sign in</h2>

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
              {demoLoading ? "Signing in..." : "Try Demo Account"}
            </button>

            <p className="mt-3 text-[11px] text-center" style={{ color: "var(--color-text-muted)" }}>
              Demo: <span className="font-medium">demo@finselor.com</span> /{" "}
              <span className="font-medium">demo1234</span>
            </p>

            <div
              className="mt-5 pt-4 border-t text-center text-sm"
              style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}
            >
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

      <footer className="pt-6 text-center text-xs" style={{ color: "var(--color-text-muted)" }}>
        &copy; {new Date().getFullYear()} yupx20. All rights reserved.
      </footer>
    </div>
  );
}
