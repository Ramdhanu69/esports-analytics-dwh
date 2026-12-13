/**
 * Display preferences saved on the Settings page, applied as attributes on <html>
 * so CSS can react: data-density="compact" shortens table rows, data-motion="reduce"
 * turns animation off (see globals.css).
 */

export const PREFERENCES_EVENT = "preferences:changed";

export function applyPreferences(): void {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  try {
    root.dataset.density = localStorage.getItem("matchintel_density") === "compact" ? "compact" : "comfortable";
    root.dataset.motion = localStorage.getItem("matchintel_reduced_motion") === "true" ? "reduce" : "full";
  } catch {
    // Storage blocked: keep the defaults
  }
}

/**
 * The same logic as applyPreferences, inlined into <head> so saved preferences
 * apply before the first paint and the entrance animation never flashes.
 */
export const preferencesBootScript = `try{var d=document.documentElement;d.dataset.density=localStorage.getItem("matchintel_density")==="compact"?"compact":"comfortable";d.dataset.motion=localStorage.getItem("matchintel_reduced_motion")==="true"?"reduce":"full"}catch(e){}`;
