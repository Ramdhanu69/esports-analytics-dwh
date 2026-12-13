"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

type ToastTone = "success" | "error";

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

/**
 * Confirmation or error after an action. Rises 6px over 160ms and leaves after 4.5s.
 * Usage: const { toast, showToast } = useToast(); ... render {toast}
 */
export function useToast() {
  const [state, setState] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, tone: ToastTone = "success") => {
    if (timer.current) clearTimeout(timer.current);
    setState({ id: Date.now(), message, tone });
    timer.current = setTimeout(() => setState(null), 4500);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const toast = state ? (
    <div
      key={state.id}
      role={state.tone === "error" ? "alert" : "status"}
      className="fixed bottom-6 right-6 z-[70] flex max-w-sm animate-toast-in items-center gap-3 rounded-control border border-line-strong bg-raised px-4 py-3 text-[13px] text-fg"
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${state.tone === "error" ? "bg-neg" : "bg-signal"}`}
      />
      {state.message}
    </div>
  ) : null;

  return { toast, showToast };
}
