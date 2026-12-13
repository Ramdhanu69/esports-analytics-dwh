import React from "react";
import { PageHeader, Panel } from "@/components/ui/layout";
import { Keycap } from "@/components/ui/controls";

const PLAYER_TERMS: [string, React.ReactNode][] = [
  [
    "Rating",
    "One number for a player's impact in a match. It combines kills per round (35%), assists per round (15%), damage per round (30%) and survival (20%), each scaled so an average match scores 1.00. Above 1.00 is better than average.",
  ],
  ["Damage per round", "Damage dealt, divided by rounds played."],
  ["Score per round", "In-game score, divided by rounds played. It lets you compare players across all three games."],
  ["K/D ratio", "Kills divided by deaths. A match without a death counts as one death."],
  ["Headshot rate", "The share of kills that were headshots."],
  ["Win rate", "The share of matches the player's team won."],
  ["Match MVP", "The best player of a match, as recorded with the match result."],
  ["Recent form", "The last 10 matches as ticks, oldest on the left: lime for a win, red for a loss."],
  [
    "Rank and leaderboard place",
    "Rank is the tier a player held on a given day. It changes over time, and the player profile can look it up for any date. Leaderboard place is a player's position by average rating among everyone with at least one match in the chosen filters. The leaderboard CSV export only includes players with 50 or more matches.",
  ],
];

const DATA_TERMS: [string, React.ReactNode][] = [
  ["Fact table", "A table of events, one row for each thing that happened. fact_match has one row per match, fact_player_performance one row per player per match."],
  ["Dimension", "A table that describes the who, what, where and when of an event: players, teams, games, maps, tournaments and time."],
  ["Grain", "What one row of a table stands for."],
  ["Conformed dimension", "A dimension that both fact tables share, so match numbers and player numbers line up."],
  ["Galaxy schema", "Several fact tables sharing the same dimensions. Here, two facts share six dimensions."],
  ["SCD type 2", "A way to keep history: when a value changes, a new row is added with the dates it was valid instead of overwriting the old one. Player rank history works this way."],
  ["Partition", "A slice of a large table stored on its own. Match tables are split by month, so a query for one month reads one slice."],
  ["Materialized view", "A saved query result that is refreshed on demand. The leaderboard and summaries read from these, and they refresh after each import."],
];

const SHORTCUTS: [string, React.ReactNode][] = [
  [
    "Search players and teams",
    <>
      <Keycap>Ctrl K</Keycap> <span className="text-fg-3">or</span> <Keycap>⌘ K</Keycap>
    </>,
  ],
  ["Close search, a drawer or a dialog", <Keycap key="esc">Esc</Keycap>],
  [
    "Move between points on a focused chart",
    <>
      <Keycap>←</Keycap> <Keycap>→</Keycap>
    </>,
  ],
  [
    "Change a range or filter group",
    <>
      <Keycap>←</Keycap> <Keycap>→</Keycap>
    </>,
  ],
  ["Skip to the main content", <span key="tab" className="text-[13px] text-fg-2"><Keycap>Tab</Keycap> as the first key on a page</span>],
];

function TermList({ terms }: { terms: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-line">
      {terms.map(([term, text]) => (
        <div key={term} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[200px_1fr] sm:gap-6">
          <dt className="text-[14px] leading-6 text-fg">{term}</dt>
          <dd className="max-w-[68ch] text-[14px] leading-6 text-fg-2">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function HelpPage() {
  return (
    <div className="route-enter max-w-[920px] space-y-6">
      <PageHeader title="Help" description="What each number means, where the data comes from, and keyboard shortcuts" />

      <Panel title="Player numbers">
        <TermList terms={PLAYER_TERMS} />
      </Panel>

      <Panel title="Integrity alerts">
        <p className="max-w-[72ch] text-[14px] leading-6 text-fg-2">
          An alert is raised automatically when a player lands more than 75% headshots across at least 15 kills in a match, or rates above
          2.50. Alerts point to matches worth a closer look. They are not proof of cheating. A reviewer closes each one with a decision and
          a note.
        </p>
      </Panel>

      <Panel title="Data model terms" description="Used on the Warehouse page">
        <TermList terms={DATA_TERMS} />
      </Panel>

      <Panel title="About the data">
        <p className="max-w-[72ch] text-[14px] leading-6 text-fg-2">
          Every player, team, tournament and match here is synthetic, produced by a data generator for Advanced Database Management
          Systems (ADBMS) benchmarking. None of it describes real people or events, and no third-party data is used.
        </p>
      </Panel>

      <Panel title="Keyboard shortcuts">
        <dl className="divide-y divide-line">
          {SHORTCUTS.map(([action, keys]) => (
            <div key={action} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <dt className="text-[14px] text-fg-2">{action}</dt>
              <dd className="flex shrink-0 items-center gap-1">{keys}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
