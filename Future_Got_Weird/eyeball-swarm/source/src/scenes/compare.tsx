// Region B: the comparison (shots 2 and 4, one locked camera, one Y-shaped fibre as the landmark) and the journey to
// the retina (shot 5, one continuous tracking move from the end of shot 4). World units u = 0.2 µm, y down.
// The camera looks along -z (world +x is screen right). Everything is deterministic: the same fibres, fork and camera
// in both comparison shots, so a muted viewer can point at the spot where the first helix stuck.
import React, {useId} from 'react';
import {add3, basis, Basis, cross3, dot3, mul3, norm3, P2, proj, sub3, V3, lerp3} from '../core/three';
import {depthOf, fogAmt, Item, Light, lightFor, ramp, shadeAt} from '../core/render';
import {mix} from '../core/color';
import {C, INK} from '../art/palette';
import {clamp, hash, keyS, lerp, ss, ss5, word} from '../lib';
import {genFibers, Fiber, fiberItems} from '../gel/fibers';
import {circleD, HX, helixItems, local, Pose} from '../gel/helix';
import {bareState, CUT2, CUT3, CUT4, FIELD2, FIELD4, heroPhi, heroX, PHI0, shimmer, T_COMPRESS, T_LAND, W0, X_LAND} from '../shots';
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

// ------------------------------------------------------------------ the tethers: four fibres that pass close by the robot
// The bare robot's gel adhesion grips them, so its rocking tugs them; the coated robot slides past them, and they bend
// aside a little as it goes by and spring back. Same fibres, same places, in both shots.
const TETHERS: V3[][] = [
  [[-1.4, -9.5, -2.2], [-1.8, -3, -2.05], [-2.0, 2.5, -2.0], [-2.7, 9.5, -2.5]],
  [[1.7, -9.0, 2.4], [2.3, -2.6, 2.15], [2.7, 2.6, 2.2], [3.8, 9.0, 2.6]],
  [[-10, 6.8, -2.8], [-6.2, 3.8, -2.3], [-3.2, 2.35, -2.25], [0.8, -7.5, -3.4]],
  [[5.4, -9.5, -2.5], [5.8, -2.0, -2.2], [6.2, 3.0, -2.25], [7.2, 9.5, -2.7]],
].map((c) => splineN(c as V3[], 14));
/** a thread: from the robot's surface (fraction s along it, angle offset ang) to a point on a tether (fibre, index) */
const ANCH: {s: number; ang: number; fib: number; at: number}[] = [
  {s: 0.22, ang: 1.9, fib: 0, at: 0.46},
  {s: 0.45, ang: -1.2, fib: 1, at: 0.48},
  {s: 0.62, ang: 2.4, fib: 1, at: 0.4},
  {s: 0.8, ang: -2.0, fib: 3, at: 0.52},
  {s: 0.1, ang: -0.5, fib: 2, at: 0.62},
];
const surfacePt = (p: Pose, a: {s: number; ang: number}): V3 => {
  const th = -2 * Math.PI * HX.turns * a.s + p.phi;
  const x = -HX.L / 2 + HX.headR + (X1 - (-HX.L / 2 + HX.headR)) * a.s;
  const rr = HX.r + HX.a * 0.8;
  return local(p, x, rr * Math.cos(th + a.ang * 0.2), rr * Math.sin(th + a.ang * 0.2));
};
const bareRestPose = (): Pose => {
  const s0 = bareState(CUT2);
  return {c: [s0.x, 0, 0], ax: s0.ax, phi: s0.phi};
};
/** the tethers as drawn at t: tugged by the threads (bare) or pushed aside by the passing coil (coated) */
const tetherFibers = (t: number, bare: Pose | null, hx: number): Fiber[] => {
  const rest = bare ? bareRestPose() : null;
  return TETHERS.map((pts, fi) => {
    const n = pts.length;
    const out = pts.map((p) => [...p] as V3);
    if (bare && rest) {
      for (const a of ANCH) {
        if (a.fib !== fi) continue;
        const i0 = Math.round(a.at * (n - 1));
        const at = surfacePt(bare, a), at0 = surfacePt(rest, a);
        // a steady pull toward the robot (the thread is taut), plus the tug of its rocking
        const toward = norm3(sub3(at, pts[i0]));
        const tug = add3(mul3(sub3(at, at0), 0.55), mul3(toward, 0.32));
        for (let i = 0; i < n; i++) {
          const w = Math.exp(-(((i - i0) / (n * 0.13)) ** 2));
          out[i] = add3(out[i], mul3(tug, w));
        }
      }
    }
    // the coil's body (outer radius ~1.4 u) pushes a fibre aside where it comes within 2.7 u of the axis
    for (let i = 0; i < n; i++) {
      const p = out[i];
      const along = clamp(1 - Math.max(0, Math.abs(p[0] - hx) - 5) / 1.6);
      const r = Math.hypot(p[1], p[2]);
      const push = Math.max(0, 2.7 - r) * 0.75 * along;
      if (push > 0 && r > 1e-6) out[i] = [p[0], p[1] + (p[1] / r) * push, p[2] + (p[2] / r) * push];
    }
    return {pts: out, w: 0.065};
  });
};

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

// ------------------------------------------------------------------ the swarm
// ~110 coated robots spread over a wide stretch of the retina. Each has its own landing spot and docking angle, its own
// arrival time (some land before the hero, most after, the last still arriving as the film ends), its own heading,
// speed, spin phase and a slow sideways wander that dies away as it lands, so the group never moves as a block.
type Member = {slot: V3; d: V3; u: V3; lag: number; sm: number; ph: number; sp: number; wa: number; wf: number; wp: number; p1: V3; p2: V3};
const slots = (): Member[] => {
  const out: Member[] = [];
  const pts: [number, number][] = [];
  let k = 0;
  while (pts.length < 90 && k < 20000) {
    k++;
    const a = (hash(k * 3.1) * 2 - 1) * 0.5, b = (hash(k * 7.7) * 2 - 1) * 0.42;
    if ((a / 0.5) ** 2 + (b / 0.42) ** 2 > 1) continue;
    // a little denser toward the middle
    if (hash(k * 5.9) < 0.45 * Math.hypot(a / 0.5, b / 0.42)) continue;
    // the hero's own landing spot stays clear, so its touchdown reads on its own
    if (Math.hypot(a, b) < 0.05) continue;
    if (pts.some(([x, y]) => Math.hypot((x - a) * R_RET, (y - b) * R_RET) < 6.5)) continue;
    pts.push([a, b]);
  }
  pts.forEach(([a, b], i) => {
    const q = retinaPt(a, b);
    const nin = norm3(sub3(C_RET, q));
    const j: V3 = [hash(i * 5.3) - 0.5, hash(i * 9.1) - 0.5, hash(i * 2.9) - 0.5];
    // docked: the tip in the tissue, the body standing out of it at its own angle
    const d = norm3(add3(add3(mul3(nin, -1), [0.35, 0, 0]), mul3(j, 1.0)));
    const u = norm3([1, (hash(i * 4.4) - 0.5) * 0.5, (hash(i * 6.6) - 0.5) * 0.5 + 0.2]);
    const r = hash(i * 1.37);
    // arrivals: a few ahead of the hero, most behind it, the last still landing in the final second
    const lag = -0.3 + 1.95 * r ** 1.15;
    const p1 = norm3(cross3(u, [0, 0, 1]));
    const p2 = norm3(cross3(u, p1));
    out.push({slot: add3(q, mul3(nin, 0.4)), d, u, lag, sm: 0.85 + 0.45 * hash(i * 3.3), ph: hash(i * 8.8) * 6.28, sp: 0.85 + 0.3 * hash(i * 2.2),
      wa: 1.5 + 4 * hash(i * 7.4), wf: 0.6 + 1.1 * hash(i * 9.6), wp: hash(i * 4.8) * 6.28, p1, p2});
  });
  return out;
};
export const SWARM = slots();
/** when each member docks (the hero lands at T_LAND; a member lagging by `lag` lands that much later) */
export const SWARM_ARRIVALS = SWARM.map((m) => T_LAND + m.lag).sort((a, b) => a - b);

const memberPose = (m: Member, t: number): Pose | null => {
  const tt = t - m.lag;
  const rem = Math.max(0, X_LAND - heroX(tt)) * m.sm;
  const aim = ss(rem, 14, 0); // turns to its docking direction over the last stretch
  const wv = clamp(rem / 22) * m.wa;
  const w1 = Math.sin(m.wf * 2 * Math.PI * tt + m.wp), w2 = Math.cos(m.wf * 1.6 * Math.PI * tt + m.wp * 1.7);
  const wander = add3(mul3(m.p1, wv * w1), mul3(m.p2, wv * 0.7 * w2));
  // its heading follows the wander a little (it is steered by the field and nudged by the gel)
  const head = norm3(add3(m.u, add3(mul3(m.p1, 0.18 * clamp(rem / 22) * Math.cos(m.wf * 2 * Math.PI * tt + m.wp)), mul3(m.p2, -0.12 * clamp(rem / 22) * w1))));
  const ax = norm3(lerp3(head, m.d, aim));
  const tip = add3(sub3(m.slot, mul3(m.u, rem)), wander);
  const c = sub3(tip, mul3(ax, X1));
  if (!insideEye(tip, 0.1) || !insideEye(c, 0.3)) return null;
  const moving = rem > 0.01;
  // docked robots keep turning slowly, drilling in
  const phi = m.ph + (moving ? W0 * m.sp * t : W0 * m.sp * (0.35 * t + 0.65 * (T_LAND + m.lag)));
  return {c, ax, phi};
};

const dimple = (B: Basis, at: V3, a: number): Item[] => {
  const n = norm3(sub3(C_RET, at));
  const e1 = norm3(cross3(n, [0, 0, 1])), e2 = norm3(cross3(n, e1));
  const ring = (r: number) => Array.from({length: 14}, (_, i) => {
    const g = (i / 14) * 2 * Math.PI;
    return proj(B, add3(add3(at, mul3(n, -0.35)), add3(mul3(e1, r * Math.cos(g)), mul3(e2, r * Math.sin(g)))));
  });
  if (depthOf(B, at) < 3) return [];
  const z = depthOf(B, at) + 2.5;
  return [
    {z: z + 0.1, d: `M${ring(1.5).map(P2).join('L')}Z`, fill: C.retina[1], op: 0.32 * a},
    {z, d: `M${ring(0.8).map(P2).join('L')}Z`, fill: C.retina[0], op: 0.4 * a},
  ];
};

// ------------------------------------------------------------------ the camera
const yawPitch = (yaw: number, pitch: number): V3 => {
  const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
  return norm3([Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]);
};
/** the camera starts to travel with the coated robot as its tip passes the fork */
const T_TRACK = (() => {
  for (let t = FIELD4; t < T_COMPRESS; t += 1 / 240) if (heroX(t) > 4.2) return t;
  return T_COMPRESS - 0.3;
})();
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
export const T_WIDE = T_LAND + 0.85;
export const camB = (t: number) => {
  // distance, yaw, pitch, principal point and a target that leads the hero. Before the field: the same slow push in on
  // the robot as in the bare shot ("Give the corkscrew a coating like that"), then back to the comparison framing as
  // the field switches on
  const D = keyS(t, [[CUT4, DC], [FIELD4 - 0.05, 16.5], [FIELD4 + 0.7, DC], [T_COMPRESS - 0.1, DC + 1], [T_COMPRESS + 0.55, 64], [T_LAND - 0.62, 64], [T_LAND - 0.1, 38], [T_LAND + 0.15, 38], [T_WIDE + 0.75, 150]]);
  const yaw = keyS(t, [[CUT4, YAW0], [FIELD4 - 0.05, 30], [FIELD4 + 0.7, YAW0], [T_COMPRESS + 0.2, YAW0], [T_LAND - 0.2, 4]]);
  const pitch = keyS(t, [[CUT4, PITCH0], [FIELD4 - 0.05, 17], [FIELD4 + 0.7, PITCH0], [T_COMPRESS + 0.2, PITCH0], [T_LAND - 0.2, 16]]);
  const ppx = keyS(t, [[CUT4, PP0.x], [FIELD4 - 0.05, 430], [FIELD4 + 0.7, PP0.x], [T_TRACK, PP0.x], [T_TRACK + 0.9, 470], [T_COMPRESS + 0.5, 430], [T_LAND - 0.3, 470], [T_WIDE + 0.8, 540]]);
  const ppy = keyS(t, [[CUT4, 960], [FIELD4 - 0.05, 985], [FIELD4 + 0.7, 960], [T_COMPRESS, 960], [T_LAND, 980], [T_WIDE + 0.8, 1120]]);
  const hx = heroX(t);
  const track: V3 = [camX(t), 0, 0];
  const lead = ss5(t, T_COMPRESS, T_COMPRESS + 0.6) * (1 - ss5(t, T_LAND - 0.7, T_LAND)) * 4;
  const push = keyS(t, [[CUT4, 0], [FIELD4 - 0.05, 0.6], [FIELD4 + 0.7, 0]]);
  let target: V3 = [Math.min(track[0], hx) + lead + push, 0, 0];
  if (t > T_COMPRESS) target = [hx + lead, 0, 0];
  const fw = yawPitch(yaw, pitch);
  const eye = sub3(target, mul3(fw, D));
  // after the touchdown the camera rises off the surface and drifts round over the docked swarm (still moving at the
  // last frame), looking across the retina at ~40 degrees so the robots stand in depth: near ones large, far ones small
  const w = ss5(t, T_LAND + 0.02, T_WIDE + 0.35);
  if (w <= 0) return {eye, target, f: F_B, cx: ppx, cy: ppy};
  const fin = camFinal(t);
  const e2 = lerp3(eye, fin.eye, w), tg2 = lerp3(target, fin.target, w);
  return {eye: e2, target: tg2, f: F_B, cx: lerp(ppx, fin.cx, w), cy: lerp(ppy, fin.cy, w)};
};

const H0: V3 = (() => {
  // the landing view's direction off the surface, projected into the retina's tangent plane
  const d = norm3([-0.067, -0.276, 0.958]);
  return norm3(sub3(d, mul3(N_IN, dot3(d, N_IN))));
})();
const rotAbout = (v: V3, n: V3, a: number): V3 =>
  add3(add3(mul3(v, Math.cos(a)), mul3(cross3(n, v), Math.sin(a))), mul3(n, dot3(n, v) * (1 - Math.cos(a))));
export const camFinal = (t: number) => {
  const u = t - T_LAND;
  const elev = (64 - 3 * ss(u, 0, 1.8)) * (Math.PI / 180); // angle off the normal (a low, raking view)
  const az = ((-14 + 8.5 * u) * Math.PI) / 180;
  const h = rotAbout(H0, N_IN, az);
  const dir = norm3(add3(mul3(N_IN, Math.cos(elev)), mul3(h, Math.sin(elev))));
  const target = add3(add3(P_RET, mul3(N_IN, 2)), add3(mul3(T1, -2 + 3 * u), mul3(T2, -6)));
  const D = 50 + 6 * u;
  return {eye: add3(target, mul3(dir, D)), target, cx: 540, cy: 1020};
};

/** the bare shot's camera: a push in on the robot ("But watch the bare one"), back to the comparison framing as the
 *  field switches on (the coated robot later starts from exactly this view), a close insert on the wobble with the
 *  threads and tethers straining, and a pull back that shows it has not moved past the fork ("in the sticky gel") */
const T_INS = word('it', 0).end + 0.04; // after "tries to spin it,": into the insert
export const camBare = (t: number) => {
  const tW = word('wobbles').start, tIn = word('in').start, tEnd = CUT3;
  const k: [number, number][][] = [];
  const keys = (D: number, yaw: number, pitch: number, tx: number, cx: number, cy: number) => [D, yaw, pitch, tx, cx, cy];
  const K: [number, number[]][] = [
    [CUT2, keys(DC, YAW0, PITCH0, 0, PP0.x, 960)],
    [word('one', 1).end, keys(16.5, 30, 17, 0.6, 430, 985)],
    [FIELD2 + 0.45, keys(DC, YAW0, PITCH0, 0, PP0.x, 960)],
    [T_INS, keys(DC - 0.6, YAW0 + 1, PITCH0, 0, PP0.x, 960)],
    [tW, keys(11.5, 44, 23, -0.9, 560, 1010)],
    [tIn, keys(10.5, 50, 21, -0.6, 570, 1010)],
    [tEnd, keys(33, 10, 11, 3.2, 430, 985)],
  ];
  void k;
  const v = (j: number) => keyS(t, K.map(([tt, a]) => [tt, a[j]] as [number, number]));
  const D = v(0), yaw = v(1), pitch = v(2);
  const target: V3 = [v(3), 0, 0];
  const fw = yawPitch(yaw, pitch);
  return {eye: sub3(target, mul3(fw, D)), target, f: F_B, cx: v(4), cy: v(5)};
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
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const mode: CompareMode = t < CUT3 ? 'bare' : 'coated';
  const cam = mode === 'bare' ? camBare(t) : camB(t);
  const B = basis(cam);
  const dist = Math.hypot(...(sub3(cam.target, cam.eye) as [number, number, number]));
  const Lt = lightFor(B, dist, {fogColor: C.fog, fog0: dist * 1.1, fogLen: dist * 2.6 + 40});
  const items: Item[] = [];
  const near: Item[] = [];
  items.push(...fiberItems(B, Lt, FIBERS_B, {minPx: 1.1}));
  items.push(...fiberItems(B, Lt, FORK, {minPx: 1.4}));
  if (mode === 'bare') {
    const s = bareState(t);
    const pose: Pose = {c: [s.x, 0, 0], ax: s.ax, phi: s.phi};
    const teth = tetherFibers(t, pose, s.x);
    items.push(...fiberItems(B, Lt, teth, {minPx: 1.2, dim: 0.5}));
    items.push(...helixItems(B, Lt, pose, {style: 'bare'}));
    items.push(...adhesion(B, Lt, pose, teth));
  } else {
    const pose: Pose = {c: [heroX(t), 0, 0], ax: [1, 0, 0], phi: heroPhi(t)};
    items.push(...fiberItems(B, Lt, tetherFibers(t, null, heroX(t)), {minPx: 1.2, dim: 0.5}));
    // at the cut from the pitcher's rim, the glint carries over: a bright run along the film's highlight
    const sh = t < CUT4 + 0.5 ? -0.15 + 1.3 * ((t - CUT4) / 0.5) : shimmer(t);
    const flash = 1 + 0.8 * Math.exp(-Math.max(0, t - CUT4) / 0.3);
    items.push(...helixItems(B, Lt, pose, {style: 'coated', glint: flash, shimmerS: sh > -0.5 && sh < 1.5 ? sh : undefined}));
    if (t > T_COMPRESS - 0.3) {
      const vis = ss(t, T_COMPRESS - 0.2, T_COMPRESS + 0.35);
      for (const m of SWARM) {
        const p = memberPose(m, t);
        if (!p) continue;
        const z = depthOf(B, p.c);
        if (z < 4) continue;
        const its = helixItems(B, Lt, p, {style: 'coated', op: vis * ss(z, 4, 9)});
        // where a docked robot's tip has entered the tissue: a small dimple, darker than the surface around it
        const dock = ss(t, T_LAND + m.lag - 0.05, T_LAND + m.lag + 0.25);
        if (dock > 0) its.push(...dimple(B, m.slot, dock));
        if (z < dist * 0.42) near.push(...its);
        else items.push(...its);
      }
    }
  }
  const showRetina = mode === 'coated' && t > T_COMPRESS;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <defs>
        <filter id={`cmp_dof${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={5} />
        </filter>
      </defs>
      <GelBackdrop id="gb" />
      {showRetina && <RetinaLayer B={B} Lt={Lt} t={t} />}
      <Items items={items} id="cmp" />
      {near.length > 0 && (
        <g filter={`url(#cmp_dof${uid})`} opacity={0.92}>
          <Items items={near} id="cmpn" />
        </g>
      )}
    </svg>
  );
};

// ------------------------------------------------------------------ the bare helix's gel adhesion (sticky threads)
const adhesion = (B: Basis, Lt: Light, p: Pose, teth: Fiber[]): Item[] => {
  const out: Item[] = [];
  void Lt;
  for (const a of ANCH) {
    // the attachment point turns with the helix (a point on its surface); the other end grips a tether
    const at = surfacePt(p, a);
    const f = teth[a.fib].pts;
    const to = f[Math.round(a.at * (f.length - 1))];
    const mid = mul3(add3(at, to), 0.5);
    const len = Math.hypot(...(sub3(to, at) as [number, number, number]));
    const tension = clamp((len - 1.2) / 1.6);
    // a slack thread bows sideways; pulled taut it straightens and thins
    const side = norm3(cross3(sub3(to, at), [0, 0, 1]));
    const bow: V3 = add3(mid, mul3(side, (1 - tension) * 0.6 * Math.sign(a.ang)));
    const P = [at, bow, to].map((q) => proj(B, q));
    const z = depthOf(B, mid);
    const d = `M${P2(P[0])}Q${P2(P[1])} ${P2(P[2])}`;
    const w = Math.max(1.1, 0.07 * P[1].s * (1 - 0.45 * tension));
    out.push({z: z + 0.2, d, stroke: C.adhesion, sw: w * 3, round: true, op: 0.07});
    out.push({z: z + 0.1, d, stroke: mix(C.adhesion, '#FFFFFF', 0.25), sw: w, round: true, op: 0.45 + 0.35 * tension});
    // a bead of gel where it grips the helix, and where it grips the fibre
    out.push({z: depthOf(B, at) - 0.05, d: circleD(P[0], w * 1.7), fill: mix(C.adhesion, '#FFFFFF', 0.4), op: 0.55});
    out.push({z: depthOf(B, to) - 0.05, d: circleD(P[2], w * 1.4), fill: mix(C.adhesion, '#FFFFFF', 0.3), op: 0.45});
  }
  return out;
};
