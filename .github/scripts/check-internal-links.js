#!/usr/bin/env node
// Verifies every internal href="/..." link across the site's HTML resolves
// to a real page, using the same URL scheme GitHub Pages serves this Jekyll
// site with (e.g. /about -> about.html). No network calls, no dependencies
// beyond Node's built-ins, so it can't flake on third-party sites being
// slow, rate-limiting, or down.

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");

function listHtmlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".html"))
    .map((f) => path.join(dir, f));
}

// Pages live at the root, the Digital Tools in tools/ (served as
// /tools/<slug>), Bengali pages in bn/ and bn/tools/, and the tips articles
// in tips/. Shared markup lives in _includes/ and _layouts/.
const PAGE_DIRS = ["", "tools", "bn", "bn/tools", "tips"];
const files = [
  ...PAGE_DIRS.flatMap((d) => listHtmlFiles(path.join(ROOT, d))),
  ...listHtmlFiles(path.join(ROOT, "_includes")),
  ...listHtmlFiles(path.join(ROOT, "_layouts")),
];

const existingPages = new Set(
  PAGE_DIRS.flatMap((d) =>
    listHtmlFiles(path.join(ROOT, d)).map((f) =>
      path.relative(ROOT, f).split(path.sep).join("/").replace(/\.html$/, "")
    )
  )
);

const hrefRe = /href="(\/[^"#]*)(#[^"]*)?"/g;
let checked = 0;
let broken = 0;

for (const file of files) {
  const content = fs.readFileSync(file, "utf8");
  let match;
  while ((match = hrefRe.exec(content)) !== null) {
    // Drop any query string (e.g. the ?v=<build> cache-buster on theme.css):
    // it never changes which file GitHub Pages serves.
    const rawPath = match[1].split("?")[0];
    const rel = rawPath.replace(/^\//, "");
    const slug = rel.replace(/\.html$/, "");
    // Liquid-built links (e.g. /tools/{{ t.slug }}) are checked below
    // against _data/tools.yml instead.
    if (rawPath.includes("{{")) continue;
    checked++;
    if (slug === "") continue; // homepage

    // Links to real files on disk (stylesheets, scripts, images) are valid
    // targets even though they are not pages -- resolve them directly.
    if (/\.[a-z0-9]+$/i.test(rel) && !rel.endsWith(".html")) {
      if (!fs.existsSync(path.join(ROOT, rel))) {
        broken++;
        console.error(
          `Broken asset link: href="${rawPath}" in ${path.relative(ROOT, file)}`
        );
      }
      continue;
    }

    if (!existingPages.has(slug)) {
      broken++;
      console.error(
        `Broken internal link: href="${rawPath}${match[2] || ""}" in ${path.relative(ROOT, file)}`
      );
    }
  }
}

// Every Digital Tools catalogue entry must have its page.
const toolsYml = path.join(ROOT, "_data", "tools.yml");
if (fs.existsSync(toolsYml)) {
  for (const m of fs.readFileSync(toolsYml, "utf8").matchAll(/^- slug:\s*([a-z0-9-]+)\s*$/gm)) {
    checked++;
    if (!existingPages.has("tools/" + m[1])) {
      broken++;
      console.error(`Missing tool page: tools/${m[1]}.html (listed in _data/tools.yml)`);
    }
  }
  // Entries with `bn_page: true` must have their Bengali copy in bn/tools/.
  for (const m of fs.readFileSync(toolsYml, "utf8").matchAll(/^- slug:\s*([a-z0-9-]+)\s*\n\s+bn_page:\s*true\s*$/gm)) {
    checked++;
    if (!existingPages.has("bn/tools/" + m[1])) {
      broken++;
      console.error(`Missing Bengali tool page: bn/tools/${m[1]}.html (bn_page: true in _data/tools.yml)`);
    }
  }
}

console.log(`Checked ${checked} internal links across ${files.length} files.`);
if (broken > 0) {
  console.error(`${broken} broken internal link(s) found.`);
  process.exit(1);
}
console.log("No broken internal links found.");
