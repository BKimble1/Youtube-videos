// Region A: shot 1, one continuous camera move from the pipette tip out to the whole eye and back in among the robots.
//  0.0  the loop's close pass (a robot sweeping across the lens) over the tip, the camera already pulling back
//  ~0.9 the whole isolated pig eye in its dish: the injection is running, a glittering stream down the pipette and a
//       plume of robots spreading from the tip into the clear gel ("Scientists injected")
//  a slow push toward the plume ("tens of"), then a dive into it ("thousands of tiny robots"): the points of light
//  resolve into spinning corkscrews
//  a lateral track through the school, robots passing in front of and behind the camera ("into a pig's eyeball")
//  a close-up on one robot turning about its long axis and screwing forward ("Each one was shaped like a corkscrew"),
//  settling into the side-on framing of the comparison shots it cuts to.
// One world: units u = 0.2 µm, y down, the camera looks along -z while the eye is in view. The eye cutaway is drawn
// in the plane z = 0 (the plane of the tip), so the diagram and the 3D robots share one projection at every scale.
import React, {useId} from 'react';
import {add3, basis, mul3, norm3, proj, sub3, V3} from '../core/three';
import {depthOf, Item, lightFor} from '../core/render';
import {mix} from '../core/color';
import {C} from '../art/palette';
import {clamp, hash, lerp, ss, ss5, word} from '../lib';
import {Fiber, fiberItems, genFibers} from '../gel/fibers';
import {circleD, helixItems, HX, Pose} from '../gel/helix';
import {CUT2, W0} from '../shots';
import {Items} from '../gel/Items';
import {GelBackdrop} from './backdrop';
import {DC, PITCH0, PP0, YAW0} from './compare';
import {EyeDiagram, E_C, INJ, RE, TIP} from './eyeDiagram';

export const F_A = 1500;
const TAU = 0.95;

// ------------------------------------------------------------------ timing (all from the narration)
export const T_PB = 0.9; // the pull-back lands on the whole eye
export const T_DIVE = word('thousands').start; // the dive into the plume
export const T_RES = word('robots').start + 0.22; // the robots are resolved: track through the school
export const T_EACH = word('each').start - 0.04; // the close-up on one robot
export const T_CS = word('corkscrew').start; // it screws forward
const T_SET = CUT2 - 0.08; // settled in the comparison framing

// ------------------------------------------------------------------ the plume (tens of thousands: 1,400 drawn)
type Speck = {d: V3; R: number; te: number; ax: V3; ph: number; z: number; tw: number};
const SP: Speck[] = [];
for (let i = 0; i < 1400; i++) {
  const a = (hash(i * 1.31) - 0.5) * 2.3; // spread angle about the jet
  const b = Math.atan2(INJ[1], INJ[0]) + a * 0.9 - 0.25;
  const d: V3 = [Math.cos(b), Math.sin(b), 0];
  const R = 800 + 12500 * Math.pow(hash(i * 2.77), 0.75);
  // most of the cloud is already out when the eye comes into view; the jet keeps running through "injected"
  const te = -1.2 + 3.4 * Math.pow(hash(i * 5.13), 0.9);
  const ax = norm3([hash(i * 7.1) - 0.5, hash(i * 3.9) - 0.5, hash(i * 8.3) - 0.5]);
  SP.push({d, R, te, ax, ph: hash(i * 4.4) * 6.28, z: (hash(i * 6.2) - 0.5) * 900, tw: 5 + 6 * hash(i * 9.7)});
}
// a denser core where the camera dives in (around the followed robot), so every scale of the dive has robots in view
for (let i = 0; i < 700; i++) {
  const a = (hash(i * 11.31) - 0.5) * 2.6;
  const b = Math.atan2(0.25, 0.97) + a;
  const d: V3 = [Math.cos(b), Math.sin(b), 0];
  const R = 1850 + (hash(i * 12.77) - 0.5) * 2 * 1700 * Math.pow(hash(i * 13.1), 0.6);
  const te = -2.6 + 1.2 * hash(i * 15.13);
  const ax = norm3([0.6 + hash(i * 17.1), hash(i * 13.9) - 0.5, hash(i * 18.3) - 0.5]);
  SP.push({d, R: Math.abs(R), te, ax, ph: hash(i * 14.4) * 6.28, z: 30 + (hash(i * 16.2) - 0.5) * 2 * 700 * Math.pow(hash(i * 19.3), 0.7), tw: 5 + 6 * hash(i * 19.7)});
}
/** how far the plume has spread (0..1), for the haze drawn with the diagram */
export const plumeGrowth = (t: number) => ss(t, -0.8, 2.6);
/** the followed robot: emitted early, now drifting along +x at the field-driven speed */
const H_TE = -2.3;
const H_DIR: V3 = norm3([0.97, 0.25, 0]);
const H_R = 1850;
const DRIFT = 4; // u/s: the field-driven drift (2.4 u per turn)
export const heroA = (t: number): V3 => {
  const e = 1 - Math.exp(-(t - H_TE) / TAU);
  return add3(add3(TIP, mul3(H_DIR, H_R * e)), [DRIFT * (t - H_TE), 0, 30]);
};
const speckPos = (s: Speck, t: number): V3 => {
  const u = t - s.te;
  const e = 1 - Math.exp(-u / TAU);
  const swirl = 60 * Math.sin(u * 0.7 + s.ph) * e;
  return [TIP[0] + s.d[0] * s.R * e + DRIFT * u + swirl * 0.3, TIP[1] + s.d[1] * s.R * e + swirl, s.z * e];
};

// ------------------------------------------------------------------ the school around the followed robot
// each swims on its own line (its own axis, speed, spin phase and a slow sway), so the group never moves as a block
type Fish = {o: V3; ax: V3; v: number; ph: number; sw: number; sp: number};
const SCHOOL: Fish[] = [];
{
  let k = 0;
  while (SCHOOL.length < 72 && k < 8000) {
    k++;
    const o: V3 = [-190 + 290 * hash(k * 1.7), (hash(k * 2.3) - 0.5) * 220, -230 + 270 * hash(k * 3.1)];
    if (((o[0] + 45) / 145) ** 2 + (o[1] / 110) ** 2 + ((o[2] + 95) / 135) ** 2 > 1) continue;
    // keep the followed robot's own neighbourhood clear, and the sight lines of the close-up
    if (Math.abs(o[0]) < 22 && Math.abs(o[1]) < 12 && Math.abs(o[2]) < 14) continue;
    if (o[2] > 0 && Math.abs(o[0]) < 30 && Math.abs(o[1]) < 20) continue;
    if (o[2] > 12 && o[0] > -60) continue; // the close-up looks from +z, a little behind the robot
    if (Math.abs(o[0]) < 36 && Math.abs(o[1]) < 22 && o[2] > -45) continue; // the close-up's own frame stays clear
    if (SCHOOL.some((f) => Math.hypot(f.o[0] - o[0], f.o[1] - o[1], f.o[2] - o[2]) < 16)) continue;
    const yaw = (hash(k * 4.9) - 0.5) * 0.9, pit = (hash(k * 5.3) - 0.5) * 0.6;
    SCHOOL.push({o, ax: norm3([Math.cos(yaw), Math.sin(pit), Math.sin(yaw)]), v: (hash(k * 6.1) - 0.5) * 5, ph: hash(k * 7.3) * 6.28, sw: 1 + 2.5 * hash(k * 8.9), sp: 0.85 + 0.3 * hash(k * 9.1)});
  }
}
// three that swim close past the lens during the track (soft, out of focus), well to the side of the close-up
SCHOOL.push({o: [-38, 15, 27], ax: norm3([1, 0.1, -0.15]), v: 1.5, ph: 1.1, sw: 1.5, sp: 1.05});
SCHOOL.push({o: [-60, 26, 31], ax: norm3([1, -0.15, 0.1]), v: -1.5, ph: 3.9, sw: 1.2, sp: 0.95});
SCHOOL.push({o: [-22, 17, 23], ax: norm3([1, 0.2, 0.2]), v: -2.5, ph: 5.2, sw: 1.8, sp: 1.1});
const fishPose = (f: Fish, hc: V3, t: number): Pose => {
  const u = t - 3;
  const sway: V3 = [0, f.sw * Math.sin(1.3 * u + f.ph), f.sw * 0.7 * Math.cos(1.1 * u + f.ph * 1.3)];
  const c = add3(add3(hc, f.o), add3(mul3(f.ax, f.v * u), sway));
  const ax = norm3(add3(f.ax, [0, 0.12 * Math.cos(1.3 * u + f.ph), -0.1 * Math.sin(1.1 * u + f.ph * 1.3)]));
  return {c, ax, phi: f.ph + W0 * f.sp * t};
};

// ------------------------------------------------------------------ fibres at three scales (powers of ten)
const H3 = heroA(3), H6 = heroA(6.5);
const FIB_MACRO: Fiber[] = genFibers({seed: 5, n: 26, min: [-9000, -9000, -2500], max: [9000, 9000, -300], len: [4000, 11000], w: [9, 16], wave: 0.06});
const FIB_MESO: Fiber[] = genFibers({seed: 9, n: 22, min: [H6[0] - 900, H6[1] - 900, -300], max: [H6[0] + 700, H6[1] + 900, -20], len: [300, 900], w: [1.0, 1.8], wave: 0.07});
const clearOfRobots = (p: V3) => {
  // never through the followed robot's path, nor between it and the close-up camera
  const dy = p[1] - H6[1], dz = p[2] - 30;
  if (Math.abs(dy) < 4 && Math.abs(dz) < 4) return false;
  if (p[0] > H6[0] - 30 && p[0] < H6[0] + 40 && dz > -6 && Math.abs(dy) < 26) return false;
  return true;
};
const FIB_MICRO: Fiber[] = [
  // behind the school (the backdrop of the track and the close-up)
  ...genFibers({seed: 13, n: 30, min: [H3[0] - 170, H6[1] - 70, -140], max: [H6[0] + 90, H6[1] + 70, -20], len: [50, 140], w: [0.12, 0.2], wave: 0.07, ok: clearOfRobots}),
  // among it, at the school's own depth
  ...genFibers({seed: 17, n: 14, min: [H3[0] - 150, H6[1] - 50, -20], max: [H6[0] + 40, H6[1] + 50, 40], len: [30, 80], w: [0.1, 0.16], wave: 0.07, ok: clearOfRobots}),
];

// ------------------------------------------------------------------ the camera
const K0 = 0.21; // px per unit at the tip in the opening
const K1 = 900 / (2 * RE); // the whole eye fills ~900 px
const D0 = F_A / K0, D1 = F_A / K1;
const PUSH = 1.55; // the push toward the plume before the dive
const PPA0 = {x: 400, y: 760};
const PPW = {x: 540 - (E_C[0] - TIP[0]) * K1, y: 1010 - (E_C[1] - TIP[1]) * K1};
/** the push zooms about the plume's place on screen */
const PL_W: V3 = [2400, 2200, 0];
const Q = {x: PPW.x + PL_W[0] * K1, y: PPW.y + PL_W[1] * K1};
const yawPitch = (yaw: number, pitch: number): V3 => {
  const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
  return norm3([Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]);
};
const lnD0 = Math.log(D0), lnD1 = Math.log(D1), lnDP = Math.log(D1 / PUSH);
const D_TRACK0 = 62, D_TRACK1 = 44, D_CLOSE = 17;
const X_TRACK0 = -40, X_TRACK1 = -6; // the track's target, relative to the followed robot
const tipScreen = (lnD: number) => {
  const m = Math.exp(lnD1 - lnD);
  return {x: Q.x + (PPW.x - Q.x) * m, y: Q.y + (PPW.y - Q.y) * m};
};
export const camA = (t: number) => {
  let lnD: number, target: V3, cx: number, cy: number, yaw = 0, pitch = 0;
  if (t < T_PB) {
    // the pull-back (already moving at frame 0: the loop arrives mid-move)
    const u = ss5(t, -0.32, T_PB);
    lnD = lerp(lnD0, lnD1, u);
    target = TIP;
    const w = ss5(t, -0.2, T_PB);
    cx = lerp(PPA0.x, PPW.x, w);
    cy = lerp(PPA0.y, PPW.y, w);
  } else if (t < T_DIVE) {
    // the slow push toward the plume, about the plume's place on screen (still pushing as the dive takes over)
    const u = ss(t, T_PB, T_DIVE + 0.35) / ss(T_DIVE, T_PB, T_DIVE + 0.35);
    lnD = lerp(lnD1, lnDP, u);
    target = TIP;
    const s = tipScreen(lnD);
    cx = s.x;
    cy = s.y;
  } else if (t < T_RES) {
    // the dive: zoom about the followed robot's place on screen, which slides to the frame's centre line
    const u = ss(t, T_DIVE, T_RES);
    lnD = lerp(lnDP, Math.log(D_TRACK0), u);
    const hc = heroA(t);
    target = add3(hc, [X_TRACK0 * ss(u, 0.3, 1), 0, 0]);
    const k0 = F_A / Math.exp(lnDP);
    const ts = tipScreen(lnDP);
    const hs = {x: ts.x + (hc[0] - TIP[0]) * k0, y: ts.y + (hc[1] - TIP[1]) * k0};
    const w = ss5(u, 0.05, 0.8);
    cx = lerp(hs.x, 540, w);
    cy = lerp(hs.y, 950, w);
    const r = ss5(u, 0.7, 1);
    yaw = 12 * r;
    pitch = 4 * r;
  } else if (t < T_EACH) {
    // the track through the school: the camera slides along the robots' direction of travel, faster than they swim
    const v = ss5(t, T_RES, T_EACH);
    lnD = lerp(Math.log(D_TRACK0), Math.log(D_TRACK1), v);
    target = add3(heroA(t), [lerp(X_TRACK0, X_TRACK1, v), 0, 0]);
    cx = 540;
    cy = 950;
    yaw = lerp(12, 26, v);
    pitch = lerp(4, 10, v);
  } else {
    // the close-up, then the settle into the comparison framing (side-on, the robot's centre at PP0)
    const c = ss5(t, T_EACH, T_CS - 0.1);
    const s = ss5(t, T_CS + 0.15, T_SET);
    lnD = lerp(lerp(Math.log(D_TRACK1), Math.log(D_CLOSE), c), Math.log(DC), s);
    target = add3(heroA(t), [lerp(X_TRACK1, 0, c), 0, 0]);
    cx = lerp(lerp(540, 590, c), PP0.x, s);
    cy = lerp(lerp(950, 1000, c), PP0.y, s);
    yaw = lerp(lerp(26, 36, c), YAW0, s);
    pitch = lerp(lerp(10, 20, c), PITCH0, s);
  }
  const D = Math.exp(lnD);
  const fw = yawPitch(yaw, pitch);
  return {eye: sub3(target, mul3(fw, D)), target, f: F_A, cx, cy, D, k: F_A / D};
};

/** the followed robot: spinning about its long axis, locked to the field (it screws forward 2.4 u per turn) */
export const heroPoseA = (t: number): Pose => ({c: heroA(t), ax: [1, 0, 0], phi: 0.55 + W0 * t});

export const OpeningShot: React.FC<{t: number}> = ({t}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const cam = camA(t);
  const B = basis(cam);
  const k = cam.k;
  const Lt = {...lightFor(B, cam.D, {fogColor: C.fog, fog0: Math.max(cam.D * 1.1, 40), fogLen: cam.D * 2.6 + 90}), d0: Math.max(cam.D, 55) * 1.9};
  const items: Item[] = [];
  const near: Item[] = [];
  const far: Item[] = [];
  // the close-up focuses on the one robot: the school behind it softens
  const farBlur = ss(t, T_EACH, T_EACH + 0.5) * (1 - ss(t, T_CS + 0.2, CUT2 - 0.1));
  // fibres: each scale only where it is legible
  const wMacro = ss(k, 0.035, 0.07) * (1 - ss(k, 0.5, 1.2));
  const wMeso = ss(k, 0.45, 0.9) * (1 - ss(k, 6, 14));
  const wMicro = ss(k, 4, 9);
  if (wMacro > 0) items.push(...fiberItems(B, Lt, FIB_MACRO, {op: wMacro, minPx: 1.2, dim: 0.34}));
  if (wMeso > 0) items.push(...fiberItems(B, Lt, FIB_MESO, {op: wMeso, minPx: 1.1, dim: 0.4}));
  if (wMicro > 0) items.push(...fiberItems(B, Lt, FIB_MICRO, {op: wMicro, minPx: 1.1}));
  // the plume: glittering points at the scale of the eye, specks and spirals as the camera dives in. Culled to the
  // frame; full tube detail only for the nearest few (the rest read the same as centreline squiggles at their size)
  const spOp = 1 - ss(k, 7, 16);
  if (spOp > 0) {
    const vis: {pose: Pose; born: number; px: number}[] = [];
    for (const s of SP) {
      if (t < s.te) continue;
      const c = speckPos(s, t);
      if (depthOf(B, c) < 0.6) continue;
      const P = proj(B, c);
      const px = HX.L * P.s;
      if (P.x < -px - 4 || P.x > 1084 + px || P.y < -px - 4 || P.y > 1924 + px) continue;
      const born = ss(t - s.te, 0, 0.3);
      if (px < 4) {
        // a point of light that twinkles as it tumbles
        const tw = 0.55 + 0.45 * Math.sin(t * s.tw + s.ph);
        const r = lerp(1.05, 1.5, clamp(px / 4)) * (0.8 + 0.25 * born);
        items.push({z: depthOf(B, c), d: circleD(P, r), fill: mix('#9CC8E0', '#F4FBFF', tw), op: spOp * born * (0.55 + 0.4 * tw)});
        continue;
      }
      const ax = norm3(add3(s.ax, [0.4 * Math.sin(t * 0.8 + s.ph), 0.3 * Math.cos(t * 0.6 + s.ph), 0]));
      vis.push({pose: {c, ax, phi: s.ph + t * W0 * 0.5}, born, px});
    }
    vis.sort((a, b) => b.px - a.px);
    vis.forEach((v, i) => items.push(...helixItems(B, Lt, v.pose, {style: 'coated', op: spOp * v.born, squiggleBelow: i < 12 ? 46 : 150})));
  }
  // the school and the followed robot
  const hc = heroA(t);
  const NEAR = cam.D * 0.5; // nearer than this: in front of the plane of focus, softened
  const schoolOp = ss(k, 0.5, 1.6);
  if (schoolOp > 0) {
    for (const f of SCHOOL) {
      const p = fishPose(f, hc, t);
      const z = depthOf(B, p.c);
      if (z < 2.5) continue;
      const its = helixItems(B, Lt, p, {style: 'coated', op: schoolOp});
      if (z < NEAR) near.push(...its);
      else if (farBlur > 0 && z > cam.D * 2.2) far.push(...its);
      else items.push(...its);
    }
  }
  items.push(...helixItems(B, Lt, heroPoseA(t), {style: 'coated'}));
  // the diagram plane: visible while the camera looks straight down the axis (it is gone before the camera turns)
  const diagOp = 1 - ss(k, 1.2, 3);
  const blur = clamp(cam.D / 10, 3, 8);
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <defs>
        <filter id={`op_dof${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={blur.toFixed(2)} />
        </filter>
        <filter id={`op_far${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation={(0.2 + 2.6 * farBlur).toFixed(2)} />
        </filter>
      </defs>
      <GelBackdrop id="ga" />
      {far.length > 0 && (
        <g filter={`url(#op_far${uid})`}>
          <Items items={far} id="opf" />
        </g>
      )}
      {diagOp > 0.002 && <EyeDiagram t={t} k={k} target={cam.target} cx={cam.cx} cy={cam.cy} op={diagOp} plume={plumeGrowth(t)} />}
      <Items items={items} id="op" />
      {near.length > 0 && (
        <g filter={`url(#op_dof${uid})`} opacity={0.92}>
          <Items items={near} id="opn" />
        </g>
      )}
    </svg>
  );
};
export const HELIX_SCREEN_LEN = HX.L;
