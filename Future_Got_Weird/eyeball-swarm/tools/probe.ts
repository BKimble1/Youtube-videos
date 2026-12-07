// Prints the screen gap between the helix tip and the Y-fork junction through shots 2 and 4 (the muted test).
// usage: npx esbuild tools/probe.ts --bundle --platform=node --outfile=/tmp/probe.js --log-level=error && node /tmp/probe.js
import {basis, proj} from '../source/src/core/three';
import {camB, FORK_J} from '../source/src/scenes/compare';
import {tipPt} from '../source/src/gel/helix';
import {bareState, CUT2, CUT4, heroPhi, heroX} from '../source/src/shots';

const B0 = basis(camB(0));
const J = proj(B0, FORK_J);
console.log('fork junction screen', J.x.toFixed(0), J.y.toFixed(0));
for (const t of [CUT2, 9, 10, 11.3, 11.7, 12.5, 13.3]) {
  const s = bareState(t);
  const tip = proj(B0, tipPt({c: [s.x, 0, 0], ax: s.ax, phi: s.phi}));
  console.log('bare', t.toFixed(2), 'tip', tip.x.toFixed(0), tip.y.toFixed(0), 'gap', (J.x - tip.x).toFixed(0));
}
for (const t of [CUT4, 20.4, 20.8, 21.0, 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8, 22.0]) {
  const B = basis(camB(t));
  const Jt = proj(B, FORK_J);
  const tip = proj(B, tipPt({c: [heroX(t), 0, 0], ax: [1, 0, 0], phi: heroPhi(t)}));
  console.log('coated', t.toFixed(2), 'tip', tip.x.toFixed(0), tip.y.toFixed(0), 'fork', Jt.x.toFixed(0), 'gap', (Jt.x - tip.x).toFixed(0));
}
