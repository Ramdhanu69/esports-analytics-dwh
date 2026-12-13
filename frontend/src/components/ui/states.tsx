import React from "react";
import { RefreshCwIcon } from "@/components/icons";
import { buttonClass } from "./controls";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

/** Shown in place of one block when its data fails, so the rest of the page still works */
export function ErrorState({
  what,
  message,
  onRetry,
  className = "",
}: {
  what: string;
  message?: string | null;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div role="alert" className={`flex flex-col items-start gap-3 py-6 ${className}`}>
      <div>
        <p className="text-[14px] text-fg">Couldn&apos;t load {what}</p>
        {message && <p className="mt-1 text-[13px] text-fg-3">{message}</p>}
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className={buttonClass("secondary", "sm")}>
          <RefreshCwIcon size={14} />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className = "",
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-start gap-2 py-8 ${className}`}>
      <p className="text-[14px] text-fg">{title}</p>
      {children && <p className="max-w-prose text-[13px] text-fg-2">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
