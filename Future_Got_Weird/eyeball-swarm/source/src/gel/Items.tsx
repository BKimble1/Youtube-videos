import React, {useId} from 'react';
import {Item} from '../core/render';

/** draws painter-sorted items (far -> near); gradient ids are unique per call through the prefix */
export const Items: React.FC<{items: Item[]; id: string; sorted?: boolean}> = ({items, id: pre, sorted}) => {
  // unique per instance, so several frames on one contact sheet never share a gradient
  const id = pre + useId().replace(/[^a-zA-Z0-9]/g, '');
  const list = sorted ? items : [...items].sort((a, b) => b.z - a.z);
  return (
    <>
      {list.map((it, i) => {
        if (it.grad || it.rgrad) {
          const gid = `${id}_${i}`;
          return (
            <g key={i}>
              <defs>
                {it.grad ? (
                  <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={it.grad.x1.toFixed(1)} y1={it.grad.y1.toFixed(1)} x2={it.grad.x2.toFixed(1)} y2={it.grad.y2.toFixed(1)}>
                    {it.grad.stops.map(([o, c], k) => <stop key={k} offset={o.toFixed(4)} stopColor={c} />)}
                  </linearGradient>
                ) : (
                  <radialGradient id={gid} gradientUnits="userSpaceOnUse" cx={it.rgrad!.cx.toFixed(1)} cy={it.rgrad!.cy.toFixed(1)} r={it.rgrad!.r.toFixed(1)}>
                    {it.rgrad!.stops.map(([o, c], k) => <stop key={k} offset={o.toFixed(4)} stopColor={c} />)}
                  </radialGradient>
                )}
              </defs>
              <path d={it.d} fill={`url(#${gid})`} stroke={it.stroke ?? (it.grad ? `url(#${gid})` : undefined)} strokeWidth={it.sw ?? 0.9} strokeLinejoin="round" opacity={it.op} />
            </g>
          );
        }
        return (
          <path key={i} d={it.d} fill={it.fill ?? 'none'} opacity={it.op} stroke={it.stroke} strokeWidth={it.stroke ? it.sw ?? 1 : undefined}
            strokeLinejoin={it.round || it.stroke ? 'round' : undefined} strokeLinecap={it.cap ?? (it.round ? 'round' : undefined)} />
        );
      })}
    </>
  );
};
