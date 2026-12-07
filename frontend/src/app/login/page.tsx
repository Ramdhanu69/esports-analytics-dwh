"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";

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
    } catch (err: any) {
      setError(err.message || "Invalid credentials. Please verify your username and password.");
    } finally {
      setLoading(false);
    }
  };

  const fillCredentials = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 rounded-lg border border-hairline bg-surface p-8 shadow-xl">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-wider text-teal-accent">MATCH/INTEL</h1>
          <p className="mt-2 text-sm text-muted">Tactical Intelligence for Esports — Single-Organization Release</p>
        </div>

        {error && (
          <div className="rounded-md border border-coral-alert/30 bg-coral-alert/10 p-3 text-sm text-coral-alert">
            {error}
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleLogin}>
          <div className="space-y-4 rounded-md">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 block w-full rounded border border-hairline bg-background px-3 py-2 text-sm text-foreground focus:border-teal-accent focus:outline-none"
                placeholder="Enter username"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full rounded border border-hairline bg-background px-3 py-2 text-sm text-foreground focus:border-teal-accent focus:outline-none"
                placeholder="••••••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full justify-center rounded bg-teal-accent px-4 py-2.5 text-sm font-semibold text-background transition-colors hover:bg-teal-hover focus:outline-none disabled:opacity-50"
          >
            {loading ? "Authenticating..." : "Access Tactical Workstation"}
          </button>
        </form>

        {/* Local demo only: these passwords are public, so never enable this on a live site */}
        {process.env.NEXT_PUBLIC_SHOW_DEMO_LOGINS === "true" && (
        <div className="border-t border-hairline pt-6">
          <p className="text-xs font-medium text-muted mb-2">Test Environment Quick-Fill:</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              onClick={() => fillCredentials("admin_demo", "DemoSecurePass2026!")}
              className="rounded border border-hairline bg-background px-2 py-1.5 text-left text-muted hover:border-teal-accent hover:text-foreground transition-colors"
            >
              <span className="font-semibold text-teal-accent block">Administrator</span>
              admin_demo
            </button>
            <button
              onClick={() => fillCredentials("reviewer_demo", "DemoSecurePass2026!")}
              className="rounded border border-hairline bg-background px-2 py-1.5 text-left text-muted hover:border-teal-accent hover:text-foreground transition-colors"
            >
              <span className="font-semibold text-amber-warning block">Reviewer</span>
              reviewer_demo
            </button>
            <button
              onClick={() => fillCredentials("analyst_demo", "DemoSecurePass2026!")}
              className="rounded border border-hairline bg-background px-2 py-1.5 text-left text-muted hover:border-teal-accent hover:text-foreground transition-colors"
            >
              <span className="font-semibold text-foreground block">Analyst</span>
              analyst_demo
            </button>
            <button
              onClick={() => fillCredentials("viewer_demo", "DemoSecurePass2026!")}
              className="rounded border border-hairline bg-background px-2 py-1.5 text-left text-muted hover:border-teal-accent hover:text-foreground transition-colors"
            >
              <span className="font-semibold text-muted block">Viewer</span>
              viewer_demo
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
