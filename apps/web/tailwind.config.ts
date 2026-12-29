import type { Config } from "tailwindcss";
import preset from "../../packages/ui/src/tailwind-preset";

export default {
  presets: [preset],
  content: [
    "./index.html",
    "./src/**/*.{vue,ts}",
    "../../packages/ui/src/**/*.{vue,ts}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
} satisfies Config;
