import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: {
          light: "#F6F7FB",
          sidebar: "#FFFFFF",
          dark: "#181B34",
          darkSidebar: "#1C203D",
          darkCard: "#212542",
        },
        ink: {
          900: "#323338",
          700: "#4B4E69",
          500: "#676879",
          400: "#9699A6",
        },
        hairline: {
          light: "#E6E9EF",
          dark: "#30355B",
        },
        brand: {
          50: "#ECEEFF",
          100: "#D8DBFF",
          500: "#6161FF",
          600: "#4B4BE8",
          700: "#3939C9",
          950: "#181B34",
        },
        work: {
          green: "#00C875",
          amber: "#FDAB3D",
          coral: "#E2445C",
          purple: "#A25DDC",
          sky: "#579BFC",
          cobalt: "#6161FF",
          slate: "#797E93",
        },
      },
      boxShadow: {
        card: "0 2px 10px -2px rgba(50, 51, 56, 0.06), 0 0 0 1px rgba(230, 233, 239, 0.9)",
        elevated: "0 14px 36px -8px rgba(24, 27, 52, 0.16), 0 2px 8px rgba(24, 27, 52, 0.05)",
      },
    },
  },
  plugins: [],
};

export default config;
