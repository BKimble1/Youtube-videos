// The SOMA device (self-orienting millimetre-scale applicator), drawn in side profile.
// Local units: 100 units across the widest point (the real device is described as blueberry-sized, so 1 unit is
// roughly 0.1 mm at a ~10 mm body). Origin at the bottom centre (the contact point when upright), y up is negative.
// Shape: a low, heavy stainless-steel base and a light polymer dome whose high, tortoise-shell curvature makes the
// device right itself (a monostatic body: one stable resting orientation, base down).
// Mechanism (section view): a vertical bore; a compressed steel spring at the top presses a carrier plate down; a
// caramelised-sugar plug wedged in the bore holds the carrier up; the needle hangs from the carrier with its tip
// recessed just above the exit hole in the base. Fluid reaches the plug through the exit hole; when the plug has
// dissolved the spring drives the carrier to the floor of the bore and the tip leaves the hole.
import React from 'react';
import {K} from './palette';
import {mix} from '../dc/color';

export const SOMA = {
  W: 100,
  H: 92,
  com: {x: 0, y: -24}, // centre of mass, low in the steel base
  join: -36, // steel / polymer seam
  boreTop: -80,
  boreW: 22,
  floorTop: -8, // floor of the bore (exit hole through it)
  holeW: 9,
  carrierUp: -46, // carrier's lower face while held
  carrierDown: -12, // carrier's lower face after firing
  carrierH: 6,
  sugarTop: -46,
  sugarBot: -32,
  needleLen: 30, // carrier underside to tip
  tipLen: 11, // insulin tip length (the part that stays in the tissue)
};
export const needleTipY = (fire: number) => {
  const c = SOMA.carrierUp + (SOMA.carrierDown - SOMA.carrierUp) * fire;
  return c + SOMA.needleLen;
};

/** exterior outline (closed path) */
export const OUTLINE =
  'M -30 0 C -44 -1 -51 -17 -50 -36 C -49 -63 -27 -92 0 -92 C 27 -92 49 -63 50 -36 C 51 -17 44 -1 30 0 Q 0 2.5 -30 0 Z';

// sampled outline for rolling contact (cubic segments sampled)
type P = {x: number; y: number};
const cub = (a: P, b: P, c: P, d: P, t: number): P => {
  const u = 1 - t;
  return {x: u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * d.x, y: u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * d.y};
};
const SEGS: [P, P, P, P][] = [
  [{x: -30, y: 0}, {x: -44, y: -1}, {x: -51, y: -17}, {x: -50, y: -36}],
  [{x: -50, y: -36}, {x: -49, y: -63}, {x: -27, y: -92}, {x: 0, y: -92}],
  [{x: 0, y: -92}, {x: 27, y: -92}, {x: 49, y: -63}, {x: 50, y: -36}],
  [{x: 50, y: -36}, {x: 51, y: -17}, {x: 44, y: -1}, {x: 30, y: 0}],
  [{x: 30, y: 0}, {x: 10, y: 0.83}, {x: -10, y: 0.83}, {x: -30, y: 0}],
];
export const OUTLINE_PTS: P[] = (() => {
  const pts: P[] = [];
  for (const s of SEGS) for (let i = 0; i < 60; i++) pts.push(cub(s[0], s[1], s[2], s[3], i / 60));
  return pts;
})();
const ARC: number[] = (() => {
  const a = [0];
  for (let i = 1; i < OUTLINE_PTS.length; i++) a.push(a[i - 1] + Math.hypot(OUTLINE_PTS[i].x - OUTLINE_PTS[i - 1].x, OUTLINE_PTS[i].y - OUTLINE_PTS[i - 1].y));
  return a;
})();
const rotP = (p: P, deg: number): P => {
  const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return {x: p.x * c - p.y * s, y: p.x * s + p.y * c};
};
/** Pose of a device resting on a flat floor (y = groundY in world), rolled by `deg` (clockwise positive), rolling
 *  without slip from upright at worldX0. Returns the world position of the local origin (bottom centre). */
export const restOnFloor = (deg: number, worldX0: number, groundY: number, s: number) => {
  // lowest rotated point = contact
  let bi = 0, by = -1e9;
  OUTLINE_PTS.forEach((p, i) => {
    const q = rotP(p, deg);
    if (q.y > by) {by = q.y; bi = i;}
  });
  // arc length from the upright contact (index of the bottom centre, at the middle of the last segment)
  const i0 = Math.round(OUTLINE_PTS.length - 30);
  let arc = ARC[bi] - ARC[i0];
  const total = ARC[ARC.length - 1];
  if (arc > total / 2) arc -= total;
  if (arc < -total / 2) arc += total;
  const q = rotP(OUTLINE_PTS[bi], deg);
  // rolling clockwise moves the contact point to the right along the floor
  const cx = worldX0 - arc * s;
  return {x: cx - q.x * s, y: groundY - q.y * s};
};

type Props = {
  id: string;
  x: number;
  y: number;
  s: number; // px per unit
  rot?: number;
  /** 0 exterior .. 1 full section view (wipes in) */
  cut?: number;
  /** 0 held .. 1 fired */
  fire?: number;
  /** remaining sugar 0..1 */
  sugar?: number;
  /** fluid that has entered the bore 0..1 */
  wet?: number;
  /** highlight glows */
  hiSpring?: number;
  hiSugar?: number;
  /** tension shiver on the spring/carrier (px in units) */
  shiver?: number;
  /** tip material reveal 0 needle-grey .. 1 insulin */
  insulin?: number;
  /** remaining tip (dissolving) 0..1 */
  tipLeft?: number;
  /** hide the tip (it stays in the tissue drawn elsewhere) */
  tipDetached?: boolean;
  /** contact shadow strength */
  shadow?: number;
  ink?: number;
};

const Spring: React.FC<{id: string; top: number; bot: number; w: number; n: number; hi: number}> = ({id, top, bot, w, n, hi}) => {
  // n coil rings between top and bot: each ring's far half drawn dark first, its near half bright on top
  const pitch = (bot - top) / n;
  const ry = 2.3;
  const rings = Array.from({length: n + 1}, (_, i) => top + i * pitch);
  const far = rings.map((y) => `M ${-w / 2} ${y} A ${w / 2} ${ry} 0 0 1 ${w / 2} ${y - 0.01}`).join(' ');
  const near = rings.map((y, i) => (i < n ? `M ${w / 2} ${y} C ${w / 2} ${y + ry * 1.3} ${-w / 2} ${y + pitch + ry * 1.3 - pitch * 0.0} ${-w / 2} ${y + pitch}` : '')).join(' ');
  return (
    <g>
      {hi > 0 && <rect x={-w / 2 - 3} y={top - 3} width={w + 6} height={bot - top + 6} rx={6} fill="#FFF1B0" opacity={0.75 * hi} filter={`url(#${id}-blur)`} />}
      <path d={far} fill="none" stroke={K.springDark} strokeWidth={2.2} strokeLinecap="round" />
      <path d={near} fill="none" stroke={K.ink} strokeWidth={3.7} strokeLinecap="round" />
      <path d={near} fill="none" stroke={hi > 0 ? mix(K.spring, '#FFF6C8', hi * 0.6) : K.spring} strokeWidth={2.4} strokeLinecap="round" />
      <path d={near} fill="none" stroke="#FFFFFF" strokeWidth={0.7} strokeLinecap="round" opacity={0.85} transform="translate(-0.5,-0.6)" />
    </g>
  );
};

export const Soma: React.FC<Props> = ({id, x, y, s, rot = 0, cut = 0, fire = 0, sugar = 1, wet = 0, hiSpring = 0, hiSugar = 0, shiver = 0, insulin = 0, tipLeft = 1, tipDetached, shadow = 1, ink = 2.2}) => {
  const S = SOMA;
  const carrier = S.carrierUp + (S.carrierDown - S.carrierUp) * fire + shiver;
  const tipY = carrier + S.needleLen;
  const tipTop = tipY - S.tipLen;
  const iw = ink;
  const steelGrad = `${id}-st`, shellGrad = `${id}-sh`, clip = `${id}-clip`, cutClip = `${id}-cut`, secClip = `${id}-sec`;
  const tipCol = mix('#AEBBC6', K.insulin, insulin);
  const tipShade = mix('#6B7A86', K.insulinShade, insulin);
  // section wipe: a circle from the device centre
  const cutR = 130 * cut;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <defs>
        <radialGradient id={shellGrad} cx="-0.25" cy="-0.35" r="1.15" gradientTransform="translate(0.5 0.5)">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.45" stopColor={K.shell} />
          <stop offset="0.85" stopColor={K.shellTint} />
          <stop offset="1" stopColor={K.shellShade} />
        </radialGradient>
        <linearGradient id={steelGrad} x1="-50" y1="0" x2="50" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={K.steelDark} />
          <stop offset="0.22" stopColor={K.steel} />
          <stop offset="0.38" stopColor={K.steelLight} />
          <stop offset="0.55" stopColor={K.steel} />
          <stop offset="1" stopColor={K.steelDark} />
        </linearGradient>
        <clipPath id={clip}><path d={OUTLINE} /></clipPath>
        <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6" /></filter>
        <clipPath id={cutClip}><circle cx={0} cy={-46} r={cutR} /></clipPath>
        <clipPath id={secClip}><rect x={-S.boreW / 2} y={S.boreTop} width={S.boreW} height={S.floorTop - S.boreTop} /></clipPath>
      </defs>
      {/* the needle outside the body (after firing), drawn under the body */}
      {tipY > 0 && !tipDetached && (
        <g>
          <path d={`M -2.2 ${Math.max(tipTop, -2)} L 2.2 ${Math.max(tipTop, -2)} L 2.2 ${tipTop} L 0 ${tipY} Z`} fill="none" />
        </g>
      )}
      {/* exterior */}
      <g>
        <path d={OUTLINE} fill={K.ink} stroke={K.ink} strokeWidth={iw * 2} strokeLinejoin="round" />
        <g clipPath={`url(#${clip})`}>
          <rect x={-55} y={-95} width={110} height={100} fill={`url(#${shellGrad})`} />
          <rect x={-55} y={S.join} width={110} height={40} fill={`url(#${steelGrad})`} />
          <path d={`M -55 ${S.join} Q 0 ${S.join + 3} 55 ${S.join}`} fill="none" stroke={K.ink} strokeWidth={iw * 0.7} opacity={0.75} />
          {/* polymer dome gloss and rim light */}
          <ellipse cx={-20} cy={-70} rx={13} ry={7} fill="#FFFFFF" opacity={0.85} transform="rotate(-35 -20 -70)" />
          <path d="M 30 -80 C 42 -68 48 -54 48 -40" fill="none" stroke="#FFFFFF" strokeWidth={2.2} opacity={0.45} strokeLinecap="round" />
          {/* steel highlight band and seam groove */}
          <rect x={-22} y={S.join + 4} width={9} height={30} fill="#FFFFFF" opacity={0.35} rx={4} />
          <path d={`M -48 ${S.join + 8} Q 0 ${S.join + 12} 48 ${S.join + 8}`} fill="none" stroke={K.steelDark} strokeWidth={0.8} opacity={0.6} />
          {/* exit hole */}
          <ellipse cx={0} cy={-0.6} rx={S.holeW / 2} ry={1.3} fill={K.ink} />
        </g>
      </g>
      {/* section view */}
      {cut > 0 && (
        <g clipPath={`url(#${cutClip})`}>
          <g clipPath={`url(#${clip})`}>
            {/* cut face of the walls */}
            <rect x={-55} y={-95} width={110} height={100} fill="#E7EEF0" />
            <rect x={-55} y={S.join} width={110} height={40} fill="#B7C5CF" />
            {/* cut-face hatching (steel) */}
            {Array.from({length: 22}, (_, i) => (
              <path key={i} d={`M ${-60 + i * 6} ${S.join} l 12 -12`} stroke={K.steelDark} strokeWidth={0.6} opacity={0.0} />
            ))}
            {Array.from({length: 20}, (_, i) => (
              <path key={i} d={`M ${-60 + i * 7} 4 l 40 -40`} stroke={K.steelDark} strokeWidth={0.7} opacity={0.35} />
            ))}
            {/* hollow interior of the dome (behind the bore) */}
            <path d="M -42 -38 C -41 -60 -24 -84 0 -84 C 24 -84 41 -60 42 -38 Z" fill="#26343F" />
            <path d="M -42 -38 C -41 -60 -24 -84 0 -84 C 24 -84 41 -60 42 -38 Z" fill="none" stroke={K.ink} strokeWidth={0.8} />
            {/* the bore */}
            <rect x={-S.boreW / 2 - 2} y={S.boreTop - 2} width={S.boreW + 4} height={S.floorTop - S.boreTop + 2} fill={K.ink} />
            <rect x={-S.boreW / 2} y={S.boreTop} width={S.boreW} height={S.floorTop - S.boreTop} fill="#3A4A56" />
            <rect x={-S.boreW / 2} y={S.boreTop} width={4} height={S.floorTop - S.boreTop} fill="#2B3843" />
            {/* exit hole through the floor */}
            <rect x={-S.holeW / 2} y={S.floorTop} width={S.holeW} height={-S.floorTop + 2} fill="#2B3843" />
            {/* fluid that has come in through the hole */}
            {wet > 0 && (
              <g clipPath={`url(#${secClip})`}>
                <rect x={-S.boreW / 2} y={S.floorTop - (S.floorTop - S.sugarBot + 3) * wet} width={S.boreW} height={60} fill={K.fluid} opacity={0.75} />
                <rect x={-S.boreW / 2} y={S.floorTop - (S.floorTop - S.sugarBot + 3) * wet} width={S.boreW} height={1.2} fill="#FFFFFF" opacity={0.7} />
              </g>
            )}
            {wet > 0 && <rect x={-S.holeW / 2} y={S.floorTop} width={S.holeW} height={10} fill={K.fluid} opacity={0.75 * Math.min(1, wet * 3)} />}
            {/* sugar plug (dissolving: shrinks from the bottom and sides, gets porous) */}
            {sugar > 0.001 && (() => {
              const h = (S.sugarBot - S.sugarTop) * Math.pow(sugar, 0.8);
              const w = S.boreW * (0.35 + 0.65 * Math.pow(sugar, 0.5));
              const top = S.sugarTop;
              const glowA = hiSugar;
              return (
                <g>
                  {glowA > 0 && <rect x={-w / 2 - 4} y={top - 4} width={w + 8} height={h + 8} rx={5} fill="#FFC85A" opacity={0.9 * glowA} filter={`url(#${id}-blur)`} />}
                  <path d={`M ${-w / 2} ${top} L ${w / 2} ${top} L ${w / 2} ${top + h * 0.8} Q ${w / 2 - 2} ${top + h} ${w * 0.15} ${top + h} L ${-w * 0.2} ${top + h * 0.95} Q ${-w / 2} ${top + h} ${-w / 2} ${top + h * 0.75} Z`}
                    fill={K.sugar} stroke={K.ink} strokeWidth={0.9} />
                  <rect x={-w / 2 + 1.5} y={top + 1.2} width={w - 3} height={Math.min(2.2, h * 0.25)} fill={K.sugarLight} opacity={0.8} />
                  {/* caramel speckles / pores (more as it dissolves) */}
                  {Array.from({length: 9}, (_, i) => {
                    const px = -w / 2 + 2 + ((i * 37) % 17) / 17 * (w - 4), py = top + 3 + ((i * 53) % 11) / 11 * Math.max(0.1, h - 5);
                    return <circle key={i} cx={px} cy={py} r={0.6 + (1 - sugar) * 1.1} fill={(1 - sugar) > 0.15 ? K.fluid : K.sugarDark} opacity={0.75} />;
                  })}
                  {/* the needle passes through a hole in the plug */}
                  <rect x={-3.4} y={top} width={6.8} height={h} fill={K.sugarDark} opacity={0.6} />
                </g>
              );
            })()}
            {/* spring above the carrier */}
            <Spring id={id} top={S.boreTop + 2} bot={carrier - S.carrierH} w={S.boreW - 4} n={7} hi={hiSpring} />
            {/* carrier plate */}
            <rect x={-S.boreW / 2 + 1} y={carrier - S.carrierH} width={S.boreW - 2} height={S.carrierH} rx={1.2} fill={K.steelLight} stroke={K.ink} strokeWidth={0.9} />
            <rect x={-S.boreW / 2 + 2} y={carrier - S.carrierH + 0.8} width={S.boreW - 4} height={1.3} fill="#FFFFFF" opacity={0.8} />
            {/* needle inside the body */}
            <g>
              <rect x={-3} y={carrier} width={6} height={Math.max(0, tipTop - carrier)} fill={K.shaft} stroke={K.ink} strokeWidth={0.7} />
              <rect x={-1.9} y={carrier} width={1.6} height={Math.max(0, tipTop - carrier)} fill="#FFFFFF" opacity={0.45} />
            </g>
          </g>
        </g>
      )}
      {/* the needle (shaft + tip) where it is outside the body or visible through the hole: always on top, clipped to below the floor top */}
      <g>
        <clipPath id={`${id}-out`}><rect x={-30} y={cut > 0 ? S.floorTop - 0.01 : -0.6} width={60} height={200} /></clipPath>
        <g clipPath={`url(#${id}-out)`}>
          <rect x={-3} y={carrier} width={6} height={Math.max(0, tipTop - carrier)} fill={K.shaft} stroke={K.ink} strokeWidth={0.7} />
          <rect x={-1.9} y={carrier} width={1.6} height={Math.max(0, tipTop - carrier)} fill="#FFFFFF" opacity={0.45} />
          {!tipDetached && tipLeft > 0.01 && <NeedleTip id={`${id}-tip`} top={tipTop} len={S.tipLen} col={tipCol} shade={tipShade} left={tipLeft} insulin={insulin} />}
        </g>
      </g>
      {/* inside the bore, the tip (section view) */}
      {cut > 0 && !tipDetached && (
        <g clipPath={`url(#${cutClip})`}>
          <clipPath id={`${id}-in`}><rect x={-30} y={-100} width={60} height={100 + S.floorTop} /></clipPath>
          <g clipPath={`url(#${id}-in)`}>
            <NeedleTip id={`${id}-tip2`} top={tipTop} len={S.tipLen} col={tipCol} shade={tipShade} left={1} insulin={insulin} />
          </g>
        </g>
      )}
    </g>
  );
};

/** the solid tip: a short cone with a tiny shoulder; `insulin` turns its surface into compacted white grains */
export const NeedleTip: React.FC<{id: string; top: number; len: number; col: string; shade: string; left: number; insulin: number}> = ({id, top, len, col, shade, left, insulin}) => {
  const L = len * left;
  const w = 3.4 * (0.4 + 0.6 * left);
  const y0 = top + (len - L) * 0; // dissolves from the surface inward: shrink width and length about the point
  const d = `M ${-w} ${y0} L ${w} ${y0} L ${w * 0.95} ${y0 + L * 0.25} L 0 ${y0 + L} L ${-w * 0.95} ${y0 + L * 0.25} Z`;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-g`} x1="-3" x2="3" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={shade} />
          <stop offset="0.35" stopColor={col} />
          <stop offset="0.55" stopColor="#FFFFFF" />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#${id}-g)`} stroke={K.ink} strokeWidth={0.7} strokeLinejoin="round" />
      {insulin > 0.2 &&
        Array.from({length: 10}, (_, i) => {
          const u = ((i * 0.618) % 1) * 2 - 1, v = ((i * 0.381) % 1);
          const yy = y0 + v * L * 0.85;
          const half = w * (yy - y0 < L * 0.25 ? 1 : 1 - (yy - y0 - L * 0.25) / (L * 0.75));
          return <circle key={i} cx={u * half * 0.7} cy={yy + 0.5} r={0.35} fill={K.insulinShade} opacity={(insulin - 0.2) * 1.1} />;
        })}
    </g>
  );
};
