// FATHOM · final assembly. Owned by the chief director. Acts are owned by their builders.
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile} from 'remotion';
import {BeatProvider, BeatSheet, Grain, ThemeProvider} from '@arsenal';
import beats from '../beats.json';
import {theme} from './theme';
import {ACT1, Act1} from './acts/Act1';
import {ACT2, Act2} from './acts/Act2';
import {ACT3, Act3} from './acts/Act3';
import {ACT4, Act4} from './acts/Act4';

export const sheet = beats as unknown as BeatSheet;

/** Wraps anything (the film or one act alone) with the film-wide providers. `offset` = absolute start frame. */
export const Providers: React.FC<{children: React.ReactNode}> = ({children}) => (
  <BeatProvider sheet={sheet}>
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: theme.palette.ink}}>{children}</AbsoluteFill>
    </ThemeProvider>
  </BeatProvider>
);

const acts = [
  {meta: ACT1, C: Act1},
  {meta: ACT2, C: Act2},
  {meta: ACT3, C: Act3},
  {meta: ACT4, C: Act4},
];

export const Film: React.FC = () => (
  <Providers>
    {acts.map(({meta, C}, i) => (
      <Sequence key={i} from={meta.from} durationInFrames={meta.duration} name={`ACT${i + 1}`}>
        <C />
      </Sequence>
    ))}
    <Grain amount={0.1} />
    {/* this bgm.wav peaks at -0.4 dBFS; -1.5 dB gives the encoder room (-14 LUFS, true peak about -1 dB) */}
    <Audio src={staticFile('bgm.wav')} volume={0.84} />
  </Providers>
);

/** One act alone, at its true position on the beat grid (so useBeat() is identical to the full film). */
export const Solo: React.FC<{index: number}> = ({index}) => {
  const {meta, C} = acts[index];
  return (
    <Providers>
      <Sequence from={meta.from} durationInFrames={meta.duration}>
        <C />
      </Sequence>
      <Grain amount={0.1} />
    </Providers>
  );
};
