/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: false,
    extend: {
      colors: {
        linen: "#F4F0E8",
        paper: "#FAF8F4",
        sand: "#E3DBCD",
        stone: "#7D7368",
        // Secondary text in the dashboard: darker than stone, for tired eyes.
        muted: "#574E46",
        ink: "#1E1A17",
        espresso: "#28211C",
        accent: "#7A2E24",
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      letterSpacing: {
        label: "0.2em",
      },
      maxWidth: {
        site: "1440px",
      },
      transitionTimingFunction: {
        soft: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [
    // Dashboard tables follow the room they have, in rem, so they also adapt to the chosen text size.
    ({ addVariant }) => {
      addVariant("cq-sm", "@container (min-width: 36rem)");
      addVariant("cq-md", "@container (min-width: 48rem)");
      addVariant("cq-lg", "@container (min-width: 64rem)");
      addVariant("cq-xl", "@container (min-width: 78rem)");
    },
  ],
};
