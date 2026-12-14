// FATHOM · ACT 4 "DOSSIER" (f840-990). Owned by act-builder #3.
//   4A  the name fills the sheet on the impact, locks into its cell one beat later while the survey dossier prints round it,
//       goes negative for two beats (stencil, then blueprint), comes back positive on the bar with 测深者 inked in,
//       is stamped one beat later and settled by the sixth beat. After that only the instruments move; on the last bar the
//       lamp asks once more and its ring runs under the whole sheet.
// The card itself is ./act4/Dossier. Every event frame is read from the beat sheet; nothing is typed by eye.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Grain, useBeat} from '@arsenal';
import {Dossier} from './act4/Dossier';

export const ACT4 = {from: 840, duration: 150};

export const Act4: React.FC = () => {
  const beat = useBeat();
  const b0 = Math.max(0, beat.sheet.beats.findIndex((b) => b.f >= ACT4.from));
  const bt = (n: number) => beat.beatFrame(b0 + n) - ACT4.from;
  const beats = Array.from({length: 10}, (_, i) => bt(i)).filter((x) => x < ACT4.duration);
  return (
    <AbsoluteFill>
      <Dossier len={ACT4.duration} t={{hit: bt(0), grid: bt(1), neg: bt(2), mid: bt(3), pos: bt(4), stamp: bt(5), settled: bt(6), last: bt(8), beats}} />
      <Grain amount={0.12} size={0.8} />
    </AbsoluteFill>
  );
};
