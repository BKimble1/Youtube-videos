// The whole Short: shots by time (seconds), captions on top, the mixed audio.
import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {FPS} from './lib';
import {HookShot} from './scenes/Hook';
import {SwallowShot} from './scenes/Swallow';
import {J} from './scenes/Journey';
import {MATCH2, TortoiseShot} from './scenes/Tortoise';
import {MechanismShot} from './scenes/Mechanism';
import {Captions} from './Captions';
import {PigsShot} from './scenes/Pigs';
import {PayoffShot} from './scenes/Payoff';

export const SCENES = {swallow: J.cutIn, tortoise: J.match1, back: MATCH2, pigs: 20.03, payoff: 22.92};

export const FilmFrame: React.FC<{t: number}> = ({t}) => {
  if (t < SCENES.swallow) return <HookShot t={t} />;
  if (t < SCENES.tortoise) return <SwallowShot t={t} match2={MATCH2} />;
  if (t < SCENES.back) return <TortoiseShot t={t} />;
  if (t < SCENES.pigs) return <MechanismShot t={t} />;
  if (t < SCENES.payoff) return <PigsShot t={t} />;
  return <PayoffShot t={t} />;
};

export const Film: React.FC<{captions: boolean; audio: string | false}> = ({captions, audio}) => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <FilmFrame t={t} />
      {captions && <Captions t={t} />}
      {audio && <Audio src={staticFile(`audio/${audio}.wav`)} />}
    </AbsoluteFill>
  );
};
