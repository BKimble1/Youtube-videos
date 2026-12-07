// Thumbnail (1080x1920): the device firing its needle into the stomach lining, the guesser's horrified face in the
// corner, and the title hook in the caption treatment.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {OrganView} from './scenes/OrganView';
import {Head, EXPR_NEUTRAL} from './dc/Head';

const Line: React.FC<{text: string; y: number; size: number; color: string}> = ({text, y, size, color}) => (
  <div style={{position: 'absolute', left: 40, right: 40, top: y, textAlign: 'center', fontFamily: '"Nunito Variable", Nunito, sans-serif', fontWeight: 900, fontSize: size, lineHeight: 1,
    color, WebkitTextStroke: `${Math.round(size / 6)}px rgba(6,9,14,0.96)`, paintOrder: 'stroke fill', textShadow: '0 10px 30px rgba(0,0,0,0.6)'} as React.CSSProperties}>{text}</div>
);

export const Thumb: React.FC = () => (
  <AbsoluteFill style={{background: '#000'}}>
    <OrganView id="th" cam={{x: 0, y: -120, z: 2.05, cy: 1150}} dev={{x: 0, y: 7, rot: 0}} devProps={{fire: 1, cut: 0}} patch={{dent: 10, drag: 14}}
      over={<g>{[-30, -18, 18, 30].map((dx, i) => <path key={i} d={`M ${dx} ${-30 - (i % 2) * 14} l 0 70`} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />)}</g>} />
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <Head id="th-h" c={{x: 860, y: 1640}} R={190} roll={-8} turn={-0.2}
        expr={{...EXPR_NEUTRAL, open: 0.75, wide: 0.85, smile: -0.5, browIn: 1, pupil: 0.6, gx: -0.7, gy: -0.6, sweat: 1, teeth: 0.3}} />
    </svg>
    <Line text="THIS PILL" y={170} size={150} color="#FFFFFF" />
    <Line text="STABS YOU" y={330} size={170} color="#FFD84A" />
    <Line text="from the inside" y={520} size={92} color="#FFFFFF" />
  </AbsoluteFill>
);
