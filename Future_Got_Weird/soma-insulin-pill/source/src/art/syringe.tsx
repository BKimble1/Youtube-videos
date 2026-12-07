// A hypodermic syringe (barrel, plunger, needle) in the crew finish. Local frame: barrel centre at the origin, pointing
// along -y (needle up). Length about 300 units.
import React from 'react';
import {K} from './palette';

export const Syringe: React.FC<{id: string; glint?: number; drip?: number}> = ({id, glint = 0, drip = 0}) => (
  <g>
    <defs>
      <linearGradient id={`${id}-b`} x1="-30" x2="30" y1="0" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#CFE3EA" />
        <stop offset="0.35" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#AFC7D0" />
      </linearGradient>
    </defs>
    {/* plunger */}
    <rect x={-10} y={60} width={20} height={90} fill="#E8EEF1" stroke={K.ink} strokeWidth={6} />
    <rect x={-40} y={146} width={80} height={16} rx={6} fill="#E8EEF1" stroke={K.ink} strokeWidth={6} />
    {/* finger flange */}
    <rect x={-52} y={62} width={104} height={14} rx={6} fill="#DDE6EA" stroke={K.ink} strokeWidth={6} />
    {/* barrel with liquid */}
    <rect x={-28} y={-110} width={56} height={176} rx={8} fill={`url(#${id}-b)`} stroke={K.ink} strokeWidth={7} />
    <rect x={-22} y={-104} width={44} height={110} rx={5} fill="#BFE6F2" opacity={0.9} />
    {Array.from({length: 6}, (_, i) => <path key={i} d={`M -28 ${-90 + i * 26} l 16 0`} stroke={K.ink} strokeWidth={4} />)}
    <rect x={-24} y={4} width={48} height={14} fill="#3B4A55" />
    {/* hub and needle */}
    <path d="M -14 -110 L 14 -110 L 8 -132 L -8 -132 Z" fill="#9FD3E4" stroke={K.ink} strokeWidth={6} strokeLinejoin="round" />
    <path d="M -2.5 -132 L 2.5 -132 L 1 -250 L 0 -258 L -1 -250 Z" fill="#C9D6DE" stroke={K.ink} strokeWidth={3.5} strokeLinejoin="round" />
    {glint > 0 && (
      <g transform="translate(0 -252)" opacity={glint}>
        <path d="M 0 -26 L 5 -5 L 26 0 L 5 5 L 0 26 L -5 5 L -26 0 L -5 -5 Z" fill="#FFFFFF" />
      </g>
    )}
    {drip > 0 && <ellipse cx={0} cy={-262 - 14 * drip} rx={5} ry={7} fill="#BFE6F2" stroke={K.ink} strokeWidth={2.5} opacity={1 - drip * 0.5} />}
  </g>
);
