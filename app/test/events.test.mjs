// Run: node app/test/events.test.mjs
// Checks automatic P1-P10 picks against frames picked by eye on three real swings.
import { readFileSync } from 'node:fs';
import { detectPositions } from '../js/events.js';

const MAX_ERR = { P1: 6, P2: 6, P3: 4, P4: 5, P5: 4, P6: 2, P7: 1, P8: 2, P9: 4, P10: 30 };
let failed = 0;
for (const name of ['outdoor-driver-slowmo', 'outdoor-iron-slowmo', 'indoor-lefty-realtime']) {
  const fx = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url)));
  const { positions } = detectPositions(fx.frames);
  const got = positions.map(i => i + 1); // fixtures use 1-based frame numbers
  const errs = got.map((g, i) => g - fx.truth[i]);
  const bad = errs.map((e, i) => (Math.abs(e) > MAX_ERR[`P${i + 1}`] ? `P${i + 1}` : null)).filter(Boolean);
  console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name.padEnd(22)} picked ${got.join(',')}  off by ${errs.join(',')}`);
  if (bad.length) failed++;
}
process.exit(failed ? 1 : 0);
