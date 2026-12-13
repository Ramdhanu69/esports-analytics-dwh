import React from "react";
import { ChevronDownIcon } from "@/components/icons";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium " +
  "transition-[background-color,border-color,color,transform] duration-fast ease-standard " +
  "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-accent-hover",
  secondary: "border border-line bg-raised text-fg hover:border-line-strong hover:bg-hover",
  ghost: "text-fg-2 hover:bg-raised hover:text-fg",
  danger: "border border-line bg-raised text-neg hover:border-line-strong hover:bg-hover",
};

const sizes: Record<Size, string> = {
  sm: "h-7 px-2.5 text-[13px]",
  md: "h-8 px-3 text-[13px]",
};

/** Class names for a button or a link styled as one */
export function buttonClass(variant: Variant = "secondary", size: Size = "md", extra = ""): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  /** Show the label above the control instead of only to screen readers */
  showLabel?: boolean;
}

export function Select({ label, showLabel = false, className = "", children, ...rest }: SelectProps) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className={showLabel ? "text-[13px] text-fg-2" : "sr-only"}>{label}</span>
      <span className="relative inline-flex">
        <select
          {...rest}
          className="h-8 w-full cursor-pointer appearance-none rounded-control border border-line bg-raised pl-3 pr-8 text-[13px] text-fg transition-[border-color] duration-fast ease-standard hover:border-line-strong"
        >
          {children}
        </select>
        <ChevronDownIcon size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-3" />
      </span>
    </label>
  );
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  showLabel?: boolean;
  icon?: React.ReactNode;
}

export function TextInput({ label, showLabel = false, icon, className = "", ...rest }: InputProps) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className={showLabel ? "text-[13px] text-fg-2" : "sr-only"}>{label}</span>
      <span className="relative inline-flex">
        {icon && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-3">{icon}</span>}
        <input
          {...rest}
          className={`h-8 w-full rounded-control border border-line bg-raised ${icon ? "pl-8" : "pl-3"} pr-3 text-[13px] text-fg placeholder:text-fg-3 transition-[border-color] duration-fast ease-standard hover:border-line-strong`}
        />
      </span>
    </label>
  );
}

export function Keycap({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 items-center rounded-[4px] border border-line-strong bg-raised px-1.5 font-num text-[11px] font-medium text-fg-2">
      {children}
    </kbd>
  );
}

export type Tone = "accent" | "signal" | "neg" | "warn" | "neutral";

const dotTone: Record<Tone, string> = {
  accent: "bg-accent-bright",
  signal: "bg-signal",
  neg: "bg-neg",
  warn: "bg-warn",
  neutral: "bg-fg-3",
};

/** A quiet status label: a colored dot and plain text, never a filled pill */
export function Tag({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] text-fg-2">
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotTone[tone]}`} aria-hidden="true" />
      {children}
    </span>
  );
}
