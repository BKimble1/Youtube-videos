// Prints where the landing patch, the hero tip and the camera sit through shot 5 (debug aid for the retina widen).
import {basis, proj, sub3} from '../source/src/core/three';
import {camB, P_RET, C_RET, R_RET, retinaPt} from '../source/src/scenes/compare';
import {tipPt} from '../source/src/gel/helix';
import {heroPhi, heroX} from '../source/src/shots';
for (const t of [23.6, 24.13, 24.67, 24.93, 25.47, 26.0]) {
  const cam = camB(t); const B = basis(cam);
  const P = proj(B, P_RET), H = proj(B, tipPt({c: [heroX(t), 0, 0], ax: [1, 0, 0], phi: heroPhi(t)}));
  const E = proj(B, retinaPt(0.36, 0));
  const r = Math.hypot(...(sub3(cam.eye, C_RET) as [number, number, number]));
  console.log(t, 'patch', P.x.toFixed(0), P.y.toFixed(0), 'tip', H.x.toFixed(0), H.y.toFixed(0), 'edge', E.x.toFixed(0), E.y.toFixed(0), 'eye r', r.toFixed(0), '/', R_RET);
}
