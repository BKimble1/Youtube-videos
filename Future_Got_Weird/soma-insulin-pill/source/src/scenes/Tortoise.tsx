// S3 match cut (J.match1 -> MATCH2): a leopard tortoise on its back on savanna sand, drawn in the same coordinates as
// the device in the stomach (organ space: ground at y = 0, the shell is the device's own outline at SOMA_S) and seen
// through the same camera, so the cut in and the cut out line up shape for shape and angle for angle. It rocks, flails,
// plants its neck, and rolls through MATCH_ROT just as we cut back to the device completing the same roll.
import React from 'react';
import {Tortoise} from '../art/tortoise';
import {restOnFloor} from '../art/soma';
import {SOMA_S} from '../art/stomach';
import {J, MATCH_ROT} from './Journey';
import {swallowCam} from './Swallow';
import {c2oCam} from './OrganView';
import {camT, clamp, hash, keyS, ss} from '../lib';
import {K} from '../art/palette';
import {Chip} from './Chip';

export const MATCH2 = 7.86;

export const tortRot = (t: number) => {
  if (t < 7.55) return keyS(t, [[J.match1, MATCH_ROT], [J.match1 + 0.2, 74], [7.34, 42], [7.55, 63]]);
  const u = clamp((t - 7.55) / (MATCH2 - 7.55));
  return 63 - (63 - MATCH_ROT) * u * u;
};

export const TortoiseShot: React.FC<{t: number}> = ({t}) => {
  const c0 = c2oCam(swallowCam(J.match1, MATCH2));
  const cam = {...c0, x: c0.x + (t - J.match1) * 6, z: c0.z * (1 + 0.02 * (t - J.match1))};
  const rot = tortRot(t);
  const p = restOnFloor(rot, 0, 0, SOMA_S);
  const neck = ss(t, 7.3, 7.75);
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <defs>
        <linearGradient id="tt-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#9CC9DA" />
          <stop offset="0.55" stopColor="#E9E4C8" />
          <stop offset="1" stopColor="#F3D9A4" />
        </linearGradient>
        <linearGradient id="tt-sand" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#D9BE8A" />
          <stop offset="0.4" stopColor={K.sand} />
          <stop offset="1" stopColor="#F0DDB6" />
        </linearGradient>
        <filter id="tt-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14" /></filter>
        <filter id="tt-sblur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
      </defs>
      <rect width={1080} height={1920} fill="url(#tt-sky)" />
      <g transform={camT(cam)}>
        {/* far savanna: hills, an acacia, soft (out of focus) */}
        <g filter="url(#tt-blur)">
          <path d="M -2000 -620 C -1200 -760 -600 -700 0 -640 C 600 -580 1200 -720 2000 -650 L 2000 0 L -2000 0 Z" fill="#C9B98A" />
          <path d="M 520 -640 L 530 -900 M 420 -900 C 470 -960 600 -960 660 -900 Z" stroke="#6E6A45" strokeWidth={22} fill="#7D7A4E" />
          <path d="M -1200 -560 C -700 -620 -200 -580 400 -520 L 2000 -500 L 2000 0 L -2000 0 Z" fill="#D8C493" />
        </g>
        {/* ground */}
        <rect x={-3000} y={-2} width={6000} height={3000} fill="url(#tt-sand)" />
        <path d="M -3000 0 L 3000 0" stroke="#BFA16E" strokeWidth={6} opacity={0.6} />
        {Array.from({length: 46}, (_, i) => {
          const x = -1400 + hash(i) * 2800, y = 20 + hash(i + 9) * 900;
          return <ellipse key={i} cx={x} cy={y} rx={6 + hash(i + 3) * 14} ry={3 + hash(i + 5) * 6} fill={i % 3 ? K.sandDark : '#B49565'} opacity={0.6} />;
        })}
        {[-520, -380, 420, 610].map((x, i) => (
          <g key={i} transform={`translate(${x} 2)`}>
            {Array.from({length: 6}, (_, j) => <path key={j} d={`M 0 0 q ${(j - 2.5) * 10} -50 ${(j - 2.5) * 22 + 8 * Math.sin(t * 3 + j + i)} ${-80 - (j % 2) * 30}`} stroke="#8E8A4E" strokeWidth={6} fill="none" strokeLinecap="round" />)}
          </g>
        ))}
        {/* contact shadow */}
        <ellipse cx={p.x + 0} cy={4} rx={170} ry={20} fill="#6B5230" opacity={0.35} filter="url(#tt-sblur)" />
        <Tortoise id="tt" x={p.x} y={p.y} s={SOMA_S} rot={rot} t={t} legFlail={1 - 0.6 * neck} neck={neck} />
        {/* kicked-up sand at the rock */}
        {[7.34, 7.55].map((t0, k) => {
          const a = clamp(1 - (t - t0) / 0.35) * (t > t0 ? 1 : 0);
          return a > 0 ? Array.from({length: 7}, (_, i) => (
            <circle key={`${k}-${i}`} cx={p.x - 120 + i * 40 + (t - t0) * 140 * (i - 3)} cy={-((t - t0) * 260) * (1 - (t - t0) * 2) - 6 - i % 3 * 6} r={5 + (i % 3) * 2} fill={K.sandDark} opacity={a * 0.8} />
          )) : null;
        })}
      </g>
      <Chip x={540} y={1430} text="LEOPARD TORTOISE" a={ss(t, J.match1 + 0.08, J.match1 + 0.2)} />
    </svg>
  );
};
