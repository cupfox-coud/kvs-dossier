import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {hexToRgb, useTheme} from './theme';

export type ImpactMode = 'white' | 'black' | 'invert' | 'primary' | 'accent' | 'rgb' | 'duotone' | 'negative-card';

/**
 * Impact frames. Each hit lasts 1-3 frames; the pattern is a hard cut, not a fade
 * (frame 0 full, frame 1 half via the alternate mode, then gone).
 * `at` are local frames. Take them from beats.json (useBeat().beatFrame / drops), not by hand.
 */
export const ImpactFrames: React.FC<{
  at: number[];
  mode?: ImpactMode;
  length?: number;
  children?: React.ReactNode; // optional graphic shown only on the impact frames
}> = ({at, mode = 'white', length = 2, children}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const hit = at.find((h) => frame >= h && frame < h + length);
  if (hit === undefined) return null;
  const d = frame - hit;
  const P = theme.palette;
  if (mode === 'invert')
    // a negative printed in the film's own inks: a plain RGB negative turns teal into salmon and lime into violet
    return (
      <AbsoluteFill>
        <AbsoluteFill style={{backdropFilter: 'invert(1) grayscale(1) contrast(1.3)', WebkitBackdropFilter: 'invert(1) grayscale(1) contrast(1.3)'}} />
        <AbsoluteFill style={{background: P.primary, mixBlendMode: 'color', opacity: 0.85}} />
        <AbsoluteFill style={{background: P.base, mixBlendMode: 'multiply'}} />
        <AbsoluteFill style={{background: P.ink, mixBlendMode: 'lighten'}} />
        {children}
      </AbsoluteFill>
    );
  if (mode === 'rgb')
    // misregistered inks in the film's own colours: a full-screen red or cyan wash would break any 3+1 palette.
    // The same slip on the picture itself is ChromaSplit (DOM) / ShaderLayer `chroma`.
    return (
      <AbsoluteFill>
        <AbsoluteFill style={{background: P.primary, mixBlendMode: 'screen', opacity: d === 0 ? 0.75 : 0.4, clipPath: 'inset(0 0 0 34%)', transform: `translateX(${d === 0 ? 46 : 0}px) skewX(-14deg) scaleX(1.3)`}} />
        <AbsoluteFill style={{background: P.base, mixBlendMode: 'difference', opacity: d === 0 ? 0.85 : 0.3, clipPath: 'inset(0 62% 0 0)', transform: `translateX(${d === 0 ? -46 : 0}px) skewX(-14deg) scaleX(1.3)`}} />
        {children}
      </AbsoluteFill>
    );
  if (mode === 'duotone')
    // the picture itself, crushed to two flat inks for a frame: ink/base first, then primary/base
    return (
      <AbsoluteFill>
        <AbsoluteFill style={{backdropFilter: 'grayscale(1) brightness(1.7) contrast(9)', WebkitBackdropFilter: 'grayscale(1) brightness(1.7) contrast(9)'}} />
        <AbsoluteFill style={{background: P.base, mixBlendMode: 'multiply'}} />
        <AbsoluteFill style={{background: d % 2 === 0 ? P.ink : P.primary, mixBlendMode: 'lighten'}} />
        {children}
      </AbsoluteFill>
    );
  if (mode === 'negative-card')
    return (
      <AbsoluteFill style={{background: d % 2 === 0 ? P.ink : P.base, color: d % 2 === 0 ? P.base : P.ink}}>{children}</AbsoluteFill>
    );
  const color = mode === 'white' ? '#ffffff' : mode === 'black' ? '#000000' : mode === 'primary' ? P.primary : P.accent;
  return <AbsoluteFill style={{background: color, opacity: d === 0 ? 1 : 0.6}}>{children}</AbsoluteFill>;
};

/**
 * Zoom punch value for a list of hits: 1 + amount on the hit, settling fast. Multiply into a scale.
 * For one or two physical impacts in a film. Never feed it every beat: a held picture that pumps on
 * each beat is review fail F13.
 */
export const punch = (frame: number, at: number[], amount = 0.08, decay = 0.35) => {
  let v = 0;
  for (const h of at) if (frame >= h) v = Math.max(v, Math.exp(-decay * (frame - h)));
  return 1 + amount * v;
};

/**
 * Plate slip on any DOM child: two displaced copies printed in the film's own inks (no hardware RGB, so no red or
 * purple in a palette that has none). Drive `amount` 0..1 with beat.pulse or an impact envelope.
 */
export const ChromaSplit: React.FC<{amount: number; px?: number; children: React.ReactNode; id?: string}> = ({amount, px = 14, children, id = 'kvs-chroma'}) => {
  const {palette} = useTheme();
  const o = amount * px;
  if (o < 0.3) return <>{children}</>;
  const [r, g, b] = hexToRgb(palette.primary);
  const luma = '0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0';
  return (
    <AbsoluteFill>
      <svg width="0" height="0" style={{position: 'absolute'}}>
        <filter id={id} colorInterpolationFilters="sRGB" x="-5%" y="-5%" width="110%" height="110%">
          <feColorMatrix in="SourceGraphic" type="matrix" values={luma} result="l" />
          <feOffset in="l" dx={-o} dy="0" result="la" />
          <feOffset in="l" dx={o} dy="0" result="lb" />
          <feBlend in="la" in2="l" mode="difference" result="da" />
          <feBlend in="lb" in2="l" mode="difference" result="db" />
          {/* one plate adds primary light (reads on dark), the other multiplies primary ink (reads on paper) */}
          <feColorMatrix in="da" type="matrix" values={`${r} 0 0 0 0  0 ${g} 0 0 0  0 0 ${b} 0 0  0 0 0 1 0`} result="pa" />
          <feColorMatrix in="db" type="matrix" values={`${r - 1} 0 0 0 1  0 ${g - 1} 0 0 1  0 0 ${b - 1} 0 1  0 0 0 1 0`} result="pb" />
          <feBlend in="pa" in2="SourceGraphic" mode="screen" result="s" />
          <feBlend in="pb" in2="s" mode="multiply" />
        </filter>
      </svg>
      <AbsoluteFill style={{filter: `url(#${id})`}}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
