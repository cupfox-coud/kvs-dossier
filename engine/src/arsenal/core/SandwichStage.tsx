import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {isMediaSource, Media, MediaSource} from './Media';
import {microDrift} from './shake';
import {useBeat} from './beats';

/**
 * <SandwichStage> : the Z-axis four-layer contract as a component.
 *
 *   back        Z-Back        code 3D space, Role B plate, or Role C TK66 clip
 *   midBehind   Z-Mid-Behind  giant type / halo / formula ring that the hero PARTLY COVERS
 *   hero        Z-Mid-Hero    a moving foreground (`matte('x_fg.webm')` from `asset_prep.py matte-video`),
 *                             a Role A cutout (PNG) for a flash or a short type card, or a live node
 *   front       Z-Front       big-blur particles, HUD, lens mask, impact frames
 *
 * All four slots are required. A stage with a missing slot throws at render time, on purpose:
 * "video + subtitles" must not be expressible with this component. Pass `allowIncomplete`
 * only for a documented exception (e.g. a pure type card that is not a hero shot).
 *
 * Moving hero: give the clip as `back`, its matte as `hero` and set `heroLock`. Hero and back then share
 * one transform, so the figure sits exactly on its own picture while `midBehind` (type, halo, light)
 * slides between them at its own depth. A still PNG standing in the middle of a frame is a paper doll:
 * it holds 0.8 s at most (review fail F14).
 *
 * Parallax: `camera` is the virtual camera offset in px (already eased by the caller);
 * each layer moves by camera * depth[layer]. Far layers move least, the front layer most.
 */
export type SandwichCamera = {x?: number; y?: number; zoom?: number; rot?: number};

export type SandwichProps = {
  back: React.ReactNode | MediaSource;
  midBehind: React.ReactNode;
  hero: React.ReactNode | MediaSource;
  front: React.ReactNode;
  camera?: SandwichCamera;
  depth?: {back?: number; midBehind?: number; hero?: number; front?: number};
  /** Hero placement, in fractions of the frame. */
  heroBox?: {x?: number; y?: number; height?: number; anchor?: 'bottom' | 'center'};
  /** The hero is the matte of the `back` clip: it fills the frame and moves with the back layer, pixel on pixel. */
  heroLock?: boolean;
  /** Rim light colour around the hero silhouette (drop-shadow chain follows the PNG alpha). */
  rim?: string | null;
  rimWidth?: number;
  /** Where the rim light comes from, e.g. [1, -0.7] = upper right. Without it both sides are outlined, which reads as a sticker edge. */
  rimFrom?: [number, number];
  /** Contact shadow / separation glow behind the hero. */
  separation?: string | null;
  /** Hero scale pulse on every beat. Default 0: a figure that pumps on each beat is review fail F13. */
  breathe?: number;
  /** Micro-drift amplitude in px (per-layer, scaled by depth). 0 = off. */
  drift?: number;
  seed?: number;
  /** CSS filter for the back layer only (darken / blur so the hero separates). */
  backFilter?: string;
  allowIncomplete?: boolean;
  style?: React.CSSProperties;
};

const DEPTH = {back: 0.3, midBehind: 0.6, hero: 1, front: 1.9};

export const SandwichStage: React.FC<SandwichProps> = (p) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const beat = useBeat();
  if (!p.allowIncomplete) {
    const missing = (['back', 'midBehind', 'hero', 'front'] as const).filter((k) => p[k] === undefined || p[k] === null || p[k] === false);
    if (missing.length)
      throw new Error(
        `SandwichStage: missing layer(s) ${missing.join(', ')}. A hero shot needs all four Z layers ` +
          `(back, midBehind, hero, front). See knowledge/05-hybrid-asset-bible.md.`,
      );
  }
  const depth = {...DEPTH, ...(p.depth ?? {})};
  const cam = {x: 0, y: 0, zoom: 1, rot: 0, ...(p.camera ?? {})};
  const d = p.drift === 0 ? {x: 0, y: 0, r: 0} : microDrift(frame, p.drift ?? 7, 110, p.seed ?? 11);
  const layer = (k: keyof typeof DEPTH, extraScale = 1): React.CSSProperties => {
    const m = depth[k];
    // zoom also separates layers: near layers grow faster (dolly feel, not a flat scale)
    const z = 1 + (cam.zoom - 1) * (0.55 + 0.45 * m);
    return {
      transform: `translate(${-(cam.x + d.x) * m}px, ${-(cam.y + d.y) * m}px) rotate(${(cam.rot + d.r) * (0.6 + 0.4 * m)}deg) scale(${z * extraScale})`,
      transformOrigin: '50% 50%', // no will-change here: it keeps the 1:1 raster and the hero goes soft on a push-in
    };
  };
  const hb = {x: 0.5, y: 1, height: 0.92, anchor: 'bottom' as const, ...(p.heroBox ?? {})};
  const rimW = p.rimWidth ?? 3;
  const rimFilter = [
    p.rim ? (p.rimFrom ? `drop-shadow(${p.rimFrom[0] * rimW}px ${p.rimFrom[1] * rimW}px 0 ${p.rim})` : `drop-shadow(${rimW}px 0 0 ${p.rim}) drop-shadow(-${rimW * 0.5}px 0 0 ${p.rim})`) : '',
    p.separation ? `drop-shadow(0 ${height * 0.012}px ${height * 0.03}px ${p.separation})` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const breathe = 1 + (p.breathe ?? 0) * beat.pulse;
  const heroH = height * hb.height;
  const render = (x: React.ReactNode | MediaSource, fit: 'cover' | 'contain') => (isMediaSource(x) ? <Media source={x} fit={fit} position={fit === 'contain' ? 'bottom' : 'center'} /> : x);
  return (
    <AbsoluteFill style={{overflow: 'hidden', ...p.style}}>
      <AbsoluteFill data-z="back" style={{...layer('back', 1.08), filter: p.backFilter}}>
        {render(p.back, 'cover')}
      </AbsoluteFill>
      <AbsoluteFill data-z="mid-behind" style={layer('midBehind')}>
        {p.midBehind}
      </AbsoluteFill>
      <AbsoluteFill data-z="mid-hero" style={p.heroLock ? layer('back', 1.08) : layer('hero', breathe)}>
        {p.heroLock ? (
          <AbsoluteFill style={{filter: rimFilter || undefined}}>{render(p.hero, 'cover')}</AbsoluteFill>
        ) : isMediaSource(p.hero) ? (
          <div
            style={{
              position: 'absolute',
              left: width * hb.x,
              top: hb.anchor === 'bottom' ? height * hb.y - heroH : height * hb.y - heroH / 2,
              width: heroH * 1.6,
              height: heroH,
              marginLeft: -(heroH * 1.6) / 2,
              filter: rimFilter || undefined,
            }}
          >
            {render(p.hero, 'contain')}
          </div>
        ) : (
          <AbsoluteFill style={{filter: rimFilter || undefined}}>{p.hero}</AbsoluteFill>
        )}
      </AbsoluteFill>
      <AbsoluteFill data-z="front" style={{...layer('front'), pointerEvents: 'none'}}>
        {p.front}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
