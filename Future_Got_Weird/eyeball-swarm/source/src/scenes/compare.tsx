// Region B: the comparison (shots 2 and 4, one locked camera, one Y-shaped fibre as the landmark) and the journey to
// the retina (shot 5, one continuous tracking move from the end of shot 4). World units u = 0.2 µm, y down.
// The camera looks along -z (world +x is screen right). Everything is deterministic: the same fibres, fork and camera
// in both comparison shots, so a muted viewer can point at the spot where the first helix stuck.
import React, {useId} from 'react';
import {add3, basis, Basis, cross3, dot3, mul3, norm3, P2, proj, sub3, V3, lerp3} from '../core/three';
import {depthOf, fogAmt, Item, Light, lightFor, ramp, shadeAt} from '../core/render';
import {mix} from '../core/color';
import {C, INK} from '../art/palette';
import {clamp, hash, keyS, ss, ss5} from '../lib';
import {genFibers, Fiber, fiberItems} from '../gel/fibers';
import {circleD, HX, helixItems, local, Pose} from '../gel/helix';
import {bareState, CUT2, CUT3, CUT4, heroPhi, heroX, PHI0, shimmer, T_COMPRESS, T_LAND, W0, X_LAND} from '../shots';
import {Items} from '../gel/Items';
import {GelBackdrop} from './backdrop';

export const F_B = 1500;
export const DC = 21; // ~71 px per unit at the helix
export const PP0 = {x: 360, y: 960};
/** a slightly elevated side view: the coils read in 3D */
export const PITCH0 = 14;
/** turned a little off the perpendicular (from behind the helix's left side): its turns project as loops */
export const YAW0 = 21;
/** the Y-fork's junction: just ahead of the tip, just below the helix's path, behind it */
export const FORK_J: V3 = [10.2, 2.6, -3];
const X1 = HX.L / 2 - 0.05;

// ------------------------------------------------------------------ the Y-shaped fibre (one fibre, three limbs)
const forkLimb = (pts: V3[]): Fiber => ({pts: splineN(pts, 10), w: 0.2, hi: 1});
const splineN = (pts: V3[], n: number): V3[] => {
  const out: V3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)) as V3);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
};
const J = FORK_J;
export const FORK: Fiber[] = [
  forkLimb([J, [J[0] + 0.35, J[1] + 3, J[2] - 0.1], [J[0] + 0.9, J[1] + 6.5, J[2] - 0.3], [J[0] + 1.2, J[1] + 9.5, J[2] - 0.5]]),
  forkLimb([J, [J[0] - 0.55, J[1] - 2.6, J[2] + 0.1], [J[0] - 1.6, J[1] - 5.6, J[2] + 0.2], [J[0] - 2.4, J[1] - 8.6, J[2] + 0.3]]),
  forkLimb([J, [J[0] + 0.75, J[1] - 2.6, J[2] - 0.1], [J[0] + 2.1, J[1] - 5.5, J[2] - 0.3], [J[0] + 3.0, J[1] - 8.2, J[2] - 0.4]]),
];

// ------------------------------------------------------------------ the retina (a curved inner surface of the eye)
export const P_RET: V3 = [X_LAND + X1 + 0.55, 0, 0];
export const N_IN: V3 = norm3([-0.85, -0.42, 0.34]);
export const R_RET = 150;
export const C_RET: V3 = add3(P_RET, mul3(N_IN, R_RET));
const T1 = norm3(cross3(N_IN, [0, 0, 1]));
const T2 = norm3(cross3(N_IN, T1));
const insideEye = (p: V3, margin = 1.5) => Math.hypot(...(sub3(p, C_RET) as [number, number, number])) < R_RET - margin;
/** a point on the retina from surface angles (rad) around the landing patch */
export const retinaPt = (a: number, b: number): V3 => {
  const b0 = mul3(N_IN, -1);
  const d = norm3(add3(add3(mul3(b0, Math.cos(a) * Math.cos(b)), mul3(T1, Math.sin(a) * Math.cos(b))), mul3(T2, Math.sin(b))));
  return add3(C_RET, mul3(d, R_RET));
};

// ------------------------------------------------------------------ the fibre field
const nearPath = (p: V3) => Math.abs(p[1]) < 2.6 && Math.abs(p[2]) < 2.6;
const nearFork = (p: V3) => Math.abs(p[0] - J[0]) < 5 && p[1] > J[1] - 12 && p[1] < J[1] + 12 && p[2] > -9;
const nearPatch = (p: V3) => Math.hypot(...(sub3(p, P_RET) as [number, number, number])) < 24;
export const FIBERS_B: Fiber[] = [
  // behind the path (the comparison frame's backdrop)
  ...genFibers({seed: 11, n: 30, min: [-34, -42, -62], max: [P_RET[0] + 10, 42, -3.2], len: [26, 80], w: [0.1, 0.17], wave: 0.07,
    ok: (p) => !nearFork(p) && insideEye(p) && !nearPatch(p)}),
  // a few nearer the lens on the journey only (parallax), never over the comparison frame or the patch
  ...genFibers({seed: 23, n: 10, min: [24, -30, 4], max: [P_RET[0] - 30, 30, 14], len: [24, 60], w: [0.08, 0.13], wave: 0.06,
    ok: (p) => !nearPath(p) && insideEye(p) && p[0] > 20 && !nearPatch(p)}),
  // around the patch, behind and to the sides
  ...genFibers({seed: 37, n: 16, min: [P_RET[0] - 60, -60, -50], max: [P_RET[0] + 10, 40, -8], len: [30, 70], w: [0.1, 0.16], wave: 0.07,
    ok: (p) => insideEye(p, 3) && !nearPatch(p)}),
];

// ------------------------------------------------------------------ the swarm at the patch
type Member = {slot: V3; d: V3; u: V3; lag: number; ph: number};
const slots = (): Member[] => {
  const out: Member[] = [];
  const pts: [number, number][] = [];
  let k = 0;
  while (pts.length < 58 && k < 6000) {
    k++;
    const a = (hash(k * 3.1) * 2 - 1) * 0.2, b = (hash(k * 7.7) * 2 - 1) * 0.165;
    if ((a / 0.2) ** 2 + (b / 0.165) ** 2 > 1) continue;
    // the hero's landing spot stays clear (about 10 u), so the close shot is about one arriving helix
    if (Math.hypot(a, b) < 0.068) continue;
    if (pts.some(([x, y]) => Math.hypot((x - a) * R_RET, (y - b) * R_RET) < 4.3)) continue;
    pts.push([a, b]);
  }
  pts.forEach(([a, b], i) => {
    const q = retinaPt(a, b);
    const nin = norm3(sub3(C_RET, q));
    const j: V3 = [hash(i * 5.3) - 0.5, hash(i * 9.1) - 0.5, hash(i * 2.9) - 0.5];
    const d = norm3(add3(add3(mul3(nin, -0.85), [0.55, 0, 0]), mul3(j, 0.55)));
    const u = norm3([1, (hash(i * 4.4) - 0.5) * 0.25, 0.32 + hash(i * 6.6) * 0.35]);
    // the swarm trails the hero: it lands alone, then the rest pour in around it as the camera widens (all docked by
    // the end of "retina")
    const r = hash(i * 1.37);
    const lag = 0.12 + 0.72 * r ** 0.8;
    out.push({slot: add3(q, mul3(nin, 0.5)), d, u, lag, ph: hash(i * 8.8) * 6.28});
  });
  return out;
};
export const SWARM = slots();
/** when each member docks (the hero lands at T_LAND; a member lagging by `lag` lands that much later) */
export const SWARM_ARRIVALS = SWARM.map((m) => T_LAND + m.lag).sort((a, b) => a - b);

const memberPose = (m: Member, t: number): Pose | null => {
  const tt = t - m.lag;
  const rem = Math.max(0, X_LAND - heroX(tt));
  const aim = ss(rem, 14, 0); // turns to its docking direction over the last stretch
  const ax = norm3(lerp3(m.u, m.d, aim));
  const tip = sub3(m.slot, mul3(m.u, rem));
  const c = sub3(tip, mul3(ax, X1));
  if (!insideEye(tip, 0.1) || !insideEye(c, 0.3)) return null;
  const moving = rem > 0.01;
  const phi = m.ph + (moving ? W0 * t : W0 * 0.35 * t);
  return {c, ax, phi};
};

// ------------------------------------------------------------------ the camera
const yawPitch = (yaw: number, pitch: number): V3 => {
  const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
  return norm3([Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]);
};
const T_TRACK = 21.74;
const FW_WIDE: V3 = norm3(add3(mul3(N_IN, -0.8), mul3(yawPitch(4, 16), 0.6)));
/** the camera's x target follows the hero once its tip has cleared the fork (locked until then) */
const camXs: number[] = [];
(() => {
  let x = 0;
  for (let i = 0; i <= 30 * 240; i++) {
    camXs.push(x);
    const t = i / 240;
    const v = (heroX(t + 1 / 240) - heroX(t)) * 240;
    x += v * ss(t, T_TRACK, T_TRACK + 0.55) / 240;
  }
})();
const camX = (t: number) => camXs[Math.max(0, Math.min(camXs.length - 1, Math.round(t * 240)))];
export const T_WIDE = 24.62;
export const camB = (t: number) => {
  // distance, yaw, pitch, principal point and a target that leads the hero
  const D = keyS(t, [[T_COMPRESS - 0.1, DC], [T_COMPRESS + 0.55, 64], [T_LAND - 0.62, 64], [T_LAND - 0.1, 38], [T_LAND + 0.15, 38], [T_WIDE + 0.75, 150]]);
  const yaw = keyS(t, [[T_COMPRESS + 0.2, YAW0], [T_LAND - 0.2, 4]]);
  const pitch = keyS(t, [[T_COMPRESS + 0.2, PITCH0], [T_LAND - 0.2, 16]]);
  const ppx = keyS(t, [[T_TRACK, PP0.x], [T_TRACK + 0.9, 470], [T_COMPRESS + 0.5, 430], [T_LAND - 0.3, 470], [T_WIDE + 0.8, 540]]);
  const ppy = keyS(t, [[T_COMPRESS, 960], [T_LAND, 980], [T_WIDE + 0.8, 1120]]);
  const hx = heroX(t);
  const track: V3 = [camX(t), 0, 0];
  const lead = ss5(t, T_COMPRESS, T_COMPRESS + 0.6) * (1 - ss5(t, T_LAND - 0.7, T_LAND)) * 4;
  let target: V3 = [Math.min(track[0], hx) + lead, 0, 0];
  if (t > T_COMPRESS) target = [hx + lead, 0, 0];
  const widen = ss5(t, T_LAND + 0.1, T_WIDE + 0.75);
  const patchAim = add3(P_RET, add3(mul3(N_IN, 9), [-4, 2, 0]));
  target = lerp3(target, patchAim, widen);
  // the widen turns the view toward the retina's normal (24 degrees off it), so the camera stays inside the eye and
  // looks down onto the patch rather than past its edge
  const fwT = yawPitch(yaw, pitch);
  const fw = norm3(lerp3(fwT, FW_WIDE, widen));
  const eye = sub3(target, mul3(fw, D));
  return {eye, target, f: F_B, cx: ppx, cy: ppy};
};

// ------------------------------------------------------------------ the retina surface items
const CELLS: [number, number, number, number][] = Array.from({length: 900}, (_, i) => [
  (hash(i * 2.17) * 2 - 1) * 0.6, (hash(i * 5.31) * 2 - 1) * 0.5, 1.0 + hash(i * 3.7) * 1.4, hash(i * 9.9)]);
const retinaItems = (B: Basis, Lt: Light): Item[] => {
  const out: Item[] = [];
  const NA = 44, NB = 34, A0 = 0.95, B0 = 0.8;
  for (let i = 0; i < NA; i++) {
    for (let j = 0; j < NB; j++) {
      const a0 = -A0 + (2 * A0 * i) / NA, a1 = -A0 + (2 * A0 * (i + 1)) / NA;
      const b0 = -B0 + (2 * B0 * j) / NB, b1 = -B0 + (2 * B0 * (j + 1)) / NB;
      const q = [retinaPt(a0, b0), retinaPt(a1, b0), retinaPt(a1, b1), retinaPt(a0, b1)];
      const pm = retinaPt((a0 + a1) / 2, (b0 + b1) / 2);
      const n = norm3(sub3(C_RET, pm));
      if (dot3(n, sub3(B.eye, pm)) <= 0) continue;
      if (q.some((p) => depthOf(B, p) < 2)) continue;
      const Q0 = q.map((p) => proj(B, p));
      // flat quads with no outline, each grown by a pixel so neighbours overlap (no seams, no visible grid)
      const gx = (Q0[0].x + Q0[1].x + Q0[2].x + Q0[3].x) / 4, gy = (Q0[0].y + Q0[1].y + Q0[2].y + Q0[3].y) / 4;
      const Q = Q0.map((p) => {
        const dx = p.x - gx, dy = p.y - gy, l = Math.hypot(dx, dy) || 1;
        return {...p, x: p.x + (dx / l) * 1.1, y: p.y + (dy / l) * 1.1};
      });
      if (Q.every((p) => p.x < -40) || Q.every((p) => p.x > 1120) || Q.every((p) => p.y < -40) || Q.every((p) => p.y > 1960)) continue;
      const col = shadeAt(B, Lt, C.retina, pm, n, {spec: 0.08, specPow: 12, amb: 0.4, rim: 0});
      out.push({z: depthOf(B, pm), d: `M${Q.map(P2).join('L')}Z`, fill: col});
    }
  }
  // the tissue's texture: soft rounded cell bodies under the surface membrane (a scale cue as it rushes up)
  for (const c of CELLS) {
    const q = retinaPt(c[0], c[1]);
    if (depthOf(B, q) < 3) continue;
    const P = proj(B, q);
    if (P.x < -60 || P.x > 1140 || P.y < -60 || P.y > 1980) continue;
    const r = c[2] * P.s;
    if (r < 0.8) continue;
    out.push({z: 1e6 + 2, d: circleD(P, r), fill: c[3] > 0.5 ? '#F0A487' : '#4A1626', op: 0.16});
  }
  // nerve-fibre striations converging toward the optic disc (off to the left of the patch)
  for (let k = -9; k <= 9; k++) {
    const pts = [] as V3[];
    for (let s = 0; s <= 24; s++) {
      const a = -A0 + (2 * A0 * s) / 24;
      pts.push(retinaPt(a, k * 0.075 + 0.03 * Math.sin(a * 3 + k)));
    }
    const P = pts.filter((p) => depthOf(B, p) > 2).map((p) => proj(B, p));
    if (P.length < 2) continue;
    out.push({z: 1e6, d: `M${P.map(P2).join('L')}`, stroke: '#FFD0A0', sw: 1.3, op: 0.12, round: true});
  }
  // a retinal blood vessel lying on the surface beside the patch (raised: shaded tube)
  const vpts: V3[] = [];
  for (let s = 0; s <= 40; s++) {
    const b = -B0 + (2 * B0 * s) / 40;
    const a = -0.2 + 0.05 * Math.sin(b * 3.1) + 0.12 * b;
    const p = retinaPt(a, b);
    vpts.push(add3(p, mul3(norm3(sub3(C_RET, p)), 1.6)));
  }
  for (let s = 0; s < vpts.length - 1; s++) {
    const a = vpts[s], b = vpts[s + 1];
    if (depthOf(B, a) < 2 || depthOf(B, b) < 2) continue;
    const A = proj(B, a), Bp = proj(B, b);
    const w = 3.2 * A.s;
    const n = norm3(sub3(C_RET, a));
    const col = shadeAt(B, Lt, C.vessel, a, n, {spec: 0.3, specPow: 30, amb: 0.3});
    out.push({z: 1e6 - 1, d: `M${P2(A)}L${P2(Bp)}`, stroke: mix(col, INK, 0.45), sw: w + 2.2, round: true});
    out.push({z: 1e6 - 2, d: `M${P2(A)}L${P2(Bp)}`, stroke: col, sw: w, round: true});
    out.push({z: 1e6 - 3, d: `M${P2({x: A.x - w * 0.18, y: A.y - w * 0.18})}L${P2({x: Bp.x - w * 0.18, y: Bp.y - w * 0.18})}`, stroke: mix(col, '#FFFFFF', 0.4), sw: w * 0.25, round: true, op: 0.7});
  }
  return out;
};

// The retina rises out of the gel as the hero closes on it, and fades out at the edges of the patch (a soft radial
// mask around the landing site), so no edge of the modelled surface ever shows.
const RetinaLayer: React.FC<{B: Basis; Lt: Light; t: number}> = ({B, Lt, t}) => {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '');
  const rise = ss(X_LAND - heroX(t), 58, 20);
  if (rise < 0.003) return null;
  const c = proj(B, P_RET);
  const e = proj(B, retinaPt(0.62, 0)), e2 = proj(B, retinaPt(0, 0.62));
  const r = Math.max(420, Math.hypot(e.x - c.x, e.y - c.y), Math.hypot(e2.x - c.x, e2.y - c.y));
  return (
    <g opacity={rise}>
      <defs>
        <radialGradient id={`ret_mg${u}`} gradientUnits="userSpaceOnUse" cx={c.x.toFixed(1)} cy={c.y.toFixed(1)} r={r.toFixed(1)}>
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.55" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </radialGradient>
        <mask id={`ret_m${u}`} maskUnits="userSpaceOnUse" x="-200" y="-200" width="1480" height="2320">
          <rect x="-200" y="-200" width="1480" height="2320" fill={`url(#ret_mg${u})`} />
        </mask>
      </defs>
      <g mask={`url(#ret_m${u})`}>
        <Items items={retinaItems(B, Lt)} id="ret" />
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ the shot
export type CompareMode = 'bare' | 'coated';
export const CompareShot: React.FC<{t: number}> = ({t}) => {
  const mode: CompareMode = t < CUT3 ? 'bare' : 'coated';
  const cam = mode === 'bare' ? camB(0) : camB(t);
  const B = basis(cam);
  const dist = Math.hypot(...(sub3(cam.target, cam.eye) as [number, number, number]));
  const Lt = lightFor(B, dist, {fogColor: C.fog, fog0: dist * 1.1, fogLen: dist * 2.6 + 40});
  const items: Item[] = [];
  items.push(...fiberItems(B, Lt, FIBERS_B, {minPx: 1.1}));
  items.push(...fiberItems(B, Lt, FORK, {minPx: 1.4}));
  if (mode === 'bare') {
    const s = bareState(t);
    const pose: Pose = {c: [s.x, 0, 0], ax: s.ax, phi: s.phi};
    items.push(...helixItems(B, Lt, pose, {style: 'bare'}));
    items.push(...adhesion(B, Lt, pose, t));
  } else {
    const pose: Pose = {c: [heroX(t), 0, 0], ax: [1, 0, 0], phi: heroPhi(t)};
    // at the cut from the pitcher's rim, the glint carries over: a bright run along the film's highlight
    const sh = t < CUT4 + 0.5 ? -0.15 + 1.3 * ((t - CUT4) / 0.5) : shimmer(t);
    const flash = 1 + 0.8 * Math.exp(-Math.max(0, t - CUT4) / 0.3);
    items.push(...helixItems(B, Lt, pose, {style: 'coated', glint: flash, shimmerS: sh > -0.5 && sh < 1.5 ? sh : undefined}));
    if (t > T_COMPRESS - 0.3) {
      const vis = ss(t, T_COMPRESS - 0.3, T_COMPRESS + 0.5);
      for (const m of SWARM) {
        const p = memberPose(m, t);
        if (!p) continue;
        if (depthOf(B, p.c) < 6) continue;
        items.push(...helixItems(B, Lt, p, {style: 'coated', op: vis}));
      }
    }
  }
  const showRetina = mode === 'coated' && t > T_COMPRESS;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <GelBackdrop id="gb" />
      {showRetina && <RetinaLayer B={B} Lt={Lt} t={t} />}
      <Items items={items} id="cmp" />
    </svg>
  );
};

// ------------------------------------------------------------------ the bare helix's gel adhesion (sticky threads)
const ANCH: {s: number; ang: number; to: V3}[] = [
  {s: 0.22, ang: 1.9, to: [-2.2, -3.1, 0.6]},
  {s: 0.45, ang: -1.2, to: [0.2, 3.4, 0.4]},
  {s: 0.62, ang: 2.4, to: [1.6, -3.3, -0.3]},
  {s: 0.8, ang: -2.0, to: [3.2, 3.0, 0.5]},
  {s: 0.1, ang: -0.5, to: [-4.1, 2.9, -0.2]},
];
const adhesion = (B: Basis, Lt: Light, p: Pose, t: number): Item[] => {
  const out: Item[] = [];
  for (const a of ANCH) {
    // the attachment point turns with the helix (a point on its surface)
    const th = -2 * Math.PI * HX.turns * a.s + p.phi;
    const x = -HX.L / 2 + HX.headR + (X1 - (-HX.L / 2 + HX.headR)) * a.s;
    const rr = HX.r + HX.a * 0.8;
    const at: V3 = local(p, x, rr * Math.cos(th + a.ang * 0.2), rr * Math.sin(th + a.ang * 0.2));
    const to = a.to;
    const mid = mul3(add3(at, to), 0.5);
    const len = Math.hypot(...(sub3(to, at) as [number, number, number]));
    const tension = clamp((len - 3.2) / 1.4);
    // a slack thread bows sideways; pulled taut it straightens and thins
    const side = norm3(cross3(sub3(to, at), [0, 0, 1]));
    const bow: V3 = add3(mid, mul3(side, (1 - tension) * 0.9 * a.ang / Math.abs(a.ang)));
    const P = [at, bow, to].map((q) => proj(B, q));
    const z = depthOf(B, mid);
    const d = `M${P2(P[0])}Q${P2(P[1])} ${P2(P[2])}`;
    const w = Math.max(1.1, 0.07 * P[1].s * (1 - 0.45 * tension));
    out.push({z: z + 0.2, d, stroke: C.adhesion, sw: w * 4, round: true, op: 0.08});
    out.push({z: z + 0.1, d, stroke: mix(C.adhesion, '#FFFFFF', 0.25), sw: w, round: true, op: 0.45 + 0.35 * tension});
    // a bead of gel where it grips the helix
    out.push({z: depthOf(B, at) - 0.05, d: circleD(P[0], w * 1.8), fill: mix(C.adhesion, '#FFFFFF', 0.4), op: 0.55});
  }
  return out;
};
