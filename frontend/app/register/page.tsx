"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/utils";
import { BrandMark, EyeIcon, EyeOffIcon } from "@/components/Icons";

const RISK_OPTIONS = [
  {
    value: "Conservative",
    label: "Conservative",
    desc: "Low risk, capital preservation",
    color: "#3F6E41",
  },
  {
    value: "Moderate",
    label: "Moderate",
    desc: "Balanced risk & steady growth",
    color: "#527B8E",
  },
  {
    value: "Aggressive",
    label: "Aggressive",
    desc: "High growth, higher volatility",
    color: "#B94A48",
  },
] as const;

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [riskProfile, setRiskProfile] = useState("Moderate");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await register(fullName, email, password, riskProfile);
      router.push("/dashboard");
    } catch (err: unknown) {
      setError(getErrorMessage(err, "Registration failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-between px-4 py-8"
      style={{
        background:
          "radial-gradient(circle at top left, rgba(79, 125, 78, 0.1), transparent 45%), linear-gradient(135deg, #F8F7F3 0%, #F2EFE6 100%)",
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
              Create your account
            </p>
          </div>

          <div className="glass-card p-7 sm:p-8">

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
                  htmlFor="register-name"
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Full Name
                </label>
                <input
                  id="register-name"
                  type="text"
                  className="input-field"
                  placeholder="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  minLength={2}
                />
              </div>

              <div>
                <label
                  htmlFor="register-email"
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Email
                </label>
                <input
                  id="register-email"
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
                  htmlFor="register-password"
                  className="block text-sm font-medium mb-1.5"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="register-password"
                    type={showPassword ? "text" : "password"}
                    className="input-field pr-10"
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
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

              <div>
                <label
                  className="block text-sm font-medium mb-2"
                  style={{ color: "var(--color-text-secondary)" }}
                >
                  Investment Risk Profile
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {RISK_OPTIONS.map((opt) => {
                    const selected = riskProfile === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setRiskProfile(opt.value)}
                        className="p-3 rounded-xl text-left transition-all duration-200 cursor-pointer"
                        style={{
                          background: selected ? `${opt.color}14` : "var(--color-surface-100)",
                          border: `2px solid ${selected ? opt.color : "var(--color-border)"}`,
                        }}
                      >
                        <div
                          className="text-xs font-semibold"
                          style={{ color: selected ? opt.color : "var(--color-text-primary)" }}
                        >
                          {opt.label}
                        </div>
                        <div className="text-[10px] mt-0.5 leading-snug" style={{ color: "var(--color-text-muted)" }}>
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                id="register-submit"
                type="submit"
                className="btn-primary w-full flex items-center justify-center gap-2 py-2.5"
                disabled={loading}
              >
                {loading && <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />}
                {loading ? "Creating account..." : "Create Account"}
              </button>
            </form>

            <div
              className="mt-5 pt-4 border-t text-center text-sm"
              style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)" }}
            >
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold hover:underline"
                style={{ color: "var(--color-accent)" }}
              >
                Sign in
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
