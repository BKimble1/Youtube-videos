// The micro-helix (Wu et al. 2018): a left-handed silica helix with 1.8 turns, 2 µm long, with a round silica head
// (500 nm) at the back and a nickel magnetic segment next to the head. World unit u = 0.2 µm, so L = 10 u.
// One model for every view: drawn as a shaded tube (painter-sorted quads with ink silhouettes) when it is large, as a
// stroked centreline when it is small and as a speck when it is tiny.
import {add3, Basis, cross3, dot3, len3, mul3, norm3, P2, proj, sub3, V2, V3} from '../core/three';
import {depthOf, fogAmt, Item, Light, ramp, shadeAt} from '../core/render';
import {mix} from '../core/color';
import {C, INK} from '../art/palette';
import {clamp} from '../lib';

// drawn with 2.4 turns (the fabricated helices have 1.8): a readable corkscrew at phone size; length, head and
// outer diameter (~0.5 µm) follow the study
export const HX = {L: 10, headR: 1.12, r: 1.02, a: 0.39, turns: 2.4};
/** the head centre and the tip, in the helix's local axial coordinate (x from -L/2 to +L/2) */
export const HEAD_X = -HX.L / 2 + HX.headR;
export const TIP_X = HX.L / 2;

export type Pose = {c: V3; ax: V3; phi: number};
export type HelixStyle = 'coated' | 'bare';

/** an orthonormal frame around the axis (continuous for axes away from +-z... the reference is world -y unless the
 *  axis is near vertical) */
export const frameOf = (ax: V3): [V3, V3, V3] => {
  const e1 = norm3(ax);
  const ref: V3 = Math.abs(e1[1]) < 0.92 ? [0, -1, 0] : [0, 0, 1];
  const e3 = norm3(cross3(e1, ref));
  const e2 = cross3(e3, e1);
  return [e1, e2, e3];
};

/** a point given in helix-local coordinates (axial x, then radial components) */
export const local = (p: Pose, x: number, y: number, z: number): V3 => {
  const [e1, e2, e3] = frameOf(p.ax);
  return add3(p.c, add3(mul3(e1, x), add3(mul3(e2, y), mul3(e3, z))));
};

const X0 = HEAD_X, X1 = TIP_X - 0.05;
/** centreline at s in [0, 1] (head -> tip), left-handed */
export const centre = (p: Pose, s: number): V3 => {
  const th = -2 * Math.PI * HX.turns * s + p.phi;
  // the coil grows out of the head: its first few percent curve in toward the axis, so no part of the tube's start
  // ever shows outside the head sphere from any angle
  const rr = HX.r * (0.25 + 0.75 * Math.sin(Math.PI / 2 * clamp(s / 0.08)));
  return local(p, X0 + (X1 - X0) * s, rr * Math.cos(th), rr * Math.sin(th));
};
/** the axis point at s */
const axisPt = (p: Pose, s: number): V3 => local(p, X0 + (X1 - X0) * s, 0, 0);
/** tube radius along s: full along the body, a sharp corkscrew point at the tip */
export const tubeR = (s: number) => HX.a * Math.pow(clamp((1 - s) / 0.13), 0.55);
/** the tip point (the corkscrew point at the leading end) */
export const tipPt = (p: Pose): V3 => centre(p, 1);

type Ring = {c: V3; pts: V3[]; ns: V3[]; t: V3; s: number; out: V3};
const rings = (p: Pose, nSeg: number, K: number): Ring[] => {
  const out: Ring[] = [];
  for (let i = 0; i <= nSeg; i++) {
    const s = i / nSeg;
    const c = centre(p, s);
    const t = norm3(sub3(centre(p, Math.min(1, s + 0.002)), centre(p, Math.max(0, s - 0.002))));
    const radial = sub3(c, axisPt(p, s));
    const n0 = norm3(sub3(radial, mul3(t, dot3(radial, t))));
    const b0 = cross3(t, n0);
    const a = tubeR(s);
    const pts: V3[] = [], ns: V3[] = [];
    for (let k = 0; k < K; k++) {
      const ps = (2 * Math.PI * k) / K;
      const n = add3(mul3(n0, Math.cos(ps)), mul3(b0, Math.sin(ps)));
      ns.push(n);
      pts.push(add3(c, mul3(n, a)));
    }
    out.push({c, pts, ns, t, s, out: n0});
  }
  return out;
};

export type HelixOpts = {
  style: HelixStyle;
  /** overall opacity (layer fades) */
  op?: number;
  /** extra gloss on the coated film (0..1) */
  gloss?: number;
  /** brightness multiplier of the film's wet highlight line */
  glint?: number;
  /** a 0..1 "coating flows on" amount (shot 4) */
  coat?: number;
  /** a shimmer running along the film (position in s, head 0 -> tip 1) */
  shimmerS?: number;
  /** draw as the centreline squiggle up to this on-screen length (px) instead of 46 (background members of a crowd) */
  squiggleBelow?: number;
};

const NI_END = 0.2; // the nickel segment: the first fifth of the body next to the head

/** the helix as painter-sortable items for a camera */
export const helixItems = (B: Basis, L: Light, p: Pose, o: HelixOpts): Item[] => {
  const out: Item[] = [];
  const op = o.op ?? 1;
  const sc = proj(B, p.c).s; // px per unit at the helix
  const Lpx = HX.L * sc;
  const coated = o.style === 'coated';
  const coat = coated ? o.coat ?? 1 : 0;
  const zc = depthOf(B, p.c);
  if (zc < 0.6) return out;
  const fog = fogAmt(B, L, p.c);
  const bodyCols = o.style === 'bare' ? C.bare : C.helix;

  if (Lpx < 6) {
    // a speck: a short bright dash along the projected axis
    const a = proj(B, local(p, -HX.L / 2, 0, 0)), b = proj(B, local(p, HX.L / 2, 0, 0));
    // at least a few px long, so a cloud of them reads as specks, not dust
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const dl = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const hl = Math.max(dl, 4.5) / 2;
    const ux = (b.x - a.x) / dl, uy = (b.y - a.y) / dl;
    const col = mix(ramp(bodyCols, 0.92), C.fog, fog * 0.8);
    out.push({z: zc, d: `M${(mx - ux * hl).toFixed(2)},${(my - uy * hl).toFixed(2)}L${(mx + ux * hl).toFixed(2)},${(my + uy * hl).toFixed(2)}`, stroke: col, sw: 2.1, round: true, op: op * 0.9});
    return out;
  }
  if (Lpx < (o.squiggleBelow ?? 46)) {
    // a squiggle: the stroked centreline and the head
    const pts: V2[] = [];
    const n = 26;
    for (let i = 0; i <= n; i++) pts.push(proj(B, centre(p, i / n)));
    const col = mix(ramp(bodyCols, 0.78), C.fog, fog * 0.85);
    const w = Math.max(1.3, 2 * HX.a * sc * 1.15);
    out.push({z: zc + 0.01, d: `M${pts.map(P2).join('L')}`, stroke: mix(col, INK, 0.55), sw: w + 1.6, round: true, op});
    out.push({z: zc, d: `M${pts.map(P2).join('L')}`, stroke: col, sw: w, round: true, op});
    const h = proj(B, local(p, HEAD_X, 0, 0));
    const hr = Math.max(1.2, HX.headR * sc);
    out.push({z: zc - 0.01, d: circleD(h, hr), fill: col, stroke: mix(col, INK, 0.55), sw: 1, op});
    return out;
  }

  // the full tube
  // fine enough that no facet steps show in a close-up at 4K (device scale 2)
  const nSeg = Math.round(HX.turns * (Lpx > 700 ? 104 : Lpx > 300 ? 52 : 26));
  const K = Lpx > 700 ? 30 : Lpx > 300 ? 18 : 10;
  const R = rings(p, nSeg, K);
  const inkW = clamp(Lpx / 260, 0.6, 1) * 2.2;
  const inkC = mix(INK, C.fog, fog * 0.7);
  const spec = coated ? 0.55 + 0.4 * coat * (o.gloss ?? 1) : 0.12;
  const specPow = coated ? 46 : 14;
  for (let i = 0; i < nSeg; i++) {
    const r0 = R[i], r1 = R[i + 1];
    const sm = (r0.s + r1.s) / 2;
    const cols = sm < NI_END ? C.nickel : bodyCols;
    // the ink: a dark underlay one ink-width wider than the tube, drawn just behind this segment's facets, so a near
    // strand is outlined where it crosses a far one. Round caps: butt-capped chords leave a wedge gap on the outside of
    // every bend, which reads as a dashed outline
    {
      const A = proj(B, r0.c), Bq = proj(B, r1.c);
      const w = 2 * Math.max(tubeR(r0.s), tubeR(r1.s)) * ((A.s + Bq.s) / 2) + 2 * inkW;
      out.push({z: depthOf(B, mul3(add3(r0.c, r1.c), 0.5)) + HX.a * 0.9, d: `M${P2(A)}L${P2(Bq)}`, stroke: inkC, sw: w, cap: 'round', op});
    }
    const face: boolean[] = [];
    for (let k = 0; k < K; k++) {
      const k1 = (k + 1) % K;
      const n = norm3(add3(add3(r0.ns[k], r0.ns[k1]), add3(r1.ns[k], r1.ns[k1])));
      const pm = mul3(add3(add3(r0.pts[k], r0.pts[k1]), add3(r1.pts[k], r1.pts[k1])), 0.25);
      face.push(dot3(n, sub3(B.eye, pm)) > 0);
    }
    for (let k = 0; k < K; k++) {
      if (!face[k]) continue;
      const k1 = (k + 1) % K;
      const n = norm3(add3(add3(r0.ns[k], r0.ns[k1]), add3(r1.ns[k], r1.ns[k1])));
      const pm = mul3(add3(add3(r0.pts[k], r0.pts[k1]), add3(r1.pts[k], r1.pts[k1])), 0.25);
      let col = shadeAt(B, L, cols, pm, n, {spec, specPow, rim: coated ? 0.35 + 0.25 * coat : 0.12, rimColor: coated ? C.film : '#9FB0BA', amb: 0.22});
      if (coated && coat > 0) col = mix(col, '#CFF6FF', 0.06 * coat);
      // the inside of the coil is in its own shadow: back strands separate from front ones
      const ao = clamp(0.5 + 0.5 * dot3(n, norm3(add3(r0.out, r1.out))));
      col = mix(col, cols[0], (1 - ao) * 0.55);
      const q = [r0.pts[k], r1.pts[k], r1.pts[k1], r0.pts[k1]].map((x) => proj(B, x));
      const z = depthOf(B, pm);
      out.push({z, d: `M${q.map(P2).join('L')}Z`, fill: col, stroke: col, sw: 0.9, op});
    }
  }
  // the coated film's wet highlight: a thin bright line where the film reflects the light
  if (coated && coat > 0.02) {
    const glint = (o.glint ?? 1) * coat;
    for (let i = 0; i < nSeg; i++) {
      const pts: V3[] = [];
      let vis = 0, sp = 0;
      for (const r of [R[i], R[i + 1]]) {
        const l = norm3(sub3(L.pos, r.c)), v = norm3(sub3(B.eye, r.c));
        const h = norm3(add3(l, v));
        const nh = norm3(sub3(h, mul3(r.t, dot3(h, r.t))));
        const a = tubeR(r.s) * 1.04;
        pts.push(add3(r.c, mul3(nh, a)));
        vis += dot3(nh, v);
        sp += Math.max(0, dot3(h, nh));
      }
      if (vis <= 0.1) continue;
      const sh = o.shimmerS === undefined ? 0 : Math.exp(-(((R[i].s - o.shimmerS) / 0.09) ** 2));
      const k = clamp((sp / 2 - 0.86 + 0.5 * sh) / 0.14) * glint * (1 + 0.8 * sh);
      if (k < 0.04) continue;
      const a2 = proj(B, pts[0]), b2 = proj(B, pts[1]);
      out.push({z: depthOf(B, pts[0]) - 0.01, d: `M${P2(a2)}L${P2(b2)}`, stroke: '#FFFFFF', sw: Math.max(1.2, HX.a * sc * 0.28), round: true, op: op * clamp(k)});
    }
  }
  // the head: a shaded sphere (radial gradient), ink outline
  const hc = local(p, HEAD_X, 0, 0);
  const H = proj(B, hc);
  const hr = HX.headR * sc;
  const lc = proj(B, L.pos);
  const dx = lc.x - H.x, dy = lc.y - H.y, dl = Math.hypot(dx, dy) || 1;
  const hl = {x: H.x + (dx / dl) * hr * 0.42, y: H.y + (dy / dl) * hr * 0.42};
  const base = shadeAt(B, L, bodyCols, hc, norm3(sub3(B.eye, hc)), {amb: 0.3});
  out.push({
    z: depthOf(B, hc),
    d: circleD(H, hr),
    rgrad: {cx: hl.x, cy: hl.y, r: hr * 1.6, stops: [[0, mix(ramp(bodyCols, 1), '#FFFFFF', coated ? 0.5 : 0.1)], [0.35, ramp(bodyCols, 0.75)], [0.8, mix(base, ramp(bodyCols, 0.2), 0.5)], [1, ramp(bodyCols, 0.05)]]},
    stroke: INK,
    sw: inkW,
    op,
  });
  if (coated && coat > 0) {
    // the film's thin glassy rim around the whole body (it is a liquid layer): drawn behind, slightly wider
    const pts: V2[] = [];
    for (let i = 0; i <= 40; i++) pts.push(proj(B, centre(p, 0.06 + (i / 40) * 0.88)));
    out.push({z: zc + HX.r + 0.6, d: `M${pts.map(P2).join('L')}`, stroke: C.film, sw: 2 * HX.a * sc * 1.32, round: true, op: op * 0.13 * coat});
    out.push({z: depthOf(B, hc) + 0.3, d: circleD(H, hr * 1.12), fill: C.film, op: op * 0.16 * coat});
  }
  return out;
};

export const circleD = (c: V2, r: number) =>
  `M${(c.x - r).toFixed(2)},${c.y.toFixed(2)}a${r.toFixed(2)},${r.toFixed(2)} 0 1,0 ${(2 * r).toFixed(2)},0a${r.toFixed(2)},${r.toFixed(2)} 0 1,0 ${(-2 * r).toFixed(2)},0Z`;

/** unit vector helpers for poses */
export const dirXY = (deg: number): V3 => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180), 0];
export const len = len3;
