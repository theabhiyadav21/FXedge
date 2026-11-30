export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#05050a",
        panel: "#0a0a12",
        raised: "#101019",
        line: "#1d1d2e",
        accent: "#8b5cf6",
        lime: "#c6ff3d",
        danger: "#ff5470",
        muted: "#8a8aa6",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: {
        glow: "0 0 60px -18px rgba(139,92,246,0.7)",
      },
    },
  },
  plugins: [],
};
