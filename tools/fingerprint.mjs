// Split the public monthly accuracy record (CSV from /api/bias/monthly?format=csv) into one file per month,
// fingerprint each with SHA-256, and stamp each file with OpenTimestamps. Only the rows of the comparison
// with the National Weather Service's modeled WBGT (ref_source nws, ref_tier C) are filed; see below.
// Usage: node fingerprint.mjs <source.csv> <repo dir> <published YYYY-MM-DD>
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const [source, repo, published] = process.argv.slice(2);
if (!source || !repo || !/^\d{4}-\d{2}-\d{2}$/.test(published ?? "")) throw new Error("usage: node fingerprint.mjs <source.csv> <repo> <YYYY-MM-DD>");

const raw = readFileSync(source, "utf8");
if (raw.includes("\r")) throw new Error("source has CR characters; expected LF only");
const lines = raw.split("\n");
const header = lines[0];
if (!header.startsWith("month_start,")) throw new Error("unexpected header");
const rows = lines.slice(1).filter((l) => l.length > 0);

// This repository files one comparison: WetBulbTracker's WBGT against the National Weather Service's
// modeled WBGT (ref_source nws, reference tier C), the record its README describes. A row of any other
// reference is left out of every file here and counted without its values, so nothing of another kind
// is published here until this script is changed on purpose.
function cells(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch !== '"') cur += ch;
      else if (line[i + 1] === '"') { cur += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}
const columns = cells(header);
const SOURCE = columns.indexOf("ref_source");
const TIER = columns.indexOf("ref_tier");
if (SOURCE < 0 || TIER < 0) throw new Error("header lacks ref_source or ref_tier");
const filed = rows.filter((r) => {
  const c = cells(r);
  return c[SOURCE] === "nws" && c[TIER] === "C";
});
const leftOut = rows.length - filed.length;
if (leftOut > 0) console.log(`left out ${leftOut} row(s) of another reference; this repository files only the NWS comparison`);
// A source with rows but none of this comparison is a change to look at, not a month to skip quietly.
if (rows.length > 0 && filed.length === 0) throw new Error("the source holds no NWS comparison rows; nothing filed");

const byMonth = new Map();
for (const r of filed) {
  const m = r.slice(0, 10);
  if (!/^\d{4}-\d{2}-01$/.test(m)) throw new Error(`bad month_start: ${r.slice(0, 20)}`);
  if (!byMonth.has(m)) byMonth.set(m, []);
  byMonth.get(m).push(r);
}

mkdirSync(join(repo, "months"), { recursive: true });
mkdirSync(join(repo, "proofs"), { recursive: true });
const OpenTimestamps = require("opentimestamps");

const fingerprints = [];
for (const [m, list] of [...byMonth.entries()].sort()) {
  const ym = m.slice(0, 7);
  const name = `months/${ym}.csv`;
  // Header plus that month's rows, in the order the endpoint served them; UTF-8, LF, a final newline.
  const body = `${header}\n${list.join("\n")}\n`;
  const path = join(repo, name);
  if (existsSync(path) && readFileSync(path, "utf8") !== body) throw new Error(`${name} exists with different content; never overwrite a published month`);
  writeFileSync(path, body);
  const bytes = readFileSync(path);
  const sha = createHash("sha256").update(bytes).digest("hex");
  const proof = join(repo, "proofs", `${ym}.csv.ots`);
  if (!existsSync(proof)) {
    const detached = OpenTimestamps.DetachedTimestampFile.fromBytes(new OpenTimestamps.Ops.OpSHA256(), bytes);
    await OpenTimestamps.stamp(detached);
    writeFileSync(proof, Buffer.from(detached.serializeToBytes()));
  }
  fingerprints.push({ month: ym, file: name, sha256: sha, rows: list.length, first_published: published });
  console.log(ym, list.length, "rows", sha);
}

const fpPath = join(repo, "fingerprints.csv");
const existing = existsSync(fpPath) ? readFileSync(fpPath, "utf8").split("\n").filter(Boolean).slice(1) : [];
const known = new Map(existing.map((l) => [l.split(",")[0], l]));
for (const f of fingerprints) {
  const line = [f.month, f.file, f.sha256, f.rows, f.first_published].join(",");
  const prev = known.get(f.month);
  if (prev && prev.split(",")[2] !== f.sha256) throw new Error(`${f.month}: fingerprint differs from the published one`);
  if (!prev) known.set(f.month, line);
}
writeFileSync(fpPath, `month,file,sha256,rows,first_published\n${[...known.entries()].sort().map(([, l]) => l).join("\n")}\n`);
console.log("ok");
