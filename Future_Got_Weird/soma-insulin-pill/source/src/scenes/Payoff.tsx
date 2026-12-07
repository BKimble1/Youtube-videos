// S9 (22.92 -> end): "So one day, instead of getting a shot, you might just swallow the needle."
// The guesser again: a syringe comes up on the right (a wince on "shot"), goes away; the capsule comes up on the left,
// is swallowed on "swallow"; the camera follows it down through the anatomy window into the stomach, where it lands
// upright, and comes to rest on exactly the hook's first frame (HOOK_CAM0, hookDev(0), unfired), so the Short loops.
import React from 'react';
import {World, HAND_SC} from './Journey';
import {PinchHand} from '../art/body';
import {Syringe} from '../art/syringe';
import {gulletAt, MOUTH} from '../art/body';
import {EXPR_NEUTRAL, mixExpr, Expr} from '../dc/Head';
import {Cam, camKeys, clamp, lerp, ring, ss, T} from '../lib';
import {HOOK_CAM0, hookDent, hookDev, hookFire} from './Hook';
import {o2cCam, c2oCam, OrganView} from './OrganView';
import {handAt} from './Journey';
import {EXPR_SMILE} from './Swallow';

const tShot = T('shot'), tYou = T('you', 2), tSw = T('swallow', 1), tNeedle = T('needle', 2);
const P = {
  syrIn: [23.4, 23.85] as [number, number],
  syrOut: [24.95, 25.35] as [number, number],
  capIn: [24.95, 25.3] as [number, number],
  toMouth: [25.3, tSw + 0.05] as [number, number],
  inMouth: tSw + 0.1,
  gulp: [tSw + 0.15, tSw + 0.55] as [number, number],
  gullet: [tSw + 0.22, 26.55] as [number, number],
  fall: [26.55, 27.12] as [number, number],
  land: 27.12,
  organ: 27.25,
  end: 27.72,
};
const END_CAM = o2cCam(HOOK_CAM0);
const EXPR_EYE_SYR: Expr = {...EXPR_NEUTRAL, smile: -0.15, browIn: 0.55, gx: 0.6, gy: 0.35, wide: 0.9};
const EXPR_WINCE: Expr = {...EXPR_NEUTRAL, shut: 0.9, smile: -0.6, browIn: 0.9, browDown: 0.4, teeth: 0.7, open: 0.12, wide: 1.2, gx: 0.3};
const EXPR_OPEN: Expr = {...EXPR_NEUTRAL, open: 0.55, wide: 0.8, smile: 0.2, browIn: 0.4, gx: -0.1, gy: 0.4};
const EXPR_GULP: Expr = {...EXPR_NEUTRAL, open: 0.0, smile: -0.1, browIn: 0.5, browDown: 0.2, shut: 0.75, wide: 0.75, flush: 0.3};

export const payoffCam = (t: number): Cam =>
  camKeys(t, [
    [22.92, {x: 540, y: 815, z: 1.0}],
    [24.35, {x: 600, y: 805, z: 1.07}],
    [24.95, {x: 570, y: 805, z: 1.07}],
    [P.toMouth[1] + 0.02, {x: 528, y: 722, z: 1.5}],
    [P.gullet[0] + 0.25, {x: 540, y: 880, z: 1.2}],
    [P.gullet[1], {x: 552, y: 1330, z: 0.98}],
    [P.end, END_CAM],
  ]);

export const PayoffShot: React.FC<{t: number}> = ({t}) => {
  const cam = payoffCam(t);
  // syringe (right of frame, mirrored hand)
  const syrA = ss(t, P.syrIn[0], P.syrIn[1]) * (1 - ss(t, P.syrOut[0], P.syrOut[1]));
  const wince = ss(t, tShot - 0.08, tShot + 0.05) * (1 - ss(t, 24.95, 25.2));
  // capsule hand (left)
  const uIn = ss(t, P.capIn[0], P.capIn[1]);
  const uM = ss(t, P.toMouth[0], P.toMouth[1]);
  const pHold = {x: 352, y: 820};
  const pMouth = {x: MOUTH.x - 4, y: MOUTH.y + 8};
  let pinch = {x: lerp(250, pHold.x, uIn), y: lerp(1500, pHold.y, uIn)};
  pinch = {x: lerp(pinch.x, pMouth.x, uM), y: lerp(pinch.y, pMouth.y, uM) - 30 * Math.sin(uM * Math.PI)};
  const retract = ss(t, P.inMouth + 0.05, P.inMouth + 0.4);
  pinch = {x: pinch.x - 260 * retract, y: pinch.y + 520 * retract};
  // expression
  let expr: Expr = {...EXPR_SMILE, gx: 0, gy: 0.1};
  expr = mixExpr(expr, EXPR_EYE_SYR, ss(t, 23.5, 23.9));
  expr = mixExpr(expr, EXPR_WINCE, wince);
  expr = mixExpr(expr, {...EXPR_SMILE, gx: -0.55, gy: 0.4}, ss(t, 25.0, 25.25));
  expr = mixExpr(expr, EXPR_OPEN, ss(t, P.toMouth[1] - 0.2, P.toMouth[1]) * (1 - ss(t, P.inMouth, P.inMouth + 0.1)));
  expr = mixExpr(expr, EXPR_GULP, ss(t, P.inMouth + 0.02, P.inMouth + 0.12) * (1 - ss(t, P.gulp[1], P.gulp[1] + 0.25)));
  const gulp = t > P.gulp[0] && t < P.gulp[1] + 0.05 ? clamp((t - P.gulp[0]) / (P.gulp[1] - P.gulp[0])) : 0;
  // device route
  const end = hookDev(0);
  let dev: React.ComponentProps<typeof World>['dev'] = {where: 'gone'};
  let squeeze = {u: 0, a: 0};
  if (t < P.inMouth) dev = {where: 'hand', rot: -8 + 14 * uM};
  else if (t >= P.gullet[0] && t < P.gullet[1]) {
    const u = ss(t, P.gullet[0], P.gullet[1]) * 0.85 + 0.15 * clamp((t - P.gullet[0]) / (P.gullet[1] - P.gullet[0]));
    dev = {where: 'gullet', p: gulletAt(u), rot: 6 * Math.sin(t * 14)};
    squeeze = {u: Math.max(0, u - 0.07), a: ss(t, P.gullet[0], P.gullet[0] + 0.1)};
  } else if (t >= P.gullet[1]) {
    const u = clamp((t - P.fall[0]) / (P.fall[1] - P.fall[0]));
    const from = {x: 475, y: -7300};
    const rot = t < P.land ? 40 * (1 - u) * Math.cos(u * 5) : -5 * ring(t, P.land, 3, 0.12);
    dev = {where: 'organ', o: {x: lerp(from.x, end.x, Math.min(1, u * 1.3)), y: lerp(from.y, end.y, u * u), rot}};
  }
  const impact = t >= P.land ? Math.exp(-(t - P.land) / 0.15) : 0;
  const dent = hookDent(hookFire(0), 0) + 4 * impact * ss(t, P.land, P.land + 0.03);
  const winR = 430 * ss(t, P.gulp[0] - 0.05, P.gullet[0] + 0.3);
  if (t >= P.organ && dev.where === 'organ' && dev.o) {
    const oc = c2oCam(cam);
    return <OrganView id="p" cam={oc} dev={dev.o} devProps={{fire: 0}} patch={{dent, drag: 0}} />;
  }
  // the syringe hand, mirrored from the right edge
  const syrAng = -62;
  const sp = {x: 1080 - lerp(1180, 770, syrA), y: lerp(1700, 1120, syrA) + 8 * Math.sin(t * 40) * wince};
  const w0 = handAt(sp, syrAng);
  const r = (syrAng * Math.PI) / 180;
  const elbow = {x: w0.x - Math.cos(r) * 420 - 60, y: w0.y - Math.sin(r) * 420 + 380};
  const syr = syrA > 0.001 ? (
    <g transform="translate(1080 0) scale(-1 1)">
      <PinchHand id="p-sh" x={w0.x} y={w0.y} ang={syrAng} sc={HAND_SC} elbow={elbow}
        obj={<g transform={`rotate(${-syrAng - 10}) scale(1.05)`}><Syringe id="p-sy" glint={ss(t, tShot - 0.1, tShot) * (1 - ss(t, tShot + 0.2, tShot + 0.45))} drip={ss(t, tShot, tShot + 0.5)} /></g>} />
    </g>
  ) : null;
  return (
    <World t={t} cam={cam} expr={expr} gulp={gulp} hand={{pinch, show: uIn * (1 - ss(t, P.inMouth + 0.2, P.inMouth + 0.5)), holding: true}}
      win={{x: 548, y: 1180, r: winR}} squeeze={squeeze} dev={dev} patch={{dent, drag: 0}} charExtra={syr} />
  );
};
export {tYou, tNeedle};
