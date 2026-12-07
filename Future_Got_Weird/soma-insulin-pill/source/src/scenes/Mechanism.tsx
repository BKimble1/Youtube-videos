// S3b-S7 (MATCH2 -> 20.03 s), one organ-space camera on the device standing on the stomach floor:
//   S3b  the roll completes after the tortoise (match cut back), the device settles on its base;
//   S4   push into a section view: the spring (9.29 "spring"), the sugar plug (10.89 "sugar"), the needle;
//   S5   moisture comes up through the exit hole and the sugar dissolves (time-lapse; the spring shivers);
//   S6   the last of the sugar gives way and the spring fires (3 frames); the camera whips down with the needle into
//        the lining (mucosa into the top of the submucosa; never through the wall; no blood);
//   S7   extreme macro on the tip: it is insulin; it dissolves into the tissue, a few grains drift to a capillary.
import React from 'react';
import {OrganView} from './OrganView';
import {DEV_REST, rollAngle, rollPose} from './Journey';
import {ROLL_DONE, swallowCam} from './Swallow';
import {MATCH2} from './Tortoise';
import {c2oCam} from './OrganView';
import {SOMA, needleTipY} from '../art/soma';
import {SOMA_S, LAYERS} from '../art/stomach';
import {Cam, camKeys, clamp, hash, keyS, lerp, ring, ss, T} from '../lib';
import {K} from '../art/palette';
import {Chip} from './Chip';

export const TF = T('fires') - 0.05; // the instant the sugar gives way
export const mechFire = (t: number) => clamp((t - TF) / 0.1) ** 2;
const sugarLeft = (t: number) => keyS(t, [[12.55, 1], [13.9, 0.25], [14.4, 0.1], [TF - 0.04, 0.07], [TF, 0]]);

const camAt = (t: number): Cam => {
  const c0 = c2oCam(swallowCam(MATCH2, MATCH2));
  const c = camKeys(t, [
    [MATCH2, c0],
    [ROLL_DONE(MATCH2) + 0.06, {x: 0, y: -175, z: 1.15}],
    [8.95, {x: 0, y: -200, z: 1.95}],
    [9.35, {x: 0, y: -232, z: 2.35}],
    [10.4, {x: 0, y: -205, z: 2.4}],
    [11.0, {x: 0, y: -168, z: 3.0}],
    [11.75, {x: 0, y: -122, z: 3.2}],
    [12.7, {x: 0, y: -132, z: 3.45}],
    [TF, {x: 0, y: -150, z: 3.95}],
    [TF + 0.22, {x: 0, y: 34, z: 2.5}],
    [15.8, {x: 0, y: 44, z: 2.75}],
    [17.0, {x: 0, y: 40, z: 2.9}],
    [17.42, {x: 0, y: 44, z: 3.0}],
    [18.35, {x: 0, y: 52, z: 7.4}],
    [20.1, {x: 0, y: 55, z: 8.2}],
  ]);
  const jolt = ring(t, TF + 0.08, 8, 0.1) * 22;
  const sh = t < TF ? ss(t, 13.3, TF) * 1.6 : 0; // tension: a fine camera tremor
  return {...c, x: c.x + (sh * Math.sin(t * 61)) / c.z, y: c.y + (jolt + sh * Math.sin(t * 47 + 1)) / c.z};
};

/** screen position of an organ-space point under a (rotation-free) camera */
const scr = (cam: Cam, x: number, y: number) => ({x: 540 + (x - cam.x) * cam.z, y: (cam.cy ?? 960) + (y - cam.y) * cam.z});

const Pointer: React.FC<{from: {x: number; y: number}; to: {x: number; y: number}; a: number; text: string}> = ({from, to, a, text}) =>
  a > 0.001 ? (
    <g opacity={Math.min(1, a)}>
      <path d={`M ${from.x} ${from.y} L ${to.x} ${to.y}`} stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" />
      <circle cx={to.x} cy={to.y} r={9} fill="#FFFFFF" stroke={K.ink} strokeWidth={4} />
      <Chip x={from.x} y={from.y} text={text} a={a} />
    </g>
  ) : null;

const TimeLapse: React.FC<{t: number; a: number}> = ({t, a}) => {
  if (a <= 0.001) return null;
  const ang = (t - 11.7) * 900;
  return (
    <g transform="translate(540 1470)" opacity={a}>
      <rect x={-150} y={-40} width={300} height={80} rx={34} fill="#FFFFFF" stroke={K.ink} strokeWidth={6} />
      <circle cx={-102} cy={0} r={24} fill="#FFF6D8" stroke={K.ink} strokeWidth={5} />
      <path d={`M -102 0 L ${-102 + 17 * Math.sin((ang * Math.PI) / 180)} ${-17 * Math.cos((ang * Math.PI) / 180)}`} stroke={K.ink} strokeWidth={5} strokeLinecap="round" />
      <path d={`M -102 0 L ${-102 + 11 * Math.sin((ang * Math.PI) / 2160)} ${-11 * Math.cos((ang * Math.PI) / 2160)}`} stroke={K.coral} strokeWidth={5} strokeLinecap="round" />
      <text x={24} y={12} textAnchor="middle" fontFamily='"Nunito Variable", Nunito, sans-serif' fontWeight={900} fontSize={32} fill={K.ink} letterSpacing="0.05em">TIME-LAPSE</text>
    </g>
  );
};

/** insulin grains leaving the dissolving tip toward a submucosal capillary; a capillary with a slow cell flow */
const Absorb: React.FC<{t: number; tip: {x: number; top: number; bot: number}}> = ({t, tip}) => {
  const capY = (x: number) => tip.bot + 26 + 6 * Math.sin(x / 30);
  const cap = Array.from({length: 41}, (_, i) => {
    const x = -160 + i * 8;
    return `${x},${capY(x).toFixed(1)}`;
  }).join(' L ');
  const vis = ss(t, 17.4, 18.2);
  return (
    <g opacity={vis}>
      <path d={`M ${cap}`} stroke={K.ink} strokeWidth={9} fill="none" strokeLinecap="round" opacity={0.55} />
      <path d={`M ${cap}`} stroke={K.capillary} strokeWidth={7} fill="none" strokeLinecap="round" />
      <path d={`M ${cap}`} stroke="#F48A86" strokeWidth={2} fill="none" strokeLinecap="round" transform="translate(0 -1.3)" opacity={0.8} />
      {Array.from({length: 10}, (_, i) => {
        const x = -160 + (((i * 33 + t * 22) % 320) + 320) % 320;
        return <ellipse key={i} cx={x} cy={capY(x)} rx={2.6} ry={1.6} fill="#8E1A22" opacity={0.75} />;
      })}
      {Array.from({length: 24}, (_, i) => {
        const b = 19.3 + hash(i + 2) * 0.62;
        const life = 0.75 + hash(i + 11) * 0.35;
        const u = (t - b) / life;
        if (u <= 0 || u >= 1) return null;
        const v = hash(i + 5);
        const side = i % 2 ? 1 : -1;
        const y0 = lerp(tip.top + 4, tip.bot - 3, v);
        const half = 3.4 * SOMA_S * (1 - Math.max(0, (y0 - tip.top) / (tip.bot - tip.top) - 0.25) / 0.75);
        const x0 = tip.x + side * half * 0.8;
        const tx = tip.x + side * (14 + hash(i + 8) * 40), ty = capY(tx);
        const e = 1 - (1 - u) ** 2;
        const x = lerp(x0, tx, e) + Math.sin(u * 9 + i) * 2.5, y = lerp(y0, ty, e * e);
        const a = Math.min(1, u * 6) * (1 - ss(u, 0.75, 1));
        return (
          <g key={i} opacity={a}>
            <circle cx={x} cy={y} r={2.6} fill={K.insulinGlow} opacity={0.45} />
            <circle cx={x} cy={y} r={1.25} fill={K.insulin} />
          </g>
        );
      })}
    </g>
  );
};

export const MechanismShot: React.FC<{t: number}> = ({t}) => {
  const cam = camAt(t);
  const fire = mechFire(t);
  const done = ROLL_DONE(MATCH2);
  const impact = t > TF ? Math.exp(-(t - TF - 0.08) / 0.25) * ss(t, TF, TF + 0.08) : 0;
  const dent = 3 + 6 * impact + (t > TF ? 2 : 0);
  const pose = t < done + 0.5 ? rollPose(rollAngle(t, MATCH2, done)) : DEV_REST;
  const dev = {x: pose.x, y: pose.y + (dent - 3) * 0.6, rot: pose.rot};
  const shiver = t < TF ? ss(t, 13.3, TF) * 0.7 * Math.sin(t * 95) : 0;
  const hiSpring = ss(t, 9.15, 9.4) * (1 - ss(t, 10.3, 10.8)) + (t > TF ? 0.9 * Math.exp(-(t - TF) / 0.18) : 0);
  const hiSugar = ss(t, 10.75, 11.0) * (1 - ss(t, 12.2, 12.6));
  const insulin = ss(t, 18.95, 19.3);
  const tipLeft = 1 - 0.62 * ss(t, 19.35, 20.0);
  const tipTop = dev.y + (needleTipY(1) - SOMA.tipLen) * SOMA_S, tipBot = dev.y + needleTipY(1) * SOMA_S;
  // labels
  const pSpring = scr(cam, 0, dev.y + (SOMA.boreTop + 14) * SOMA_S);
  const pSugar = scr(cam, -6, dev.y + (SOMA.sugarTop + 6) * SOMA_S);
  const pNeedle = scr(cam, 0, dev.y + -22 * SOMA_S);
  const pTip = scr(cam, 0, (tipTop + tipBot) / 2);
  const pLining = scr(cam, 150, dev.y + LAYERS.mucosa * 0.45 + 8);
  const aSpring = ss(t, 9.3, 9.45) * (1 - ss(t, 10.7, 10.85));
  const aNeedle = ss(t, 9.95, 10.1) * (1 - ss(t, 10.7, 10.85));
  const aSugar = ss(t, 10.9, 11.05) * (1 - ss(t, 12.1, 12.3));
  const aLining = ss(t, 16.05, 16.2) * (1 - ss(t, 17.2, 17.35));
  const aIns = ss(t, 19.07, 19.22) * (1 - ss(t, 19.85, 20.0));
  const sp = t > TF - 0.02 && t < TF + 0.2 ? 1 - Math.abs(t - TF - 0.07) / 0.13 : 0;
  return (
    <OrganView id="m" cam={cam} dev={dev}
      devProps={{cut: ss(t, 8.3, 8.9), fire, sugar: sugarLeft(t), wet: ss(t, 11.7, 12.6), shiver, hiSpring, hiSugar, insulin, tipLeft}}
      patch={{dent, drag: 16 * fire, hiLining: ss(t, 16.0, 16.3) * (1 - ss(t, 16.9, 17.4))}}
      under={<Absorb t={t} tip={{x: dev.x, top: tipTop, bot: tipBot}} />}
      over={
        <g>
          {sp > 0 && [-20, -12, 12, 20].map((dx, i) => (
            <path key={i} d={`M ${dev.x + dx} ${dev.y - 30 * SOMA_S + i * 6} l 0 ${26 * SOMA_S}`} stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" opacity={0.8 * Math.max(0, sp)} />
          ))}
          {insulin > 0 && t < 20.1 && <ellipse cx={dev.x} cy={(tipTop + tipBot) / 2} rx={22} ry={34} fill={K.insulinGlow} opacity={0.25 * insulin * (1 - ss(t, 19.6, 20.0))} />}
        </g>
      }
      screen={
        <g>
          <Pointer from={{x: 740, y: pSpring.y - 90}} to={{x: pSpring.x + 40, y: pSpring.y}} a={aSpring} text="SPRING" />
          <Pointer from={{x: 250, y: pNeedle.y + 120}} to={{x: pNeedle.x - 12, y: pNeedle.y}} a={aNeedle} text="NEEDLE" />
          <Pointer from={{x: 250, y: pSugar.y - 120}} to={{x: pSugar.x - 30, y: pSugar.y}} a={aSugar} text="SUGAR" />
          <Pointer from={{x: 640, y: pLining.y + 260}} to={{x: pLining.x, y: pLining.y}} a={aLining} text="STOMACH LINING" />
          <Pointer from={{x: 690, y: pTip.y + 330}} to={{x: pTip.x + 60, y: pTip.y}} a={aIns} text="INSULIN" />
          <TimeLapse t={t} a={ss(t, 11.75, 11.95) * (1 - ss(t, 14.25, 14.45))} />
        </g>
      } />
  );
};
