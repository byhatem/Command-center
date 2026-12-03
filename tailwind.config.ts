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
          light: "#F7F6F3",
          sidebar: "#F1EFEA",
          dark: "#0B0C0F",
          darkSidebar: "#101217",
          darkCard: "#15171E",
        },
        ink: {
          900: "#141519",
          700: "#2C2E35",
          500: "#636670",
          400: "#8A8E99",
        },
        hairline: {
          light: "#E5E2DA",
          dark: "#21242E",
        },
        brand: {
          50: "#EEF2F7",
          100: "#D8E1EE",
          500: "#1F3A5F",
          600: "#182D4B",
          700: "#12233B",
          950: "#0B0C0F",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(20, 21, 25, 0.04), 0 0 0 1px rgba(20, 21, 25, 0.03)",
        elevated: "0 12px 32px -8px rgba(20, 21, 25, 0.12), 0 2px 6px rgba(20, 21, 25, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
