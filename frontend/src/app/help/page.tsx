"use client";

import React from "react";
import AppLayout from "@/components/AppLayout";
import { InfoIcon, ShieldIcon } from "@/components/icons";

export default function HelpPage() {
  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Documentation &amp; Metric Glossary</h1>
          <p className="text-sm text-muted">
            Tactical metric formulas, provenance standards, accessibility controls, and academic ADBMS lineage
          </p>
        </div>

        {/* Provenance Notice */}
        <div className="rounded-lg border border-teal-accent/30 bg-teal-accent/10 p-5 text-xs text-teal-accent space-y-2">
          <div className="flex items-center space-x-2 font-bold uppercase tracking-wider text-xs">
            <ShieldIcon className="h-4 w-4" />
            <span>Dataset Provenance &amp; Attribution</span>
          </div>
          <p className="text-foreground/90">
            <strong>MATCH/INTEL</strong> is powered by an authoritative synthetic esports data generator designed for
            Advanced Database Management Systems (ADBMS) benchmarking. All match fixtures, participant performances,
            rating points, and integrity triggers conform to rigorous dimensional rules and historical SCD-2 intervals.
            No proprietary third-party commercial data is scraped or falsified.
          </p>
        </div>

        {/* Metric Definitions Accordion/Grid */}
        <div className="rounded-lg border border-hairline bg-surface p-6 space-y-4">
          <h2 className="text-sm font-bold uppercase text-foreground">Analytical Metric Glossary</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded border border-hairline bg-surfaceElevated p-3 space-y-1">
              <span className="font-bold text-teal-accent font-mono">Rating (Composite Match Rating)</span>
              <p className="text-muted">
                Weighted index balancing kill/death differential, damage efficiency per round, and objective engagement.
                Calibrated to a median baseline of 1.00. Ratings ≥ 1.25 denote superior competitive impact.
              </p>
            </div>

            <div className="rounded border border-hairline bg-surfaceElevated p-3 space-y-1">
              <span className="font-bold text-teal-accent font-mono">ADR (Average Damage per Round)</span>
              <p className="text-muted">
                Calculated as <code className="font-mono text-foreground">damage / rounds_played</code>.
                Represents net offensive contribution per round, independent of final elimination credit.
              </p>
            </div>

            <div className="rounded border border-hairline bg-surfaceElevated p-3 space-y-1">
              <span className="font-bold text-teal-accent font-mono">Score / Round (ACS Equivalence)</span>
              <p className="text-muted">
                Calculated as <code className="font-mono text-foreground">score / rounds_played</code>.
                Serves as the conformed multi-game equivalent of Valorant Average Combat Score.
              </p>
            </div>

            <div className="rounded border border-hairline bg-surfaceElevated p-3 space-y-1">
              <span className="font-bold text-teal-accent font-mono">Rank Tier vs. Leaderboard Place</span>
              <p className="text-muted">
                <strong>Rank Tier</strong> reflects point-in-time competitive classification stored in Slowly Changing Dimension Type 2
                (<code className="font-mono text-foreground">player_rank_history</code>). <strong>Leaderboard Place</strong> is an
                on-demand cohort rank requiring a minimum threshold of 50 matches.
              </p>
            </div>
          </div>
        </div>

        {/* Keyboard Shortcuts */}
        <div className="rounded-lg border border-hairline bg-surface p-6 space-y-3">
          <h2 className="text-sm font-bold uppercase text-foreground">Workstation Keyboard Shortcuts</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-center justify-between rounded bg-surfaceElevated p-2 border border-hairline">
              <span className="text-muted">Global Entity Search</span>
              <kbd className="rounded bg-background px-2 py-0.5 font-mono text-[11px] text-teal-accent border border-hairline">
                ⌘K / Ctrl+K
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded bg-surfaceElevated p-2 border border-hairline">
              <span className="text-muted">Close Drawers &amp; Modals</span>
              <kbd className="rounded bg-background px-2 py-0.5 font-mono text-[11px] text-foreground border border-hairline">
                Escape
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded bg-surfaceElevated p-2 border border-hairline">
              <span className="text-muted">Skip to Main Content</span>
              <kbd className="rounded bg-background px-2 py-0.5 font-mono text-[11px] text-foreground border border-hairline">
                Tab (at top)
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded bg-surfaceElevated p-2 border border-hairline">
              <span className="text-muted">Toggle Chart Table View</span>
              <kbd className="rounded bg-background px-2 py-0.5 font-mono text-[11px] text-foreground border border-hairline">
                Chart Toolbar
              </kbd>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
