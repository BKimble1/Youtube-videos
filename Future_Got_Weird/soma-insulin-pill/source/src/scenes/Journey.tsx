// S2-S6 share one world and one camera in CHARACTER SPACE (art/body.tsx); the stomach and everything inside it is the
// organ of art/stomach.tsx placed in the torso (o2c). This file draws that world for a given time: the bust (when it
// is on screen), the anatomy window, the device on its route (hand -> mouth -> oesophagus -> stomach floor), the roll
// and, at close range, the device section, the tissue and the insulin.
import React from 'react';
import {Bust, Anatomy, ORGAN_AT, ORGAN_K, PinchHand, PINCH_LOCAL} from '../art/body';
import {Soma, restOnFloor} from '../art/soma';
import {SOMA_S, WallPatch, floorY} from '../art/stomach';
import {EXPR_NEUTRAL, mixExpr, Expr} from '../dc/Head';
import {Cam, camT, clamp, keyS, lerp, ring, ss, T} from '../lib';
import {V} from '../dc/math';
import {K} from '../art/palette';

export const HAND_SC = 1.15;
export const CAP_S = 0.44 * HAND_SC; // device scale in the hand (character space): ~50 px, fingertip-sized
/** the hand placed so that the held device's centre is at p (character space) */
export const handAt = (p: V, ang: number, sc = HAND_SC) => {
  const r = (ang * Math.PI) / 180;
  const ox = (PINCH_LOCAL.x * Math.cos(r) - PINCH_LOCAL.y * Math.sin(r)) * sc;
  const oy = (PINCH_LOCAL.x * Math.sin(r) + PINCH_LOCAL.y * Math.cos(r)) * sc;
  return {x: p.x - ox, y: p.y - oy};
};

export type DeviceState = {
  // where the device is: 'hand' | 'gullet' | 'organ'
  where: 'hand' | 'gullet' | 'organ' | 'gone';
  p?: V; // character space (hand / gullet)
  rot?: number;
  // organ space pose (when where == 'organ')
  o?: {x: number; y: number; rot: number};
};

export type WorldProps = {
  t: number;
  cam: Cam;
  expr: Expr;
  blink?: number;
  gulp?: number;
  mouthOpen?: number;
  hand?: {pinch: V; show: number; holding: boolean; ang?: number; open?: number};
  win?: {x: number; y: number; r: number};
  squeeze?: {u: number; a: number};
  dev: DeviceState;
  devProps?: Partial<React.ComponentProps<typeof Soma>>;
  patch?: {dent: number; drag: number; hiLining?: number};
  organExtra?: React.ReactNode; // drawn in organ space after the device
  organUnder?: React.ReactNode; // drawn in organ space before the device
  charExtra?: React.ReactNode;
};

export const World: React.FC<WorldProps> = ({t, cam, expr, blink = 0, gulp = 0, hand, win, squeeze, dev, devProps, patch, organExtra, organUnder, charExtra}) => {
  // window must cover the screen once the camera is deep inside
  const need = win ? Math.hypot(1080, 1920) / 2 / cam.z + Math.hypot(cam.x - win.x, cam.y - win.y) + 20 : 0;
  // the window opens out smoothly to cover the frame as the camera dives in (fully by z = 3, well before the bust is dropped at z = 6)
  const w = win ? {x: win.x, y: win.y, r: win.r > 0 ? win.r + Math.max(0, need - win.r) * ss(cam.z, 1.25, 3.0) : 0} : undefined;
  const showBust = cam.z < 6;
  const organG = (
    <g transform={`translate(${ORGAN_AT.x} ${ORGAN_AT.y}) scale(${ORGAN_K})`}>
      {patch && <WallPatch id="j-wp" dent={patch.dent} drag={patch.drag} hiLining={patch.hiLining ?? 0} />}
      {organUnder}
      {dev.where === 'organ' && dev.o && <Soma id="j-dev" x={dev.o.x} y={dev.o.y} s={SOMA_S} rot={dev.o.rot} {...devProps} />}
      {organExtra}
    </g>
  );
  const inside = (
    <g>
      <Anatomy id="j-an" squeeze={squeeze} />
      {dev.where === 'gullet' && dev.p && (
        <g>
          <circle cx={dev.p.x} cy={dev.p.y} r={26} fill="none" stroke="#FFFFFF" strokeWidth={3} opacity={0.65} />
          <Soma id="j-gd" x={dev.p.x} y={dev.p.y + 46 * 0.22} s={0.22} rot={dev.rot ?? 0} />
        </g>
      )}
      {organG}
    </g>
  );
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <rect width={1080} height={1920} fill={showBust ? K.sky : K.deep} />
      <g transform={camT(cam)}>
        {showBust ? (
          <>
            <BgRoom />
            <Bust id="j-b" expr={expr} blink={blink} gulp={gulp} win={w} inside={inside} />
            {hand && hand.show > 0 && (() => {
              const ang = hand.ang ?? -38;
              const w0 = handAt(hand.pinch, ang);
              const r = (ang * Math.PI) / 180;
              const elbow = {x: w0.x - Math.cos(r) * 420 - 60, y: w0.y - Math.sin(r) * 420 + 380};
              return <PinchHand id="j-ph" x={w0.x} y={w0.y} ang={ang} sc={HAND_SC} open={hand.open ?? 0} elbow={elbow}
                obj={hand.holding && dev.where === 'hand' ? <Soma id="j-hd" x={0} y={46 * 0.44} s={0.44} rot={dev.rot ?? 0} /> : undefined} />;
            })()}
            {charExtra}
          </>
        ) : (
          <g>
            <rect x={cam.x - 2000} y={cam.y - 2000} width={4000} height={4000} fill={K.deep} />
            {inside}
          </g>
        )}
      </g>
    </svg>
  );
};

/** the warm room behind the character (soft, out of focus) */
const BgRoom: React.FC = () => (
  <g>
    <rect x={-2000} y={-2000} width={5080} height={6000} fill="#F3E2BE" />
    <rect x={-2000} y={1250} width={5080} height={3000} fill="#E8CFA0" />
    <circle cx={180} cy={260} r={160} fill="#FFF3D6" opacity={0.7} />
    <rect x={760} y={160} width={260} height={360} rx={24} fill="#EAD4A8" />
    <rect x={790} y={190} width={200} height={300} rx={14} fill="#D9EEF0" />
  </g>
);

// ---------------------------------------------------------------------------------------------------------------
// S2 + S3 timing (from the measured words)
const tW = T('when'), tSw = T('swallow'), tIt = T('it', 1), tCurved = T('curved'), tFlip = T('flip'), tJust = T('just');
export const J = {
  cutIn: 3.86,
  toMouth: [tW + 0.02, tSw + 0.22] as [number, number],
  mouthOpen: [tSw - 0.05, tSw + 0.18] as [number, number],
  inMouth: tSw + 0.27,
  gulp: [tSw + 0.32, tIt + 0.25] as [number, number],
  gullet: [tSw + 0.42, tCurved + 0.12] as [number, number], // mouth -> cardia
  fall: [tCurved + 0.12, tCurved + 0.42] as [number, number], // cardia -> floor
  land: tCurved + 0.42,
  rollStart: tFlip - 0.05,
  match1: tJust - 0.02, // cut to the tortoise
};
export const LAND_ROT = 104; // lying on its side, dome to the right
export const MATCH_ROT = 52; // the angle at the match cut (the tortoise matches it)

/** device roll angle in the stomach */
export const rollAngle = (t: number, match2: number, done: number) => {
  if (t < J.land) return LAND_ROT;
  if (t < J.rollStart) {
    // landing rock: a damped wobble about the side-lying contact
    return LAND_ROT - 9 * ring(t, J.land, 3.2, 0.22) - 6 * ss(t, J.land + 0.25, J.rollStart);
  }
  if (t < J.match1) return lerp(LAND_ROT - 6, MATCH_ROT, ss(t, J.rollStart, J.match1 + 0.12) / ss(J.match1, J.rollStart, J.match1 + 0.12));
  if (t < match2) return MATCH_ROT;
  // after the tortoise: complete the roll, overshoot, settle on the base
  const u = clamp((t - match2) / (done - match2));
  const base = MATCH_ROT * (1 - (1 - Math.pow(1 - u, 2.2)));
  return base - 7 * ring(t, match2 + (done - match2) * 0.85, 2.6, 0.25);
};
/** organ-space pose for a roll angle (rolls without slip, resting upright at x = 0) */
export const rollPose = (rot: number) => {
  const p = restOnFloor(rot, 0, floorY(0), SOMA_S);
  return {x: p.x, y: p.y, rot};
};
export const DEV_REST = rollPose(0);
