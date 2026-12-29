#!/usr/bin/env node
/**
 * Nata Raksa v2.1 — Anti-AI-Slop & Design Token Lint Gate (T0.3)
 * Rejects forbidden patterns in apps/web and packages/ui (.vue, .css, .ts):
 * - Decorative gradients (linear-gradient / radial-gradient / bg-gradient-*)
 * - Glassmorphism (backdrop-filter / backdrop-blur)
 * - Raw hardcoded hex colors (#RGB / #RRGGBB) outside tokens.json & tailwind preset
 * - UI emojis in templates/components
 */
import fs from "node:fs";
import path from "node:path";

const ROOTS = ["apps/web/src", "packages/ui/src"];
const EXTENSIONS = new Set([".vue", ".css", ".ts", ".tsx"]);
const IGNORE_FILES = new Set(["tailwind-preset.ts", "tokens.css"]);

const RULES = [
  {
    name: "no-gradients",
    regex: /\b(linear-gradient|radial-gradient|conic-gradient|bg-gradient-to-[a-z]+)\b/i,
    message: "Decorative gradients are forbidden by Nata Raksa UI/UX Guardian.",
  },
  {
    name: "no-glassmorphism",
    regex: /\b(backdrop-filter\s*:\s*blur|backdrop-blur)\b/i,
    message: "Glassmorphism / backdrop-blur is forbidden by Nata Raksa UI/UX Guardian.",
  },
  {
    name: "no-hardcoded-hex",
    regex: /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/,
    message: "Hardcoded hex colors are forbidden; use Tailwind/CSS tokens from docs/tokens.json.",
  },
  {
    name: "no-ui-emoji",
    regex: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u,
    message: "UI emojis are forbidden; use Lucide Icons (stroke-width: 1.5).",
  },
];

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      walk(full, acc);
    } else if (
      EXTENSIONS.has(path.extname(entry.name)) &&
      !IGNORE_FILES.has(entry.name) &&
      !entry.name.endsWith(".test.ts")
    ) {
      acc.push(full);
    }
  }
  return acc;
}

const violations = [];
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const content = fs.readFileSync(file, "utf8");
    const lines = content.split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const rule of RULES) {
        if (rule.regex.test(line)) {
          violations.push(`${file}:${idx + 1} [${rule.name}] ${rule.message}`);
        }
      }
    });
  }
}

if (violations.length > 0) {
  console.error("NR UI/UX Guardian lint failed:\n" + violations.join("\n"));
  process.exit(1);
}

console.log("NR UI/UX Guardian lint passed (0 violations).");
