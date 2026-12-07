// The space around the stomach: a deep warm backdrop with soft neighbouring organs at a slower parallax, so the
// pull-back reads as leaving a body cavity, not as a cut-out on black.
import React from 'react';
import {Cam} from '../lib';
import {K} from './palette';

export const Abdomen: React.FC<{cam: Cam}> = ({cam}) => {
  // background plane at half the organ's parallax
  const z = Math.pow(cam.z, 0.55) * 0.35;
  const tr = `translate(540 ${cam.cy ?? 960}) scale(${z}) translate(${-cam.x * 0.5} ${-cam.y * 0.5})`;
  return (
    <g>
      <defs>
        <radialGradient id="abd-bg" cx="0.5" cy="0.45" r="0.8">
          <stop offset="0" stopColor="#4A1219" />
          <stop offset="1" stopColor={K.deep} />
        </radialGradient>
        <filter id="abd-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="40" /></filter>
      </defs>
      <rect width={1080} height={1920} fill="url(#abd-bg)" />
      <g transform={tr} opacity={0.55}>
        {/* liver (upper left), intestine loops (below), spleen (right) as soft masses */}
        <path d="M -5200 -6200 C -2400 -7400 600 -6800 400 -5600 C 200 -4600 -2600 -3600 -5400 -3400 Z" fill="#6E1E22" filter="url(#abd-blur)" />
        {Array.from({length: 14}, (_, i) => (
          <ellipse key={i} cx={-3600 + (i % 7) * 1250} cy={400 + Math.floor(i / 7) * 1300} rx={760} ry={560} fill={i % 2 ? '#5E1A20' : '#6A2026'} filter="url(#abd-blur)" />
        ))}
        <ellipse cx={4600} cy={-4200} rx={1100} ry={1800} fill="#5A161C" filter="url(#abd-blur)" />
      </g>
    </g>
  );
};
