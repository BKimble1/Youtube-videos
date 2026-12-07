// A leopard tortoise, drawn in the SOMA device's local frame (100 units across the shell, origin at the bottom
// centre, y up negative) so its high-domed shell has the same silhouette as the device: the match cuts line the two
// up at the same angle and position, and it rolls with the same no-slip contact (art/soma.tsx restOnFloor).
// Shell: high dome, yellow-tan scutes with dark leopard blotches, a rim of marginal scutes; the flat plastron below;
// stout scaly legs and a long neck (it pushes the neck against the ground to tip itself over).
import React from 'react';
import {OUTLINE} from './soma';
import {K} from './palette';

type Props = {id: string; x: number; y: number; s: number; rot: number; t: number; legFlail: number; neck: number; head?: number};

// shell scute layout (local units): vertebral row on top, costal rows on the flanks
const SCUTES: {d: string; spot: [number, number, number][]}[] = [
  {d: 'M -16 -91 C -6 -93 6 -93 16 -91 L 20 -74 L 0 -68 L -20 -74 Z', spot: [[0, -82, 5], [-8, -78, 2.5], [8, -78, 2.5]]},
  {d: 'M -20 -74 L 0 -68 L 20 -74 L 24 -55 L 0 -50 L -24 -55 Z', spot: [[0, -61, 5.5], [-12, -64, 2.2], [12, -64, 2.2]]},
  {d: 'M -24 -55 L 0 -50 L 24 -55 L 26 -40 L 0 -37 L -26 -40 Z', spot: [[0, -45, 5], [-14, -48, 2.4], [14, -48, 2.4]]},
  {d: 'M -16 -91 L -20 -74 L -24 -55 L -26 -40 L -48 -40 C -49 -60 -38 -82 -16 -91 Z', spot: [[-34, -62, 5.5], [-40, -48, 3], [-24, -80, 3]]},
  {d: 'M 16 -91 L 20 -74 L 24 -55 L 26 -40 L 48 -40 C 49 -60 38 -82 16 -91 Z', spot: [[34, -62, 5.5], [40, -48, 3], [24, -80, 3]]},
];

export const Tortoise: React.FC<Props> = ({id, x, y, s, rot, t, legFlail, neck, head = 0}) => {
  const fl = (ph: number) => legFlail * 16 * Math.sin(t * 15 + ph);
  const leg = (bx: number, ang: number, len: number, w: number, key: string) => (
    <g key={key} transform={`translate(${bx} -8) rotate(${ang})`}>
      <path d={`M ${-w / 2} 0 C ${-w / 2} ${len * 0.6} ${-w * 0.6} ${len} 0 ${len + 2} C ${w * 0.6} ${len} ${w / 2} ${len * 0.6} ${w / 2} 0 Z`} fill={K.tortSkin} stroke={K.ink} strokeWidth={1.6} />
      {[0.3, 0.55, 0.8].map((u, i) => (
        <path key={i} d={`M ${-w * 0.35} ${len * u} q ${w * 0.35} 3 ${w * 0.7} 0`} stroke={K.tortSkinDark} strokeWidth={1} fill="none" />
      ))}
      {[-0.3, 0, 0.3].map((u, i) => <path key={i} d={`M ${u * w} ${len - 1} l ${u * 3} 4`} stroke={K.ink} strokeWidth={1.4} strokeLinecap="round" />)}
    </g>
  );
  // neck: from the front of the shell (local -x side), extending and bending toward the ground
  const nx = -46 - 18 * neck, ny = -14 + 10 * neck;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <defs>
        <radialGradient id={`${id}-sh`} cx="0.38" cy="0.25" r="0.85">
          <stop offset="0" stopColor="#F1CE82" />
          <stop offset="0.55" stopColor={K.shellTLight} />
          <stop offset="1" stopColor={K.shellT} />
        </radialGradient>
        <clipPath id={`${id}-dome`}><path d={OUTLINE} /><rect x={-60} y={-100} width={0} height={0} /></clipPath>
      </defs>
      {/* far legs (darker) */}
      <g opacity={0.85}>
        {leg(22, -10 + fl(1), 22, 13, 'fl1')}
        {leg(-26, 12 + fl(2.2), 20, 13, 'fl2')}
      </g>
      {/* neck and head */}
      <g>
        <path d={`M -40 -22 C -48 -26 ${nx + 6} ${ny - 10} ${nx} ${ny - 4} L ${nx + 2} ${ny + 6} C ${nx + 10} ${ny + 6} -46 -4 -40 -6 Z`} fill={K.tortSkin} stroke={K.ink} strokeWidth={1.6} />
        <g transform={`translate(${nx} ${ny + 1}) rotate(${-20 + 30 * neck + head})`}>
          <path d="M 2 -8 C -8 -10 -18 -6 -20 0 C -18 6 -8 8 2 6 Z" fill={K.tortSkin} stroke={K.ink} strokeWidth={1.6} />
          <circle cx={-10} cy={-2.5} r={2.1} fill={K.ink} />
          <circle cx={-10.6} cy={-3.1} r={0.7} fill="#FFFFFF" />
          <path d="M -19 2 q 4 2 9 1" stroke={K.ink} strokeWidth={1} fill="none" />
        </g>
      </g>
      {/* plastron and skin band */}
      <path d="M -44 -14 C -40 -4 -30 0 0 0.5 C 30 0 40 -4 44 -14 L 48 -32 L -48 -32 Z" fill="#E9D19A" stroke={K.ink} strokeWidth={1.6} />
      <path d="M -36 -6 L 36 -6 M -20 -1 L -20 -12 M 0 0 L 0 -12 M 20 -1 L 20 -12" stroke={K.shellT} strokeWidth={1} opacity={0.7} />
      {/* shell dome */}
      <path d="M -50 -36 C -49 -63 -27 -92 0 -92 C 27 -92 49 -63 50 -36 C 50 -32 48 -29 46 -27 L -46 -27 C -48 -29 -50 -32 -50 -36 Z" fill={`url(#${id}-sh)`} stroke={K.ink} strokeWidth={2.2} />
      {SCUTES.map((sc, i) => (
        <g key={i}>
          <path d={sc.d} fill="none" stroke={K.shellT} strokeWidth={1.4} strokeLinejoin="round" />
          {sc.spot.map(([cx, cy, r], j) => (
            <path key={j} d={`M ${cx - r} ${cy} C ${cx - r} ${cy - r * 1.1} ${cx + r * 0.8} ${cy - r} ${cx + r} ${cy - r * 0.1} C ${cx + r * 1.1} ${cy + r} ${cx - r * 0.5} ${cy + r * 1.1} ${cx - r} ${cy} Z`} fill={K.shellTSpot} opacity={0.82} />
          ))}
        </g>
      ))}
      {/* marginal scutes rim */}
      <path d="M -49 -34 C -30 -30 30 -30 49 -34" stroke={K.shellT} strokeWidth={1.4} fill="none" />
      {Array.from({length: 11}, (_, i) => {
        const xx = -44 + i * 8.8;
        return <path key={i} d={`M ${xx} -27.5 L ${xx + 1} -32.5`} stroke={K.shellT} strokeWidth={1.2} />;
      })}
      <ellipse cx={-18} cy={-76} rx={12} ry={5} fill="#FFFFFF" opacity={0.35} transform="rotate(-30 -18 -76)" />
      {/* near legs */}
      {leg(28, -14 + fl(0), 24, 15, 'nl1')}
      {leg(-30, 16 + fl(3.1), 22, 15, 'nl2')}
      {/* tail */}
      <path d="M 46 -16 l 7 3 l -6 3 Z" fill={K.tortSkin} stroke={K.ink} strokeWidth={1.2} />
    </g>
  );
};
