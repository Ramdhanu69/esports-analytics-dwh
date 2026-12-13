"use client";

import React from "react";
import * as Icons from "@/components/icons";
import { PageHeader, Panel } from "@/components/ui/layout";
import { buttonClass, Keycap, Tag } from "@/components/ui/controls";

// Private folder: Next.js does not route _design, so this gallery is never served.
// It is kept as a reference for the tokens in tailwind.config.js.

const SWATCHES = [
  { name: "Canvas", hex: "#030407", css: "bg-canvas", use: "Page, sidebar, top bar" },
  { name: "Panel", hex: "#0A0C11", css: "bg-panel", use: "Cards" },
  { name: "Raised", hex: "#12151C", css: "bg-raised", use: "Inputs, table head, active rows" },
  { name: "Hover", hex: "#191D26", css: "bg-hover", use: "Hover surfaces" },
  { name: "Text", hex: "#EEF1F7", css: "bg-fg", use: "Primary text" },
  { name: "Text 2", hex: "#A3A9B8", css: "bg-fg-2", use: "Secondary text" },
  { name: "Text 3", hex: "#7A8296", css: "bg-fg-3", use: "Muted text" },
  { name: "Cobalt", hex: "#1558C9", css: "bg-accent", use: "Primary actions, focus" },
  { name: "Cobalt ink", hex: "#7AA5FF", css: "bg-accent-ink", use: "Links and cobalt text" },
  { name: "Cobalt bright", hex: "#3D7BFF", css: "bg-accent-bright", use: "Main chart series" },
  { name: "Lime", hex: "#D4FF24", css: "bg-signal", use: "The one datum, wins" },
  { name: "Red", hex: "#FF5C61", css: "bg-neg", use: "Losses, errors" },
  { name: "Orange", hex: "#FF9F43", css: "bg-warn", use: "Pending alerts" },
];

export default function DesignGalleryPage() {
  return (
    <div className="route-enter space-y-6">
      <PageHeader title="Design tokens" description="Colors, type, controls and icons used across MATCH/INTEL" />

      <Panel title="Colors">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {SWATCHES.map((s) => (
            <div key={s.name}>
              <div className={`h-12 rounded-control border border-line ${s.css}`} />
              <p className="mt-2 text-[13px] text-fg">{s.name}</p>
              <p className="font-num text-[12px] text-fg-3">{s.hex}</p>
              <p className="text-[12px] text-fg-3">{s.use}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Type">
        <div className="space-y-3">
          <p className="text-title font-medium text-fg">Page title, Urbanist 28</p>
          <p className="text-[16px] font-medium text-fg">Panel title, Urbanist 16</p>
          <p className="text-[14px] text-fg-2">Body, Urbanist 14</p>
          <p className="font-num text-figure font-medium tabular-nums text-fg">6,000 1.24 58.3%</p>
          <p className="text-[13px] text-fg-3">Figures use Barlow Semi Condensed with tabular digits</p>
        </div>
      </Panel>

      <Panel title="Controls">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={buttonClass("primary")}>Primary</button>
          <button type="button" className={buttonClass("secondary")}>Secondary</button>
          <button type="button" className={buttonClass("ghost")}>Ghost</button>
          <button type="button" className={buttonClass("danger")}>Danger</button>
          <button type="button" disabled className={buttonClass("secondary")}>Disabled</button>
          <Keycap>Ctrl K</Keycap>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-5">
          <Tag tone="accent">Tier S</Tag>
          <Tag tone="signal">Won</Tag>
          <Tag tone="neg">Lost</Tag>
          <Tag tone="warn">Waiting</Tag>
          <Tag>Reviewed</Tag>
        </div>
      </Panel>

      <Panel title="Icons">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
          {Object.entries(Icons).map(([name, Icon]) =>
            typeof Icon === "function" ? (
              <div key={name} className="flex flex-col items-center gap-2 rounded-control border border-line p-3 text-fg-2">
                <Icon />
                <span className="w-full truncate text-center text-[12px] text-fg-3">{name.replace(/Icon$/, "")}</span>
              </div>
            ) : null
          )}
        </div>
      </Panel>
    </div>
  );
}
