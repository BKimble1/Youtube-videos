// S2 (3.86 s -> the tortoise) and S3b (after the tortoise -> "Inside"): pinch, swallow, down the oesophagus, into the
// stomach, landing on its side, rocking, rolling upright. One camera in character space.
import React from 'react';
import {World, J, rollAngle, rollPose, CAP_S} from './Journey';
import {gulletAt, MOUTH, o2c, ORGAN_K} from '../art/body';
import {EXPR_NEUTRAL, mixExpr, Expr} from '../dc/Head';
import {Cam, camKeys, clamp, keyS, lerp, ss, T} from '../lib';
import {DEV_REST} from './Journey';

export const EXPR_SMILE: Expr = {...EXPR_NEUTRAL, smile: 0.7, browIn: 0.25, gx: -0.35, gy: 0.35};
const EXPR_OPEN: Expr = {...EXPR_NEUTRAL, open: 0.55, wide: 0.8, smile: 0.2, browIn: 0.4, gx: -0.1, gy: 0.4};
const EXPR_GULP: Expr = {...EXPR_NEUTRAL, open: 0.0, smile: -0.1, browIn: 0.5, browDown: 0.2, shut: 0.75, wide: 0.75, flush: 0.3};

export const ROLL_DONE = (match2: number) => match2 + 0.38;

/** camera in character space; after the landing it frames the device on the floor (organ space close-up) */
export const swallowCam = (t: number, match2: number): Cam => {
  const land = rollPose(104);
  const cDev = o2c({x: 0, y: -170});
  const zClose = 1.02 / ORGAN_K;
  return camKeys(t, [
    [J.cutIn, {x: 505, y: 700, z: 1.55}],
    [J.inMouth, {x: 525, y: 712, z: 1.62}],
    [J.gullet[0] + 0.1, {x: 540, y: 800, z: 1.45}],
    [J.gullet[1] - 0.05, {x: 552, y: 1330, z: 0.98}],
    [J.land + 0.32, {x: cDev.x + land.x * ORGAN_K * 0.3, y: cDev.y, z: zClose}],
    [J.match1, {x: cDev.x + 0.4, y: cDev.y + 0.6, z: zClose * 1.06}],
    [match2, {x: cDev.x + 0.4, y: cDev.y + 0.6, z: zClose * 1.06}],
    [match2 + 0.5, {x: cDev.x, y: cDev.y + 1.0, z: zClose * 1.12}],
  ]);
};

export const swallowState = (t: number, match2: number) => {
  // hand and device in the hand
  const pStart = {x: 352, y: 800};
  const pMouth = {x: MOUTH.x - 4, y: MOUTH.y + 8};
  const uM = ss(t, J.toMouth[0], J.toMouth[1]);
  let pinch = {x: lerp(pStart.x, pMouth.x, uM), y: lerp(pStart.y, pMouth.y, uM) - 30 * Math.sin(uM * Math.PI)};
  const retract = ss(t, J.inMouth + 0.05, J.inMouth + 0.45);
  pinch = {x: pinch.x - 260 * retract, y: pinch.y + 520 * retract};
  // expression
  let expr = EXPR_SMILE;
  expr = mixExpr(expr, EXPR_OPEN, ss(t, J.mouthOpen[0], J.mouthOpen[1]) * (1 - ss(t, J.inMouth, J.inMouth + 0.1)));
  expr = mixExpr(expr, EXPR_GULP, ss(t, J.inMouth + 0.02, J.inMouth + 0.12) * (1 - ss(t, J.gulp[1], J.gulp[1] + 0.25)));
  // eyes follow the device to the mouth
  expr = {...expr, gx: lerp(-0.55, -0.05, uM), gy: lerp(0.45, 0.55, uM)};
  const gulp = t > J.gulp[0] && t < J.gulp[1] + 0.05 ? clamp((t - J.gulp[0]) / (J.gulp[1] - J.gulp[0])) : 0;
  // device route
  let dev: React.ComponentProps<typeof World>['dev'] = {where: 'gone'};
  let squeeze = {u: 0, a: 0};
  if (t < J.inMouth) dev = {where: 'hand', rot: -8 + 14 * uM};
  else if (t >= J.gullet[0] && t < J.gullet[1]) {
    const u = ss(t, J.gullet[0], J.gullet[1]) * 0.85 + 0.15 * clamp((t - J.gullet[0]) / (J.gullet[1] - J.gullet[0]));
    dev = {where: 'gullet', p: gulletAt(u), rot: 6 * Math.sin(t * 14)};
    squeeze = {u: Math.max(0, u - 0.07), a: ss(t, J.gullet[0], J.gullet[0] + 0.1)};
  } else if (t >= J.gullet[1] && t < J.land) {
    const u = clamp((t - J.fall[0]) / (J.fall[1] - J.fall[0]));
    const land = rollPose(104);
    const from = {x: 475, y: -7300};
    const y = lerp(from.y, land.y, u * u);
    const x = lerp(from.x, land.x, Math.min(1, u * 1.4));
    dev = {where: 'organ', o: {x, y, rot: 104 * Math.pow(u, 0.7)}};
  } else if (t >= J.land) {
    dev = {where: 'organ', o: rollPose(rollAngle(t, match2, ROLL_DONE(match2)))};
  }
  // landing dent
  const impact = t >= J.land ? Math.exp(-(t - J.land) / 0.15) : 0;
  return {pinch, handShow: 1 - ss(t, J.inMouth + 0.2, J.inMouth + 0.5), expr, gulp, dev, squeeze, impact};
};

export const SwallowShot: React.FC<{t: number; match2: number}> = ({t, match2}) => {
  const cam = swallowCam(t, match2);
  const s = swallowState(t, match2);
  const winR = 430 * ss(t, J.gulp[0] - 0.05, J.gullet[0] + 0.3);
  return (
    <World t={t} cam={cam} expr={s.expr} gulp={s.gulp} hand={{pinch: s.pinch, show: s.handShow, holding: true}}
      win={{x: 548, y: 1180, r: winR}} squeeze={s.squeeze} dev={s.dev}
      patch={{dent: 5 * s.impact + 3, drag: 0}} />
  );
};
export {DEV_REST, CAP_S};
