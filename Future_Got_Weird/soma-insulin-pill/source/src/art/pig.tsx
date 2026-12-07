// An illustrated pig in side view (facing screen left), Weird Crew finish: soft gradient body, one ink contour,
// key light from the upper left. Local frame: origin at the ground under the body centre, 1 unit = 1 px at s = 1
// (about 560 wide). `xray` (0..1) opens a round window on the belly onto the stomach with a device inside.
import React from 'react';
import {K} from './palette';
import {lit, shade} from '../dc/color';
import {Organ} from './stomach';
import {Soma} from './soma';

export const PIG_BELLY = {x: 20, y: -250, r: 118};

export const Pig: React.FC<{id: string; x: number; y: number; s: number; t: number; xray: number; happy: number; ear: number; hop: number}> = ({id, x, y, s, t, xray, happy, ear, hop}) => {
  const body = 'M -250 -300 C -250 -420 -120 -470 40 -462 C 200 -455 300 -400 312 -300 C 322 -200 280 -130 190 -118 L -140 -118 C -230 -130 -255 -200 -250 -300 Z';
  const head = 'M -230 -380 C -300 -400 -362 -360 -372 -300 C -380 -250 -350 -200 -290 -190 C -250 -186 -215 -210 -205 -250 Z';
  const breathe = 1 + 0.012 * Math.sin(t * 5);
  const legs: [number, number][] = [[-170, 0], [-95, 1], [150, 2], [225, 3]];
  const g = `${id}-g`;
  const xr = PIG_BELLY;
  return (
    <g transform={`translate(${x} ${y - hop * 30}) scale(${s})`}>
      <defs>
        <radialGradient id={g} gradientUnits="userSpaceOnUse" cx={-80} cy={-430} r={520}>
          <stop offset="0" stopColor={K.pigLight} />
          <stop offset="0.55" stopColor={K.pig} />
          <stop offset="1" stopColor={K.pigDark} />
        </radialGradient>
        <clipPath id={`${id}-xc`}><circle cx={xr.x} cy={xr.y} r={xr.r * xray} /></clipPath>
      </defs>
      <ellipse cx={20} cy={hop * 30 + 4} rx={300 - hop * 40} ry={26} fill="#000" opacity={0.18} />
      {/* far legs */}
      {legs.filter((_, i) => i % 2 === 1).map(([lx, i]) => (
        <path key={i} d={`M ${lx - 26} -150 L ${lx - 22} -8 L ${lx + 22} -8 L ${lx + 26} -150 Z`} fill={shade(K.pig, 0.2)} stroke={K.ink} strokeWidth={8} strokeLinejoin="round" />
      ))}
      {/* tail */}
      <path d={`M 305 -330 c 40 -10 50 -50 20 -55 c -25 -4 -25 30 0 34 c 30 4 ${40 + 10 * Math.sin(t * 9)} -20 45 -40`} stroke={K.ink} strokeWidth={14} fill="none" strokeLinecap="round" />
      <path d={`M 305 -330 c 40 -10 50 -50 20 -55 c -25 -4 -25 30 0 34 c 30 4 ${40 + 10 * Math.sin(t * 9)} -20 45 -40`} stroke={K.pig} strokeWidth={7} fill="none" strokeLinecap="round" />
      <g transform={`translate(30 -290) scale(${breathe}) translate(-30 290)`}>
        <path d={body} fill={`url(#${g})`} stroke={K.ink} strokeWidth={10} strokeLinejoin="round" />
        <ellipse cx={-60} cy={-410} rx={110} ry={26} fill="#FFFFFF" opacity={0.35} transform="rotate(-6 -60 -410)" />
        {/* the x-ray window on the belly */}
        {xray > 0.01 && (
          <g>
            <g clipPath={`url(#${id}-xc)`}>
              <rect x={xr.x - xr.r} y={xr.y - xr.r} width={xr.r * 2} height={xr.r * 2} fill="#24323D" />
              {Array.from({length: 6}, (_, i) => <path key={i} d={`M ${xr.x - xr.r} ${xr.y - xr.r + i * 44} l ${xr.r * 2} 0`} stroke="#3A5160" strokeWidth={2} />)}
              <g transform={`translate(${xr.x + 6} ${xr.y + 52}) scale(0.024)`} opacity={0.95}>
                <Organ id={`${id}-org`} />
                <circle cx={0} cy={-220} r={900} fill="none" stroke="#FFFFFF" strokeWidth={110} opacity={0.5 + 0.4 * Math.sin(t * 8)} />
                <Soma id={`${id}-dev`} x={0} y={0} s={4.2} shadow={0} />
              </g>
            </g>
            <circle cx={xr.x} cy={xr.y} r={xr.r * xray} fill="none" stroke={K.ink} strokeWidth={10} />
            <circle cx={xr.x} cy={xr.y} r={xr.r * xray - 6} fill="none" stroke="#9FD3FF" strokeWidth={4} opacity={0.8} />
          </g>
        )}
      </g>
      {/* near legs */}
      {legs.filter((_, i) => i % 2 === 0).map(([lx, i]) => (
        <g key={i}>
          <path d={`M ${lx - 30} -160 L ${lx - 26} -6 L ${lx + 26} -6 L ${lx + 30} -160 Z`} fill={`url(#${g})`} stroke={K.ink} strokeWidth={9} strokeLinejoin="round" />
          <path d={`M ${lx - 26} -24 L ${lx + 26} -24 L ${lx + 26} -2 L ${lx - 26} -2 Z`} fill="#6B4A44" stroke={K.ink} strokeWidth={7} strokeLinejoin="round" />
        </g>
      ))}
      {/* head */}
      <g transform={`rotate(${-4 * happy} -220 -300)`}>
        <path d={head} fill={`url(#${g})`} stroke={K.ink} strokeWidth={10} strokeLinejoin="round" />
        {/* far ear */}
        <path d={`M -250 -385 C -240 -450 -200 -470 -180 -470 C -190 -430 -200 -400 -215 -380 Z`} fill={shade(K.pig, 0.18)} stroke={K.ink} strokeWidth={8} strokeLinejoin="round" />
        {/* snout */}
        <ellipse cx={-372} cy={-282} rx={30} ry={44} fill={K.pigDark} stroke={K.ink} strokeWidth={9} />
        <ellipse cx={-376} cy={-298} rx={7} ry={11} fill={K.ink} />
        <ellipse cx={-376} cy={-264} rx={7} ry={11} fill={K.ink} />
        {/* eye: open dot or happy arc */}
        {happy < 0.5 ? (
          <g><circle cx={-292} cy={-330} r={13} fill={K.ink} /><circle cx={-296} cy={-335} r={4.5} fill="#FFFFFF" /></g>
        ) : (
          <path d="M -306 -326 Q -292 -344 -278 -326" stroke={K.ink} strokeWidth={8} fill="none" strokeLinecap="round" />
        )}
        <ellipse cx={-305} cy={-280} rx={22} ry={12} fill="#F28A86" opacity={0.6} />
        <path d={`M -345 -222 Q ${-320} ${-208 - 10 * happy} -295 -222`} stroke={K.ink} strokeWidth={7} fill="none" strokeLinecap="round" />
        {/* near ear */}
        <g transform={`rotate(${-12 * ear} -230 -390)`}>
          <path d="M -265 -380 C -275 -450 -240 -490 -215 -495 C -205 -455 -205 -415 -225 -375 Z" fill={`url(#${g})`} stroke={K.ink} strokeWidth={9} strokeLinejoin="round" />
          <path d="M -250 -395 C -252 -440 -236 -465 -222 -470" stroke={lit(K.pigDark, 0.1)} strokeWidth={10} fill="none" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
};
