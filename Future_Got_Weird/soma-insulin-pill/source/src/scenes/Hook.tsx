// S1 (0 - 3.86 s): the hook. Frame 0 is already the firing: the device stands on the stomach floor; its needle is
// leaving the base. It snaps into the lining (camera jolt, tissue dents, speed lines), a punch-in on "STAB", then one
// continuous pull-back out to the whole stomach on "your own stomach". The payoff ends on exactly HOOK_CAM0 with the
// device at hookDev(0) and fire 0, so the loop seam is invisible.
import React from 'react';
import {OrganView} from './OrganView';
import {Cam, camKeys, clamp, ring, ss, T} from '../lib';
import {K} from '../art/palette';
import {SOMA_S} from '../art/stomach';

export const hookFire = (t: number) => clamp((t + 0.07) / 0.17) ** 2;
export const HOOK_CAM0: Cam = {x: 0, y: -150, z: 1.5};
export const hookDent = (fire: number, t: number) => 6 + 4 * fire + (t > 0.1 ? ring(t, 0.1, 7, 0.12) * 3 : 0);
export const hookDev = (t: number) => {
  const fire = hookFire(t);
  return {x: 0, y: hookDent(fire, t) * 0.6 - ring(t, 0.1, 7, 0.1) * 4, rot: 0};
};

export const hookCam = (t: number): Cam => {
  const tStab = T('stab');
  const c = camKeys(t, [
    [0, HOOK_CAM0],
    [0.9, {x: 0, y: -130, z: 1.62}],
    [tStab - 0.1, {x: 0, y: -110, z: 1.7}],
    [tStab + 0.26, {x: 4, y: 40, z: 2.7}],
    [tStab + 0.55, {x: 4, y: 36, z: 2.78}],
    [T('stomach') - 0.15, {x: 600, y: -3000, z: 0.1}],
    [3.95, {x: 650, y: -3200, z: 0.092}],
  ]);
  const jolt = ring(t, 0.1, 9, 0.09) * 16;
  return {...c, y: c.y + jolt / c.z};
};

export const HookShot: React.FC<{t: number}> = ({t}) => {
  const fire = hookFire(t);
  const cam = hookCam(t);
  const dent = hookDent(fire, t);
  const drag = 14 * fire * (1 - 0.4 * ss(t, 0.2, 0.8));
  const sp = clamp(1 - Math.abs(t - 0.07) / 0.12); // speed lines while the needle travels
  const flash = clamp(1 - Math.abs(t - 0.12) / 0.1);
  return (
    <OrganView id="h" cam={cam} dev={hookDev(t)} devProps={{fire}} patch={{dent, drag}}
      over={sp > 0 ? (
        <g opacity={sp}>
          {[-26, -15, 15, 26].map((dx, i) => (
            <path key={i} d={`M ${dx} ${-40 - (i % 2) * 18} l 0 ${70 + (i % 2) * 24}`} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" opacity={0.85} />
          ))}
        </g>
      ) : null}
      under={flash > 0 ? <ellipse cx={0} cy={4} rx={60 * SOMA_S / 4.2} ry={16} fill="#FFF4DA" opacity={0.6 * flash} /> : null}
      screen={<rect width={1080} height={1920} fill={K.deep} opacity={0} />} />
  );
};
