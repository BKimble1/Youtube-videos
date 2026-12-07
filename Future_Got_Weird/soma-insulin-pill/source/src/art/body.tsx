// The Weird Crew's "guesser" (red spiky hair, peach skin, striped shirt), as a bust in CHARACTER SPACE: a 1080x1920
// frame at zoom 1, head centre HEAD.c, radius HEAD.R. The head is the cast's close-up rig (dc/Head.tsx) and the
// hand the five-digit rig (dc/Hand.tsx); the neck, shirt and arm are drawn here in the same finish (gradient fill,
// one ink contour, key light from the upper left).
// The anatomy window: a cutaway in the neck and torso shows the oesophagus and the stomach, which is the organ of
// art/stomach.tsx placed in the torso at ORGAN_AT with scale ORGAN_K.
import React from 'react';
import {Head, Expr, CREW} from '../dc/Head';

import {Capsule} from '../dc/shade';
import {Inked} from '../dc/ink';
import {lit, shade} from '../dc/color';
import {K} from './palette';
import {Soma} from './soma';
import {Organ, Oesophagus, SOMA_S} from './stomach';
import {V} from '../dc/math';

export const HEAD = {c: {x: 540, y: 600}, R: 215};
export const MOUTH = {x: 540, y: HEAD.c.y + HEAD.R * 0.5};
export const ORGAN_K = 0.062;
export const ORGAN_AT = {x: 548, y: 1800};
/** organ space -> character space */
export const o2c = (p: V): V => ({x: ORGAN_AT.x + p.x * ORGAN_K, y: ORGAN_AT.y + p.y * ORGAN_K});
/** the swallowing path in character space: mouth -> throat -> oesophagus -> cardia (then into the stomach) */
const CARDIA = o2c({x: 475, y: -7600});
export const GULLET: V[] = [
  {x: MOUTH.x, y: MOUTH.y + 10},
  {x: 540, y: HEAD.c.y + HEAD.R * 1.05},
  {x: 548, y: 1000},
  {x: CARDIA.x, y: CARDIA.y - 120},
  {x: CARDIA.x, y: CARDIA.y},
];
/** point along the gullet, u 0..1 (arc length param, piecewise linear smoothed) */
export const gulletAt = (u: number): V => {
  const segs = GULLET.slice(1).map((p, i) => Math.hypot(p.x - GULLET[i].x, p.y - GULLET[i].y));
  const tot = segs.reduce((a, b) => a + b, 0);
  let d = Math.max(0, Math.min(1, u)) * tot;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const f = segs[i] ? d / segs[i] : 0;
      return {x: GULLET[i].x + (GULLET[i + 1].x - GULLET[i].x) * f, y: GULLET[i].y + (GULLET[i + 1].y - GULLET[i].y) * f};
    }
    d -= segs[i];
  }
  return GULLET[GULLET.length - 1];
};

const Shirt: React.FC<{id: string}> = ({id}) => {
  const d = 'M 330 905 C 250 930 175 990 150 1100 L 60 2700 L 1020 2700 L 930 1100 C 905 990 830 930 750 905 C 700 960 380 960 330 905 Z';
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-sg`} x1="0" x2="1" y1="0" y2="0.3">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.6" stopColor="#F4F1EA" />
          <stop offset="1" stopColor="#D9D4C8" />
        </linearGradient>
        <clipPath id={`${id}-sc`}><path d={d} /></clipPath>
      </defs>
      <path d={d} fill={K.ink} stroke={K.ink} strokeWidth={12} strokeLinejoin="round" />
      <path d={d} fill={`url(#${id}-sg)`} />
      <g clipPath={`url(#${id}-sc)`}>
        {[1060, 1190, 1320, 1450, 1580, 1710, 1840].map((y, i) => (
          <path key={i} d={`M 80 ${y} Q 540 ${y + 26} 1000 ${y}`} stroke={K.stripe} strokeWidth={46} fill="none" />
        ))}
        <path d="M 930 1100 C 905 990 830 930 750 905 L 1000 905 L 1000 2700 L 930 2700 Z" fill="#000" opacity={0.08} />
      </g>
      {/* collar */}
      <path d="M 330 905 C 380 990 700 990 750 905" fill="none" stroke={K.ink} strokeWidth={6} />
    </g>
  );
};

export type BustProps = {
  id: string;
  expr: Expr;
  blink?: number;
  turn?: number;
  roll?: number;
  /** throat bulge position along the neck 0..1 (0 = none) */
  gulp?: number;
  /** anatomy window (character space), r = 0 closed */
  win?: {x: number; y: number; r: number};
  /** what is drawn inside the window (character space) */
  inside?: React.ReactNode;
  hairSway?: number;
};

export const Bust: React.FC<BustProps> = ({id, expr, blink = 0, turn = 0, roll = 0, gulp = 0, win, inside, hairSway = 0}) => {
  const neckD = 'M 455 760 L 452 930 C 500 965 580 965 628 930 L 625 760 Z';
  const gy = 790 + gulp * 150;
  return (
    <g>
      <Shirt id={`${id}-sh`} />
      {/* neck */}
      <path d={neckD} fill={K.ink} stroke={K.ink} strokeWidth={12} />
      <path d={neckD} fill={shade(CREW.skin, 0.12)} />
      <path d="M 452 860 C 500 900 580 900 628 860 L 628 930 C 580 965 500 965 452 930 Z" fill="#000" opacity={0.12} />
      {gulp > 0 && gulp < 1 && <ellipse cx={540} cy={gy} rx={34} ry={22} fill={lit(CREW.skin, 0.1)} stroke={K.ink} strokeWidth={4} opacity={Math.sin(gulp * Math.PI)} />}
      {win && win.r > 0 && (
        <g>
          <defs>
            <clipPath id={`${id}-win`}><circle cx={win.x} cy={win.y} r={win.r} /></clipPath>
          </defs>
          <g clipPath={`url(#${id}-win)`}>
            <rect x={0} y={0} width={1080} height={2600} fill={K.deep} />
            {inside}
          </g>
          {/* the cut edge: skin and shirt fabric rim */}
          <circle cx={win.x} cy={win.y} r={win.r} fill="none" stroke={K.ink} strokeWidth={12} />
          <circle cx={win.x} cy={win.y} r={win.r - 5} fill="none" stroke={K.mucosaLight} strokeWidth={7} opacity={0.9} />
        </g>
      )}
      <Head id={`${id}-hd`} c={HEAD.c} R={HEAD.R} roll={roll} turn={turn} expr={expr} blink={blink} hairSway={hairSway} />
    </g>
  );
};

/** the body's interior as seen through the window: oesophagus tube from the throat to the cardia, the stomach */
export const Anatomy: React.FC<{id: string; squeeze?: {u: number; a: number}}> = ({id, squeeze}) => {
  const tube = `M ${GULLET[1].x} ${GULLET[1].y - 60} L ${GULLET[2].x} ${GULLET[2].y} L ${GULLET[3].x} ${GULLET[3].y} L ${GULLET[4].x} ${GULLET[4].y + 2}`;
  const sq = squeeze && squeeze.a > 0 ? gulletAt(squeeze.u) : null;
  return (
    <g>
      {/* soft surrounding tissue: lungs and diaphragm shadows */}
      <ellipse cx={330} cy={1180} rx={190} ry={300} fill="#5C1C22" opacity={0.8} />
      <ellipse cx={760} cy={1180} rx={190} ry={300} fill="#5C1C22" opacity={0.8} />
      <path d="M 120 1390 C 350 1300 730 1300 960 1390" stroke="#6E2329" strokeWidth={30} fill="none" opacity={0.7} />
      {/* the oesophagus */}
      <path d={tube} fill="none" stroke={K.ink} strokeWidth={54} strokeLinejoin="round" strokeLinecap="round" />
      <path d={tube} fill="none" stroke={K.muscle} strokeWidth={46} strokeLinejoin="round" strokeLinecap="round" />
      <path d={tube} fill="none" stroke={K.mucosa} strokeWidth={30} strokeLinejoin="round" strokeLinecap="round" />
      <path d={tube} fill="none" stroke="#8E3238" strokeWidth={16} strokeLinejoin="round" strokeLinecap="round" />
      {sq && (
        <g opacity={squeeze!.a}>
          {/* a peristaltic ring: the muscle squeezing just behind the capsule */}
          <ellipse cx={sq.x} cy={sq.y} rx={34} ry={13} fill={K.muscle} stroke={K.ink} strokeWidth={4} />
          <ellipse cx={sq.x} cy={sq.y - 2} rx={24} ry={6} fill={K.mucosaDark} />
        </g>
      )}
      <g transform={`translate(${ORGAN_AT.x} ${ORGAN_AT.y}) scale(${ORGAN_K})`}>
        <Organ id={`${id}-org`} />
      </g>
    </g>
  );
};

/** A pinching hand seen from the thumb side, in the Weird Crew finish: a closed fist with the index finger and the
 *  thumb reaching forward, the device held between their pads. Local frame: wrist at (0,0), pointing along +x;
 *  the device's centre is at PINCH_LOCAL. `open` (0..1) parts the finger and thumb (release). */
export const PINCH_LOCAL = {x: 256, y: -1};
export const CAP_LOCAL_S = 0.44; // device scale inside the hand's local frame
export const PinchHand: React.FC<{id: string; x: number; y: number; ang: number; sc: number; open?: number; obj?: React.ReactNode; elbow?: V}> = ({id, x, y, ang, sc, open = 0, obj, elbow}) => {
  const skin = CREW.skin;
  const fist = 'M 10 -58 C 60 -78 128 -74 160 -52 C 186 -34 192 2 178 30 C 166 54 132 70 92 70 C 46 70 12 52 2 24 C -8 -6 -6 -44 10 -58 Z';
  const idx = `M 128 -66 C 168 -80 214 -72 244 ${-52 - open * 14} C 262 ${-40 - open * 14} 268 ${-28 - open * 12} 258 ${-20 - open * 12} C 248 ${-12 - open * 12} 232 ${-20 - open * 10} 222 ${-30 - open * 8} C 202 -46 170 -42 150 -30 Z`;
  const o = open * 18;
  const th = `M 80 30 C 130 30 190 24 226 ${18 + o} C 250 ${14 + o} 266 ${22 + o} 262 ${36 + o} C 258 ${50 + o} 238 ${56 + o} 214 ${54 + o} C 170 66 120 80 86 76 Z`;
  return (
    <g>
      {elbow && (
        <Inked w={10}>
          <Capsule id={`${id}-fa`} a={elbow} b={{x, y}} ra={74 * sc} rb={58 * sc} color={skin} spec={0.3} />
        </Inked>
      )}
      <g transform={`translate(${x} ${y}) rotate(${ang}) scale(${sc})`}>
        <defs>
          <radialGradient id={`${id}-sk`} gradientUnits="userSpaceOnUse" cx={70} cy={-50} r={240}>
            <stop offset="0" stopColor={lit(skin, 0.35)} />
            <stop offset="0.55" stopColor={skin} />
            <stop offset="1" stopColor={shade(skin, 0.22)} />
          </radialGradient>
        </defs>
        {/* index finger, then the device, then the fist and thumb in front */}
        <path d={idx} fill={`url(#${id}-sk)`} stroke={K.ink} strokeWidth={9} strokeLinejoin="round" />
        <path d="M 176 -66 q 6 10 0 20" stroke={shade(skin, 0.3)} strokeWidth={4} fill="none" strokeLinecap="round" />
        <path d="M 218 -60 q 5 8 0 16" stroke={shade(skin, 0.3)} strokeWidth={4} fill="none" strokeLinecap="round" />
        {/* finger nail */}
        <path d={`M 236 ${-52 - open * 14} q 16 4 20 ${18}`} stroke={lit(skin, 0.5)} strokeWidth={7} fill="none" strokeLinecap="round" opacity={0.9} />
        {obj && <g transform={`translate(${PINCH_LOCAL.x} ${PINCH_LOCAL.y})`}>{obj}</g>}
        <path d={fist} fill={`url(#${id}-sk)`} stroke={K.ink} strokeWidth={9} strokeLinejoin="round" />
        {/* curled fingers: knuckle bumps and creases */}
        <path d="M 160 -40 C 176 -30 180 -14 174 0 M 170 4 C 182 14 180 30 170 40 M 156 44 C 164 52 160 62 150 66" stroke={K.ink} strokeWidth={6} fill="none" strokeLinecap="round" />
        <path d="M 112 -46 C 136 -40 150 -24 150 -6" stroke={shade(skin, 0.25)} strokeWidth={5} fill="none" strokeLinecap="round" />
        <ellipse cx={60} cy={-40} rx={38} ry={12} fill="#FFFFFF" opacity={0.35} transform="rotate(-10 60 -40)" />
        <path d={th} fill={`url(#${id}-sk)`} stroke={K.ink} strokeWidth={9} strokeLinejoin="round" />
        <path d={`M 236 ${22 + o} q 14 2 20 14`} stroke={lit(skin, 0.5)} strokeWidth={7} fill="none" strokeLinecap="round" opacity={0.9} />
      </g>
    </g>
  );
};
/** where the held device's centre is, in the hand's parent space */
export const pinchWorld = (x: number, y: number, ang: number, sc: number) => {
  const r = (ang * Math.PI) / 180;
  return {x: x + (PINCH_LOCAL.x * Math.cos(r) - PINCH_LOCAL.y * Math.sin(r)) * sc, y: y + (PINCH_LOCAL.x * Math.sin(r) + PINCH_LOCAL.y * Math.cos(r)) * sc};
};
export {SOMA_S};
