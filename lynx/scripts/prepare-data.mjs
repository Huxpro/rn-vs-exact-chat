// `node scripts/prepare-data.mjs` (run from lynx/). Follows PROMPT.md rule 1: nothing computed from the messages is
// produced here (the hosts package data/messages.json itself, as a file). It writes
//   src/data/photos.json       the photos' aspect ratios (a real message carries its image's size)
// and copies the bitmaps the RN app ships (photos, the 16 generic waveform shapes, tails, ticks, play) into assets/,
// which the iOS and Android hosts package as plain files.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const here = new URL('..', import.meta.url).pathname;
const rnData = here + '../rn/src/data/';
const out = here + 'src/data/';
mkdirSync(out, { recursive: true });


const ratios = {};
for (const [, name, w, h] of readFileSync(rnData + 'photos.ts', 'utf8').matchAll(/'(photo_\d+\.jpg)'.*ratio: (\d+) \/ (\d+)/g)) ratios[name] = +w / +h;
writeFileSync(out + 'photos.json', JSON.stringify(ratios));

const assets = here + 'assets/';
for (const dir of ['photos', 'waves', 'ui']) {
  rmSync(assets + dir, { recursive: true, force: true });
  cpSync(rnData + dir, assets + dir, { recursive: true });
}
console.log(`photos ${Object.keys(ratios).length}`);
