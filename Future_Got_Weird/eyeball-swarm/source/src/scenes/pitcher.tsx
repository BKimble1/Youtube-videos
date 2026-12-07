// Shot 3: the pitcher plant (13.40 -> 18.53). A 2.5D vector illustration under a 2D camera (pan, zoom, parallax).
//  - opens on an ECU of the ribbed peristome, a glossy corrugated band laid across the frame where the bare helix was
//  - pulls back to the whole pitcher (lid, ribbed rim, speckled tube) against a dark jungle: "a plant that eats bugs"
//  - pushes in on an ant walking along the back of the rim, where the wet inner slope faces us and drops into the
//    mouth. Front feet plant ("Insects"), the rear feet take one more step, the front feet slip, and it slides over the
//    inner edge into the dark ("slip right off")
//  - pushes on into the wet film's glint where it slid, framed to match the coated helix's highlight at the cut.
// World units: the rim's crest ellipse is 600 x 240, centred on the origin; y down.
import React, {useId} from 'react';
import {C} from '../art/palette';
import {mix, rgba} from '../core/color';
import {clamp, hash, keyS, lerp, ss, word} from '../lib';
import {CUT3, CUT4} from '../shots';

// ------------------------------------------------------------------ the rim geometry
const RX = 300, RY = 120; // crest
const IX = 232, IY = 84, IC = 10; // inner edge (into the mouth)
const OX = 314, OY = 126, OC = 34; // outer lower edge of the collar (front face)
export const crestY = (x: number, back = true) => (back ? -1 : 1) * RY * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2));
const innerY = (x: number, back = true) => IC + (back ? -1 : 1) * IY * Math.sqrt(Math.max(0, 1 - (x / IX) ** 2));
/** a point on the back inner slope: v = 0 at the crest, 1 at the inner edge */
export const slopeY = (x: number, v: number) => lerp(crestY(x), innerY(x), v);
const f1 = (n: number) => n.toFixed(2);
const ellD = (cx: number, cy: number, rx: number, ry: number) =>
  `M${f1(cx - rx)},${f1(cy)}A${f1(rx)},${f1(ry)} 0 1 0 ${f1(cx + rx)},${f1(cy)}A${f1(rx)},${f1(ry)} 0 1 0 ${f1(cx - rx)},${f1(cy)}Z`;
const arcPts = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 90) =>
  Array.from({length: n + 1}, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as [number, number];
  });
const polyD = (p: [number, number][], close = false) => 'M' + p.map(([x, y]) => `${f1(x)},${f1(y)}`).join('L') + (close ? 'Z' : '');

// ------------------------------------------------------------------ timing (all from the narration)
const T_PLANT = word('plant').start; // the whole plant is in view
const T_PUSH0 = word('bugs').start - 0.05; // the push in onto the ant begins
const T_PUSH1 = word('insects').start + 0.1; // ... and lands on the rim
const T_STOP = word('slip').start - 0.06; // its front feet step onto the wet slope
const T_SLIP = word('slip').start + 0.05; // they lose their grip: it scrabbles
const T_SLIDE = word('right').start + 0.04; // it slides down the slope
const T_EDGE = word('off').end; // over the inner edge: it falls into the pitcher
const T_INS = T_STOP;
const T_REAR = T_SLIP;
const T_GONE = T_EDGE + 0.05;
export const AX = 66; // where the ant stops on the back crest
const GV = 0.42; // the glint's place on the slope
export const GLINT = {x: AX + 9, y: slopeY(AX + 9, GV)};
const Z_END = 30; // final framing: the glint streak lies at y ~915, x ~200..650 (the coated helix's highlight at the cut)
// the wide never holds still: it keeps creeping in toward the ant before the push proper
const Z_W = 1.14, CX_W = 10, CY_W = 306;

// ------------------------------------------------------------------ camera
const ZK = (t: number) => keyS(t, [[CUT3, Math.log(5)], [CUT3 + 0.55, Math.log(3.9)], [T_PLANT + 0.3, Math.log(0.95)], [T_PUSH0, Math.log(Z_W)], [T_PUSH1, Math.log(12.5)], [T_SLIDE, Math.log(13.5)], [T_EDGE, Math.log(15)], [CUT4, Math.log(Z_END)]]);
export const camP = (t: number) => {
  const zl = ZK(t);
  const z = Math.exp(zl);
  const endC = {x: GLINT.x - (425 - 540) / Z_END, y: GLINT.y - (915 - 960) / Z_END};
  const cx = keyS(t, [[CUT3, -115], [CUT3 + 0.55, -100], [T_PLANT + 0.3, 0], [T_PUSH0, CX_W], [T_PUSH1, AX + 2], [T_SLIDE, AX + 5], [T_EDGE, AX + 8], [CUT4, endC.x]]);
  const cy = keyS(t, [[CUT3, -80], [CUT3 + 0.55, -78], [T_PLANT + 0.3, 330], [T_PUSH0, CY_W], [T_PUSH1, crestY(AX) - 13], [T_SLIDE, crestY(AX) - 6], [T_EDGE, slopeY(AX + 8, 0.42)], [CUT4, endC.y]]);
  // the push-in onto the ant zooms about the ant itself: its screen position moves smoothly from the wide to the close
  // framing (centre and zoom interpolated separately would swing it up through the caption zone)
  if (t > T_PUSH0 && t < T_PUSH1) {
    const A = {x: antState(t).o[0], y: crestY(AX) - 8};
    const Ae = {x: antState(T_PUSH1).o[0], y: crestY(AX) - 8};
    const u = (zl - Math.log(Z_W)) / (Math.log(12.5) - Math.log(Z_W));
    const Sw = {x: 540 + (A.x - CX_W) * Z_W, y: 960 + (A.y - CY_W) * Z_W};
    const Sc = {x: 540 + (Ae.x - (AX + 2)) * 12.5, y: 960 + (Ae.y - (crestY(AX) - 13)) * 12.5};
    const S = {x: lerp(Sw.x, Sc.x, u), y: lerp(Sw.y, Sc.y, u)};
    return {cx: A.x - (S.x - 540) / z, cy: A.y - (S.y - 960) / z, z};
  }
  return {cx, cy, z};
};

// ------------------------------------------------------------------ the ant (profile, facing right)
type Leg = {hip: [number, number]; foot: number; far: boolean; grp: number};
const LEGS: Leg[] = [
  {hip: [5, -8.2], foot: 12, far: false, grp: 0},
  {hip: [2, -8.0], foot: 3, far: false, grp: 1},
  {hip: [-0.8, -8.0], foot: -9, far: false, grp: 0},
  {hip: [6, -8.6], foot: 14, far: true, grp: 1},
  {hip: [3, -8.4], foot: 5, far: true, grp: 0},
  {hip: [0.2, -8.4], foot: -7, far: true, grp: 1},
];
const isFront = (i: number) => i % 3 === 0, isMid = (i: number) => i % 3 === 1, isRear = (i: number) => i % 3 === 2;
const T_WALK0 = CUT3 + 0.15, X_WALK0 = AX - 48, PER = 0.25;
/** the ant's beats, for the sound (tools/export_cues.ts): gait footfalls land every PER/2 from T_WALK0 */
export const ANT_T = {walk0: T_WALK0, per: PER, ins: T_INS, rear: T_REAR, slip: T_SLIP, slide: T_SLIDE, gone: T_GONE, stop: T_STOP, edge: T_EDGE};
/** walking along the back crest at a steady pace, slowing only for its last step onto the slope */
const walkX = (t: number) => {
  const T = T_STOP - T_WALK0;
  const x = clamp((t - T_WALK0) / T, 0, 1);
  // constant speed (it is already walking as the shot opens, off to the right of the close-up), eased only over the last 30%
  const e = x < 0.7 ? x : 0.7 + 0.3 * (1 - (1 - (x - 0.7) / 0.3) ** 2);
  return lerp(X_WALK0, AX, e / 1.0) ;
};
const rot = (p: [number, number], a: number): [number, number] => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
const ik = (H: [number, number], F: [number, number], l1: number, l2: number, sgn: number): [number, number] => {
  const dx = F[0] - H[0], dy = F[1] - H[1];
  const d = Math.max(0.01, Math.min(l1 + l2 - 0.01, Math.hypot(dx, dy)));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  // knee above the line between hip and foot (screen up), bending forward or back
  let kx = H[0] + ux * a + -uy * h * sgn, ky = H[1] + uy * a + ux * h * sgn;
  if (ky > H[1] + uy * a) { kx = H[0] + ux * a + uy * h * sgn; ky = H[1] + uy * a - ux * h * sgn; }
  return [kx, ky];
};
const G = 520; // fall acceleration, world units / s^2
type AntState = {o: [number, number]; r: number; s: number; op: number; feet: [number, number][]; ant: number; dark: number; falling: boolean};
export const antState = (t: number): AntState => {
  const bx = walkX(t);
  // walking: an alternating tripod gait along the back crest (the feet stay planted while the body moves over them)
  const feet: [number, number][] = LEGS.map((L, i) => {
    const neutral = bx + L.foot;
    if (t >= T_STOP) return [neutral, 0];
    const u = (t - T_WALK0) / PER + L.grp * 0.5;
    const k = Math.floor(u), fr = u - k;
    const plantAt = (kk: number) => walkX(T_WALK0 + (kk - L.grp * 0.5 + 0.25) * PER) + L.foot;
    let x: number, lift = 0;
    if (fr < 0.5) x = plantAt(k);
    else {
      const w = (fr - 0.5) / 0.5;
      x = lerp(plantAt(k), plantAt(k + 1), ss(w, 0, 1));
      lift = Math.sin(Math.PI * w) * 3.2;
    }
    const settle = ss(t, T_STOP - 0.12, T_STOP);
    return [lerp(x, neutral, settle), -lift * (1 - settle)];
  });
  // the body rides a little up and down with each step
  const bob = t < T_STOP ? 0.35 * Math.abs(Math.sin((Math.PI * (t - T_WALK0)) / (PER * 0.5))) : 0;
  let r = 0, s = 1, dark = 0, falling = false;
  // the struggle: the front feet go out from under it; every leg scrabbles for grip, fast, and finds none, while the
  // body creeps down the slope and pitches head-down
  const grip = ss(t, T_SLIP - 0.03, T_SLIP + 0.12);
  const slideU = ss(t, T_SLIDE, T_EDGE);
  const scr = grip * (1 - 0.4 * slideU);
  const vBody = 0.2 * ss(t, T_SLIP, T_SLIDE) + 0.85 * slideU ** 1.5;
  let ox = bx + 2 * grip + 8 * slideU;
  r = (16 * grip + 4 * Math.sin((t - T_SLIP) * 21) * scr * (1 - slideU) + 30 * slideU) * (Math.PI / 180);
  let oy = slopeY(ox, vBody) - bob;
  if (t > T_EDGE) {
    // over the inner edge: it drops into the pitcher, tumbling, darkening and growing smaller as it falls away
    falling = true;
    const dt = t - T_EDGE;
    ox += 9 * dt;
    oy = slopeY(bx + 2 + 8, 1.05) + 14 * dt + 0.5 * G * dt * dt;
    r += (230 * dt + 160 * dt * dt) * (Math.PI / 180);
    s = 1 - 0.25 * ss(dt, 0, 0.6);
    dark = 0.25 + 0.6 * ss(dt, 0, 0.45);
  } else {
    dark = 0.25 * ss(vBody, 0.75, 1.05);
  }
  const out: [number, number][] = feet.map(([x, y], i) => {
    const L = LEGS[i];
    if (scr > 0 || falling) {
      // legs in the body's frame, pedalling: each foot sweeps fore and aft and lifts, out of phase with its neighbours
      const ph = (t - T_SLIP) * 2 * Math.PI * 9 + i * 2.1;
      const sweep = 3.2 * Math.sin(ph), lift = 1.6 * Math.max(0, Math.cos(ph));
      const splay = slideU * 1.2 + (falling ? 1.5 : 0);
      const loc = rot([L.foot * (1 + 0.15 * splay) + sweep, 1.5 - lift - (falling ? 2.5 : 0)], r);
      const wx = ox + loc[0] * s, wy = oy + loc[1] * s;
      const ground: [number, number] = [x, slopeY(x, 0) + y];
      const k = falling ? 1 : scr;
      return [lerp(ground[0], wx, k), lerp(ground[1], wy, k)];
    }
    // planted: front feet already on the slope's wet top edge
    const v0 = isFront(i) ? 0.06 * ss(t, T_STOP - 0.1, T_STOP) : 0;
    return [x, slopeY(x, v0) + y];
  });
  return {o: [ox, oy], r, s, op: 1, feet: out, ant: walkX(t), dark, falling};
};

const Ant: React.FC<{t: number}> = ({t}) => {
  const st = antState(t);
  if (st.op <= 0.004) return null;
  const tr = (p: [number, number]): [number, number] => {
    const q = rot([p[0] * st.s, p[1] * st.s], st.r);
    return [st.o[0] + q[0], st.o[1] + q[1]];
  };
  const body = (d: string) => d;
  const col = (c: string) => mix(c, C.mouth[0], st.dark);
  const legPath = (i: number) => {
    const L = LEGS[i];
    const H = tr(L.hip);
    const l1 = isRear(i) ? 7.2 : 6.4, l2 = isRear(i) ? 8.6 : 7.6;
    let F = st.feet[i];
    const reach = (l1 + l2) * st.s * 0.97, dd = Math.hypot(F[0] - H[0], F[1] - H[1]);
    if (dd > reach) F = [H[0] + ((F[0] - H[0]) * reach) / dd, H[1] + ((F[1] - H[1]) * reach) / dd];
    const K = ik(H, F, l1 * st.s, l2 * st.s, isRear(i) ? -1 : 1);
    return `M${f1(H[0])},${f1(H[1])}L${f1(K[0])},${f1(K[1])}L${f1(F[0])},${f1(F[1])}`;
  };
  // antennae: a little tap while it hesitates
  const tap = Math.sin(Math.max(0, t - T_INS) * 22) * Math.exp(-Math.max(0, t - T_INS) * 2.5) * (t > T_INS ? 1 : 0);
  const walkWig = t < T_INS ? Math.sin(t * 17) * 0.8 : 0;
  const ant1 = [tr([11, -13.2]), tr([12.8 + tap * 0.6, -19.8 + tap]), tr([18.6 + walkWig, -17 + tap * 1.8 + walkWig])];
  const ant2 = [tr([10.4, -13.6]), tr([11.4, -20.4]), tr([16.6 - walkWig, -19.8 - tap])];
  const P = (p: [number, number]) => `${f1(p[0])},${f1(p[1])}`;
  const E = (cx: number, cy: number, rx: number, ry: number, a: number) => {
    const c = tr([cx, cy]);
    return {cx: c[0], cy: c[1], rx: rx * st.s, ry: ry * st.s, deg: (a * Math.PI) / 180 * (180 / Math.PI) + (st.r * 180) / Math.PI};
  };
  const parts = [E(-9.6, -9.6, 7.6, 5.5, -14), E(-2.7, -9.2, 1.7, 1.5, 0), E(2.2, -9.8, 5.2, 2.9, -12), E(9.6, -11.2, 3.7, 3.2, 8)];
  const legW = 1.05 * st.s;
  const rim = rgba('#FFE0CC', 0.55);
  return (
    <g opacity={st.op}>
      {/* far-side legs */}
      {LEGS.map((L, i) => (L.far ? <path key={i} d={legPath(i)} stroke={col('#120906')} strokeWidth={legW * 0.9} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null))}
      {/* the body: gaster, petiole, thorax, head */}
      {parts.map((p, i) => (
        <ellipse key={i} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} transform={`rotate(${p.deg.toFixed(2)} ${p.cx.toFixed(2)} ${p.cy.toFixed(2)})`}
          fill={col(i === 0 ? C.ant[2] : C.ant[1])} stroke={rim} strokeWidth={0.45 * st.s} />
      ))}
      {/* sheen on the gaster and head */}
      {(() => { const g = tr([-10.8, -12.6]), h = tr([9.0, -13.2]); return (<>
        <ellipse cx={g[0]} cy={g[1]} rx={3.2 * st.s} ry={1.3 * st.s} transform={`rotate(${(-14 + (st.r * 180) / Math.PI).toFixed(2)} ${g[0].toFixed(2)} ${g[1].toFixed(2)})`} fill={col(C.ant[4])} opacity={0.55} />
        <circle cx={h[0]} cy={h[1]} r={0.9 * st.s} fill={col(C.ant[4])} opacity={0.6} />
      </>); })()}
      {/* eye and mandibles */}
      {(() => { const e = tr([11.2, -11.8]), m0 = tr([12.6, -9.4]), m1 = tr([14.6, -8.6]); return (<>
        <circle cx={e[0]} cy={e[1]} r={0.75 * st.s} fill="#000" />
        <path d={`M${P(m0)}L${P(m1)}`} stroke={col(C.ant[0])} strokeWidth={0.9 * st.s} strokeLinecap="round" />
      </>); })()}
      <path d={`M${P(ant2[0])}L${P(ant2[1])}L${P(ant2[2])}`} stroke={col('#140A06')} strokeWidth={0.6 * st.s} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${P(ant1[0])}L${P(ant1[1])}L${P(ant1[2])}`} stroke={col(C.ant[1])} strokeWidth={0.7 * st.s} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* near-side legs */}
      {LEGS.map((L, i) => (!L.far ? <path key={i} d={legPath(i)} stroke={col(C.ant[1])} strokeWidth={legW} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null))}
      {LEGS.map((L, i) => (!L.far ? <path key={'r' + i} d={legPath(i)} stroke={rim} strokeWidth={legW * 0.3} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.6} /> : null))}
    </g>
  );
};

// ------------------------------------------------------------------ static art
const BODY = (() => {
  // the tube: from the collar's sides down to a rounded base, bulging a little
  return `M${-OX + 2},${OC}C${-340},250 ${-350},620 ${-250},920C${-190},1090 ${-90},1150 0,1150C${90},1150 ${190},1090 ${250},920C${350},620 ${340},250 ${OX - 2},${OC}Z`;
})();
const SPECKS = Array.from({length: 120}, (_, i) => ({
  x: (hash(i * 1.3) * 2 - 1) * 330, y: 140 + hash(i * 2.9) * 980, rx: 6 + hash(i * 4.1) * 18, ry: 4 + hash(i * 5.7) * 10, a: hash(i * 6.3) * 180, o: 0.35 + hash(i * 7.9) * 0.45,
}));
const RIBS = 200;
const LEAVES = [
  {x: -900, y: -500, l: 1300, a: 28, w: 300, c: 2},
  {x: 1100, y: 200, l: 1500, a: 160, w: 360, c: 1},
  {x: -1000, y: 900, l: 1200, a: -20, w: 280, c: 3},
  {x: 800, y: 1300, l: 1100, a: 205, w: 260, c: 2},
  {x: 200, y: -1300, l: 1300, a: 80, w: 300, c: 1},
];
const leafD = (l: number, w: number) => `M0,0Q${l * 0.45},${-w} ${l},0Q${l * 0.45},${w} 0,0Z`;
const BOKEH = Array.from({length: 26}, (_, i) => ({x: (hash(i * 3.3) * 2 - 1) * 1500, y: (hash(i * 8.1) * 2 - 1) * 1700, r: 30 + hash(i * 2.2) * 90, o: 0.05 + hash(i * 4.4) * 0.1}));

export const PitcherShot: React.FC<{t: number}> = ({t}) => {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (s: string) => `pp${u}_${s}`;
  const {cx, cy, z} = camP(t);
  const zb = 0.55 * z ** 0.4;
  const main = `translate(540 960) scale(${z.toFixed(5)}) translate(${(-cx).toFixed(3)} ${(-cy).toFixed(3)})`;
  const back = `translate(540 960) scale(${zb.toFixed(5)}) translate(${(-cx * 0.35).toFixed(3)} ${(-cy * 0.35).toFixed(3)})`;
  const px = (n: number) => n / z; // n screen pixels in world units
  // the glint where the ant slid: a thin wet highlight along the slope (horizontal at the back of the rim)
  const gl = ss(t, T_GONE - 0.2, CUT4 - 0.15);
  const glPts = Array.from({length: 25}, (_, i) => {
    const x = GLINT.x - 9 + (18 * i) / 24;
    return [x, slopeY(x, GV)] as [number, number];
  });
  const shimmerX = GLINT.x - 9 + 18 * ss(t, CUT4 - 0.55, CUT4 - 0.05);
  // back slope ribs (facing us), front face ribs
  const ribs: React.ReactNode[] = [];
  const backRibs: React.ReactNode[] = [];
  for (let i = 0; i < RIBS; i++) {
    const a = (i / RIBS) * 2 * Math.PI;
    const s = Math.sin(a), c = Math.cos(a);
    if (s < 0) {
      const p0 = [RX * c, RY * s], p1 = [IX * c, IC + IY * s];
      backRibs.push(<path key={i} d={`M${f1(p0[0])},${f1(p0[1])}L${f1(p1[0])},${f1(p1[1])}`} stroke={C.peristome[1]} strokeWidth={1.6} opacity={0.75} />);
      backRibs.push(<path key={'h' + i} d={`M${f1(p0[0] + 1.3)},${f1(p0[1])}L${f1(p1[0] + 1.1)},${f1(p1[1])}`} stroke={C.peristome[4]} strokeWidth={0.7} opacity={0.5} />);
    } else {
      const p0 = [RX * c, RY * s], p1 = [OX * c, OC + OY * s];
      ribs.push(<path key={i} d={`M${f1(p0[0])},${f1(p0[1])}L${f1(p1[0])},${f1(p1[1])}`} stroke={C.peristome[0]} strokeWidth={1.7} opacity={0.7} />);
      ribs.push(<path key={'h' + i} d={`M${f1(p0[0] + 1.4)},${f1(p0[1])}L${f1(p1[0] + 1.4)},${f1(p1[1])}`} stroke={C.peristome[4]} strokeWidth={0.8} opacity={0.45} />);
    }
  }
  const backSlope = polyD([...arcPts(0, 0, RX, RY, Math.PI, 2 * Math.PI), ...arcPts(0, IC, IX, IY, 2 * Math.PI, Math.PI).map(([x, y]) => [x, y] as [number, number])], true);
  const frontFace = polyD([...arcPts(0, 0, RX, RY, 0, Math.PI), ...arcPts(0, OC, OX, OY, Math.PI, 0)], true);
  const ripple = ss(t, T_INS - 0.02, T_INS + 0.4);
  const fFoot = antState(Math.max(t, T_INS)).feet[0];
  const falling = antState(t).falling;
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <defs>
        <radialGradient id={id('bg')} cx="540" cy="760" r="1300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={C.jungle[3]} />
          <stop offset="0.55" stopColor={C.jungle[1]} />
          <stop offset="1" stopColor={C.jungle[0]} />
        </radialGradient>
        <linearGradient id={id('body')} gradientUnits="userSpaceOnUse" x1={-340} y1={0} x2={340} y2={0}>
          <stop offset="0" stopColor={C.pitcher[0]} />
          <stop offset="0.22" stopColor={C.pitcher[2]} />
          <stop offset="0.38" stopColor={C.pitcher[4]} />
          <stop offset="0.62" stopColor={C.pitcher[2]} />
          <stop offset="0.9" stopColor={C.pitcher[1]} />
          <stop offset="1" stopColor={C.pitcher[0]} />
        </linearGradient>
        <linearGradient id={id('vert')} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={1150}>
          <stop offset="0" stopColor="#000" stopOpacity={0} />
          <stop offset="0.7" stopColor="#000" stopOpacity={0.1} />
          <stop offset="1" stopColor="#000" stopOpacity={0.55} />
        </linearGradient>
        <linearGradient id={id('slope')} gradientUnits="userSpaceOnUse" x1={0} y1={-RY} x2={0} y2={IC - IY}>
          <stop offset="0" stopColor={C.peristome[4]} />
          <stop offset="0.35" stopColor={C.peristome[3]} />
          <stop offset="1" stopColor={C.peristome[1]} />
        </linearGradient>
        <linearGradient id={id('face')} gradientUnits="userSpaceOnUse" x1={0} y1={RY - 10} x2={0} y2={OC + OY}>
          <stop offset="0" stopColor={C.peristome[4]} />
          <stop offset="0.4" stopColor={C.peristome[3]} />
          <stop offset="1" stopColor={C.peristome[1]} />
        </linearGradient>
        <radialGradient id={id('mouth')} gradientUnits="userSpaceOnUse" cx={0} cy={IC + 40} r={IX * 1.05}>
          <stop offset="0" stopColor={C.mouth[0]} />
          <stop offset="0.7" stopColor={C.mouth[1]} />
          <stop offset="1" stopColor={C.mouth[2]} />
        </radialGradient>
        <linearGradient id={id('lid')} gradientUnits="userSpaceOnUse" x1={-260} y1={-430} x2={200} y2={-120}>
          <stop offset="0" stopColor={C.lid[3]} />
          <stop offset="0.5" stopColor={C.lid[2]} />
          <stop offset="1" stopColor={C.lid[0]} />
        </linearGradient>
        <clipPath id={id('bclip')}><path d={BODY} /></clipPath>
        <radialGradient id={id('bok')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#CFE8A0" stopOpacity={1} />
          <stop offset="1" stopColor="#CFE8A0" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={id('glint')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={1080} height={1920} fill={`url(#${id('bg')})`} />
      {/* the jungle behind: big dim leaves and soft out-of-focus light, on a slower layer */}
      <g transform={back}>
        {BOKEH.map((b, i) => <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={`url(#${id('bok')})`} opacity={b.o} />)}
        {LEAVES.map((L, i) => (
          <g key={i} transform={`translate(${L.x} ${L.y}) rotate(${L.a})`}>
            <path d={leafD(L.l, L.w)} fill={C.jungle[L.c]} />
            <path d={`M0,0Q${L.l * 0.5},${-L.w * 0.08} ${L.l},0`} stroke={mix(C.jungle[L.c], '#9FC48A', 0.18)} strokeWidth={6} fill="none" />
          </g>
        ))}
      </g>
      <g transform={main}>
        {/* tendril and the lid's stalk */}
        <path d="M0,1140C-40,1300 -260,1380 -420,1700" stroke={C.pitcher[1]} strokeWidth={22} fill="none" strokeLinecap="round" />
        <path d="M-60,-100C-70,-140 -64,-170 -50,-200" stroke={C.lid[2]} strokeWidth={56} fill="none" strokeLinecap="round" />
        <path d="M-60,-100C-70,-140 -64,-170 -50,-200" stroke={rgba('#DDEFAA', 0.25)} strokeWidth={8} fill="none" strokeLinecap="round" transform="translate(-18 0)" />
        {/* the lid, its underside toward us, with nectar glands */}
        <g transform="translate(0 38) rotate(-7 -10 -290)">
          <path d={ellD(-10, -290, 252, 168)} fill={`url(#${id('lid')})`} />
          <path d={ellD(-10, -290, 252, 168)} fill="none" stroke={rgba('#DDEFAA', 0.35)} strokeWidth={px(2.2)} />
          {Array.from({length: 60}, (_, i) => {
            const a = hash(i * 3.7) * 2 * Math.PI, r = Math.sqrt(hash(i * 5.1)) * 0.85;
            return <circle key={i} cx={-10 + Math.cos(a) * 252 * r} cy={-290 + Math.sin(a) * 168 * r} r={2.5 + hash(i) * 3} fill={C.speckle} opacity={0.5} />;
          })}
          {[-0.5, 0, 0.5].map((k, i) => <path key={i} d={`M${-10 + k * 120},-140Q${-10 + k * 160},-290 ${-10 + k * 120},-440`} stroke={rgba('#2A5018', 0.5)} strokeWidth={3} fill="none" />)}
        </g>
        {/* the tube: speckled, with two fringed wings down the front */}
        <path d={BODY} fill={`url(#${id('body')})`} />
        <g clipPath={`url(#${id('bclip')})`}>
          {SPECKS.map((s, i) => (
            <ellipse key={i} cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} transform={`rotate(${s.a.toFixed(1)} ${s.x.toFixed(1)} ${s.y.toFixed(1)})`} fill={C.speckle} opacity={s.o} />
          ))}
          <path d={BODY} fill={`url(#${id('vert')})`} />
          {[-1, 1].map((sg) => (
            <g key={sg}>
              <path d={`M${sg * 70},170C${sg * 80},450 ${sg * 70},760 ${sg * 40},1050`} stroke={C.pitcher[3]} strokeWidth={9} fill="none" />
              {Array.from({length: 26}, (_, i) => {
                const y = 190 + i * 33;
                const x = sg * (70 + 8 * Math.sin((y - 170) / 400) - (y > 760 ? (y - 760) * 0.1 : 0));
                return <path key={i} d={`M${x},${y}l${sg * 16},${8}`} stroke={C.pitcher[4]} strokeWidth={3} strokeLinecap="round" />;
              })}
            </g>
          ))}
        </g>
        <path d={BODY} fill="none" stroke={rgba('#D9F0A0', 0.5)} strokeWidth={px(2.5)} />
        {/* the collar: crest, back slope (into the mouth, facing us), mouth, front face */}
        <path d={ellD(0, 0, RX, RY)} fill={C.peristome[3]} />
        <path d={backSlope} fill={`url(#${id('slope')})`} />
        {backRibs}
        <path d={ellD(0, IC, IX, IY)} fill={`url(#${id('mouth')})`} />
        {/* once it has gone over the inner edge it is inside the pitcher: the front of the collar passes in front of it */}
        {falling && <Ant t={t} />}
        <path d={frontFace} fill={`url(#${id('face')})`} />
        {ribs}
        <path d={ellD(0, IC, IX, IY)} fill="none" stroke={C.peristome[0]} strokeWidth={2.2} />
        {/* the wet film: a sheen along the crest, brighter at the front */}
        <path d={polyD(arcPts(0, 0, RX, RY, Math.PI, 2 * Math.PI))} stroke={rgba('#FFE6DA', 0.55)} strokeWidth={1.6} fill="none" />
        <path d={polyD(arcPts(0, -2, RX - 2, RY - 1, 0.25, Math.PI - 0.25))} stroke={rgba('#FFFFFF', 0.6)} strokeWidth={2.4} fill="none" />
        <path d={polyD(arcPts(0, 3, (RX + IX) / 2, (RY + IY) / 2 - 2, Math.PI + 0.35, 2 * Math.PI - 0.35))} stroke={rgba('#FFE6DA', 0.22)} strokeWidth={2.2} fill="none" />
        {/* the front feet's touch on the film */}
        {ripple > 0 && ripple < 1 && <ellipse cx={fFoot[0]} cy={fFoot[1] + 0.3} rx={1 + 4 * ripple} ry={0.4 + 1.2 * ripple} fill="none" stroke="#FFFFFF" strokeWidth={0.35} opacity={0.7 * (1 - ripple)} />}
        {!falling && <Ant t={t} />}
        {/* the streak it leaves, and the glint the camera pushes into */}
        {gl > 0 && <path d={polyD(glPts)} stroke="#FFF4EC" strokeWidth={px(30)} fill="none" strokeLinecap="round" opacity={0.2 * gl} />}
        {t > T_SLIDE && (
          <path d={polyD(glPts)} stroke="#FFFFFF" strokeWidth={Math.min(0.6, px(5 + 5 * gl))} fill="none" strokeLinecap="round" opacity={0.35 + 0.65 * gl} />
        )}
        {gl > 0 && <ellipse cx={shimmerX} cy={slopeY(shimmerX, GV)} rx={3.2} ry={0.9} fill={`url(#${id('glint')})`} opacity={0.9 * gl} />}
      </g>
    </svg>
  );
};
