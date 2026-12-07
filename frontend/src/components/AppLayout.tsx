"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, UserSession } from "@/lib/api";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import {
  OverviewIcon,
  LeaderboardsIcon,
  PlayersIcon,
  TeamsIcon,
  TournamentsIcon,
  TimeIcon,
  IntegrityIcon,
  ImportsIcon,
  WarehouseIcon,
  ExportsIcon,
  SettingsIcon,
  HelpIcon,
  SearchIcon,
  ChevronDownIcon,
  BellIcon,
} from "./icons";

interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserSession | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ players: any[]; teams: any[] }>({
    players: [],
    teams: [],
  });
  const [searchLoading, setSearchLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const {
    selectedGameId,
    setSelectedGameId,
    dateRange,
    setDateRange,
    region,
    setRegion,
    availableGames,
  } = useGlobalScope();

  const [metadata, setMetadata] = useState<{ data_origin: string; refreshed_at: string }>({
    data_origin: "SYNTHETIC_DEMO",
    refreshed_at: new Date().toISOString(),
  });

  useEffect(() => {
    // Authenticate session
    apiFetch<{ data: UserSession; meta: any }>("/auth/me")
      .then((res) => {
        setUser(res.data);
        if (res.meta) {
          setMetadata({
            data_origin: res.meta.data_origin || "SYNTHETIC_DEMO",
            refreshed_at: res.meta.refreshed_at || new Date().toISOString(),
          });
        }
      })
      .catch(() => {
        if (pathname !== "/login") {
          router.push("/login");
        }
      });
  }, [pathname, router]);

  // Global Ctrl+K / Cmd+K search shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchModalOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Focus search input when modal opens
  useEffect(() => {
    if (searchModalOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [searchModalOpen]);

  // Debounced entity search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults({ players: [], teams: [] });
      return;
    }
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const [playersRes, teamsRes] = await Promise.all([
          apiFetch<{ data: any[] }>(`/players?search=${encodeURIComponent(searchQuery.trim())}`),
          apiFetch<{ data: any[] }>("/teams"),
        ]);
        const q = searchQuery.toLowerCase();
        const filteredTeams = (teamsRes.data || []).filter((t: any) =>
          t.team_name.toLowerCase().includes(q)
        );
        setSearchResults({
          players: playersRes.data || [],
          teams: filteredTeams.slice(0, 5),
        });
      } catch (err) {
        console.error("Search fetch error:", err);
      } finally {
        setSearchLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleLogout = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
    }
  };

  interface NavItem {
    label: string;
    href: string;
    icon: React.ComponentType<any>;
    badge?: string;
    minRole?: string;
  }

  interface NavCategory {
    category: string;
    items: NavItem[];
  }

  const navCategories: NavCategory[] = [
    {
      category: "ANALYTICS",
      items: [
        { label: "Overview", href: "/", icon: OverviewIcon },
        { label: "Leaderboards", href: "/leaderboards", icon: LeaderboardsIcon },
        { label: "Players", href: "/players", icon: PlayersIcon },
        { label: "Teams", href: "/teams", icon: TeamsIcon },
        { label: "Tournaments", href: "/tournaments", icon: TournamentsIcon },
        { label: "Time Analysis", href: "/time-analysis", icon: TimeIcon },
      ],
    },
    {
      category: "INVESTIGATION",
      items: [
        { label: "Integrity Alerts", href: "/integrity", icon: IntegrityIcon, badge: "337" },
      ],
    },
    {
      category: "DATA & SYSTEM",
      items: [
        { label: "Data Imports", href: "/imports", icon: ImportsIcon, minRole: "admin" },
        { label: "Warehouse & OLAP", href: "/warehouse", icon: WarehouseIcon, minRole: "analyst" },
        { label: "API & Exports", href: "/exports", icon: ExportsIcon, minRole: "analyst" },
      ],
    },
    {
      category: "MANAGEMENT",
      items: [
        { label: "Administration", href: "/admin", icon: SettingsIcon, minRole: "admin" },
        { label: "Settings", href: "/settings", icon: SettingsIcon },
        { label: "Help & About", href: "/help", icon: HelpIcon },
      ],
    },
  ];

  const formattedTime = new Date(metadata.refreshed_at).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return (
    <div className="flex h-screen overflow-hidden bg-canvas text-foreground antialiased selection:bg-teal selection:text-canvas">
      {/* Skip to Content Accessibility Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-teal focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-canvas focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Left Navigation Rail (Width: 238px matching reference screenshot) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[238px] border-r border-border bg-sidebar transition-transform duration-200 ease-standard md:static md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Sidebar Navigation"
      >
        <div className="flex h-full flex-col justify-between">
          <div>
            {/* Brand Logo & Version Pill */}
            <div className="flex h-[58px] items-center justify-between border-b border-border px-5">
              <Link href="/" className="flex items-center space-x-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-control bg-teal/10 border border-teal/30 text-xs font-black tracking-wider text-teal">
                  MI
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-extrabold tracking-wider text-foreground">
                    MATCH<span className="text-teal">/INTEL</span>
                  </span>
                  <span className="text-[9px] font-mono tracking-widest text-muted uppercase">
                    TACTICAL WORKSTATION
                  </span>
                </div>
              </Link>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="text-muted hover:text-foreground md:hidden"
                aria-label="Close menu"
              >
                ✕
              </button>
            </div>

            {/* Categorized Navigation List */}
            <div className="overflow-y-auto px-2.5 py-3 space-y-4 max-h-[calc(100vh-180px)]">
              {navCategories.map((group) => {
                const allowedItems = group.items.filter((it) => {
                  if (!it.minRole) return true;
                  if (it.minRole === "admin") return user?.role === "admin";
                  if (it.minRole === "reviewer") return ["admin", "reviewer"].includes(user?.role || "");
                  if (it.minRole === "analyst") return ["admin", "reviewer", "analyst"].includes(user?.role || "");
                  return true;
                });

                if (allowedItems.length === 0) return null;

                return (
                  <div key={group.category} className="space-y-1">
                    <span className="px-2.5 text-[10px] font-bold tracking-widest text-muted uppercase">
                      {group.category}
                    </span>
                    <nav className="space-y-0.5">
                      {allowedItems.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                          pathname === item.href ||
                          (item.href !== "/" && pathname.startsWith(item.href)) ||
                          (item.href === "/integrity" && pathname.startsWith("/alerts")) ||
                          (item.href === "/imports" && pathname.startsWith("/admin/imports")) ||
                          (item.href === "/admin" && pathname.startsWith("/admin/settings"));

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`group relative flex items-center justify-between rounded-control px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              isActive
                                ? "bg-teal/10 text-teal font-semibold shadow-sm"
                                : "text-text-secondary hover:bg-hover hover:text-foreground"
                            }`}
                            aria-current={isActive ? "page" : undefined}
                          >
                            <div className="flex items-center space-x-2.5">
                              {isActive && (
                                <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-teal" />
                              )}
                              <Icon
                                size={15}
                                className={isActive ? "text-teal" : "text-muted group-hover:text-text-secondary"}
                              />
                              <span>{item.label}</span>
                            </div>
                            {item.badge && (
                              <span className="rounded-full bg-teal/15 px-1.5 py-0.2 text-[10px] font-mono font-bold text-teal">
                                {item.badge}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </nav>
                  </div>
                );
              })}
            </div>
          </div>

          {/* User Session Footer & Provenance Tag */}
          <div className="border-t border-border bg-sidebar p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 overflow-hidden">
                <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-control bg-elevated text-xs font-bold text-teal">
                  {user?.username?.slice(0, 2).toUpperCase() || "OP"}
                </div>
                <div className="truncate text-left">
                  <div className="text-xs font-semibold text-foreground truncate">
                    {user?.username || "Guest"}
                  </div>
                  <span className="inline-block rounded bg-teal/15 px-1 py-0.1 text-[9px] font-bold uppercase tracking-wider text-teal">
                    {user?.role || "viewer"}
                  </span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="rounded-control p-1 text-xs text-muted hover:bg-hover hover:text-negative transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </button>
            </div>

            {/* Provenance and Synced Timestamp */}
            <div className="rounded-control bg-surface/50 border border-border/40 px-2 py-1.5 text-[10px] font-mono text-muted flex items-center justify-between">
              <span>{metadata.data_origin}</span>
              <span className="text-[9px] text-muted/70">{formattedTime}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main App Container */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Command Bar (Height: 58px matching reference screenshot) */}
        <header className="flex h-[58px] flex-shrink-0 items-center justify-between border-b border-border bg-canvas px-4 md:px-6">
          {/* Mobile menu toggle & Global Scopes */}
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="text-muted hover:text-foreground md:hidden"
              aria-label="Open navigation menu"
            >
              ☰
            </button>

            {/* Scoped Game Selector */}
            <div className="hidden sm:flex items-center space-x-1.5 rounded-control border border-border bg-surface px-2.5 py-1 text-xs text-foreground">
              <span className="text-[10px] font-bold text-muted uppercase">Game:</span>
              <select
                value={selectedGameId || ""}
                onChange={(e) => setSelectedGameId(e.target.value ? Number(e.target.value) : null)}
                className="bg-transparent text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
                aria-label="Select Game Scope"
              >
                <option value="" className="bg-surface text-foreground">All Games</option>
                {availableGames.map((g) => (
                  <option key={g.game_key} value={g.game_key} className="bg-surface text-foreground">
                    {g.game_name}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Range Selector */}
            <div className="hidden md:flex items-center space-x-1 rounded-control border border-border bg-surface p-0.5 text-[11px] font-semibold">
              {["7D", "30D", "90D", "1Y", "ALL"].map((rng) => (
                <button
                  key={rng}
                  onClick={() => setDateRange(rng)}
                  className={`rounded-control px-2 py-0.5 transition-colors ${
                    dateRange === rng ? "bg-teal/20 text-teal font-bold" : "text-muted hover:text-foreground"
                  }`}
                >
                  {rng}
                </button>
              ))}
            </div>

            {/* Region Selector */}
            <div className="hidden lg:flex items-center space-x-1.5 rounded-control border border-border bg-surface px-2 py-1 text-xs">
              <span className="text-[10px] font-bold text-muted uppercase">Region:</span>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="bg-transparent text-xs font-semibold text-foreground focus:outline-none cursor-pointer"
                aria-label="Select Region Scope"
              >
                <option value="Global" className="bg-surface text-foreground">Global</option>
                <option value="North America" className="bg-surface text-foreground">North America</option>
                <option value="Europe" className="bg-surface text-foreground">Europe</option>
                <option value="Asia Pacific" className="bg-surface text-foreground">Asia Pacific</option>
              </select>
            </div>
          </div>

          {/* Quick Search & User Actions */}
          <div className="flex items-center space-x-3">
            {/* Quick Search Button (Ctrl+K) */}
            <button
              onClick={() => setSearchModalOpen(true)}
              className="flex items-center space-x-2 rounded-control border border-border bg-surface px-3 py-1.5 text-xs text-muted hover:border-border-strong hover:text-foreground transition-colors"
              aria-label="Quick search players and teams"
            >
              <SearchIcon size={14} />
              <span className="hidden sm:inline">Search players, teams...</span>
              <kbd className="hidden rounded bg-elevated px-1.5 py-0.2 text-[10px] font-mono text-muted sm:inline-block">
                ⌘K
              </kbd>
            </button>

            {/* Notifications */}
            <Link
              href="/integrity"
              className="relative rounded-control p-1.5 text-muted hover:bg-hover hover:text-foreground transition-colors"
              title="Integrity Anomaly Notifications"
              aria-label="Notifications"
            >
              <BellIcon size={16} />
              <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-teal" />
            </Link>

            {/* Help / Docs Link */}
            <Link
              href="/help"
              className="rounded-control p-1.5 text-muted hover:bg-hover hover:text-foreground transition-colors"
              title="Help & Glossary"
              aria-label="Help & Documentation"
            >
              <HelpIcon size={16} />
            </Link>
          </div>
        </header>

        {/* Main Content Area */}
        <main id="main-content" className="flex-1 overflow-y-auto px-4 py-5 md:px-6 md:py-6">
          <div className="mx-auto max-w-[1600px]">{children}</div>
        </main>
      </div>

      {/* Global Search Dialog Modal (Cmd/Ctrl+K) */}
      {searchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-canvas/80 backdrop-blur-sm p-4">
          <div
            className="w-full max-w-lg rounded-panel border border-border bg-surface p-4 shadow-2xl animate-in fade-in zoom-in-95 duration-100"
            role="dialog"
            aria-modal="true"
            aria-label="Entity Search"
          >
            <div className="flex items-center space-x-3 border-b border-border pb-3">
              <SearchIcon size={16} className="text-teal" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Type player handle or team name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent text-sm text-foreground placeholder-muted focus:outline-none"
              />
              <button
                onClick={() => setSearchModalOpen(false)}
                className="rounded-control px-2 py-0.5 text-xs text-muted hover:text-foreground"
              >
                ESC
              </button>
            </div>

            {/* Search Results */}
            <div className="mt-3 max-h-72 overflow-y-auto space-y-3">
              {searchLoading && (
                <div className="py-6 text-center text-xs text-muted">Searching tactical catalog...</div>
              )}

              {!searchLoading && searchQuery && searchResults.players.length === 0 && searchResults.teams.length === 0 && (
                <div className="py-6 text-center text-xs text-muted">No entities match &quot;{searchQuery}&quot;.</div>
              )}

              {!searchLoading && searchResults.players.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-muted uppercase tracking-wider mb-1 px-2">
                    Players
                  </div>
                  <div className="space-y-0.5">
                    {searchResults.players.map((p) => (
                      <Link
                        key={p.player_key}
                        href={`/players/${p.player_key}`}
                        onClick={() => setSearchModalOpen(false)}
                        className="flex items-center justify-between rounded-control px-2.5 py-1.5 text-xs hover:bg-hover hover:text-teal transition-colors"
                      >
                        <div className="flex items-center space-x-2">
                          <span className="font-semibold text-foreground">{p.gamer_tag}</span>
                          <span className="text-[11px] text-muted">({p.role || "Player"})</span>
                        </div>
                        <span className="font-mono text-[10px] text-muted">#{p.player_key}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {!searchLoading && searchResults.teams.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-muted uppercase tracking-wider mb-1 px-2">
                    Teams
                  </div>
                  <div className="space-y-0.5">
                    {searchResults.teams.map((t) => (
                      <Link
                        key={t.team_key}
                        href="/teams"
                        onClick={() => setSearchModalOpen(false)}
                        className="flex items-center justify-between rounded-control px-2.5 py-1.5 text-xs hover:bg-hover hover:text-teal transition-colors"
                      >
                        <span className="font-semibold text-foreground">{t.team_name}</span>
                        <span className="text-[11px] text-muted">{t.region || "Global"}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
