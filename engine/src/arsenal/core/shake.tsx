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
 * Camera shake wrapper. `hits` are local frames; with `onBeat` every beat adds a small kick
 * scaled by the beat pulse, and a drop adds a big one.
 */
export const Shake: React.FC<{
  children: React.ReactNode;
  hits?: number[];
  amp?: number;
  onBeat?: number; // px of beat-synced kick, 0 = off
  drift?: number; // px of micro-drift, 0 = off
  seed?: number;
  overscan?: number; // scale so shaken edges never show
}> = ({children, hits = [], amp = 26, onBeat = 0, drift = 0, seed = 1, overscan = 1.04}) => {
  const frame = useCurrentFrame();
  const beat = useBeat();
  const s = shakeAt(frame, hits, amp, seed);
  const d = drift ? microDrift(frame, drift, 90, seed) : {x: 0, y: 0, r: 0};
  const bx = onBeat ? (hash2(beat.beat, seed) * 2 - 1) * onBeat * beat.pulse : 0;
  const by = onBeat ? (hash2(beat.beat, seed + 3) * 2 - 1) * onBeat * beat.pulse : 0;
  const big = beat.dropPulse > 0.5 && beat.framesSinceDrop < 10 ? shakeAt(beat.framesSinceDrop, [0], amp * 1.4, seed + 50) : {x: 0, y: 0, r: 0};
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        transform: `translate(${s.x + d.x + bx + big.x}px, ${s.y + d.y + by + big.y}px) rotate(${s.r + d.r + big.r}deg) scale(${overscan})`,
        willChange: 'transform',
      }}
    >
      {children}
    </div>
  );
};
