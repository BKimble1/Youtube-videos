import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FilmFrame} from './Film';
export const DevFrame: React.FC = () => {
  const t = useCurrentFrame() / 30;
  return <AbsoluteFill style={{background: '#000'}}><FilmFrame t={t} /></AbsoluteFill>;
};
