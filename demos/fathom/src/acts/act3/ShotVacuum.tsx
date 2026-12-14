// FATHOM · 3V · the vacuum. ACT 2 shuts the eye to a hairline; the hairline is the first thing here. It runs back to a
// point and, on the beat, the point is the ping: one lime ring, no answer. Nothing else moves.
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Ease, clamp01, prog, rgba, useTheme} from '@arsenal';
import {Mono, Svg, typed, W, H} from './kit';

/** Ring radius on the last vacuum frame. The first flash cut puts the iris of the eye exactly on it. */
export const RING = {r1: 214};

export const ShotVacuum: React.FC<{len: number; ping: number}> = ({len, ping}) => {
  const f = useCurrentFrame();
  const P = useTheme().palette;
  // the closed eye: full width on f0, gone into its own centre when the ping fires
  const shut = Ease.quartInOut(clamp01((f + 1) / (ping + 1)));
  const half = (W / 2) * (1 - shut);
  const g = f - ping;
  const r = g < 0 ? 0 : RING.r1 * Ease.quartOut(clamp01((g + 1) / (len - ping)));
  const wait = g < 0 ? 0 : g / 30;
  const o = prog(f, ping + 2, 6, Ease.expoOut);
  return (
    <AbsoluteFill style={{background: P.ink}}>
      <Svg>
        {g < 0 ? (
          <>
            <line x1={W / 2 - half} x2={W / 2 + half} y1={H / 2} y2={H / 2} stroke={P.base} strokeWidth={2.4} />
            <circle cx={W / 2} cy={H / 2} r={1.5 + 4.5 * shut} fill={shut > 0.5 ? P.accent : P.base} />
          </>
        ) : (
          <>
            <circle cx={W / 2} cy={H / 2} r={r} fill="none" stroke={P.accent} strokeWidth={5.5 - 2.5 * clamp01(g / (len - ping))} />
            <circle cx={W / 2} cy={H / 2} r={Math.max(0.1, 6 * (1 - Ease.quartOut(clamp01(g / 8))))} fill={P.accent} />
            <line x1={W / 2 - 8} x2={W / 2 + 8} y1={H / 2} y2={H / 2} stroke={P.base} strokeWidth={1} opacity={0.8 * o} />
            <line y1={H / 2 - 8} y2={H / 2 + 8} x1={W / 2} x2={W / 2} stroke={P.base} strokeWidth={1} opacity={0.8 * o} />
          </>
        )}
      </Svg>
      <Mono at={[W / 2 + RING.r1 + 44, H / 2 - 11]} size={14} color={P.base} track={0.42}>
        {typed('NO ECHO', f, ping + 3, 1.6)}
      </Mono>
      {g >= 0 ? (
        <Mono at={[W / 2 - RING.r1 - 44, H / 2 - 11]} right size={14} color={rgba(P.base, 0.6)} track={0.2} style={{opacity: o}}>{`PING 05   Δt ${wait.toFixed(2)} s`}</Mono>
      ) : null}
    </AbsoluteFill>
  );
};
