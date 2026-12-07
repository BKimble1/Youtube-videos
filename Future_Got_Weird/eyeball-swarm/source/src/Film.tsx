import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {FPS} from './lib';
import {CUT2, CUT3, CUT4} from './shots';
import {CompareShot} from './scenes/compare';
import {OpeningShot} from './scenes/opening';
import {ClosePass} from './scenes/closePass';
import {PitcherShot} from './scenes/pitcher';
import {FieldDial} from './scenes/hud';
import {Captions} from './Captions';

const Scene: React.FC<{t: number}> = ({t}) => {
  if (t < CUT2) return <OpeningShot t={t} />;
  if (t < CUT3) return <CompareShot t={t} />;
  if (t < CUT4) return <PitcherShot t={t} />;
  return <CompareShot t={t} />;
};
export const FilmFrame: React.FC<{t: number}> = ({t}) => (
  <>
    <Scene t={t} />
    <ClosePass t={t} />
    <FieldDial t={t} />
  </>
);

export const Film: React.FC<{captions: boolean; audio: string | false}> = ({audio, captions}) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <FilmFrame t={t} />
      {captions && <Captions t={t} />}
      {audio && <Audio src={staticFile(`audio/${audio}.wav`)} />}
    </AbsoluteFill>
  );
};

/** a contact sheet of frames (for review) */
export const Sheet: React.FC<{fs: number[]; cols: number; captions?: boolean}> = ({fs, cols, captions = true}) => {
  const s = 1 / cols;
  return (
    <AbsoluteFill style={{background: '#111'}}>
      {fs.map((f, i) => (
        <div key={i} style={{position: 'absolute', left: (i % cols) * 1080 * s, top: Math.floor(i / cols) * 1920 * s, width: 1080, height: 1920, transform: `scale(${s})`, transformOrigin: '0 0', overflow: 'hidden'}}>
          <FilmFrame t={f / FPS} />
          {captions && <Captions t={f / FPS} />}
          <div style={{position: 'absolute', left: 0, top: 0, background: '#000', color: '#ff0', font: '60px monospace', padding: 10}}>{f} {(f / FPS).toFixed(2)}s</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
