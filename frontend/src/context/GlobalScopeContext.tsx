"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { apiFetch } from "@/lib/api";

export interface GameOption {
  game_key: number;
  game_name: string;
  genre: string;
}

interface GlobalScopeContextType {
  selectedGameId: number | null;
  setSelectedGameId: (id: number | null) => void;
  availableGames: GameOption[];
}

const GlobalScopeContext = createContext<GlobalScopeContextType>({
  selectedGameId: null,
  setSelectedGameId: () => {},
  availableGames: [],
});

export function GlobalScopeProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [selectedGameId, setSelectedGameId] = useState<number | null>(null);
  const [availableGames, setAvailableGames] = useState<GameOption[]>([]);

  // /games needs a session, so wait until the user has left the login page
  useEffect(() => {
    if (pathname === "/login" || availableGames.length > 0) return;
    apiFetch<{ data: GameOption[] }>("/games")
      .then((res) => setAvailableGames(res.data || []))
      .catch((err) => console.error("Failed to load games list:", err));
  }, [pathname, availableGames.length]);

  return (
    <GlobalScopeContext.Provider value={{ selectedGameId, setSelectedGameId, availableGames }}>
      {children}
    </GlobalScopeContext.Provider>
  );
}

export const useGlobalScope = () => useContext(GlobalScopeContext);
