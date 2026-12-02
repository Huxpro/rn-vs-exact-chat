// Build-time data prep: `node scripts/prepare-data.mjs` (run from lynx/).
// Same rows as rn/scripts/build-rows.mjs (day separators, grouping, "HH:MM"), written for the Lynx bundle:
//   src/data/rows.json  all 10,000 rows + the incoming pool (background thread only)
//   src/data/tail.json  the last INITIAL rows (main thread: Instant First-Frame Rendering needs only these)
//   src/data/photos.json aspect ratios
// and copies the bitmaps the RN app ships (photos, waveforms, tails, ticks, play) into assets/,
// which the iOS and Android hosts package as plain files.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const here = new URL('..', import.meta.url).pathname;
const rnData = here + '../rn/src/data/';
const out = here + 'src/data/';
mkdirSync(out, { recursive: true });

const msgs = JSON.parse(readFileSync(here + '../data/messages.json', 'utf8'));
const DAY = 86_400_000;
const pad = (n) => (n < 10 ? '0' + n : '' + n);
const rows = [];
const incoming = [];
for (const m of msgs) {
  const ms = Date.parse(m.timestamp);
  const day = Math.floor(ms / DAY);
  const last = rows[rows.length - 1];
  let first = true;
  if (!last || last.day !== day) rows.push({ kind: 'day', key: 'd' + day, day });
  else if (last.kind === 'msg' && last.m.author === m.author) {
    first = false;
    last.tail = false;
  }
  const d = new Date(ms);
  const { timestamp, ...rest } = m;
  if (m.author === 'them' && m.type === 'text') incoming.push(rows.length);
  rows.push({ kind: 'msg', key: '' + m.id, m: rest, day, time: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()), first, tail: true });
}
const INITIAL = 200; // keep in sync with src/chat.ts
writeFileSync(out + 'rows.json', JSON.stringify({ rows, incoming }));
writeFileSync(out + 'tail.json', JSON.stringify({ total: rows.length, rows: rows.slice(-INITIAL), incoming: incoming.filter((i) => i >= rows.length - INITIAL) }));

const ratios = {};
for (const [, name, w, h] of readFileSync(rnData + 'photos.ts', 'utf8').matchAll(/'(photo_\d+\.jpg)'.*ratio: (\d+) \/ (\d+)/g)) ratios[name] = +w / +h;
writeFileSync(out + 'photos.json', JSON.stringify(ratios));

const assets = here + 'assets/';
for (const dir of ['photos', 'waves', 'ui']) {
  rmSync(assets + dir, { recursive: true, force: true });
  cpSync(rnData + dir, assets + dir, { recursive: true });
}
console.log(`rows ${rows.length}, incoming pool ${incoming.length}, photos ${Object.keys(ratios).length}`);
