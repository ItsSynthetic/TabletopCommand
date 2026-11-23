import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Tabletop Command Theme
        tactical: {
          950: "#080c14",
          900: "#0f172a",
          850: "#141e33",
          800: "#1e293b",
          700: "#334155",
          600: "#475569",
        },
        w40k: {
          amber: "#f59e0b",
          gold: "#eab308",
          dark: "#78350f",
          border: "#b45309",
        },
        sc: {
          cyan: "#06b6d4",
          psi: "#38bdf8",
          zerg: "#a855f7",
          terran: "#0284c7",
          border: "#0891b2",
        },
      },
    },
  },
  plugins: [],
};
export default config;
