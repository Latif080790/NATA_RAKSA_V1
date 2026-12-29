#!/usr/bin/env node
/**
 * Nata Raksa v2.1 — Automated WCAG 2.1 AA Contrast Ratio Gate (T8.2)
 * Verifies every color pairing in docs/tokens.json meets >= 4.5:1 normal text contrast.
 */
import fs from "node:fs";

const tokens = JSON.parse(fs.readFileSync("docs/tokens.json", "utf8"));

function srgbChannel(hexByte) {
  const c = parseInt(hexByte, 16) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex) {
  const clean = hex.replace("#", "");
  const r = srgbChannel(clean.slice(0, 2));
  const g = srgbChannel(clean.slice(2, 4));
  const b = srgbChannel(clean.slice(4, 6));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

const PAIRS = [
  { name: "Primary CTA (#FFFFFF on #B8571C)", fg: tokens.color.text.inverse, bg: tokens.color.brand.terracottaCta, min: 4.5 },
  { name: "Secondary CTA (#FFFFFF on #163A37)", fg: tokens.color.text.inverse, bg: tokens.color.brand.deepPine, min: 4.5 },
  { name: "Sidebar (#F5F6F4 on #112221)", fg: tokens.color.text.inverseMuted, bg: tokens.color.brand.obsidianPine, min: 7.0 },
  { name: "Muted text (#5C6B66 on #F5F6F4)", fg: tokens.color.text.muted, bg: tokens.color.surface.alabaster, min: 4.5 },
  { name: "Secondary text (#52605C on #FFFFFF)", fg: tokens.color.text.secondary, bg: tokens.color.surface.white, min: 4.5 },
  { name: "Primary text (#1C2421 on #FFFFFF)", fg: tokens.color.text.primary, bg: tokens.color.surface.white, min: 7.0 },
  { name: "Status Safe (#15803D on #DCFCE7)", fg: tokens.color.status.safeText, bg: tokens.color.status.safeBg, min: 4.5 },
  { name: "Status Warn (#B45309 on #FEF3C7)", fg: tokens.color.status.warnText, bg: tokens.color.status.warnBg, min: 4.5 },
  { name: "Status Critical (#B91C1C on #FEE2E2)", fg: tokens.color.status.criticalText, bg: tokens.color.status.criticalBg, min: 4.5 },
];

let failed = false;
for (const pair of PAIRS) {
  const ratio = contrastRatio(pair.fg, pair.bg);
  const pass = ratio >= pair.min;
  console.log(`${pass ? "PASS" : "FAIL"} ${pair.name}: ${ratio}:1 (min ${pair.min}:1)`);
  if (!pass) failed = true;
}

if (failed) {
  console.error("WCAG 2.1 AA contrast check failed.");
  process.exit(1);
}
console.log("WCAG 2.1 AA contrast check passed (9/9 pairings verified).");
