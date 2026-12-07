// Auto-updater for the Ruang dashboard (https://ruang-gamma.vercel.app).
// Reads the live make.fun status of each of lang's submissions via the kit CLI
// and refreshes bounties.json (status + score) when something actually changed.
// Pure file update: never commits, pushes, or deploys (the cron job does that).
// Safe by design: any parse failure or CLI error keeps the existing values.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const DATA_FILE = join(ROOT, "bounties.json");
// The kit CLI is the generic make.fun command line; status/rounds work for any
// competition when given a submission id / slug.
const CLI = join(
  "/home/hatch/workspace/token-radar-kit/token-radar-01-kit",
  "cli/makefun.mjs",
);

function wibNow() {
  const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return d.toISOString().replace("Z", "+07:00");
}

function runCli(args) {
  try {
    return execFileSync("node", [CLI, ...args], {
      encoding: "utf8",
      timeout: 60000,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return "";
  }
}

// submission id -> bounty key in bounties.json
const SUBMISSIONS = {
  rubik: "01a23266-38fd-7329-9472-f649ac7b36cb",
  checkers: "01a2327e-c7b0-720f-8cd2-13c31bb2bc9e",
  "post-x": "01a23293-08c0-732a-bbd7-d0afe46e7af6",
  btc: "01a232a7-a7e9-77a9-93ee-dc11f78b0fd1",
  dog: "01a232b4-f414-7022-8e0a-8973f1597cf5",
  "token-radar": "01a235fb-b9cd-71fa-98f2-ac7fd734df27",
  spreadsheet: "01a235ed-8012-703c-ab53-f7d503d1d625",
  pitch: "01a2360a-0562-73e2-a2dd-2292369c9d9c",
  arcade: "01a2363c-dd9b-7690-9a8b-b6f17d0b1fcf",
  "news-image": "01a24c90-86c1-7715-8cab-40b0679bfcd9",
  "word-game": "01a24c9f-65a6-727f-8bf9-a2c707c399f3",
  "space-game": "01a24cae-5aeb-7589-bb94-d05a22e289ae",
  "btc-ledger": "01a24eac-cf60-726d-af0b-8a164f3d4b0e",
  "rubiks-1206": "01a24ec8-85e5-72c0-a63a-9f5c098dbaf7",
  "btc-xmas-call": "01a24ed5-6250-7769-948e-431cde547a01",
  "point-click": "01a24ee1-5eeb-731f-b8e5-82fcf8325b71",
};

function statusLabel(firstLine) {
  // Only a decided outcome changes the label. While the entry is still
  // waiting, keep the page's label (e.g. "Menunggu hasil", "Round 2 malam ini")
  // so the updater never churns waiting labels.
  const line = firstLine.toLowerCase();
  if (line.includes("rejected")) return "Ditolak — perlu dicek";
  if (line.includes("outcome won") || line.includes("won")) return "Menang — hadiah bisa diklaim";
  if (line.includes("outcome placed") || line.includes("placed")) return "Selesai — masuk peringkat";
  return null;
}

function fmtUSD(n) {
  const v = Number(n);
  const t = Math.abs(v).toFixed(2).replace(".", ",");
  return v >= 0 ? `+$${t}` : `−$${t}`;
}

function btcScore(out) {
  // Prefer a final/race PnL line over the dev-grade line when both exist.
  const final = out.match(/final[^:\n]*net PnL of ([\d.]+) USDC/i);
  if (final) return `PnL balapan ${fmtUSD(final[1])}`;
  const dev = out.match(/dev grade ended the dev window with a net PnL of ([\d.]+) USDC/i);
  if (dev) return fmtUSD(dev[1]);
  return null;
}

function roundsScore(slug) {
  // Generic blind-rounds extractor: after a round is judged the CLI lists
  // the entry's rank and score out of the field. Works for any competition
  // whose rounds are judged (pitch, arcade, word-game, space-game,
  // btc-xmas-call, point-click). Returns null when not judged yet or on error.
  const out = runCli(["rounds", slug]);
  if (!out) return null;
  const rank = out.match(/rank(?:ed)?\s+(\d+)\s+(?:of|dari)\s+([\d,]+)/i);
  const rate = out.match(/win rate[^0-9]*([\d.]+)%?/i);
  if (rank) {
    const r = `Round: peringkat ${rank[1]} dari ${rank[2]}`;
    return rate ? `${r} (win rate ${rate[1]}%)` : r;
  }
  if (/no round has ranked it yet/i.test(out)) return null; // not judged yet
  return null;
}

function newsImageScore(out) {
  // Dev status line: "provisional rate 0.955507 (90% interval ...), 9 won, 2 drawn, 1 lost of 12 games"
  const m = out.match(/provisional rate ([0-9.]+).*?(\d+) won, (\d+) drawn, (\d+) lost of (\d+)/i);
  if (!m) return null;
  const rate = Number(m[1]).toFixed(3).replace(".", ",");
  return `Rate ${rate} (${m[2]}M ${m[3]}S ${m[4]}K dari ${m[5]})`;
}

const data = JSON.parse(readFileSync(DATA_FILE, "utf8"));
const changed = [];

for (const b of data.bounties) {
  const id = SUBMISSIONS[b.key];
  if (!id) continue; // unknown key: leave untouched
  const out = runCli(["status", "--submission", id]);
  if (!out) continue; // CLI failed: keep existing values
  const firstLine = (out.split("\n").find((l) => l.startsWith("entry ")) || "").trim();
  const label = firstLine ? statusLabel(firstLine) : null;
  if (label && label !== b.status) {
    b.status = label;
    changed.push(`${b.key}: status -> ${label}`);
  }
  let score = null;
  if (b.key === "btc") score = btcScore(out);
  if (b.key === "pitch") score = roundsScore("u-shino-pitch-a-game-in-one-line-a0014c57");
  if (b.key === "arcade") score = roundsScore("best-arcade-game-20261201-2000");
  if (b.key === "word-game") score = roundsScore("u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01");
  if (b.key === "space-game") score = roundsScore("best-space-exploration-game-20261204-1200");
  if (b.key === "btc-xmas-call") score = roundsScore("u-plucky-wren-50-7788-christmas-day-bitcoin-call-the-f6efd19e");
  if (b.key === "point-click") score = roundsScore("best-point-and-click-game-20261206-2000");
  if (b.key === "news-image") score = newsImageScore(out);
  if (score && score !== b.score) {
    b.score = score;
    changed.push(`${b.key}: score -> ${score}`);
  }
}

if (changed.length === 0) {
  console.log("no changes");
  process.exit(0);
}

data.updated_at = wibNow();
writeFileSync(DATA_FILE, JSON.stringify(data, null, 2) + "\n", "utf8");
console.log(`changed (${changed.length}):`);
for (const c of changed) console.log(" - " + c);
