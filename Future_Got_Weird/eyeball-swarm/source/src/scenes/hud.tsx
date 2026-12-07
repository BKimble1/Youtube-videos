// The rotating-field indicator: a small dial in the corner whose arrow turns with the external field. Identical in
// shots 2 and 4 (same place, same speed); in the journey it adds the elapsed time.
import React from 'react';
import {C} from '../art/palette';
import {clamp, ss} from '../lib';
import {CUT2, CUT3, CUT4, fieldAngle, fieldOn, T_COMPRESS, T_LAND} from '../shots';

export const DIAL = {x: 948, y: 470, r: 52};
export const HUD_OUT = 25.5;
export const FieldDial: React.FC<{t: number}> = ({t}) => {
  const inShot = (t >= CUT2 && t < CUT3) || (t >= CUT4 && t < HUD_OUT + 0.4);
  if (!inShot) return null;
  const op = t >= CUT4 ? 1 - ss(t, HUD_OUT, HUD_OUT + 0.35) : 1;
  const on = fieldOn(t);
  const a = fieldAngle(t);
  const {x, y, r} = DIAL;
  const ax = x + Math.sin(a) * r * 0.72, ay = y - Math.cos(a) * r * 0.72;
  const bx = x - Math.sin(a) * r * 0.28, by = y + Math.cos(a) * r * 0.28;
  const col = on ? C.hud : C.hudDim;
  const label = t < CUT3 ? 'BARE' : 'COATED';
  // elapsed time through the journey (0 -> 30 min)
  const el = clamp((t - T_COMPRESS) / (T_LAND - T_COMPRESS));
  const showTime = t >= T_COMPRESS - 0.1;
  const mins = Math.round(30 * ss(el, 0, 1));
  const head = (ang: number) => {
    const hx = x + Math.sin(ang) * r * 0.8, hy = y - Math.cos(ang) * r * 0.8;
    const px = Math.cos(ang), py = Math.sin(ang);
    return `M${hx},${hy}L${hx - Math.sin(ang) * 15 + px * 8},${hy + Math.cos(ang) * 15 + py * 8}L${hx - Math.sin(ang) * 15 - px * 8},${hy + Math.cos(ang) * 15 - py * 8}Z`;
  };
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0, opacity: op}}>
      <circle cx={x} cy={y} r={r + 10} fill="rgba(4,10,20,0.62)" />
      <circle cx={x} cy={y} r={r} fill="none" stroke={col} strokeOpacity={0.55} strokeWidth={2.5} />
      {Array.from({length: 12}, (_, i) => {
        const g = (i / 12) * 2 * Math.PI;
        return <line key={i} x1={x + Math.sin(g) * (r - 8)} y1={y - Math.cos(g) * (r - 8)} x2={x + Math.sin(g) * (r - 2)} y2={y - Math.cos(g) * (r - 2)} stroke={col} strokeOpacity={0.5} strokeWidth={2} />;
      })}
      <line x1={bx} y1={by} x2={ax} y2={ay} stroke={col} strokeWidth={5} strokeLinecap="round" />
      <path d={head(a)} fill={col} />
      <circle cx={x} cy={y} r={5} fill={col} />
      <text x={x} y={y + r + 36} textAnchor="middle" fontFamily='"Fredoka Variable", sans-serif' fontWeight={600} fontSize={25} letterSpacing="0.08em" fill={C.hud} opacity={0.85}>
        {showTime ? `+${mins} MIN` : label}
      </text>
    </svg>
  );
};
