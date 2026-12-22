import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp01, Ease, EaseFn} from '../core/easing';
import {hexToRgb} from '../core/theme';

const useId = (prefix: string) => prefix + React.useId().replace(/[^a-zA-Z0-9]/g, '');
const tint = (hex: string, gain: number) => {
  const [r, g, b] = hexToRgb(hex).map((v) => (v / 255) * gain);
  // luminance of the highlights, printed in one colour
  return `${0.3 * r} ${0.59 * r} ${0.11 * r} 0 0  ${0.3 * g} ${0.59 * g} ${0.11 * g} 0 0  ${0.3 * b} ${0.59 * b} ${0.11 * b} 0 0  0 0 0 1 0`;
};

/**
 * <CinemaOptics> : one lens over everything inside it (type, 3D, clips, cutouts), so the layers share
 * a single optical space instead of looking like a web page.
 *
 *   bloom      glow of everything brighter than `threshold` (two radii, small + wide)
 *   halation   the red-orange bleed film gives round highlights
 *   flare      horizontal anamorphic streak through the brightest points
 *   vignette   soft dark corners
 *
 * All four are amounts 0..1 and may be animated (a flare that swells for 3 frames on a blade flash).
 * It is light, not decoration: keep `threshold` high enough that skin and paper stay clean, and pick
 * `flareColor` / `halationColor` from the film's palette. Wrap a whole shot or the whole film;
 * the content must cover the frame.
 */
export const CinemaOptics: React.FC<{
  children: React.ReactNode;
  bloom?: number;
  bloomRadius?: number;
  threshold?: number;
  halation?: number;
  halationColor?: string;
  flare?: number;
  flareColor?: string;
  flareLength?: number;
  /** Highlights that feed the flare: higher than `threshold`, so only the hottest points streak. */
  flareThreshold?: number;
  vignette?: number;
  style?: React.CSSProperties;
}> = ({
  children,
  bloom = 0.45,
  bloomRadius = 14,
  threshold = 0.66,
  halation = 0.3,
  halationColor = '#ff5a2a',
  flare = 0.35,
  flareColor = '#7fb8ff',
  flareLength = 150,
  flareThreshold = 0.82,
  vignette = 0.35,
  style,
}) => {
  const id = useId('optics');
  const {width} = useVideoConfig();
  const u = width / 1920;
  const k = 1 / Math.max(0.02, 1 - threshold);
  const kf = 1 / Math.max(0.02, 1 - flareThreshold);
  const fn = (slope: number, cut: number) => ({type: 'linear' as const, slope, intercept: -cut * slope});
  return (
    <AbsoluteFill style={style}>
      <svg width="0" height="0" style={{position: 'absolute'}}>
        <defs>
          <filter id={id} x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
            <feComponentTransfer in="SourceGraphic" result="hi">
              <feFuncR {...fn(k, threshold)} />
              <feFuncG {...fn(k, threshold)} />
              <feFuncB {...fn(k, threshold)} />
            </feComponentTransfer>
            <feGaussianBlur in="hi" stdDeviation={bloomRadius * u} result="b1" />
            <feGaussianBlur in="hi" stdDeviation={bloomRadius * 3.6 * u} result="b2" />
            <feComposite in="b1" in2="b2" operator="arithmetic" k1="0" k2={bloom * 0.7} k3={bloom * 0.6} k4="0" result="bloom" />
            <feGaussianBlur in="hi" stdDeviation={bloomRadius * 2 * u} result="h0" />
            <feColorMatrix in="h0" type="matrix" values={tint(halationColor, halation * 1.4)} result="hal" />
            <feComponentTransfer in="SourceGraphic" result="hot">
              <feFuncR {...fn(kf, flareThreshold)} />
              <feFuncG {...fn(kf, flareThreshold)} />
              <feFuncB {...fn(kf, flareThreshold)} />
            </feComponentTransfer>
            <feGaussianBlur in="hot" stdDeviation={`${flareLength * u} ${1.6 * u}`} result="f0" />
            <feGaussianBlur in="hot" stdDeviation={`${flareLength * 0.3 * u} ${0.8 * u}`} result="f1" />
            <feComposite in="f0" in2="f1" operator="arithmetic" k1="0" k2="3.2" k3="1.6" k4="0" result="f2" />
            <feColorMatrix in="f2" type="matrix" values={tint(flareColor, flare * 2.2)} result="flare" />
            <feBlend in="SourceGraphic" in2="bloom" mode="screen" result="s1" />
            <feBlend in="s1" in2="hal" mode="screen" result="s2" />
            <feBlend in="s2" in2="flare" mode="screen" />
          </filter>
        </defs>
      </svg>
      <AbsoluteFill style={{filter: `url(#${id})`, background: '#000'}}>{children}</AbsoluteFill>
      {vignette > 0 ? (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: `radial-gradient(ellipse 75% 75% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,${0.55 * vignette}) 100%)`,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};

type WhipDir = 'left' | 'right' | 'up' | 'down' | 'in' | 'out';

/**
 * <WhipCut> : the camera throws itself from shot A to shot B. Around the cut frame `at` (local frames)
 * the two pictures travel as one strip while a motion blur, as long as the speed, smears them;
 * the fastest frame is the cut. `in` / `out` push through instead: A rushes at the lens with a zoom
 * blur, B settles from the other side.
 *
 *   <WhipCut at={cut} span={4} dir="left" from={<ShotA/>} to={<ShotB/>} />
 *
 * `span` = frames on each side of the cut (3-5). Outside them it costs nothing: only one shot is
 * mounted. `at` sits on a beat; the direction follows the action (a blade drawn to the right throws
 * the camera right). For `in` / `out` the shots are drawn `copies` times during the move: keep WebGL
 * canvases out of them or lower `copies`.
 */
export const WhipCut: React.FC<{
  from: React.ReactNode;
  to: React.ReactNode;
  at: number;
  span?: number;
  dir?: WhipDir;
  /** Blur length at the fastest frame, as a fraction of the frame. */
  strength?: number;
  copies?: number;
  ease?: EaseFn;
}> = ({from, to, at, span = 4, dir = 'left', strength = 0.16, copies = 5, ease = Ease.quartInOut}) => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const id = useId('whip');
  if (f < at - span) return <AbsoluteFill>{from}</AbsoluteFill>;
  if (f >= at + span) return <AbsoluteFill>{to}</AbsoluteFill>;
  const t = clamp01((f - (at - span) + 0.5) / (span * 2));
  const p = ease(t);
  const speed = clamp01(Math.abs(ease(Math.min(1, t + 0.5 / (span * 2))) - ease(Math.max(0, t - 0.5 / (span * 2)))) * span * 0.9);
  if (dir === 'in' || dir === 'out') {
    const sgn = dir === 'in' ? 1 : -1;
    const first = f < at;
    // A leaves toward the lens (or away), B arrives from the opposite depth; the cut is hidden in the smear
    const s = first ? 1 + sgn * 0.9 * Ease.quartIn(clamp01((f - (at - span) + 1) / span)) : 1 - sgn * 0.45 * (1 - Ease.quartOut(clamp01((f - at + 1) / span)));
    const amt = strength * 1.6 * speed;
    return (
      <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
        {Array.from({length: copies}, (_, i) => (
          <AbsoluteFill key={i} style={{transform: `scale(${Math.max(0.05, s * (1 + sgn * amt * (i / Math.max(1, copies - 1))))})`, opacity: 1 / (i + 1)}}>
            {first ? from : to}
          </AbsoluteFill>
        ))}
      </AbsoluteFill>
    );
  }
  const horiz = dir === 'left' || dir === 'right';
  const sgn = dir === 'left' || dir === 'up' ? -1 : 1;
  const size = horiz ? width : height;
  const off = sgn * p * size;
  const blur = strength * size * speed * 0.5;
  const tr = (o: number) => (horiz ? `translateX(${o}px)` : `translateY(${o}px)`);
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      <svg width="0" height="0" style={{position: 'absolute'}}>
        <defs>
          <filter id={id} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={horiz ? `${blur} 0` : `0 ${blur}`} />
          </filter>
        </defs>
      </svg>
      <AbsoluteFill style={{filter: blur > 0.5 ? `url(#${id})` : undefined}}>
        <AbsoluteFill style={{transform: tr(off)}}>{from}</AbsoluteFill>
        <AbsoluteFill style={{transform: tr(off - sgn * size)}}>{to}</AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
