import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: {
        "2xl": "1440px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        data: {
          self: "hsl(var(--data-self))",
          doctor: "hsl(var(--data-doctor))",
          urgent: "hsl(var(--data-urgent))",
          emergency: "hsl(var(--data-emergency))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 8px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "var(--font-devanagari)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        serif: ["var(--font-serif)", "var(--font-devanagari)", "Georgia", "Cambria", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      spacing: {
        18: "4.5rem",
      },
      maxWidth: {
        prose: "68ch",
      },

      /* ── Motion vocabulary ──────────────────────────────────────────
         Every value below reads a token declared in app/globals.css, so
         `duration-base`, `ease-soft` and `translate-y-lift` in markup
         and `var(--motion-base)` in CSS are literally the same number —
         and reduced motion, which rewrites those tokens, reaches the
         Tailwind utilities too. Mirrored for JS in
         components/motion/tokens.ts. */
      transitionDuration: {
        press: "var(--motion-press)",
        fast: "var(--motion-fast)",
        base: "var(--motion-base)",
        slow: "var(--motion-slow)",
        slower: "var(--motion-slower)",
      },
      transitionTimingFunction: {
        soft: "var(--ease-soft)",
        out: "var(--ease-out)",
        "in-out": "var(--ease-in-out)",
      },
      translate: {
        rise: "var(--rise)",
        "rise-sm": "var(--rise-sm)",
        lift: "var(--lift)",
        press: "var(--press-depth)",
        nudge: "var(--nudge)",
      },
      keyframes: {
        /* Both animate opacity + transform only. No layout properties
           are animated anywhere in this config: the two `accordion-*`
           keyframes that animated `height` were unused by any component
           and have been removed rather than left as a pattern to copy. */
        "fade-up": {
          from: { opacity: "0", transform: "translateY(var(--rise-sm))" },
          to: { opacity: "1", transform: "none" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(var(--scale-in))" },
          to: { opacity: "1", transform: "none" },
        },
      },
      animation: {
        "fade-up": "fade-up var(--motion-slow) var(--ease-soft) both",
        "scale-in": "scale-in var(--motion-slow) var(--ease-soft) both",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
