#!/usr/bin/env node
// Website autopilot health check. No dependencies (Node 20+).
//
//   node .github/scripts/site-health.mjs            daily checks
//   node .github/scripts/site-health.mjs --weekly   daily checks + PageSpeed
//                                                   scores + workflow keepalive
//
// Environment:
//   SITE_URL           site to check (default https://sriparnainfotech.com)
//   GITHUB_TOKEN       + GITHUB_REPOSITORY: open/close alert issues, read the
//                      Pages build status, post the weekly report. Without
//                      them the script only prints its report (local runs).
//   WAIT_FOR_DEPLOY    commit SHA; first wait (up to 12 min) for GitHub Pages
//                      to finish building that commit, then check. Set on push.
//   GOOGLE_API_KEY     optional; PageSpeed Insights API key. Without it the
//                      weekly speed test uses Google's shared anonymous quota,
//                      which often refuses requests.
//
// What happens on GitHub:
//   - Any FAIL opens one issue "Website problem detected" assigned to the repo
//     owner (GitHub emails / pushes it). While problems last, the issue body is
//     kept current and a comment is added only when the set of problems changes.
//   - When everything passes again the issue gets a comment and is closed.
//   - --weekly also comments the PageSpeed scores on one long-lived
//     "Weekly website report" issue, and re-enables the scheduled workflows so
//     GitHub's 60-day inactivity rule never switches them off.
import tls from "node:tls";
import fs from "node:fs";

const SITE = (process.env.SITE_URL || "https://sriparnainfotech.com").replace(/\/$/, "");
const CANON = "https://sriparnainfotech.com";
const WEEKLY = process.argv.includes("--weekly");
const GH = process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY
  ? { token: process.env.GITHUB_TOKEN, repo: process.env.GITHUB_REPOSITORY } : null;
const PHONE = "7003872122";
const SCHEDULED_WORKFLOWS = ["site-health.yml", "reviews-sync.yml"];
const ALERT_TITLE = "🚨 Website problem detected";
const REPORT_TITLE = "📊 Weekly website report";

const results = [];
const add = (area, ok, detail, level = "fail") =>
  results.push({ area, ok, detail, level: ok ? "ok" : level });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, { tries = 3, timeout = 20000 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    const t0 = Date.now();
    try {
      const res = await fetch(url, {
        redirect: "follow", signal: AbortSignal.timeout(timeout),
        headers: { "user-agent": "SriparnaInfotech-SiteHealth/1.0 (+github actions)" },
      });
      const body = await res.text();
      // GitHub Pages occasionally answers a single request with 5xx; retry
      // before reporting, so a momentary blip does not open an alert issue.
      if (res.status >= 500 && i < tries - 1) { last = new Error(`HTTP ${res.status}`); await sleep(15000 * (i + 1)); continue; }
      return { status: res.status, body, ms: Date.now() - t0, type: res.headers.get("content-type") || "" };
    } catch (e) {
      last = e;
      await sleep(2000 * (i + 1));
    }
  }
  return { status: 0, body: "", ms: 0, error: String(last && last.message || last) };
}
const local = (u) => u.replace(CANON, SITE);

// ---------- checks ----------
async function checkPages() {
  const sm = await get(`${SITE}/sitemap.xml`);
  if (sm.status !== 200) { add("Sitemap", false, `sitemap.xml returned ${sm.status || sm.error}`); return []; }
  const locs = [...sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  add("Sitemap", locs.length >= 5, `${locs.length} pages listed`);

  const assets = new Set();
  for (const loc of locs) {
    const r = await get(local(loc));
    const name = loc.replace(CANON, "") || "/";
    if (r.status !== 200) { add(`Page ${name}`, false, `HTTP ${r.status || r.error}`); continue; }
    const h = r.body, problems = [];
    const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
    if (!title.trim()) problems.push("missing <title>");
    if (!/<meta name="description" content="[^"]{30,}"/.test(h)) problems.push("missing/short meta description");
    const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
    if (canon !== loc) problems.push(`canonical is ${canon || "missing"}`);
    if (/<meta name="robots" content="[^"]*noindex/.test(h)) problems.push("page is noindex but listed in sitemap");
    if (!/<h1[\s>]/.test(h)) problems.push("no <h1>");
    const body = h.slice(h.indexOf("<body"));
    if (/\{%|\{\{/.test(body.replace(/<script[\s\S]*?<\/script>/g, ""))) problems.push("raw Liquid {% / {{ visible in page (build problem)");
    if (!h.includes(PHONE)) problems.push("phone number missing");
    for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try { JSON.parse(m[1]); } catch (e) { problems.push("invalid JSON-LD: " + e.message.slice(0, 80)); }
    }
    add(`Page ${name}`, problems.length === 0, problems.length ? problems.join("; ") : `OK (${r.ms} ms)`);
    if (name === "/" && r.ms > 4000) add("Homepage response time", false, `${r.ms} ms`, "warn");
    for (const m of h.matchAll(/(?:src|href)="(\/[^"#]*)"/g)) {
      const p = m[1].split("?")[0];
      if (/\.(css|js|webp|png|jpg|jpeg|svg|ico|woff2|webm|webmanifest|vcf)$/i.test(p)) assets.add(p);
    }
    for (const m of h.matchAll(/srcset="([^"]+)"/g))
      for (const part of m[1].split(",")) { const p = part.trim().split(/\s+/)[0]; if (p.startsWith("/")) assets.add(p.split("?")[0]); }
  }

  const broken = [];
  for (const a of assets) {
    const r = await get(SITE + a, { tries: 2 });
    if (r.status !== 200) broken.push(`${a} (${r.status || r.error})`);
  }
  add("Files (CSS, JS, images, fonts)", broken.length === 0,
    broken.length ? `missing: ${broken.join(", ")}` : `${assets.size} files all load`);

  const nf = await get(`${SITE}/__health-check-missing-page`, { tries: 1 });
  add("404 page", nf.status === 404 && nf.body.includes(PHONE),
    nf.status === 404 ? (nf.body.includes(PHONE) ? "custom 404 page served" : "404 page is the plain default") : `expected 404, got ${nf.status}`, "warn");
  return locs;
}

function checkTls() {
  if (!SITE.startsWith("https://")) return Promise.resolve();
  const host = new URL(SITE).hostname;
  return new Promise((resolve) => {
    const s = tls.connect({ host, port: 443, servername: host, timeout: 15000 }, () => {
      const cert = s.getPeerCertificate();
      const days = Math.floor((new Date(cert.valid_to) - Date.now()) / 864e5);
      add("HTTPS certificate", days >= 14, `valid for ${days} more days (renews automatically via GitHub Pages)`, days >= 7 ? "warn" : "fail");
      s.end(); resolve();
    });
    s.on("error", (e) => { add("HTTPS certificate", false, e.message); resolve(); });
    s.on("timeout", () => { add("HTTPS certificate", false, "TLS timeout"); s.destroy(); resolve(); });
  });
}

async function gh(path, opts = {}) {
  const res = await fetch(`https://api.github.com/repos/${GH.repo}${path}`, {
    ...opts,
    headers: { authorization: `Bearer ${GH.token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", ...(opts.headers || {}) },
  });
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, json };
}

async function checkPagesBuild() {
  if (!GH) return;
  const r = await gh("/pages/builds/latest");
  if (r.status !== 200) { add("GitHub Pages build", false, `could not read build status (HTTP ${r.status})`, "warn"); return; }
  const b = r.json;
  if (b.status === "errored") add("GitHub Pages build", false, `last build FAILED: ${b.error && b.error.message || "see Actions tab"}. The site still shows the previous version.`);
  else add("GitHub Pages build", true, `last build ${b.status} (${(b.commit || "").slice(0, 7)})`);
}

async function pagespeed() {
  const out = [];
  for (const strategy of ["mobile", "desktop"]) {
    const q = new URLSearchParams({ url: CANON + "/", strategy });
    for (const c of ["performance", "accessibility", "best-practices", "seo"]) q.append("category", c);
    if (process.env.GOOGLE_API_KEY) q.set("key", process.env.GOOGLE_API_KEY);
    const r = await get(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${q}`, { tries: 2, timeout: 120000 });
    if (r.status !== 200) {
      add(`PageSpeed (${strategy})`, false,
        r.status === 429 ? "Google's free shared quota was busy. Add a GOOGLE_API_KEY secret for reliable weekly scores." : `PageSpeed API returned ${r.status || r.error}`, "warn");
      continue;
    }
    const j = JSON.parse(r.body), cats = j.lighthouseResult.categories, a = j.lighthouseResult.audits;
    const s = Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, Math.round(v.score * 100)]));
    out.push({ strategy, s, lcp: a["largest-contentful-paint"]?.displayValue, cls: a["cumulative-layout-shift"]?.displayValue, fcp: a["first-contentful-paint"]?.displayValue });
    const perfMin = strategy === "mobile" ? 70 : 85;
    add(`PageSpeed (${strategy}) performance`, s.performance >= perfMin, `${s.performance}/100`, s.performance >= perfMin - 20 ? "warn" : "fail");
    for (const k of ["accessibility", "best-practices", "seo"])
      add(`PageSpeed (${strategy}) ${k}`, s[k] >= 90, `${s[k]}/100`, "warn");
  }
  return out;
}

async function keepalive() {
  if (!GH) return;
  for (const wf of SCHEDULED_WORKFLOWS) {
    const r = await gh(`/actions/workflows/${wf}/enable`, { method: "PUT" });
    if (![204, 404].includes(r.status)) add("Workflow keepalive", false, `${wf}: HTTP ${r.status}`, "warn");
  }
}

// ---------- reporting ----------
const icon = (r) => (r.level === "ok" ? "✅" : r.level === "warn" ? "⚠️" : "❌");
function table(rows) {
  return ["| | Check | Result |", "|---|---|---|", ...rows.map((r) => `| ${icon(r)} | ${r.area} | ${r.detail.replace(/\|/g, "\\|")} |`)].join("\n");
}

async function findIssue(title) {
  for (let page = 1; page <= 3; page++) {
    const r = await gh(`/issues?state=open&per_page=100&page=${page}`);
    if (r.status !== 200 || !r.json.length) return null;
    const hit = r.json.find((i) => !i.pull_request && i.title === title);
    if (hit) return hit;
  }
  return null;
}
async function ownerLogin() { return process.env.GITHUB_REPOSITORY_OWNER || GH.repo.split("/")[0]; }

async function syncAlert(fails, warns) {
  const open = await findIssue(ALERT_TITLE);
  const run = process.env.GITHUB_RUN_ID ? `\n\n[Check run log](https://github.com/${GH.repo}/actions/runs/${process.env.GITHUB_RUN_ID})` : "";
  if (fails.length) {
    const sig = fails.map((f) => f.area).sort().join("|");
    const body = `The automatic website check found problems on ${SITE} (${new Date().toUTCString()}).\n\n${table([...fails, ...warns])}\n\n` +
      `This issue updates itself and closes automatically once everything passes again.${run}\n\n<!-- sig:${sig} -->`;
    if (!open) {
      await gh("/issues", { method: "POST", body: JSON.stringify({ title: ALERT_TITLE, body, assignees: [await ownerLogin()], labels: ["site-health"] }) });
    } else {
      const prevSig = ((open.body || "").match(/<!-- sig:(.*?) -->/) || [])[1];
      await gh(`/issues/${open.number}`, { method: "PATCH", body: JSON.stringify({ body }) });
      if (prevSig !== sig) await gh(`/issues/${open.number}/comments`, { method: "POST", body: JSON.stringify({ body: `The problems changed:\n\n${table(fails)}${run}` }) });
    }
  } else if (open) {
    await gh(`/issues/${open.number}/comments`, { method: "POST", body: JSON.stringify({ body: `✅ All checks pass again (${new Date().toUTCString()}). Closing.${run}` }) });
    await gh(`/issues/${open.number}`, { method: "PATCH", body: JSON.stringify({ state: "closed", state_reason: "completed" }) });
  }
}

async function weeklyReport(speed) {
  let issue = await findIssue(REPORT_TITLE);
  if (!issue) {
    const r = await gh("/issues", { method: "POST", body: JSON.stringify({
      title: REPORT_TITLE, labels: ["report"], assignees: [await ownerLogin()],
      body: "Every Monday the website autopilot comments here with this week's PageSpeed scores and check results. Keep this issue open; subscribe to get the comments by email or in the GitHub app." }) });
    issue = r.json;
    if (!issue || !issue.number) return;
  }
  const sp = speed.length ? speed.map((x) =>
    `**${x.strategy}**: Performance ${x.s.performance} · Accessibility ${x.s.accessibility} · Best practices ${x.s["best-practices"]} · SEO ${x.s.seo} (FCP ${x.fcp}, LCP ${x.lcp}, CLS ${x.cls})`).join("\n\n")
    : "_PageSpeed scores unavailable this week (see table)._";
  const bad = results.filter((r) => r.level !== "ok");
  const summary = bad.length ? `${bad.length} item(s) need attention:\n\n${table(bad)}` : `All ${results.length} checks passed.`;
  await gh(`/issues/${issue.number}/comments`, { method: "POST", body: JSON.stringify({ body: `### Week of ${new Date().toISOString().slice(0, 10)}\n\n${sp}\n\n${summary}` }) });
}

async function waitForDeploy(sha) {
  if (!GH || !sha) return;
  const until = Date.now() + 12 * 60 * 1000;
  while (Date.now() < until) {
    const r = await gh("/pages/builds/latest");
    const b = r.json || {};
    if (r.status === 200 && b.commit === sha && ["built", "errored"].includes(b.status)) {
      console.log(`Pages build for ${sha.slice(0, 7)}: ${b.status}`);
      if (b.status === "built") await sleep(60000); // let the CDN pick it up
      return;
    }
    await sleep(20000);
  }
  add("GitHub Pages build", false, `no finished build for ${sha.slice(0, 7)} after 12 minutes`, "warn");
}

// ---------- main ----------
await waitForDeploy(process.env.WAIT_FOR_DEPLOY);
await checkPages();
await checkTls();
await checkPagesBuild();
let speed = [];
if (WEEKLY) { speed = await pagespeed(); await keepalive(); }

const fails = results.filter((r) => r.level === "fail");
const warns = results.filter((r) => r.level === "warn");
const report = `## Website check: ${fails.length ? `${fails.length} problem(s)` : "all good"}\n\n${table(results)}\n`;
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);

if (GH) {
  await syncAlert(fails, warns);
  if (WEEKLY) await weeklyReport(speed);
}
process.exit(fails.length ? 1 : 0);
