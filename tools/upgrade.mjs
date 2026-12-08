// Upgrade pending OpenTimestamps proofs once Bitcoin has confirmed them, and say which are complete.
// A proof that already carries a Bitcoin attestation is left exactly as it is, so a published
// proof file changes at most once: from pending to complete.
// Usage: node upgrade.mjs <repo dir>
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const OpenTimestamps = require("opentimestamps");
const repo = process.argv[2];
if (!repo) throw new Error("usage: node upgrade.mjs <repo dir>");

let changedAny = false;
for (const f of readdirSync(join(repo, "proofs")).filter((f) => f.endsWith(".ots")).sort()) {
  const path = join(repo, "proofs", f);
  const detached = OpenTimestamps.DetachedTimestampFile.deserialize(readFileSync(path));
  const before = (OpenTimestamps.info(detached).match(/BitcoinBlockHeaderAttestation\((\d+)\)/) ?? [])[1];
  if (before) {
    console.log(f, `complete (Bitcoin block ${before}), left as is`);
    continue;
  }
  let changed = false;
  try {
    changed = await OpenTimestamps.upgrade(detached);
  } catch (e) {
    console.log(f, "upgrade failed:", String(e?.message ?? e).slice(0, 120));
    continue;
  }
  if (changed) {
    writeFileSync(path, Buffer.from(detached.serializeToBytes()));
    changedAny = true;
  }
  const info = OpenTimestamps.info(detached);
  const complete = /BitcoinBlockHeaderAttestation/.test(info);
  const block = (info.match(/BitcoinBlockHeaderAttestation\((\d+)\)/) ?? [])[1];
  console.log(f, changed ? "upgraded" : "unchanged", complete ? `complete (Bitcoin block ${block})` : "still pending");
}
console.log(changedAny ? "changed" : "no change");
