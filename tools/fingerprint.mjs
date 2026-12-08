// Split the public monthly accuracy record (CSV from /api/bias/monthly?format=csv) into one file per month,
// fingerprint each with SHA-256, and stamp each file with OpenTimestamps.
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

const byMonth = new Map();
for (const r of rows) {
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
