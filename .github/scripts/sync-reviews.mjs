#!/usr/bin/env node
// Keeps _data/reviews.yml (the Google rating + review count shown on the site
// and in its structured data) in step with the live Google Business Profile.
// No dependencies (Node 20+). Run daily by .github/workflows/reviews-sync.yml.
//
// Needs the secret GOOGLE_API_KEY: a Google Cloud API key with "Places API
// (New)" enabled (about 30 lookups a month, well inside Google's free monthly usage).
// Without the key it exits cleanly and changes nothing.
//
// Optional repo variable GOOGLE_PLACE_ID pins the exact listing; otherwise it
// searches by name and only accepts a result named "Sriparna Infotech" with a
// Barasat / 700126 address.
//
// Safety: refuses to write a rating outside 1-5, or a count that dropped by
// more than 5 at once (Google sometimes hides reviews briefly); such cases
// fail the run instead so the owner hears about it.
import fs from "node:fs";

const FILE = "_data/reviews.yml";
const key = process.env.GOOGLE_API_KEY;
const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const say = (s) => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, s + "\n"); };

if (!key) {
  say("Skipped: add a GOOGLE_API_KEY repository secret (Places API (New) enabled) to sync the Google review count automatically.");
  out("changed", "false");
  process.exit(0);
}

const FIELDS = "id,displayName,formattedAddress,rating,userRatingCount";
const headers = { "content-type": "application/json", "x-goog-api-key": key };
let place;
if (process.env.GOOGLE_PLACE_ID) {
  const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(process.env.GOOGLE_PLACE_ID)}`,
    { headers: { ...headers, "x-goog-fieldmask": FIELDS } });
  if (!r.ok) { say(`Places API error ${r.status}: ${(await r.text()).slice(0, 300)}`); process.exit(1); }
  place = await r.json();
} else {
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { ...headers, "x-goog-fieldmask": FIELDS.split(",").map((f) => "places." + f).join(",") },
    body: JSON.stringify({ textQuery: "Sriparna Infotech Nabapally Barasat", regionCode: "IN", languageCode: "en" }),
  });
  if (!r.ok) { say(`Places API error ${r.status}: ${(await r.text()).slice(0, 300)}`); process.exit(1); }
  const j = await r.json();
  place = (j.places || []).find((p) => /sriparna/i.test(p.displayName?.text || "") && /barasat|700126/i.test(p.formattedAddress || ""));
  if (!place) { say(`No matching "Sriparna Infotech" listing found. Results: ${JSON.stringify((j.places || []).map((p) => p.displayName?.text))}`); process.exit(1); }
  say(`Found listing ${place.displayName.text} (place id ${place.id}). Tip: save it as the GOOGLE_PLACE_ID repository variable.`);
}

const rating = Number(place.rating), count = Number(place.userRatingCount);
const yml = fs.readFileSync(FILE, "utf8");
const oldCount = Number((yml.match(/^count:\s*(\d+)/m) || [])[1]);
const oldRating = (yml.match(/^rating:\s*"?([\d.]+)"?/m) || [])[1];

if (!(rating >= 1 && rating <= 5) || !Number.isInteger(count) || count < 1) {
  say(`Refusing implausible data from Google: rating=${place.rating} count=${place.userRatingCount}`); process.exit(1);
}
if (oldCount && count < oldCount - 5) {
  say(`Review count fell from ${oldCount} to ${count}. Not updating automatically; check the Google Business Profile.`); process.exit(1);
}

const newRating = rating.toFixed(1);
if (String(oldRating) === newRating && oldCount === count) {
  say(`No change: ${newRating} stars, ${count} reviews.`); out("changed", "false"); process.exit(0);
}
const next = yml
  .replace(/^rating:.*$/m, `rating: "${newRating}"  # keep quoted so it prints as ${newRating}`)
  .replace(/^count:.*$/m, `count: ${count}`);
fs.writeFileSync(FILE, next);
say(`Updated: ${oldRating} -> ${newRating} stars, ${oldCount} -> ${count} reviews.`);
out("changed", "true");
out("summary", `${newRating} stars, ${count} reviews`);
