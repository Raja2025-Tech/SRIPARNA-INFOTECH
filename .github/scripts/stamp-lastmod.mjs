#!/usr/bin/env node
// Sets `last_modified_at: YYYY-MM-DD` in the front matter of each page given
// on the command line, so sitemap.xml publishes a real <lastmod> for it.
// Run by .github/workflows/auto-maintain.yml for the pages a push changed
// (it passes only pages whose diff touched more than this one line, so its
// own stamping commit never re-stamps). No dependencies (Node 20+).
//
//   node .github/scripts/stamp-lastmod.mjs 2026-12-13 about.html index.html
import { readFileSync, writeFileSync } from "node:fs";

const [date, ...files] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) {
  console.error("usage: stamp-lastmod.mjs YYYY-MM-DD page.html ...");
  process.exit(2);
}
let changed = 0;
for (const f of files) {
  const s = readFileSync(f, "utf8");
  if (!s.startsWith("---\n")) { console.log(`${f}: no front matter, skipped`); continue; }
  const end = s.indexOf("\n---", 3);
  if (end < 0) { console.log(`${f}: unterminated front matter, skipped`); continue; }
  let fm = s.slice(0, end);
  if (/^sitemap:\s*false\s*$/m.test(fm)) { console.log(`${f}: not in sitemap, skipped`); continue; }
  const line = `last_modified_at: ${date}`;
  fm = /^last_modified_at:.*$/m.test(fm) ? fm.replace(/^last_modified_at:.*$/m, line) : `${fm}\n${line}`;
  const out = fm + s.slice(end);
  if (out !== s) { writeFileSync(f, out); changed++; console.log(`${f}: ${line}`); }
}
console.log(`${changed} page(s) stamped`);
