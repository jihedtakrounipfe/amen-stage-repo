import type { Config } from "tailwindcss"

const config = {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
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
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Trading silver — variables CSS pour opacités en light/dark
        gold: {
          DEFAULT: "rgb(var(--trading-gold-channel) / <alpha-value>)",
          dark: "rgb(var(--trading-gold-dark-channel) / <alpha-value>)",
          light: "rgb(var(--trading-gold-light-channel) / <alpha-value>)",
        },
        // Trading - Luxury Theme (CSS vars via .trading-site)
        trading: {
          primary: "var(--trading-primary)",
          "primary-dark": "var(--trading-primary-dark)",
          "primary-light": "var(--trading-primary-light)",
          "primary-bright": "var(--trading-primary-bright)",
          "primary-deep": "var(--trading-primary-deep)",
          accent: "var(--trading-accent)",
          "accent-light": "var(--trading-accent-light)",
          "accent-soft": "var(--trading-accent-soft)",
          bg: "var(--trading-bg)",
          "bg-soft": "var(--trading-bg-soft)",
          "bg-card": "var(--trading-bg-card)",
          "bg-warm": "var(--trading-bg-warm)",
          "gray-light": "var(--trading-gray-light)",
          gray: "var(--trading-gray)",
          "gray-dark": "var(--trading-gray-dark)",
          "gray-deep": "var(--trading-gray-deep)",
          text: "var(--trading-text)",
          "text-dark": "var(--trading-text-dark)",
          "text-light": "var(--trading-text-light)",
          "text-soft": "var(--trading-text-soft)",
          gold: "var(--trading-gold)",
          "gold-dark": "var(--trading-gold-dark)",
          "gold-light": "var(--trading-gold-light)",
          metallic: "var(--trading-metallic)",
          crimson: "var(--trading-crimson)",
          "crimson-dark": "var(--trading-crimson-dark)",
          "crimson-light": "var(--trading-crimson-light)",
          black: "#000000",
          white: "#FFFFFF",
        },
        // Amen (Tunisia) — CSS vars for light/dark
        amen: {
          primary: "var(--amen-primary)",
          "primary-dark": "var(--amen-primary-dark)",
          "primary-light": "var(--amen-primary-light)",
          "primary-bright": "var(--amen-primary-bright)",
          "primary-soft": "var(--amen-primary-soft)",
          accent: "var(--amen-accent)",
          "accent-light": "var(--amen-accent-light)",
          "accent-soft": "var(--amen-accent-soft)",
          "accent-deep": "var(--amen-accent-deep)",
          bg: "var(--amen-bg)",
          "bg-soft": "var(--amen-bg-soft)",
          "bg-card": "var(--amen-bg-card)",
          "bg-warm": "var(--amen-bg-warm)",
          gray: "var(--amen-gray)",
          "gray-light": "var(--amen-gray-light)",
          "gray-dark": "var(--amen-gray-dark)",
          "gray-deep": "var(--amen-gray-deep)",
          text: "var(--amen-text)",
          "text-dark": "var(--amen-text-dark)",
          "text-light": "var(--amen-text-light)",
          "text-soft": "var(--amen-text-soft)",
          blue: "var(--amen-blue)",
          "blue-dark": "var(--amen-blue-dark)",
          "blue-light": "var(--amen-blue-light)",
          white: "var(--amen-white)",
          black: "var(--amen-black)",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config

export default config

