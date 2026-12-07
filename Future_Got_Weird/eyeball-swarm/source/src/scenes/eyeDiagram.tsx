// The isolated pig eye in a shallow dish on a dark lab bench, between the field coils, as a 2.5D cutaway: the near
// half is cut away along the plane of the injection, so the clear vitreous gel, the lens (left) and the curved retina
// (lining the back, right) are all in view. Drawn in world units (u = 0.2 µm) in the plane z = 0 and placed by the same
// camera as the 3D helices, so the cloud, the tip and the eye never slip against each other during the pull-back.
import React, {useId} from 'react';
import {norm3, V3} from '../core/three';
import {C} from '../art/palette';
import {mix, rgba} from '../core/color';
import {clamp, hash, ss} from '../lib';

export const RE = 60000; // eye radius (12 mm)
/** the pipette tip (world origin) and the injection direction (from the incision toward the tip) */
export const TIP: V3 = [0, 0, 0];
export const INJ: V3 = norm3([0.454, 0.891, 0]);
export const E_C: V3 = [9000, 1500, 0]; // the tip is near the centre of the vitreous (the study injected there)
const ex = E_C[0], ey = E_C[1];
const SCL = 0.075 * RE; // sclera thickness (cut face)
const CHO = 0.018 * RE;
const RET = 0.014 * RE;
const TILT = 0.965; // the cut face is seen a touch from above

const f = (n: number) => n.toFixed(0);
const ell = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f(cx - rx)},${f(cy)}a${f(rx)},${f(ry)} 0 1,0 ${f(2 * rx)},0a${f(rx)},${f(ry)} 0 1,0 ${f(-2 * rx)},0Z`;
const arcPts = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 48) => {
  const p: string[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    p.push(`${f(cx + rx * Math.cos(a))},${f(cy + ry * Math.sin(a))}`);
  }
  return p;
};
const D2R = Math.PI / 180;

/** branching retinal vessels on the back of the bowl, from the optic disc */
const DISC = {x: ex + 0.6 * RE, y: ey + 0.05 * RE};
const VESSELS = (() => {
  const out: string[] = [];
  for (let k = 0; k < 6; k++) {
    const up = k % 2 === 0 ? -1 : 1;
    const a0 = (k < 2 ? 180 : k < 4 ? 150 : 210) * D2R + up * 0.18;
    let x = DISC.x, y = DISC.y, a = a0;
    const pts = [`${f(x)},${f(y)}`];
    for (let i = 0; i < 9; i++) {
      a += up * (0.07 + 0.05 * hash(k * 11 + i));
      const L = 0.06 * RE * (1 - i * 0.05);
      x += Math.cos(a) * L;
      y += Math.sin(a) * L;
      if (Math.hypot(x - ex, (y - ey) / TILT) > RE - SCL - 0.08 * RE) break;
      pts.push(`${f(x)},${f(y)}`);
    }
    out.push(`M${pts.join('L')}`);
  }
  return out;
})();

/** faint gel strands at the scale of the whole eye */
const GEL_STRANDS = Array.from({length: 14}, (_, i) => {
  const y0 = ey + (hash(i * 3.1) - 0.5) * 1.3 * RE;
  const x0 = ex + (hash(i * 5.3) - 0.6) * 0.9 * RE;
  const L = (0.25 + 0.3 * hash(i * 7.7)) * RE;
  const a = (hash(i * 9.9) - 0.5) * 1.4;
  const pts: string[] = [];
  for (let s = 0; s <= 8; s++) {
    const u = s / 8 - 0.5;
    pts.push(`${f(x0 + Math.cos(a) * L * u + 0.03 * RE * Math.sin(u * 7 + i))},${f(y0 + Math.sin(a) * L * u + 0.03 * RE * Math.cos(u * 5 + i))}`);
  }
  return `M${pts.join('L')}`;
});

export const EyeDiagram: React.FC<{t: number; k: number; target: V3; cx: number; cy: number; op: number; plume: number}> = ({t, k, target, cx, cy, op, plume: g}) => {
  const px = (n: number) => n / k; // a screen width in world units
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  // the far bowl (retina seen through the gel) clears as the camera backs away: at close range the gel's depth hides it
  // faded in log scale, so the change is spread evenly over the zoom (no red-to-navy flash mid-dive)
  const lk = Math.log(k);
  const bowl = 1 - ss(lk, Math.log(0.0125), Math.log(0.45));
  const haze = 1 - ss(lk, Math.log(0.016), Math.log(0.2));
  const cut = `M${f(ex - RE)},${f(ey)}` + ell(ex, ey, RE, RE * TILT).slice(1);
  const inner = ell(ex, ey, RE - SCL - CHO - RET, (RE - SCL - CHO - RET) * TILT);
  // the dish
  const dy = ey + 0.95 * RE, drx = 1.55 * RE, dry = 0.28 * RE, dh = 0.16 * RE;
  // the pipette: tapered, from the tip back out through the incision (upper left) and out of frame
  const perp = [-INJ[1], INJ[0]];
  const pip = (s: number) => Math.min(1500, 150 + s * 0.03);
  const side = (sgn: number, scale = 1) => {
    const p: string[] = [];
    for (let i = 0; i <= 40; i++) {
      const s = (i / 40) ** 1.6 * 3.2 * RE;
      const r = pip(s) * scale;
      p.push(`${f(TIP[0] - INJ[0] * s + perp[0] * r * sgn)},${f(TIP[1] - INJ[1] * s + perp[1] * r * sgn)}`);
    }
    return p;
  };
  const pipOutline = `M${side(1).join('L')}L${side(-1).reverse().join('L')}Z`;
  const bore = `M${side(1, 0.5).join('L')}L${side(-1, 0.5).reverse().join('L')}Z`;
  // the injection: robots streaming down the bore to the tip. Two sets, each legible at its own scale: single robots
  // close to the tip, and a glittering stream along the whole needle at the scale of the eye
  const inBore: React.ReactNode[] = [];
  const micro = ss(k, 0.03, 0.08);
  if (micro > 0) {
    for (let i = 0; i < 26; i++) {
      const span = 3600;
      const s = (((hash(i * 2.3) * span - 1300 * t) % span) + span) % span;
      const r = pip(s) * 0.4 * (hash(i * 4.1) * 2 - 1);
      const x = TIP[0] - INJ[0] * s + perp[0] * r, y = TIP[1] - INJ[1] * s + perp[1] * r;
      const a = clamp(s / 300) * clamp((span - s) / 600);
      inBore.push(<line key={i} x1={x - 12} y1={y - 3} x2={x + 12} y2={y + 3} stroke={C.helix[4]} strokeWidth={px(1.8)} strokeLinecap="round" opacity={a * 0.9 * micro} />);
    }
  }
  const macro = 1 - ss(k, 0.02, 0.05);
  if (macro > 0) {
    for (let i = 0; i < 70; i++) {
      const span = 1.1 * RE;
      const v = 34000; // ~250 px/s at the scale of the whole eye
      const s = (((hash(i * 3.7) * span - v * t) % span) + span) % span;
      const r = pip(s) * 0.38 * (hash(i * 6.1) * 2 - 1);
      const x = TIP[0] - INJ[0] * s + perp[0] * r, y = TIP[1] - INJ[1] * s + perp[1] * r;
      const a = clamp(s / 2500) * clamp((span - s) / 9000);
      const tw = 0.6 + 0.4 * Math.sin(t * 9 + i * 1.7);
      inBore.push(<circle key={'m' + i} cx={x} cy={y} r={px(1.5)} fill="#F4FBFF" opacity={a * macro * tw} />);
    }
  }
  const plume = {x: TIP[0] + 2300 * g, y: TIP[1] + 2650 * g};
  const plumeR = 1500 + 4500 * g;
  return (
    <g transform={`translate(${cx.toFixed(2)} ${cy.toFixed(2)}) scale(${k.toPrecision(6)}) translate(${(-target[0]).toFixed(1)} ${(-target[1]).toFixed(1)})`} opacity={op}>
      <defs>
        <radialGradient id={`ed_bowl${uid}`} gradientUnits="userSpaceOnUse" cx={ex + 0.35 * RE} cy={ey + 0.05 * RE} r={RE * 1.05}>
          <stop offset="0" stopColor="#D8693A" />
          <stop offset="0.35" stopColor="#B04A2E" />
          <stop offset="0.7" stopColor="#6E2224" />
          <stop offset="1" stopColor="#2A0B14" />
        </radialGradient>
        <linearGradient id={`ed_bench${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={ey + 0.7 * RE} x2="0" y2={ey + 2.4 * RE}>
          <stop offset="0" stopColor={C.bench[3]} />
          <stop offset="0.25" stopColor={C.bench[2]} />
          <stop offset="1" stopColor={C.bench[0]} />
        </linearGradient>
        <radialGradient id={`ed_wall${uid}`} gradientUnits="userSpaceOnUse" cx={ex} cy={ey - 0.1 * RE} r={RE * 2.4}>
          <stop offset="0" stopColor="#14243A" />
          <stop offset="0.5" stopColor="#080E18" />
          <stop offset="1" stopColor={C.wall} />
        </radialGradient>
        <radialGradient id={`ed_back${uid}`} gradientUnits="userSpaceOnUse" cx={ex - 0.45 * RE} cy={ey - 0.2 * RE} r={RE * 1.4}>
          <stop offset="0" stopColor={C.sclera[4]} />
          <stop offset="0.45" stopColor={C.sclera[3]} />
          <stop offset="0.8" stopColor={C.sclera[1]} />
          <stop offset="1" stopColor={C.sclera[0]} />
        </radialGradient>
        <linearGradient id={`ed_nerve${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={ey - 0.05 * RE} x2="0" y2={ey + 0.3 * RE}>
          <stop offset="0" stopColor={C.nerve[3]} />
          <stop offset="0.6" stopColor={C.nerve[2]} />
          <stop offset="1" stopColor={C.nerve[0]} />
        </linearGradient>
        <linearGradient id={`ed_lens${uid}`} gradientUnits="userSpaceOnUse" x1={ex - 0.75 * RE} y1={ey - 0.3 * RE} x2={ex - 0.5 * RE} y2={ey + 0.3 * RE}>
          <stop offset="0" stopColor="#F4FCFF" stopOpacity="0.85" />
          <stop offset="0.5" stopColor="#CDE6EE" stopOpacity="0.45" />
          <stop offset="1" stopColor="#E8C98A" stopOpacity="0.4" />
        </linearGradient>
        <radialGradient id={`ed_haze${uid}`} gradientUnits="userSpaceOnUse" cx={plume.x} cy={plume.y} r={plumeR}>
          <stop offset="0" stopColor="#E8F8FF" stopOpacity="0.32" />
          <stop offset="0.5" stopColor="#BDE8FF" stopOpacity="0.12" />
          <stop offset="1" stopColor="#BDE8FF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`ed_copper${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={ey - 1.2 * RE} x2="0" y2={ey + 1.2 * RE}>
          <stop offset="0" stopColor={C.copper[1]} />
          <stop offset="0.45" stopColor={C.copper[3]} />
          <stop offset="1" stopColor={C.copper[0]} />
        </linearGradient>
      </defs>

      {/* the lab: wall and bench, with a hole where the cut face shows the gel (the backdrop) */}
      <path d={`M${f(ex - 30 * RE)},${f(ey - 30 * RE)}H${f(ex + 30 * RE)}V${f(ey + 30 * RE)}H${f(ex - 30 * RE)}Z ${cut}`} fill={`url(#ed_wall${uid})`} fillRule="evenodd" />
      <clipPath id={`ed_outcut${uid}`}>
        <path d={`M${f(ex - 30 * RE)},${f(ey - 30 * RE)}H${f(ex + 30 * RE)}V${f(ey + 30 * RE)}H${f(ex - 30 * RE)}Z ${cut}`} clipRule="evenodd" />
      </clipPath>
      <g clipPath={`url(#ed_outcut${uid})`}>
        <path d={`M${f(ex - 30 * RE)},${f(ey + 0.7 * RE)}H${f(ex + 30 * RE)}V${f(ey + 30 * RE)}H${f(ex - 30 * RE)}Z`} fill={`url(#ed_bench${uid})`} />
        <path d={`M${f(ex - 30 * RE)},${f(ey + 0.7 * RE)}H${f(ex + 30 * RE)}`} stroke="#2B3846" strokeWidth={px(1.5)} />
      </g>
      {/* the field coils (three-axis Helmholtz set in the study): the side pair, at the edges of the frame */}
      {[-1, 1].map((sg) => (
        <g key={sg}>
          <path d={ell(ex + sg * 1.5 * RE, ey + 0.05 * RE, 0.3 * RE, 1.12 * RE)} fill="none" stroke={`url(#ed_copper${uid})`} strokeWidth={0.17 * RE} />
          {Array.from({length: 9}, (_, i) => (
            <path key={i} d={ell(ex + sg * 1.5 * RE, ey + 0.05 * RE, 0.3 * RE - 0.075 * RE + i * 0.019 * RE, 1.12 * RE - 0.075 * RE + i * 0.019 * RE)} fill="none" stroke={rgba(C.copper[0], 0.6)} strokeWidth={px(1.2)} />
          ))}
        </g>
      ))}
      {/* the dish: shadow, back rim and floor (behind the eye) */}
      <path d={ell(ex, dy + dh + 0.04 * RE, drx * 1.08, dry * 1.1)} fill="#020305" opacity={0.75} />
      <path d={ell(ex, dy + dh, drx, dry)} fill={rgba(C.glass, 0.07)} stroke={rgba(C.glass, 0.35)} strokeWidth={px(1.5)} />
      <path d={`M${arcPts(ex, dy, drx, dry, Math.PI, 2 * Math.PI).join('L')}`} fill="none" stroke={rgba(C.glass, 0.55)} strokeWidth={px(2)} />
      {/* the back of the eye: its outer surface below the cut, the optic nerve stub, scraps of muscle */}
      <path d={ell(ex, ey + 0.06 * RE, RE, RE) + inner} fill={`url(#ed_back${uid})`} fillRule="evenodd" />
      <path d={`M${f(ex + 0.9 * RE)},${f(ey + 0.03 * RE)}L${f(ex + 1.28 * RE)},${f(ey + 0.1 * RE)}A${f(0.06 * RE)},${f(0.15 * RE)} 0 0,1 ${f(ex + 1.26 * RE)},${f(ey + 0.38 * RE)}L${f(ex + 0.86 * RE)},${f(ey + 0.33 * RE)}Z`} fill={`url(#ed_nerve${uid})`} stroke={rgba('#3A2A26', 0.6)} strokeWidth={px(1.5)} />
      <path d={ell(ex + 1.27 * RE, ey + 0.24 * RE, 0.055 * RE, 0.14 * RE)} fill="#E9D3C2" stroke={rgba('#3A2A26', 0.6)} strokeWidth={px(1.2)} />
      <path d={ell(ex + 1.272 * RE, ey + 0.24 * RE, 0.025 * RE, 0.07 * RE)} fill="#F3E2CF" />
      {[[-0.35, 0.95, 0.4], [0.5, 0.88, 0.32], [0.82, -0.52, 0.28]].map(([a, b, w], i) => (
        <path key={i} d={`M${f(ex + a * RE)},${f(ey + b * RE)}q${f(w * RE * 0.5)},${f(0.08 * RE)} ${f(w * RE)},${f(-0.02 * RE)}`} stroke={C.muscle[2]} strokeWidth={0.06 * RE} strokeLinecap="round" fill="none" opacity={0.8} />
      ))}
      {/* the cut face: sclera, choroid, retina; then the bowl inside */}
      <path d={ell(ex, ey, RE, RE * TILT) + ell(ex, ey, RE - SCL, (RE - SCL) * TILT)} fill={C.scleraCut} fillRule="evenodd" stroke={rgba('#5A4A48', 0.8)} strokeWidth={px(1.8)} />
      <path d={ell(ex, ey, RE - SCL, (RE - SCL) * TILT) + inner} fill={C.choroid} fillRule="evenodd" />
      <path d={`M${arcPts(ex, ey, RE - SCL - CHO * 0.5, (RE - SCL - CHO * 0.5) * TILT, -128 * D2R, 128 * D2R, 64).join('L')}`} fill="none" stroke={C.retinaCut} strokeWidth={RET + CHO * 0.4} />
      <g>
        <path d={inner} fill={`url(#ed_bowl${uid})`} opacity={bowl} />
        <path d={ell(DISC.x, DISC.y, 0.055 * RE, 0.07 * RE)} fill={C.disc} opacity={bowl * 0.85} />
        {VESSELS.map((d, i) => <path key={i} d={d} stroke="#7A0E1C" strokeWidth={0.011 * RE * (i < 2 ? 1.3 : 1)} fill="none" strokeLinecap="round" opacity={bowl * 0.75} />)}
        {/* the gel itself: a clear navy body filling the bowl (the backdrop shows through where the bowl is hidden) */}
        <path d={inner} fill={C.gel} opacity={bowl * 0.42} />
        {GEL_STRANDS.map((d, i) => <path key={i} d={d} stroke={C.fiber} strokeWidth={px(1.2)} fill="none" opacity={bowl * 0.22} />)}
      </g>
      {/* the front of the eye (left): ciliary body, iris, lens, the cornea's section and the aqueous */}
      {[-1, 1].map((sg) => (
        <g key={sg}>
          <path d={`M${f(ex - 0.86 * RE)},${f(ey + sg * 0.47 * RE)}L${f(ex - 0.66 * RE)},${f(ey + sg * 0.6 * RE)}L${f(ex - 0.72 * RE)},${f(ey + sg * 0.38 * RE)}Z`} fill="#4A2A22" />
          <path d={`M${f(ex - 0.77 * RE)},${f(ey + sg * 0.58 * RE)}L${f(ex - 0.765 * RE)},${f(ey + sg * 0.3 * RE)}`} stroke={C.iris} strokeWidth={0.035 * RE} strokeLinecap="round" />
        </g>
      ))}
      <path d={ell(ex - 0.63 * RE, ey, 0.16 * RE, 0.33 * RE)} fill={`url(#ed_lens${uid})`} stroke={rgba('#FFFFFF', 0.7)} strokeWidth={px(1.6)} />
      <path d={`M${arcPts(ex - 0.63 * RE, ey, 0.12 * RE, 0.27 * RE, 200 * D2R, 250 * D2R, 12).join('L')}`} stroke="#FFFFFF" strokeWidth={px(2.4)} fill="none" strokeLinecap="round" opacity={0.8} />
      <path d={`M${arcPts(ex - 0.6 * RE, ey, 0.42 * RE, 0.6 * RE, 128 * D2R, 232 * D2R, 40).join('L')}`} fill={rgba(C.cornea, 0.16)} stroke={rgba(C.cornea, 0.85)} strokeWidth={0.02 * RE} />
      <path d={`M${arcPts(ex - 0.6 * RE, ey, 0.42 * RE, 0.6 * RE, 150 * D2R, 175 * D2R, 12).join('L')}`} stroke="#FFFFFF" strokeWidth={px(2.6)} fill="none" strokeLinecap="round" opacity={0.75} />
      {/* the cloud, seen whole: a faint haze where tens of thousands of helices hang in the gel */}
      {haze > 0.002 && <ellipse cx={plume.x} cy={plume.y} rx={plumeR} ry={plumeR * 0.9} fill={`url(#ed_haze${uid})`} opacity={haze} />}
      {/* the pipette tip, in through a small incision at the upper left */}
      <path d={pipOutline} fill={rgba(C.pipette, 0.2)} stroke={rgba('#FFFFFF', 0.85)} strokeWidth={px(1.8)} strokeLinejoin="round" />
      <path d={bore} fill={rgba('#9FD8EE', 0.18)} />
      {inBore}
      <path d={`M${side(1, 0.72).join('L')}`} stroke="#FFFFFF" strokeWidth={px(2.2)} fill="none" opacity={0.65} />
      {/* the dish's front wall and rim, in front of the eye's lower edge */}
      <path d={`M${arcPts(ex, dy, drx, dry, 0, Math.PI).join('L')}L${arcPts(ex, dy + dh, drx, dry, Math.PI, 0).join('L')}Z`} fill={rgba(C.glass, 0.1)} />
      <path d={`M${arcPts(ex, dy, drx, dry, 0, Math.PI).join('L')}`} fill="none" stroke={rgba(C.glass, 0.8)} strokeWidth={px(2.2)} />
      <path d={`M${arcPts(ex, dy, drx, dry, 0.25 * Math.PI, 0.42 * Math.PI, 10).join('L')}`} fill="none" stroke="#FFFFFF" strokeWidth={px(3)} strokeLinecap="round" opacity={0.75} />
      <path d={`M${f(ex - drx)},${f(dy)}V${f(dy + dh)}M${f(ex + drx)},${f(dy)}V${f(dy + dh)}`} stroke={rgba(C.glass, 0.5)} strokeWidth={px(1.6)} />
    </g>
  );
};
export const _u = mix;
