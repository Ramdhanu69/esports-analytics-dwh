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
        canvas: "#071017",
        sidebar: "#09131B",
        surface: "#101D28",
        elevated: "#162631",
        hover: "#1B303B",
        border: "#263946",
        "border-strong": "#385463",
        foreground: "#F2F7F9",
        "text-secondary": "#B4C6CD",
        muted: "#91A7B1",
        teal: {
          DEFAULT: "#23D8BE",
          accent: "#23D8BE",
          strong: "#12B39F",
          hover: "#1ebfac",
          muted: "rgba(35, 216, 190, 0.12)",
        },
        positive: "#4DDBA3",
        negative: "#FF727D",
        caution: "#E9BD69",
        info: "#72B7F2",
        comparison: "#A88AF0",
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
        mono: ["SFMono-Regular", "Consolas", "Monaco", "Courier New", "monospace"],
      },
      borderRadius: {
        control: "8px",
        panel: "10px",
        hero: "12px",
      },
      spacing: {
        topbar: "58px",
        rail: "238px",
        "rail-collapsed": "72px",
      },
      transitionTimingFunction: {
        standard: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
    },
  },
  plugins: [],
};
