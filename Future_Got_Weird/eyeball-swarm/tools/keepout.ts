// Caption keep-out: for every frame, the caption's box (screen space) against the points the brief says captions must
// stay clear of: the helix tip and the Y-fork junction (shots 2 and 4), the ant's feet (shot 3), the landing helix (5),
// the opening corkscrew and the close pass (1).
// usage: cd source && npx esbuild ../tools/keepout.ts --bundle --platform=node --outfile=/tmp/ko.js --log-level=error && node /tmp/ko.js
import {basis, proj} from '../source/src/core/three';
import {CAPTIONS, FPS, FRAMES} from '../source/src/lib';
import {capIndex, capY} from '../source/src/Captions';
import {CUT2, CUT3, CUT4, bareState, heroPhi, heroX} from '../source/src/shots';
import {camB, camBare, FORK_J} from '../source/src/scenes/compare';
import {tipPt, centre} from '../source/src/gel/helix';
import {antState, camP} from '../source/src/scenes/pitcher';
import {passPose, passTau} from '../source/src/scenes/closePass';
import {camA, heroPoseA} from '../source/src/scenes/opening';

const LINE = 66 * 1.16, PAD = 26;
// a rough line count: the caption box is 760 px wide, Nunito Black 66 px ~ 36 px per character
const lines = (s: string) => Math.ceil((s.length * 36) / 760);
let worst = 1e9, bad = 0;
for (let f = 0; f < FRAMES; f++) {
  const t = f / FPS;
  const i = capIndex(t);
  if (i < 0) continue;
  const c = CAPTIONS[i], y = capY(c.show), h = (lines(c.text) * LINE) / 2 + PAD;
  const box = {x0: 110, x1: 870, y0: y - h, y1: y + h};
  const pts: [string, number, number][] = [];
  if (t >= CUT2 && t < CUT3) {
    const B = basis(camBare(t)), s = bareState(t), p = {c: [s.x, 0, 0] as [number, number, number], ax: s.ax, phi: s.phi};
    const tp = proj(B, tipPt(p)), J = proj(B, FORK_J);
    pts.push(['tip', tp.x, tp.y], ['fork', J.x, J.y]);
  } else if (t >= CUT4) {
    const B = basis(camB(t)), p = {c: [heroX(t), 0, 0] as [number, number, number], ax: [1, 0, 0] as [number, number, number], phi: heroPhi(t)};
    const tp = proj(B, tipPt(p)), J = proj(B, FORK_J), m = proj(B, centre(p, 0.5));
    pts.push(['tip', tp.x, tp.y], ['mid', m.x, m.y]);
    if (J.x > -50 && J.x < 1130) pts.push(['fork', J.x, J.y]);
  } else if (t >= CUT3) {
    const {cx, cy, z} = camP(t);
    for (const [k, F] of antState(t).feet.entries()) pts.push([`foot${k}`, 540 + (F[0] - cx) * z, 960 + (F[1] - cy) * z]);
  } else {
    const cam = camA(t), B = basis(cam);
    const hp = heroPoseA(t);
    for (const sx of [0, 0.25, 0.5, 0.75, 1]) {
      const h = proj(B, centre(hp, sx));
      if (h.z > 1) pts.push([`heroA${sx}`, h.x, h.y]);
    }
  }
  const tau = passTau(t);
  if (tau !== null) {
    const B = basis({eye: [0, 0, 0], target: [0, 0, -1], f: 1500});
    const p = passPose(tau), tp = proj(B, tipPt(p));
    pts.push(['pass tip', tp.x, tp.y]);
  }
  for (const [nm, x, yy] of pts) {
    if (x < box.x0 || x > box.x1) continue;
    const d = yy < box.y0 ? box.y0 - yy : yy > box.y1 ? yy - box.y1 : -Math.min(yy - box.y0, box.y1 - yy);
    if (d < worst) worst = d;
    if (d < 0) { bad++; if (bad < 30) console.log(`frame ${f} t=${t.toFixed(2)} "${c.text}" overlaps ${nm} at (${x.toFixed(0)},${yy.toFixed(0)}) box y ${box.y0.toFixed(0)}..${box.y1.toFixed(0)}`); }
  }
}
console.log(bad ? `${bad} overlaps` : 'no overlaps', 'closest clearance', worst.toFixed(0), 'px');
