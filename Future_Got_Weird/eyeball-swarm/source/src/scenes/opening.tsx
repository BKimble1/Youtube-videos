// Region A: shot 1. Inside the vitreous gel, mid-injection: a cloud of helices spills from a fine tip. On "pig's
// eyeball" the camera pulls straight back (same axis) through the cutaway until the whole isolated eye sits in its dish
// on the dark bench (lens left, retina right); then it dives back in to one helix at the front of the cloud and tracks
// it side-on, framed exactly like the comparison shots it cuts to.
// One world: units u = 0.2 µm, y down, the camera looks along -z. The eye cutaway is drawn in the plane z = 0 (the
// plane of the tip), so the diagram and the 3D helices share one projection at every scale.
import React from 'react';
import {add3, basis, mul3, norm3, proj, sub3, V3} from '../core/three';
import {depthOf, fogAmt, Item, lightFor} from '../core/render';
import {mix, rgba} from '../core/color';
import {C} from '../art/palette';
import {clamp, hash, keyS, lerp, ss, ss5, word} from '../lib';
import {Fiber, fiberItems, genFibers} from '../gel/fibers';
import {helixItems, HX, Pose} from '../gel/helix';
import {CUT2, W0} from '../shots';
import {Items} from '../gel/Items';
import {GelBackdrop} from './backdrop';
import {DC, PITCH0, PP0, YAW0} from './compare';
import {EyeDiagram, E_C, INJ, RE, TIP} from './eyeDiagram';

export const F_A = 1500;
const TAU = 0.95;

// ------------------------------------------------------------------ the plume (tens of thousands: ~1400 drawn)
type Speck = {d: V3; R: number; te: number; ax: V3; ph: number; z: number};
const SP: Speck[] = [];
for (let i = 0; i < 1400; i++) {
  const a = (hash(i * 1.31) - 0.5) * 2.3; // spread angle about the jet
  const b = Math.atan2(INJ[1], INJ[0]) + a * 0.9 - 0.25;
  const d: V3 = [Math.cos(b), Math.sin(b), 0];
  const R = 500 + 3300 * Math.pow(hash(i * 2.77), 0.7);
  const te = -3.2 + 6.3 * hash(i * 5.13);
  const ax = norm3([hash(i * 7.1) - 0.5, hash(i * 3.9) - 0.5, hash(i * 8.3) - 0.5]);
  SP.push({d, R, te, ax, ph: hash(i * 4.4) * 6.28, z: (hash(i * 6.2) - 0.5) * 900});
}
/** the followed helix (the front of the cloud) and its close neighbours: emitted early, now driven along +x */
const H_TE = -2.3;
const H_DIR: V3 = norm3([0.97, 0.25, 0]);
const H_R = 1850;
const DRIFT = 4; // u/s, the field-driven drift (the comparison helix's speed)
export const heroA = (t: number): V3 => {
  const e = 1 - Math.exp(-(t - H_TE) / TAU);
  return add3(add3(TIP, mul3(H_DIR, H_R * e)), [DRIFT * (t - H_TE), 0, 30]);
};
const NB = Array.from({length: 26}, (_, i) => ({
  off: [(hash(i * 3.3) - 0.5) * 260, (hash(i * 5.7) - 0.5) * 220, -45 - hash(i * 7.9) * 220] as V3,
  ax: norm3([1, (hash(i * 2.2) - 0.5) * 0.6, (hash(i * 9.4) - 0.5) * 0.8]),
  ph: hash(i * 1.9) * 6.28,
}));
const speckPos = (s: Speck, t: number): V3 => {
  const u = t - s.te;
  const e = 1 - Math.exp(-u / TAU);
  const swirl = 60 * Math.sin(u * 0.7 + s.ph) * e;
  return [TIP[0] + s.d[0] * s.R * e + DRIFT * u + swirl * 0.3, TIP[1] + s.d[1] * s.R * e + swirl, s.z * e];
};

// ------------------------------------------------------------------ fibres at three scales (powers of ten)
const hPath = (p: V3) => Math.abs(p[1] - heroA(6)[1]) < 3 && Math.abs(p[2] - 30) < 3;
const H6 = heroA(6.5);
const FIB_MACRO: Fiber[] = genFibers({seed: 5, n: 26, min: [-9000, -9000, -2500], max: [9000, 9000, -300], len: [4000, 11000], w: [9, 16], wave: 0.06});
const FIB_MESO: Fiber[] = genFibers({seed: 9, n: 22, min: [H6[0] - 900, H6[1] - 900, -300], max: [H6[0] + 700, H6[1] + 900, -20], len: [300, 900], w: [1.0, 1.8], wave: 0.07});
const FIB_MICRO: Fiber[] = genFibers({seed: 13, n: 26, min: [H6[0] - 50, H6[1] - 40, -40], max: [H6[0] + 70, H6[1] + 40, 26], len: [30, 85], w: [0.1, 0.16], wave: 0.07,
  ok: (p) => !hPath(p) && (p[2] < 27 || Math.abs(p[1] - H6[1]) > 14)});

// ------------------------------------------------------------------ the camera
export const T_PULL = word('into').start - 0.04; // pull back on "into a pig's eyeball"
export const T_WIDE_A = word('eyeball').end + 0.02;
export const T_DIVE = word('each').start + 0.05;
export const T_DIVE_END = word('corkscrew').start + 0.1;
const K0 = 0.21; // px per unit at the tip in the opening
const K1 = 900 / (2 * RE); // the whole eye fills ~900 px
const D0 = F_A / K0, D1 = F_A / K1;
const PPA0 = {x: 390, y: 690};
const PPW = {x: 540 - (E_C[0] - TIP[0]) * K1, y: 1000 - (E_C[1] - TIP[1]) * K1};
const yawPitch = (yaw: number, pitch: number): V3 => {
  const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
  return norm3([Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]);
};
export const camA = (t: number) => {
  // distance: a slow creep, the pull back, a breath, the dive (log-distance, C2 eases)
  const lp = keyS(t, [[0, 0], [T_PULL, -0.05], [T_WIDE_A, 1], [T_DIVE, 1.03], [T_DIVE_END, 2]]);
  const lnD0 = Math.log(D0), lnD1 = Math.log(D1), lnD2 = Math.log(DC);
  const lnD = lp <= 1 ? lerp(lnD0, lnD1, lp) : lerp(lnD1, lnD2, lp - 1);
  const D = Math.exp(lnD);
  const dive = clamp(lp - 1);
  // the target slides from the tip to the followed helix early in the dive (while it is a few px away)
  const w = ss(dive, 0.02, 0.35);
  const target = add3(mul3(TIP, 1 - w), mul3(heroA(t), w));
  // principal point: the tip's place in the opening, the eye centred at the wide, the comparison framing at the end
  const pw = ss5(t, T_PULL, T_WIDE_A);
  const pd = ss5(dive, 0.25, 1);
  const cx = lerp(lerp(PPA0.x, PPW.x, pw), PP0.x, pd);
  const cy = lerp(lerp(PPA0.y, PPW.y, pw), PP0.y, pd);
  // the camera turns to the comparison's angle only in the last, close part of the dive
  const r = ss5(dive, 0.72, 1);
  const fw = yawPitch(YAW0 * r, PITCH0 * r);
  return {eye: sub3(target, mul3(fw, D)), target, f: F_A, cx, cy, D, k: F_A / D};
};

export const OpeningShot: React.FC<{t: number}> = ({t}) => {
  const cam = camA(t);
  const B = basis(cam);
  const k = cam.k;
  const Lt = lightFor(B, cam.D, {fogColor: C.fog, fog0: cam.D * 1.1, fogLen: cam.D * 2.6 + 40});
  const items: Item[] = [];
  // fibres: each scale only where it is legible
  const wMacro = ss(k, 0.035, 0.07) * (1 - ss(k, 0.5, 1.2));
  const wMeso = ss(k, 0.45, 0.9) * (1 - ss(k, 6, 14));
  const wMicro = ss(k, 4, 9);
  if (wMacro > 0) items.push(...fiberItems(B, Lt, FIB_MACRO, {op: wMacro, minPx: 1.2, dim: 0.34}));
  if (wMeso > 0) items.push(...fiberItems(B, Lt, FIB_MESO, {op: wMeso, minPx: 1.1, dim: 0.4}));
  if (wMicro > 0) items.push(...fiberItems(B, Lt, FIB_MICRO, {op: wMicro, minPx: 1.1}));
  // the cloud: specks at the opening, a haze at the wide (drawn by the diagram), resolved spirals near the helix
  const spOp = ss(k, 0.011, 0.03);
  if (spOp > 0) {
    // cull the cloud to the frame, and give full tube detail only to the nearest few (the rest read the same as
    // centreline squiggles at their size; drawing 1,400 full tubes made frames of 200k paths)
    const vis: {pose: Pose; born: number; px: number}[] = [];
    for (const s of SP) {
      if (t < s.te) continue;
      const c = speckPos(s, t);
      if (depthOf(B, c) < 0.6) continue;
      const P = proj(B, c);
      const px = HX.L * P.s;
      if (P.x < -px || P.x > 1080 + px || P.y < -px || P.y > 1920 + px) continue;
      const ax = norm3(add3(s.ax, [0.4 * Math.sin(t * 0.8 + s.ph), 0.3 * Math.cos(t * 0.6 + s.ph), 0]));
      // a freshly emitted helix brightens out of the tip
      vis.push({pose: {c, ax, phi: s.ph + t * W0 * 0.5}, born: ss(t - s.te, 0, 0.25), px});
    }
    vis.sort((a, b) => b.px - a.px);
    vis.forEach((v, i) => items.push(...helixItems(B, Lt, v.pose, {style: 'coated', op: spOp * v.born, squiggleBelow: i < 12 ? 46 : 150})));
  }
  const hc = heroA(t);
  items.push(...helixItems(B, Lt, {c: hc, ax: [1, 0, 0], phi: 0.55 + W0 * t}, {style: 'coated'}));
  for (const n of NB) {
    const c = add3(hc, n.off);
    items.push(...helixItems(B, Lt, {c, ax: n.ax, phi: n.ph + W0 * t}, {style: 'coated'}));
  }
  // the diagram plane: visible while the camera looks straight down the axis (it is hidden before the camera turns)
  const diagOp = 1 - ss(k, 1.2, 3);
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <GelBackdrop id="ga" />
      {diagOp > 0.002 && <EyeDiagram t={t} k={k} target={cam.target} cx={cam.cx} cy={cam.cy} op={diagOp} />}
      <Items items={items} id="op" />
    </svg>
  );
};
export const HELIX_SCREEN_LEN = HX.L;
export const _unused = [fogAmt, mix, rgba, CUT2];
