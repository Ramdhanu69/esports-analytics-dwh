"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api";

export interface GameOption {
  game_key: number;
  game_name: string;
  genre: string;
}

interface GlobalScopeContextType {
  selectedGameId: number | null;
  setSelectedGameId: (id: number | null) => void;
  dateRange: string;
  setDateRange: (range: string) => void;
  region: string;
  setRegion: (region: string) => void;
  availableGames: GameOption[];
}

const GlobalScopeContext = createContext<GlobalScopeContextType>({
  selectedGameId: null,
  setSelectedGameId: () => {},
  dateRange: "1Y",
  setDateRange: () => {},
  region: "Global",
  setRegion: () => {},
  availableGames: [],
});

export function GlobalScopeProvider({ children }: { children: React.ReactNode }) {
  const [selectedGameId, setSelectedGameId] = useState<number | null>(null);
  const [dateRange, setDateRange] = useState<string>("1Y");
  const [region, setRegion] = useState<string>("Global");
  const [availableGames, setAvailableGames] = useState<GameOption[]>([]);

  useEffect(() => {
    apiFetch<{ data: GameOption[] }>("/games")
      .then((res) => {
        if (res && res.data) {
          setAvailableGames(res.data);
        }
      })
      .catch((err) => {
        console.error("Failed to load games list:", err);
      });
  }, []);

  return (
    <GlobalScopeContext.Provider
      value={{
        selectedGameId,
        setSelectedGameId,
        dateRange,
        setDateRange,
        region,
        setRegion,
        availableGames,
      }}
    >
      {children}
    </GlobalScopeContext.Provider>
  );
}

export const useGlobalScope = () => useContext(GlobalScopeContext);
