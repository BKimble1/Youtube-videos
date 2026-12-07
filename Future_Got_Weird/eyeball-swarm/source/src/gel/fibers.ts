// The vitreous gel's suspended collagen fibres: long, thin, gently wavy strands at many depths. Deterministic (seeded),
// static and never cut: a fibre that would cross a helix's path is rejected whole, so no fibre is ever broken.
import {add3, Basis, dot3, mul3, norm3, P2, proj, spline3, sub3, V3} from '../core/three';
import {depthOf, fogAmt, Item, Light} from '../core/render';
import {mix} from '../core/color';
import {C} from '../art/palette';
import {clamp, hash} from '../lib';

export type Fiber = {pts: V3[]; w: number; hi?: number; col?: string};

const rnd = (seed: number) => {
  let k = seed * 9.137 + 1.3;
  return () => hash((k += 1.618)) ;
};

export type FiberSpec = {
  seed: number;
  n: number;
  min: V3;
  max: V3;
  len: [number, number];
  w: [number, number];
  /** a bias direction (fibres mostly run along it, +- spread) */
  dir?: V3;
  spread?: number;
  wave?: number;
  /** reject the fibre if any sample fails */
  ok?: (p: V3) => boolean;
};

export const genFibers = (s: FiberSpec): Fiber[] => {
  const r = rnd(s.seed);
  const out: Fiber[] = [];
  let guard = 0;
  while (out.length < s.n && guard++ < s.n * 30) {
    const c: V3 = [0, 1, 2].map((i) => s.min[i] + (s.max[i] - s.min[i]) * r()) as V3;
    let d: V3 = norm3([r() * 2 - 1, r() * 2 - 1, (r() * 2 - 1) * 0.6]);
    if (s.dir) d = norm3(add3(mul3(s.dir, 1), mul3(d, s.spread ?? 0.6)));
    const L = s.len[0] + (s.len[1] - s.len[0]) * r();
    const wave = (s.wave ?? 0.08) * L;
    const ctrl: V3[] = [];
    const nC = 6;
    // a perpendicular for the waviness
    const p1 = norm3([d[1], -d[0], 0.3 * (r() - 0.5)]);
    const p2 = norm3([d[2] * 0.5, 0.4 * (r() - 0.5), -d[0]]);
    for (let i = 0; i < nC; i++) {
      const u = i / (nC - 1) - 0.5;
      const off = add3(mul3(p1, wave * (r() * 2 - 1)), mul3(p2, wave * 0.6 * (r() * 2 - 1)));
      ctrl.push(add3(add3(c, mul3(d, u * L)), off));
    }
    const pts = spline3(ctrl, 6);
    if (s.ok && !pts.every(s.ok)) continue;
    out.push({pts, w: s.w[0] + (s.w[1] - s.w[0]) * r()});
  }
  return out;
};

export type FiberDraw = {hiGlow?: boolean; op?: number; minPx?: number; near?: number; col?: string; hiCol?: string; bg?: string; dim?: number};

/** fibre segments as items: width by perspective, colour and opacity by depth fog; culled off screen */
export const fiberItems = (B: Basis, L: Light, F: Fiber[], o: FiberDraw = {}): Item[] => {
  // opaque strokes pre-mixed against the gel (overlapping round caps of translucent segments would bead); depth-sorted
  // in chunks; the fork's glow is one translucent path per limb
  const out: Item[] = [];
  const near = o.near ?? 1.5;
  const gop = o.op ?? 1;
  if (gop <= 0.003) return out;
  const bg = o.bg ?? C.fog;
  for (const f of F) {
    const col = f.col ?? (f.hi ? C.fork : o.col ?? C.fiber);
    const CH = 6;
    if (f.hi && (o.hiGlow ?? false)) {
      const P = f.pts.filter((p) => depthOf(B, p) > near).map((p) => proj(B, p));
      if (P.length > 1) {
        const wpx = f.w * proj(B, f.pts[0]).s;
        out.push({z: depthOf(B, f.pts[0]) + 0.3, d: `M${P.map(P2).join('L')}`, stroke: o.hiCol ?? C.fiberHi, sw: Math.max(2, wpx) * 2.2, round: true, op: gop * 0.05});
      }
    }
    for (let i = 0; i < f.pts.length - 1; i += CH) {
      const seg = f.pts.slice(i, Math.min(f.pts.length, i + CH + 1));
      if (seg.length < 2) continue;
      const zs = seg.map((p) => depthOf(B, p));
      if (Math.min(...zs) < near) continue;
      const P = seg.map((p) => proj(B, p));
      const minx = Math.min(...P.map((p) => p.x)), maxx = Math.max(...P.map((p) => p.x));
      const miny = Math.min(...P.map((p) => p.y)), maxy = Math.max(...P.map((p) => p.y));
      if (maxx < -60 || minx > 1140 || maxy < -60 || miny > 1980) continue;
      const mid = seg[Math.floor(seg.length / 2)];
      const sc = proj(B, mid).s;
      const wpx = f.w * sc;
      const fog = fogAmt(B, L, mid);
      const minPx = o.minPx ?? 1.1;
      const thin = clamp(wpx / minPx);
      const a = gop * thin * (1 - 0.85 * fog) * (f.hi ? 0.62 : o.dim ?? 0.42);
      if (a < 0.01) continue;
      const z = zs.reduce((x, y) => x + y, 0) / zs.length;
      const c = mix(bg, col, a);
      const d = `M${P.map(P2).join('L')}`;
      out.push({z, d, stroke: c, sw: Math.max(minPx, wpx), round: true});
      if (wpx > 2.4) out.push({z: z - 0.01, d, stroke: mix(c, '#FFFFFF', 0.45 * a), sw: Math.max(0.8, wpx * 0.3), round: true});
    }
  }
  return out;
};

/** distance from p to the infinite line through a along unit d */
export const distToLine = (p: V3, a: V3, d: V3) => {
  const v = sub3(p, a);
  const t = dot3(v, d);
  const q = sub3(v, mul3(d, t));
  return Math.hypot(q[0], q[1], q[2]);
};
