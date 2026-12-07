// The loop: one helix sweeps close across the lens, left to right. The end of the film plays the first part of the
// sweep (tau < 0) over the retina; the opening plays the rest (tau >= 0) over the injection: one motion, one function,
// so direction, size and speed carry straight across the loop.
import React from 'react';
import {basis, norm3, V3} from '../core/three';
import {lightFor} from '../core/render';
import {C} from '../art/palette';
import {DUR, ss} from '../lib';
import {helixItems} from '../gel/helix';
import {PHI0, W0} from '../shots';
import {Items} from '../gel/Items';

export const PASS_IN = 0.72; // seconds of the sweep shown at the end of the film
export const PASS_OUT = 0.98; // and at the start (it has left the frame before the whole eye is in view)
const F = 1500;
const nlerp = (a: V3, b: V3, u: number): V3 => norm3([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
const A0: V3 = norm3([0.72, -0.2, -0.66]); // 3/4: tip leading, away from the lens
const A1: V3 = norm3([1, -0.1, 0.02]); // broadside
const A2: V3 = norm3([0.72, -0.04, 0.68]); // turning toward the lens as it leaves
export const passPose = (tau: number) => {
  const sx = 360 + 1150 * tau, sy = 1185 - 70 * tau;
  const Z = 17 + 5 * (tau - 0.3) ** 2;
  const c: V3 = [((sx - 540) * Z) / F, ((sy - 960) * Z) / F, -Z];
  const ax = tau < 0.3 ? nlerp(A0, A1, ss(tau, -0.5, 0.3)) : nlerp(A1, A2, ss(tau, 0.3, 0.98));
  return {c, ax, phi: PHI0 + 1.7 + W0 * tau};
};
export const passTau = (t: number): number | null => (t < PASS_OUT ? t : t >= DUR - PASS_IN ? t - DUR : null);

export const ClosePass: React.FC<{t: number}> = ({t}) => {
  const tau = passTau(t);
  if (tau === null) return null;
  const B = basis({eye: [0, 0, 0], target: [0, 0, -1], f: F});
  const L = lightFor(B, 18, {fogColor: C.fog, fog0: 200, fogLen: 100});
  const p = passPose(tau);
  // it catches the light as it turns broadside
  const glint = 1 + 0.9 * Math.exp(-(((tau - 0.3) / 0.2) ** 2));
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <Items items={helixItems(B, L, p, {style: 'coated', glint, gloss: 1})} id="cp" />
    </svg>
  );
};
