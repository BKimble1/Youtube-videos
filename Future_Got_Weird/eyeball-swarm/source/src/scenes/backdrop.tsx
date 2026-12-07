import React from 'react';
import {C} from '../art/palette';

/** the vitreous gel seen from inside: clear, deep navy, lit from the upper left, with faint suspended motes */
export const GelBackdrop: React.FC<{id: string; op?: number}> = ({id, op = 1}) => (
  <g opacity={op}>
    <defs>
      <radialGradient id={`${id}_r`} cx="300" cy="620" r="1700" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#18406A" />
        <stop offset="0.38" stopColor="#0E2544" />
        <stop offset="0.75" stopColor={C.gel} />
        <stop offset="1" stopColor={C.gelDeep} />
      </radialGradient>
    </defs>
    <rect x={0} y={0} width={1080} height={1920} fill={`url(#${id}_r)`} />
  </g>
);
