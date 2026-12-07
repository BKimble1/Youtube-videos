// Organ-space view: the stomach (art/stomach.tsx), the local wall patch, the device and any extras, under an organ
// camera. Used by the hook, the mechanism close-ups and the end of the payoff, so the loop seam is the same drawing.
// The abdomen backdrop fades in only once the camera is far enough out to see past the stomach wall; at close range
// the surround is flat K.deep, the same as the anatomy window's backdrop in the character-space shots.
import React from 'react';
import {Soma} from '../art/soma';
import {Organ, SOMA_S, WallPatch} from '../art/stomach';
import {Abdomen} from '../art/abdomen';
import {ORGAN_AT, ORGAN_K} from '../art/body';
import {Cam, camT, ss} from '../lib';
import {K} from '../art/palette';

export type OrganViewProps = {
  id: string;
  cam: Cam;
  dev?: {x: number; y: number; rot: number} | null;
  devProps?: Partial<React.ComponentProps<typeof Soma>>;
  patch?: {dent: number; drag: number; hiLining?: number};
  under?: React.ReactNode;
  over?: React.ReactNode;
  screen?: React.ReactNode;
};

export const abdomenMix = (z: number) => 1 - ss(z, 0.14, 0.55);

export const OrganView: React.FC<OrganViewProps> = ({id, cam, dev, devProps, patch, under, over, screen}) => {
  const a = abdomenMix(cam.z);
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{position: 'absolute', inset: 0}}>
      <rect width={1080} height={1920} fill={K.deep} />
      {a > 0.002 && <g opacity={a}><Abdomen cam={cam} /></g>}
      <g transform={camT(cam)}>
        <Organ id={`${id}-org`} />
        {patch && <WallPatch id={`${id}-wp`} dent={patch.dent} drag={patch.drag} hiLining={patch.hiLining ?? 0} />}
        {under}
        {dev && <Soma id={`${id}-dev`} x={dev.x} y={dev.y} s={SOMA_S} rot={dev.rot} {...devProps} />}
        {over}
      </g>
      {screen}
    </svg>
  );
};

/** character-space camera -> the equivalent organ-space camera */
export const c2oCam = (c: Cam): Cam => ({...c, x: (c.x - ORGAN_AT.x) / ORGAN_K, y: (c.y - ORGAN_AT.y) / ORGAN_K, z: c.z * ORGAN_K});
/** organ-space camera -> character space */
export const o2cCam = (c: Cam): Cam => ({...c, x: ORGAN_AT.x + c.x * ORGAN_K, y: ORGAN_AT.y + c.y * ORGAN_K, z: c.z / ORGAN_K});
