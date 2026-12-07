// S8 (20.03 -> 22.92): "Scientists have already tested it successfully in pigs." A lab pen, an illustrated pig with
// an x-ray window on its belly showing the device in its stomach, the study chip ("MIT-led research · Science, 2019"
// and "Experimental animal study"), and a monitor reading insulin in the blood. Nothing here says or implies human use.
import React from 'react';
import {Pig} from '../art/pig';
import {Chip} from './Chip';
import {K} from '../art/palette';
import {clamp, ring, ss, T} from '../lib';

export const PigsShot: React.FC<{t: number}> = ({t}) => {
  const t0 = 20.03;
  const z = 1 + 0.06 * ss(t, t0, 22.9);
  const xray = ss(t, t0 + 0.35, t0 + 0.75);
  const tp = T('pigs');
  const happy = ss(t, tp - 0.05, tp + 0.05);
  const hop = Math.max(0, ring(t, tp, 2.2, 0.35)) * 0.9;
  const ear = ring(t, tp, 4, 0.25) + 0.3 * Math.sin(t * 3);
  const trace = ss(t, t0 + 0.6, 22.6);
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <defs>
        <linearGradient id="pg-wall" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#E9F2F3" />
          <stop offset="1" stopColor={K.labWall} />
        </linearGradient>
        <linearGradient id="pg-floor" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#A9BFC6" />
          <stop offset="1" stopColor="#C9D8DC" />
        </linearGradient>
      </defs>
      <g transform={`translate(540 1000) scale(${z}) translate(-540 -1000)`}>
        <rect width={1080} height={1920} fill="url(#pg-wall)" />
        {Array.from({length: 7}, (_, i) => <path key={i} d={`M 0 ${200 + i * 140} L 1080 ${200 + i * 140}`} stroke={K.labWall2} strokeWidth={4} />)}
        {Array.from({length: 6}, (_, i) => <path key={i} d={`M ${i * 200 + (i % 2) * 0} 200 L ${i * 200} 1180`} stroke={K.labWall2} strokeWidth={3} opacity={0.6} />)}
        {/* monitor on the wall */}
        <g transform="translate(700 650)">
          <rect x={-10} y={-10} width={320} height={230} rx={22} fill={K.ink} />
          <rect x={6} y={6} width={288} height={170} rx={12} fill="#14313A" />
          {Array.from({length: 5}, (_, i) => <path key={i} d={`M 16 ${30 + i * 34} L 284 ${30 + i * 34}`} stroke="#22505C" strokeWidth={2} />)}
          {(() => {
            const n = 40, pts: string[] = [];
            for (let i = 0; i <= n * trace; i++) {
              const u = i / n;
              const y = 156 - 110 * (1 - Math.exp(-u * 3.2)) * (0.85 + 0.15 * Math.sin(u * 6));
              pts.push(`${20 + u * 262},${y.toFixed(1)}`);
            }
            return pts.length > 1 ? <path d={`M ${pts.join(' L ')}`} stroke="#7CF0D0" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null;
          })()}
          <text x={150} y={205} textAnchor="middle" fontFamily='"Nunito Variable", Nunito, sans-serif' fontWeight={900} fontSize={22} fill="#FFFFFF" letterSpacing="0.06em">INSULIN IN BLOOD</text>
        </g>
        {/* clipboard and lamp */}
        <g transform="translate(120 660)">
          <rect x={0} y={0} width={170} height={220} rx={14} fill="#C79A5E" stroke={K.ink} strokeWidth={7} />
          <rect x={18} y={30} width={134} height={172} rx={6} fill="#FFFFFF" />
          <rect x={55} y={-12} width={60} height={30} rx={8} fill="#9FB0BC" stroke={K.ink} strokeWidth={6} />
          {Array.from({length: 6}, (_, i) => <path key={i} d={`M 34 ${60 + i * 24} L ${130 - (i % 3) * 18} ${60 + i * 24}`} stroke="#9AA8B3" strokeWidth={6} strokeLinecap="round" />)}
          <path d="M 34 60 l 10 10 l 18 -20" stroke={K.teal} strokeWidth={7} fill="none" strokeLinecap="round" />
        </g>
        {/* floor and pen */}
        <rect x={-200} y={1180} width={1480} height={900} fill="url(#pg-floor)" />
        <path d="M -200 1180 L 1280 1180" stroke="#8BA3AB" strokeWidth={8} />
        {Array.from({length: 22}, (_, i) => <path key={i} d={`M ${-40 + i * 55} ${1470 + (i % 3) * 14} l ${30 + (i % 4) * 8} -${10 + (i % 3) * 6}`} stroke="#E3C46E" strokeWidth={6} strokeLinecap="round" />)}
        <Pig id="pg" x={560} y={1500} s={1.15} t={t} xray={xray} happy={happy} ear={ear} hop={hop} />
        {Array.from({length: 9}, (_, i) => <path key={i} d={`M ${-30 + i * 140} 1700 l 60 -26`} stroke="#E3C46E" strokeWidth={7} strokeLinecap="round" />)}
        {/* pen rail */}
        <rect x={-200} y={1060} width={1480} height={22} rx={10} fill="#B8C7CC" stroke={K.ink} strokeWidth={6} opacity={0.0} />
      </g>
      {/* hearts on "pigs" */}
      {t > tp && Array.from({length: 3}, (_, i) => {
        const u = clamp((t - tp - i * 0.08) / 0.7);
        return u > 0 && u < 1 ? <text key={i} x={200 + i * 40} y={1000 - u * 160 - i * 20} fontSize={54} opacity={1 - u} fontFamily="sans-serif" fill={K.coral}>♥</text> : null;
      })}
      <Chip x={540} y={505} text="MIT-LED RESEARCH · SCIENCE, 2019" sub="Experimental animal study · not an approved treatment" a={ss(t, t0 + 0.15, t0 + 0.35)} scale={0.86} />
    </svg>
  );
};
