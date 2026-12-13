/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Surfaces: one near-black ramp, faintly cool
        canvas: "#030407",
        panel: "#0A0C11",
        raised: "#12151C",
        hover: "#191D26",
        line: "rgb(238 241 247 / 0.08)",
        "line-strong": "rgb(238 241 247 / 0.14)",
        // Text roles (all >= 4.5:1 on panel and raised)
        fg: { DEFAULT: "#EEF1F7", 2: "#A3A9B8", 3: "#7A8296" },
        // Electric cobalt: primary actions, selection, focus, main series
        accent: { DEFAULT: "#1558C9", hover: "#1E66E0", ink: "#7AA5FF", bright: "#3D7BFF" },
        // Acid lime: the one datum that matters, wins, positive change
        signal: "#D4FF24",
        neg: "#FF5C61",
        warn: "#FF9F43",
        // Fixed identity per game_key, validated as a categorical set on panel
        game: { 1: "#3D7BFF", 2: "#86AA00", 3: "#D9609E" },

        // Legacy aliases, mapped onto the new palette while pages are migrated.
        // Removed in the final migration step.
        sidebar: "#030407",
        surface: "#0A0C11",
        elevated: "#12151C",
        surfaceElevated: "#12151C",
        "surface-hover": "#191D26",
        background: "#030407",
        border: "rgb(238 241 247 / 0.08)",
        "border-strong": "rgb(238 241 247 / 0.14)",
        hairline: "rgb(238 241 247 / 0.08)",
        hairlineStrong: "rgb(238 241 247 / 0.14)",
        foreground: "#EEF1F7",
        "text-secondary": "#A3A9B8",
        muted: "#7A8296",
        teal: { DEFAULT: "#1558C9", accent: "#1558C9", strong: "#1558C9", hover: "#1E66E0", muted: "rgb(21 88 201 / 0.12)" },
        positive: "#D4FF24",
        negative: "#FF5C61",
        caution: "#FF9F43",
        info: "#7AA5FF",
        comparison: "#D4FF24",
        "emerald-success": "#D4FF24",
        "coral-alert": "#FF5C61",
        "amber-warning": "#FF9F43",
        "info-blue": "#7AA5FF",
        "comparison-purple": "#D4FF24",
      },
      fontFamily: {
        sans: ["var(--font-urbanist)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        num: ["var(--font-barlow)", "var(--font-urbanist)", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Consolas", "Menlo", "monospace"],
      },
      fontSize: {
        caption: ["13px", "20px"],
        title: ["28px", "34px"],
        figure: ["32px", "36px"],
      },
      borderRadius: {
        tag: "6px",
        control: "8px",
        card: "12px",
        sheet: "16px",
        // legacy
        panel: "12px",
        hero: "12px",
      },
      spacing: {
        topbar: "56px",
        rail: "248px",
        row: "var(--row-h)",
      },
      transitionTimingFunction: {
        standard: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      transitionDuration: {
        fast: "150ms",
        base: "200ms",
        slow: "360ms",
      },
      keyframes: {
        enter: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
        "pop-in": { from: { opacity: "0", transform: "translateY(4px) scale(0.98)" }, to: { opacity: "1", transform: "none" } },
        "drawer-in": { from: { opacity: "0", transform: "translateX(16px)" }, to: { opacity: "1", transform: "none" } },
        "drawer-out": { from: { opacity: "1", transform: "none" }, to: { opacity: "0", transform: "translateX(16px)" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "fade-out": { from: { opacity: "1" }, to: { opacity: "0" } },
        "toast-in": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
        shimmer: { from: { backgroundPosition: "100% 0" }, to: { backgroundPosition: "-100% 0" } },
      },
      animation: {
        enter: "enter 360ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "pop-in": "pop-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "drawer-in": "drawer-in 200ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "drawer-out": "drawer-out 150ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fade-in 200ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-out": "fade-out 150ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "toast-in": "toast-in 160ms cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  plugins: [],
};
