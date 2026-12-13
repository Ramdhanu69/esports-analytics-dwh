"use client";

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, UserSession } from "@/lib/api";
import { useGlobalScope } from "@/context/GlobalScopeContext";
import { applyPreferences, PREFERENCES_EVENT } from "@/lib/preferences";
import { fmtDateTime, fmtInt } from "@/lib/format";
import { Keycap, Select } from "@/components/ui/controls";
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
  SlidersIcon,
  SettingsIcon,
  HelpIcon,
  SearchIcon,
  BellIcon,
  MenuIcon,
  XIcon,
  LogOutIcon,
} from "./icons";

/** Fired by any page that changes alert status, so the sidebar count refreshes at once */
export const ALERTS_CHANGED_EVENT = "alerts:changed";

const ALERT_POLL_MS = 60_000;
const NAV_ID = "main-nav";

const ROLE_RANK: Record<string, number> = { viewer: 0, analyst: 1, reviewer: 2, admin: 3 };

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  minRole?: "analyst" | "reviewer" | "admin";
  showAlertCount?: boolean;
  /** Other paths that belong to this item */
  alsoMatches?: string[];
}

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Analytics",
    items: [
      { label: "Overview", href: "/", icon: OverviewIcon, alsoMatches: ["/overview"] },
      { label: "Leaderboards", href: "/leaderboards", icon: LeaderboardsIcon },
      { label: "Players", href: "/players", icon: PlayersIcon },
      { label: "Teams", href: "/teams", icon: TeamsIcon },
      { label: "Tournaments", href: "/tournaments", icon: TournamentsIcon },
      { label: "Time analysis", href: "/time-analysis", icon: TimeIcon },
    ],
  },
  {
    group: "Investigation",
    items: [
      { label: "Integrity alerts", href: "/integrity", icon: IntegrityIcon, showAlertCount: true, alsoMatches: ["/alerts"] },
    ],
  },
  {
    group: "Data",
    items: [
      { label: "Data imports", href: "/imports", icon: ImportsIcon, minRole: "admin", alsoMatches: ["/admin/imports"] },
      { label: "Warehouse", href: "/warehouse", icon: WarehouseIcon, minRole: "analyst" },
      { label: "API & exports", href: "/exports", icon: ExportsIcon, minRole: "analyst" },
    ],
  },
  {
    group: "Account",
    items: [
      { label: "Administration", href: "/admin", icon: SlidersIcon, minRole: "admin" },
      { label: "Settings", href: "/settings", icon: SettingsIcon },
      { label: "Help", href: "/help", icon: HelpIcon },
    ],
  },
];

function isActive(item: NavItem, pathname: string): boolean {
  if (item.alsoMatches?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  if (item.href === "/") return pathname === "/";
  if (item.href === "/admin" && pathname.startsWith("/admin/imports")) return false;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function canSee(item: NavItem, role: string | undefined): boolean {
  if (!item.minRole) return true;
  return (ROLE_RANK[role ?? ""] ?? -1) >= ROLE_RANK[item.minRole];
}
function originLabel(origin: string): string {
  if (!origin) return "";
  if (origin === "SYNTHETIC_DEMO") return "Synthetic demo data";
  const words = origin.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function roleLabel(role: string | undefined): string {
  if (!role) return "";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

const SessionContext = createContext<UserSession | null>(null);

/** The signed-in user, loaded once by the shell. Null until it arrives. */
export function useSession(): UserSession | null {
  return useContext(SessionContext);
}

/** Role check matching the sidebar: viewer < analyst < reviewer < admin */
export function hasRole(user: UserSession | null, minRole: "analyst" | "reviewer" | "admin"): boolean {
  return (ROLE_RANK[user?.role ?? ""] ?? -1) >= ROLE_RANK[minRole];
}

/**
 * The app shell: sidebar, top bar and search. Rendered once from the root layout and kept
 * while pages change. /login renders without the shell.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/login") return <>{children}</>;
  return <Shell pathname={pathname}>{children}</Shell>;
}

interface SearchResults {
  players: { player_key: number; handle: string; primary_role?: string }[];
  teams: { team_key: number; team_name: string; region?: string }[];
}

function Shell({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const router = useRouter();

  const [user, setUser] = useState<UserSession | null>(null);
  const [meta, setMeta] = useState<{ data_origin: string; refreshed_at: string }>({ data_origin: "", refreshed_at: "" });
  const [openAlerts, setOpenAlerts] = useState<number | null>(null);

  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [modKey, setModKey] = useState("Ctrl");
  const navButtonRef = useRef<HTMLButtonElement>(null);
  const navWasOpen = useRef(false);

  // Closing the mobile nav while focus is inside it returns focus to the button that opened it
  useEffect(() => {
    if (navWasOpen.current && !navOpen && document.getElementById(NAV_ID)?.contains(document.activeElement)) {
      navButtonRef.current?.focus();
    }
    navWasOpen.current = navOpen;
  }, [navOpen]);

  // Session: once per shell mount; the shell stays mounted while pages change
  useEffect(() => {
    apiFetch<{ data: UserSession; meta?: { data_origin?: string; refreshed_at?: string } }>("/auth/me")
      .then((res) => {
        setUser(res.data);
        setMeta({ data_origin: res.meta?.data_origin ?? "", refreshed_at: res.meta?.refreshed_at ?? "" });
      })
      .catch(() => router.push("/login"));
  }, [router]);

  // Alert count: on sign-in, every minute, and whenever a page reports a change
  const loadAlertCount = useCallback(() => {
    apiFetch<{ data: { total: number } }>("/alerts?status=PENDING&page_size=1")
      .then((res) => setOpenAlerts(res.data.total))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    loadAlertCount();
    const timer = setInterval(loadAlertCount, ALERT_POLL_MS);
    window.addEventListener(ALERTS_CHANGED_EVENT, loadAlertCount);
    return () => {
      clearInterval(timer);
      window.removeEventListener(ALERTS_CHANGED_EVENT, loadAlertCount);
    };
  }, [user, loadAlertCount]);

  // Display preferences from Settings
  useEffect(() => {
    applyPreferences();
    window.addEventListener(PREFERENCES_EVENT, applyPreferences);
    window.addEventListener("storage", applyPreferences);
    return () => {
      window.removeEventListener(PREFERENCES_EVENT, applyPreferences);
      window.removeEventListener("storage", applyPreferences);
    };
  }, []);

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) setModKey("⌘");
  }, []);

  // Keyboard: Ctrl/⌘ K opens search, Escape closes whatever is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setNavOpen(false);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // A new page closes the mobile nav and the user menu
  useEffect(() => {
    setNavOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const signOut = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      router.push("/login");
    }
  };

  return (
    <SessionContext.Provider value={user}>
    <div className="min-h-screen bg-canvas text-fg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-control focus:bg-accent focus:px-4 focus:py-2 focus:text-[13px] focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {navOpen && (
        <div
          className="fixed inset-0 z-40 animate-fade-in bg-canvas/70 md:hidden"
          onClick={() => setNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar
        pathname={pathname}
        role={user?.role}
        openAlerts={openAlerts}
        meta={meta}
        open={navOpen}
        onClose={() => setNavOpen(false)}
      />

      <div className="md:pl-rail">
        <header className="sticky top-0 z-30 flex h-topbar items-center gap-3 border-b border-line bg-canvas px-4 md:px-6">
          <button
            ref={navButtonRef}
            type="button"
            onClick={() => setNavOpen(true)}
            className="-ml-1 inline-flex h-8 w-8 items-center justify-center rounded-control text-fg-2 transition-colors duration-fast ease-standard hover:bg-raised hover:text-fg md:hidden"
            aria-label="Open navigation"
            aria-expanded={navOpen}
            aria-controls={NAV_ID}
          >
            <MenuIcon />
          </button>

          <GameSelect className="hidden w-44 sm:flex" />

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-control border border-line bg-raised px-3 text-[13px] text-fg-3 transition-[border-color,color] duration-fast ease-standard hover:border-line-strong hover:text-fg-2 sm:max-w-xs"
          >
            <SearchIcon size={14} />
            <span className="flex-1 truncate text-left">Search players and teams</span>
            <span className="hidden sm:inline-flex">
              <Keycap>{modKey} K</Keycap>
            </span>
          </button>

          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/integrity"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-control text-fg-2 transition-colors duration-fast ease-standard hover:bg-raised hover:text-fg"
              aria-label={openAlerts ? `Integrity alerts, ${openAlerts} waiting for review` : "Integrity alerts"}
            >
              <BellIcon />
              {!!openAlerts && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-warn" aria-hidden="true" />}
            </Link>
            <Link
              href="/help"
              className="inline-flex h-8 w-8 items-center justify-center rounded-control text-fg-2 transition-colors duration-fast ease-standard hover:bg-raised hover:text-fg"
              aria-label="Help"
            >
              <HelpIcon />
            </Link>
            <UserMenu user={user} open={menuOpen} setOpen={setMenuOpen} onSignOut={signOut} />
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1600px] px-4 py-6 md:px-6">
          <div key={pathname}>{children}</div>
        </main>
      </div>

      {searchOpen && <SearchDialog onClose={() => setSearchOpen(false)} />}
    </div>
    </SessionContext.Provider>
  );
}

function Sidebar({
  pathname,
  role,
  openAlerts,
  meta,
  open,
  onClose,
}: {
  pathname: string;
  role: string | undefined;
  openAlerts: number | null;
  meta: { data_origin: string; refreshed_at: string };
  open: boolean;
  onClose: () => void;
}) {
  const linkRefs = useRef(new Map<string, HTMLAnchorElement>());
  const closeRef = useRef<HTMLButtonElement>(null);
  const [marker, setMarker] = useState<{ top: number; height: number } | null>(null);
  const [markerMoves, setMarkerMoves] = useState(false);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((item) => canSee(item, role)) })).filter(
    (g) => g.items.length > 0,
  );
  const activeHref = groups.flatMap((g) => g.items).find((item) => isActive(item, pathname))?.href;

  // One cobalt marker that slides to the active item
  useLayoutEffect(() => {
    const el = activeHref ? linkRefs.current.get(activeHref) : undefined;
    if (!el) {
      setMarker(null);
      return;
    }
    setMarker({ top: el.offsetTop, height: el.offsetHeight });
  }, [activeHref, role]);

  useEffect(() => {
    if (marker && !markerMoves) {
      const id = requestAnimationFrame(() => setMarkerMoves(true));
      return () => cancelAnimationFrame(id);
    }
  }, [marker, markerMoves]);

  return (
    <aside
      id={NAV_ID}
      // Visibility waits for the slide only when closing, so the drawer can take focus as soon as it opens
      className={`fixed inset-y-0 left-0 z-50 flex w-rail flex-col border-r border-line bg-canvas duration-base ease-standard md:visible md:translate-x-0 ${
        open ? "visible translate-x-0 transition-transform" : "invisible -translate-x-full transition-[transform,visibility]"
      }`}
      aria-label="Main"
    >
      <div className="flex h-topbar shrink-0 items-center justify-between px-5">
        <Link href="/" className="text-[15px] font-semibold text-fg" aria-label="MATCH/INTEL, go to overview">
          MATCH<span className="text-signal">/</span>INTEL
        </Link>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-control text-fg-2 hover:bg-raised hover:text-fg md:hidden"
          aria-label="Close navigation"
        >
          <XIcon />
        </button>
      </div>

      {/* The top bar has no room for the game filter on phones, so it moves here */}
      <GameSelect showLabel className="px-5 pb-3 sm:hidden" />

      <nav className="relative flex-1 overflow-y-auto px-3 pb-4 pt-2">
        {marker && (
          <span
            aria-hidden="true"
            className={`absolute left-3 top-0 w-0.5 rounded-full bg-accent-bright ${
              markerMoves ? "transition-[transform,height] duration-base ease-standard" : ""
            }`}
            style={{ height: marker.height - 12, transform: `translateY(${marker.top + 6}px)` }}
          />
        )}
        {groups.map((group, gi) => (
          <div key={group.group} className={gi === 0 ? "" : "mt-6"}>
            <p className="mb-2 px-3 text-[12px] text-fg-3">{group.group}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.href === activeHref;
                return (
                  <li key={item.href} className={item.minRole ? "animate-fade-in" : undefined}>
                    <Link
                      ref={(el) => {
                        if (el) linkRefs.current.set(item.href, el);
                        else linkRefs.current.delete(item.href);
                      }}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex h-8 items-center gap-2.5 rounded-control px-3 text-[14px] transition-colors duration-fast ease-standard ${
                        active ? "bg-raised text-fg" : "text-fg-2 hover:bg-raised/60 hover:text-fg"
                      }`}
                    >
                      <Icon size={16} className={active ? "text-fg" : "text-fg-3"} />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.showAlertCount && !!openAlerts && (
                        <span className="font-num text-[12px] font-medium text-fg-2">
                          {fmtInt(openAlerts)}
                          <span className="sr-only"> waiting for review</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {meta.data_origin && (
        <div className="shrink-0 border-t border-line px-5 py-3 text-[12px]">
          <p className="text-fg-2">{originLabel(meta.data_origin)}</p>
          {meta.refreshed_at && <p className="mt-0.5 text-fg-3">Refreshed {fmtDateTime(meta.refreshed_at)}</p>}
        </div>
      )}
    </aside>
  );
}

/** The global game filter: in the top bar on wider screens, in the nav drawer on phones */
function GameSelect({ className, showLabel = false }: { className: string; showLabel?: boolean }) {
  const { selectedGameId, setSelectedGameId, availableGames } = useGlobalScope();
  return (
    <Select
      label="Game"
      showLabel={showLabel}
      value={selectedGameId ?? ""}
      onChange={(e) => setSelectedGameId(e.target.value ? Number(e.target.value) : null)}
      className={className}
    >
      <option value="">All games</option>
      {availableGames.map((g) => (
        <option key={g.game_key} value={g.game_key}>
          {g.game_name}
        </option>
      ))}
    </Select>
  );
}

function UserMenu({
  user,
  open,
  setOpen,
  onSignOut,
}: {
  user: UserSession | null;
  open: boolean;
  setOpen: (open: boolean) => void;
  onSignOut: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, setOpen]);

  const initials = user?.username?.slice(0, 2).toUpperCase() ?? "";

  return (
    <div ref={ref} className="relative ml-2">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-9 items-center gap-2.5 rounded-control pl-1 pr-2 transition-colors duration-fast ease-standard hover:bg-raised"
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line-strong bg-raised text-[12px] font-medium text-fg-2">
          {initials}
        </span>
        <span className="hidden text-left lg:block">
          <span className="block text-[13px] leading-4 text-fg">{user?.username ?? ""}</span>
          <span className="block text-[12px] leading-4 text-fg-3">{roleLabel(user?.role)}</span>
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-56 origin-top-right animate-pop-in rounded-control border border-line-strong bg-raised p-1"
        >
          <div className="px-3 py-2">
            <p className="truncate text-[13px] text-fg">{user?.username}</p>
            <p className="truncate text-[12px] text-fg-3">{user?.email || roleLabel(user?.role)}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          <Link
            role="menuitem"
            href="/settings"
            className="flex h-8 items-center gap-2.5 rounded-[6px] px-3 text-[13px] text-fg-2 hover:bg-hover hover:text-fg"
          >
            <SettingsIcon size={14} />
            Settings
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={onSignOut}
            className="flex h-8 w-full items-center gap-2.5 rounded-[6px] px-3 text-[13px] text-fg-2 hover:bg-hover hover:text-fg"
          >
            <LogOutIcon size={14} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({ players: [], teams: [] });
  const [loading, setLoading] = useState(false);

  // Focus the input on open; give focus back to whatever opened the dialog on close
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults({ players: [], teams: [] });
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const [players, teams] = await Promise.all([
          apiFetch<{ data: { items: SearchResults["players"] } }>(`/players?page_size=8&search=${encodeURIComponent(q)}`),
          apiFetch<{ data: SearchResults["teams"] }>("/teams"),
        ]);
        const lower = q.toLowerCase();
        setResults({
          players: players.data.items ?? [],
          teams: (teams.data ?? []).filter((t) => t.team_name.toLowerCase().includes(lower)).slice(0, 5),
        });
      } catch {
        setResults({ players: [], teams: [] });
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const q = query.trim();
  const empty = !loading && q && results.players.length === 0 && results.teams.length === 0;
  const row =
    "flex h-9 items-center justify-between gap-3 rounded-[6px] px-3 text-[14px] text-fg transition-colors duration-fast ease-standard hover:bg-hover focus-visible:bg-hover";

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 animate-fade-in bg-canvas/70" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search players and teams"
        className="relative w-full max-w-lg animate-pop-in rounded-sheet border border-line-strong bg-raised"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <SearchIcon className="text-fg-3" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Player handle or team name"
            aria-label="Search"
            className="h-12 flex-1 bg-transparent text-[15px] text-fg placeholder:text-fg-3 focus:outline-none"
          />
          <button type="button" onClick={onClose} aria-label="Close search">
            <Keycap>Esc</Keycap>
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {!q && <p className="px-3 py-6 text-[13px] text-fg-3">Type at least one letter to search</p>}
          {loading && q && <p className="px-3 py-6 text-[13px] text-fg-3">Searching</p>}
          {empty && <p className="px-3 py-6 text-[13px] text-fg-3">No players or teams match &ldquo;{q}&rdquo;</p>}

          {!loading && results.players.length > 0 && (
            <div className="mb-2">
              <p className="px-3 pb-1 pt-2 text-[12px] text-fg-3">Players</p>
              {results.players.map((p) => (
                <Link key={p.player_key} href={`/players/${p.player_key}`} onClick={onClose} className={row}>
                  <span className="truncate">{p.handle}</span>
                  {p.primary_role && <span className="text-[13px] text-fg-3">{p.primary_role}</span>}
                </Link>
              ))}
            </div>
          )}

          {!loading && results.teams.length > 0 && (
            <div>
              <p className="px-3 pb-1 pt-2 text-[12px] text-fg-3">Teams</p>
              {results.teams.map((t) => (
                <Link key={t.team_key} href={`/teams/compare?team_a=${t.team_key}`} onClick={onClose} className={row}>
                  <span className="truncate">{t.team_name}</span>
                  <span className="text-[13px] text-fg-3">{t.region || "Global"}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
