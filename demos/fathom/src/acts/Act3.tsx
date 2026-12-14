// FATHOM · ACT 3 "CONTACT" (f453-840). Owned by act-builder #3. This file only cuts; every shot lives in ./act3.
//   3V  f453  vacuum        the closed eye runs back to a point, one ping, no answer
//   3A  f480  the drop      eight half-beat posters: ECHO 回声 SOME- THING DOWN THERE ANS- WERS.
//   3B  f540  the bloom     clip_bloom under CONTACT, a paper window steps along the word; panels on the bar
//   3C  f630  print title   10 994 / METRES / BELOW / BELOW in a wall of cubes that opens before the next beat
//   3D  f690  sandwich      clip_trench / 10994 / hero_b / instruments; hits f720, f750; cracks from f765
//   3E  f780  slant panels  re-cut on f795, f810, f825; white-out into the dossier
// Shared parts: act3/kit (type, screens, print furniture), act3/fx (relit hero, clip prints), act3/slant.
// Every shot sits in its own <Sequence>, so inside a shot useCurrentFrame() is shot-local. All event frames come from the
// beat sheet (drop, beats, half-beats); nothing is typed by eye.
import React from 'react';
import {AbsoluteFill, Freeze, Sequence} from 'remotion';
import {cutsBetween, Grain, rgba, useBeat, useTheme} from '@arsenal';
import {ShotBloom} from './act3/ShotBloom';
import {ShotFlash} from './act3/ShotFlash';
import {ShotPanels} from './act3/ShotPanels';
import {ShotSandwich} from './act3/ShotSandwich';
import {ShotTitle, WALL} from './act3/ShotTitle';
import {ShotVacuum} from './act3/ShotVacuum';

export const ACT3 = {from: 453, duration: 387};

const TAIL = 9; // frames a shot lives on over the next one
const LEAD = 12; // frames 3E is mounted before its cut

const EdgeDots: React.FC = () => {
  const ink = rgba(useTheme().palette.ink, 0.9);
  const mask = 'radial-gradient(ellipse 78% 78% at 50% 50%, transparent 62%, #000 100%)';
  return <AbsoluteFill style={{backgroundImage: `radial-gradient(${ink} 34%, transparent 36%)`, backgroundSize: '7px 7px', maskImage: mask, WebkitMaskImage: mask, pointerEvents: 'none'}} />;
};

export const Act3: React.FC = () => {
  const beat = useBeat();
  const theme = useTheme();
  const sheet = beat.sheet;
  const end = ACT3.from + ACT3.duration;
  const drop = sheet.drops.find((x) => x.f > ACT3.from && x.f < end)?.f ?? sheet.bars.find((x) => x.f > ACT3.from)?.f ?? ACT3.from;
  const b0 = Math.max(0, sheet.beats.findIndex((x) => x.f >= drop));
  const bt = (n: number) => beat.beatFrame(b0 + n) - ACT3.from; // act-local frame of the n-th beat after the drop
  // shot boundaries: drop, +1 bar, +2.5 bars, +3.5 bars, +5 bars, end
  const T = {a: bt(0), b: bt(4), c: bt(10), d: bt(14), e: bt(20), end: ACT3.duration};
  /** beats n0 .. n1-1 after the drop, local to the shot that starts at act frame t0 */
  const local = (n0: number, n1: number, t0: number) => Array.from({length: n1 - n0}, (_, i) => bt(n0 + i) - t0);
  const cuts = cutsBetween(sheet, ACT3.from + T.a, ACT3.from + T.b, 0.5).map((x) => x - ACT3.from - T.a);
  const shot = (from: number, to: number, el: React.ReactNode) => (
    <Sequence from={from} durationInFrames={to - from} layout="none">
      {el}
    </Sequence>
  );
  const sandwich = <ShotSandwich len={T.e - T.d} hits={[bt(16) - T.d, bt(18) - T.d]} crack={bt(19) - T.d} beats={local(14, 20, T.d)} />;
  return (
    <AbsoluteFill style={{background: theme.palette.ink, overflow: 'hidden'}}>
      {shot(0, T.a, <ShotVacuum len={T.a} ping={bt(-1)} />)}
      {shot(T.a, T.b, <ShotFlash cuts={cuts} end={T.b - T.a} />)}
      {shot(T.b, T.c, <ShotBloom len={T.c - T.b} bar={bt(8) - T.b} beats={local(4, 10, T.b)} />)}
      {/* 3D leaves as a reel: 3E is mounted under it a few frames early, 3D stays on top until its last slice is out */}
      {shot(T.e - LEAD, T.end, <ShotPanels len={T.end - T.e} lead={LEAD} crack={T.e - bt(19)} beats={local(20, 24, T.e)} />)}
      {/* the wall of 3C opens on 3D's first frame, held still; the camera goes on the beat */}
      {shot(T.d - WALL.open, T.d, <Freeze frame={0}>{sandwich}</Freeze>)}
      {shot(T.d, T.e + TAIL, sandwich)}
      {shot(T.c, T.d + WALL.tail, <ShotTitle len={T.d - T.c} flips={[bt(11) - T.c, bt(12) - T.c, bt(13) - T.c]} />)}
      {/* halftone fall-off at the edges for 3V only: the posters of 3A are clean sheets, later shots set their own */}
      {shot(0, T.a, <EdgeDots />)}
      <Grain amount={0.12} size={0.8} />
    </AbsoluteFill>
  );
};
