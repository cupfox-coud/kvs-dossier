import React from 'react';
import {useCurrentFrame} from 'remotion';
import {drift1, hash2} from './random';
import {useBeat} from './beats';

/** Offset for a hit at `hitFrames` (local frames): violent for a few frames, exponential settle. */
export const shakeAt = (frame: number, hitFrames: number[], amp = 26, seed = 1, decay = 0.38) => {
  let x = 0;
  let y = 0;
  let r = 0;
  for (const h of hitFrames) {
    const d = frame - h;
    if (d < 0 || d > 24) continue;
    const k = Math.exp(-decay * d) * amp;
    x += (hash2(frame, seed + h) * 2 - 1) * k;
    y += (hash2(frame, seed + h + 99) * 2 - 1) * k;
    r += (hash2(frame, seed + h + 7) * 2 - 1) * k * 0.03;
  }
  return {x, y, r};
};

/** Handheld micro-drift: never lets a held frame go dead. */
export const microDrift = (frame: number, amp = 6, period = 90, seed = 3) => ({
  x: drift1(frame / period, seed) * amp,
  y: drift1(frame / period + 40, seed + 5) * amp * 0.7,
  r: drift1(frame / (period * 1.3) + 80, seed + 9) * amp * 0.012,
});

/**
 * Camera shake wrapper for a physical impact: a blade landing, a blast, the first frame of the
 * strongest drop. `hits` are local frames; a film has one or two of them, each 4-6 frames long.
 *
 * There is no per-beat shake. A picture that twitches in place on every beat is the cheapest
 * beat-sync there is (review fail F13). `onBeat` is kept so old films still compile; it does nothing.
 * Land the other beats with a speed ramp, a whip cut, a 1-2 frame flash or a change of space.
 */
export const Shake: React.FC<{
  children: React.ReactNode;
  hits?: number[];
  amp?: number;
  /** @deprecated ignored: no periodic beat shake. */
  onBeat?: number;
  /** Also shake on a drop of the beat sheet. Off by default: name the frame in `hits` instead. */
  drop?: boolean;
  drift?: number; // px of micro-drift, 0 = off
  seed?: number;
  overscan?: number; // scale so shaken edges never show
  /** Frames a hit lasts before it is cut off (the settle is exponential inside it). */
  length?: number;
}> = ({children, hits = [], amp = 26, drop = false, drift = 0, seed = 1, overscan = 1.04, length = 6}) => {
  const frame = useCurrentFrame();
  const beat = useBeat();
  const live = hits.filter((h) => frame - h >= 0 && frame - h < length);
  const s = shakeAt(frame, live, amp, seed);
  const d = drift ? microDrift(frame, drift, 90, seed) : {x: 0, y: 0, r: 0};
  const big = drop && beat.framesSinceDrop < length ? shakeAt(beat.framesSinceDrop, [0], amp * 1.4, seed + 50) : {x: 0, y: 0, r: 0};
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform: `translate(${s.x + d.x + big.x}px, ${s.y + d.y + big.y}px) rotate(${s.r + d.r + big.r}deg) scale(${overscan})`,
        willChange: 'transform',
      }}
    >
      {children}
    </div>
  );
};
