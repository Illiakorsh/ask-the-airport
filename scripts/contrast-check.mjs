// WCAG AA check for the colour tokens in src/app/globals.css, light and dark.
//   node scripts/contrast-check.mjs
// Text pairs need 4.5:1 (normal text); UI parts (borders of controls, icons, status rings) need 3:1.
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const block = (sel) => Object.fromEntries([...css.slice(css.indexOf(sel)).split("}")[0].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
const themes = { light: block(":root {"), dark: { ...block(":root {"), ...block(".dark {") } };

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [foreground, background, minimum, where it is used]
const PAIRS = [
  ["ink", "surface", 4.5, "body text on the desk"],
  ["ink", "card", 4.5, "text on paper"],
  ["ink", "card-2", 4.5, "text on shaded paper"],
  ["muted", "surface", 4.5, "secondary text on the desk"],
  ["muted", "card", 4.5, "secondary text on paper"],
  ["muted", "card-2", 4.5, "source tags, labels"],
  ["card", "ink", 4.5, "primary buttons, active tab, gate badge"],
  ["sign", "card", 4.5, "delayed time, delayed stamp text"],
  ["sign", "card-2", 4.5, "delayed stamp on the pass"],
  ["sign-ink", "sign", 4.5, "NOW badge, current-step node"],
  ["sign-ink", "bad", 4.5, "cancelled stamp"],
  ["ok", "card", 4.5, "on-time stamp"],
  ["ok", "ok-soft", 4.5, "translated reply label"],
  ["warn", "warn-soft", 4.5, "warning labels"],
  ["ink", "warn-soft", 4.5, "warning card text"],
  ["ink", "bad-soft", 4.5, "cancellation card text"],
  ["bad", "card", 4.5, "error icons and text"],
  ["link", "card", 4.5, "links, gate-changed stamp"],
  ["link", "card-2", 4.5, "gate-changed stamp on the pass"],
  ["link", "link-soft", 4.5, "gate-changed stamp fill"],
  ["ink", "link-soft", 4.5, "assistance card text"],
  ["ink", "sign-soft", 4.5, "notes on accent tint"],
  ["ink", "card", 4.5, "native select options, inputs, language menu"],
  ["card", "ink", 4.5, "selected option, active language-menu row"],
  ["muted", "card", 4.5, "placeholders, language codes in the menu"],
  ["ink", "card-2", 4.5, "autofilled fields"],
  ["ink", "surface", 4.5, "date and time picker text on the desk"],
  ["edge", "card", 3, "form field borders"],
  ["sign", "surface", 3, "accent bar on the tab strip"],
];

let fail = 0;
for (const [name, t] of Object.entries(themes)) {
  console.log(`\n${name}`);
  for (const [fg, bg, min, use] of PAIRS) {
    const r = ratio(t[fg], t[bg]);
    const ok = r >= min;
    if (!ok) fail++;
    console.log(`${ok ? "  ok " : "FAIL "} ${r.toFixed(2).padStart(5)}:1 (min ${min}) ${fg} on ${bg} · ${use}`);
  }
}
console.log(fail ? `\n${fail} failing pair(s)` : "\nAll pairs pass WCAG AA.");
process.exit(fail ? 1 : 0);
