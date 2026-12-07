// A small rounded label chip in the channel style (Nunito Black, ink on white with a saffron key line), screen space.
import React from 'react';
import {K} from '../art/palette';

export const Chip: React.FC<{x: number; y: number; text: string; sub?: string; a: number; scale?: number; accent?: string}> = ({x, y, text, sub, a, scale = 1, accent = K.saffron}) => {
  if (a <= 0.001) return null;
  const fs = 40;
  const w = Math.max(text.length * fs * 0.62, sub ? sub.length * 29 * 0.55 : 0) + 56;
  const h = sub ? 122 : 78;
  const pop = 0.85 + 0.15 * Math.min(1, a * 1.2);
  return (
    <g transform={`translate(${x} ${y}) scale(${scale * pop})`} opacity={Math.min(1, a)}>
      <rect x={-w / 2 + 4} y={-h / 2 + 7} width={w} height={h} rx={h / 2.4} fill="#000" opacity={0.25} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2.4} fill="#FFFFFF" stroke={K.ink} strokeWidth={6} />
      <rect x={-w / 2 + 16} y={h / 2 - 14} width={w - 32} height={5} rx={2.5} fill={accent} />
      <text x={0} y={sub ? -8 : 12} textAnchor="middle" fontFamily='"Nunito Variable", Nunito, sans-serif' fontWeight={900} fontSize={fs} fill={K.ink} letterSpacing="0.04em">{text}</text>
      {sub && <text x={0} y={36} textAnchor="middle" fontFamily='"Nunito Variable", Nunito, sans-serif' fontWeight={800} fontSize={29} fill="#3B5566">{sub}</text>}
    </g>
  );
};
