"use client";

import React from "react";
import AppLayout from "@/components/AppLayout";
import * as Icons from "@/components/icons";

export default function DesignSystemGalleryPage() {
  const COLOR_SWATCHES = [
    { name: "Canvas", hex: "#071017", css: "bg-canvas" },
    { name: "Sidebar", hex: "#09131B", css: "bg-sidebar" },
    { name: "Surface", hex: "#101D28", css: "bg-surface" },
    { name: "Surface Elevated", hex: "#162631", css: "bg-surfaceElevated" },
    { name: "Border Hairline", hex: "#263946", css: "bg-hairline" },
    { name: "Border Strong", hex: "#385463", css: "bg-hairlineStrong" },
    { name: "Teal Accent", hex: "#23D8BE", css: "bg-teal-accent" },
    { name: "Emerald Success", hex: "#4DDBA3", css: "bg-emerald-success" },
    { name: "Coral Alert", hex: "#FF727D", css: "bg-coral-alert" },
    { name: "Amber Warning", hex: "#E9BD69", css: "bg-amber-warning" },
    { name: "Info Blue", hex: "#72B7F2", css: "bg-info-blue" },
    { name: "Comparison Purple", hex: "#A88AF0", css: "bg-comparison-purple" },
  ];

  return (
    <AppLayout>
      <div className="space-y-8 max-w-5xl">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">MATCH/INTEL Design System Gallery</h1>
          <p className="text-sm text-muted">
            Token specifications, typography scales, accessible primitives, and boutique UI components
          </p>
        </div>

        {/* 1. Color Palette Tokens */}
        <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase text-foreground">1. Semantic Color Tokens</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {COLOR_SWATCHES.map((c) => (
              <div key={c.name} className="rounded border border-hairline bg-surfaceElevated p-2.5 space-y-2">
                <div className={`h-12 w-full rounded border border-hairline/50 ${c.css}`} />
                <div>
                  <span className="text-[11px] font-semibold text-foreground block truncate">{c.name}</span>
                  <span className="text-[10px] font-mono text-muted block">{c.hex}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Button & Control Primitives */}
        <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase text-foreground">2. Button &amp; Action Primitives</h2>
          <div className="flex flex-wrap items-center gap-4">
            <button className="rounded bg-teal-accent px-4 py-2 text-xs font-bold text-canvas hover:bg-teal-accent/90 transition-colors">
              Primary Action
            </button>
            <button className="rounded border border-hairline bg-surfaceElevated px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface transition-colors">
              Secondary Button
            </button>
            <button className="rounded border border-hairline px-4 py-2 text-xs font-semibold text-muted hover:text-foreground transition-colors">
              Ghost Button
            </button>
            <button className="rounded bg-coral-alert/10 border border-coral-alert/30 px-4 py-2 text-xs font-bold text-coral-alert hover:bg-coral-alert/20 transition-colors">
              Destructive Alert
            </button>
            <button disabled className="rounded bg-surfaceElevated border border-hairline px-4 py-2 text-xs font-semibold text-muted opacity-50 cursor-not-allowed">
              Disabled State
            </button>
          </div>
        </div>

        {/* 3. Badges & Status Indicators */}
        <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase text-foreground">3. Badges &amp; Status Indicators</h2>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded bg-teal-accent/10 border border-teal-accent/30 px-2.5 py-0.5 text-xs font-semibold text-teal-accent">
              Tier S Championship
            </span>
            <span className="rounded bg-emerald-success/10 border border-emerald-success/30 px-2.5 py-0.5 text-xs font-semibold text-emerald-success">
              Match Won (W)
            </span>
            <span className="rounded bg-coral-alert/10 border border-coral-alert/30 px-2.5 py-0.5 text-xs font-semibold text-coral-alert">
              Match Lost (L)
            </span>
            <span className="rounded bg-amber-warning/10 border border-amber-warning/30 px-2.5 py-0.5 text-xs font-semibold text-amber-warning">
              Pending Review
            </span>
            <span className="rounded bg-surfaceElevated border border-hairline px-2.5 py-0.5 text-xs font-mono text-muted">
              #P-0042
            </span>
          </div>
        </div>

        {/* 4. Iconography Preview */}
        <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase text-foreground">4. Curated SVG Icon Library</h2>
          <div className="flex flex-wrap gap-4 text-muted">
            {Object.entries(Icons).map(([iconName, IconComp]) => {
              if (typeof IconComp !== "function") return null;
              return (
                <div key={iconName} className="flex flex-col items-center p-2 rounded bg-surfaceElevated border border-hairline w-24 text-center">
                  <IconComp className="h-5 w-5 text-teal-accent mb-1" />
                  <span className="text-[9px] font-mono text-muted truncate w-full">{iconName.replace("Icon", "")}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
