"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { buttonClass } from "@/components/ui/controls";

const DEMO_ACCOUNTS = [
  { role: "Admin", username: "admin_demo" },
  { role: "Reviewer", username: "reviewer_demo" },
  { role: "Analyst", username: "analyst_demo" },
  { role: "Viewer", username: "viewer_demo" },
];

const field =
  "mt-1.5 block h-10 w-full rounded-control border border-line bg-raised px-3 text-[14px] text-fg placeholder:text-fg-3 transition-[border-color] duration-fast ease-standard hover:border-line-strong";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: username.trim(), password }),
      });
      router.push("/");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Check your username and password, then try again");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex h-topbar items-center px-6">
        <span className="text-[15px] font-semibold text-fg">
          MATCH<span className="text-signal">/</span>INTEL
        </span>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-24">
        <div className="route-enter w-full max-w-[360px]">
          <div>
            <h1 className="text-title font-medium text-fg">Sign in</h1>
            <p className="mt-1 text-[14px] text-fg-2">Player rankings, form, team comparisons and integrity alerts for esports matches</p>
          </div>

          <form className="mt-8 space-y-4" onSubmit={handleLogin}>
            <label className="block">
              <span className="text-[13px] text-fg-2">Username</span>
              <input
                type="text"
                required
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={field}
              />
            </label>
            <label className="block">
              <span className="text-[13px] text-fg-2">Password</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={error ? "login-error" : undefined}
                className={field}
              />
            </label>

            {error && (
              <p id="login-error" role="alert" className="text-[13px] text-neg">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className={buttonClass("primary", "md", "!h-10 w-full !text-[14px]")}>
              {loading ? "Signing in" : "Sign in"}
            </button>
          </form>

          {/* Local demo only: these passwords are public, so never enable this on a live site */}
          {process.env.NEXT_PUBLIC_SHOW_DEMO_LOGINS === "true" && (
            <div className="mt-8 border-t border-line pt-6">
              <p className="text-[13px] text-fg-3">Demo accounts</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((a) => (
                  <button
                    key={a.username}
                    type="button"
                    onClick={() => {
                      setUsername(a.username);
                      setPassword("DemoSecurePass2026!");
                    }}
                    className="rounded-control border border-line bg-raised px-3 py-2 text-left transition-colors duration-fast ease-standard hover:border-line-strong hover:bg-hover"
                  >
                    <span className="block text-[13px] text-fg">{a.role}</span>
                    <span className="block text-[12px] text-fg-3">{a.username}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
