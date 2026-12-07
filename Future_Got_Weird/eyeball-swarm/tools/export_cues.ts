// Export the picture's event times for the mix: every effect in tools/make_audio.py is placed from these, so sound and
// picture share one timeline.
// usage: cd source && npx esbuild ../tools/export_cues.ts --bundle --platform=node --outfile=/tmp/cues.js --log-level=error && node /tmp/cues.js ../audio/cues.json
import * as fs from 'fs';
import {basis, proj} from '../source/src/core/three';
import {DUR, word} from '../source/src/lib';
import {CUT2, CUT3, CUT4, FIELD2, FIELD4, PER, TICKS, T_COMPRESS, T_LAND, T_COAT, heroPhi, heroX} from '../source/src/shots';
import {T_PULL, T_WIDE_A, T_DIVE, T_DIVE_END} from '../source/src/scenes/opening';
import {PASS_IN, PASS_OUT} from '../source/src/scenes/closePass';
import {ANT_T} from '../source/src/scenes/pitcher';
import {camB, FORK_J, SWARM_ARRIVALS} from '../source/src/scenes/compare';
import {tipPt} from '../source/src/gel/helix';
import {HUD_OUT} from '../source/src/scenes/hud';

const r3 = (x: number) => Math.round(x * 1000) / 1000;
// when the coated tip reaches and clears the fork on screen (the smooth sweep peaks there)
let reach = 0, clear = 0;
for (let t = CUT4; t < CUT4 + 4; t += 1 / 120) {
  const B = basis(camB(t));
  const J = proj(B, FORK_J), tip = proj(B, tipPt({c: [heroX(t), 0, 0], ax: [1, 0, 0], phi: heroPhi(t)}));
  if (!reach && tip.x >= J.x - 20) reach = t;
  if (!clear && tip.x >= J.x + 120) { clear = t; break; }
}
const footfalls: number[] = [];
for (let k = 0; ; k++) {
  const t = ANT_T.walk0 + (k * ANT_T.per) / 2;
  if (t > ANT_T.ins - 0.08) break;
  if (t > 16.0) footfalls.push(r3(t));
}
const cues = {
  DUR, CUT2, CUT3, CUT4, FIELD2, FIELD4, PER, ticks: TICKS.map(([t, a]) => [r3(t), a]),
  open: {pull: T_PULL, wide: T_WIDE_A, dive: T_DIVE, dive_end: T_DIVE_END, pass_in: PASS_IN, pass_out: PASS_OUT},
  coated: {coat: T_COAT, reach: r3(reach), clear: r3(clear)},
  ant: {...ANT_T, footfalls},
  journey: {compress: T_COMPRESS, land: T_LAND, retina: word('retina').start, arrivals: SWARM_ARRIVALS.map(r3), hud_out: HUD_OUT},
};
fs.writeFileSync(process.argv[2], JSON.stringify(cues, null, 1));
console.log('cues ->', process.argv[2], JSON.stringify(cues.coated), footfalls.length, 'footfalls');
