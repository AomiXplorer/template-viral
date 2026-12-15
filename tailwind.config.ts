import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: { 900: "#09090a", 800: "#0b0b0d", 700: "#111113", 600: "#16161a", 500: "#1a1a1d" },
        line: { DEFAULT: "rgba(255,255,255,0.08)", strong: "rgba(255,255,255,0.16)" },
        chalk: { DEFAULT: "#f4f4f5", dim: "#a9a9b1", mute: "#787882", faint: "#4b4b52" },
        acid: { DEFAULT: "#d7ff3a", deep: "#b4dc1c", wash: "rgba(215,255,58,0.12)" },
        flare: { DEFAULT: "#ff6b5e", soft: "#ff847a" },
        amber: { DEFAULT: "#f5c451", soft: "#f6cd6b" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { card: "12px", pill: "999px" },
      maxWidth: { shell: "76rem" },
      transitionTimingFunction: { swift: "cubic-bezier(0.22, 1, 0.36, 1)" },
      keyframes: {
        rise: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        shimmer: { "0%": { backgroundPosition: "-400px 0" }, "100%": { backgroundPosition: "400px 0" } },
        pulseRing: { "0%,100%": { opacity: "0.55" }, "50%": { opacity: "1" } },
      },
      animation: { rise: "rise 0.5s cubic-bezier(0.22,1,0.36,1) both", shimmer: "shimmer 1.6s linear infinite", pulseRing: "pulseRing 2s ease-in-out infinite" },
    },
  },
  plugins: [],
};
export default config;
