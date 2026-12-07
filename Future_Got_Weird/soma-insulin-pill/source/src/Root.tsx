import React from 'react';
import {Composition} from 'remotion';
import './fonts';
import {FRAMES} from './lib';
import {Film} from './Film';
import {DevFrame} from './dev_test';
import {Thumb} from './Thumb';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="SomaV1" component={Film} durationInFrames={FRAMES} fps={30} width={1080} height={1920} defaultProps={{audio: false as string | false, captions: true}} />
    <Composition id="Dev" component={DevFrame} durationInFrames={FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Thumb" component={Thumb} durationInFrames={1} fps={30} width={1080} height={1920} />
  </>
);
