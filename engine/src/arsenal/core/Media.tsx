import React from 'react';
import {Img, OffthreadVideo, staticFile, useVideoConfig} from 'remotion';

/**
 * One input type for every arsenal part, so a part works the same with
 *  - a transparent PNG (Role A HERO_CUTOUT) or a plate (Role B PLATE_OR_TEX)
 *  - a TK66 clip (Role C)
 *  - a live React node, e.g. a 3D scene (Role D CODE_NATIVE)
 */
export type MediaSource =
  | {kind: 'image'; src: string}
  | {kind: 'video'; src: string; startFrom?: number; playbackRate?: number; alpha?: boolean}
  | {kind: 'node'; node: React.ReactNode};

export const img = (src: string): MediaSource => ({kind: 'image', src});
export const vid = (src: string, startFrom = 0, playbackRate = 1): MediaSource => ({kind: 'video', src, startFrom, playbackRate});
/**
 * A moving foreground with alpha: the `.webm` written by `asset_prep.py matte-video` (the figure of a clip
 * cut out frame by frame). Give it to `SandwichStage.hero` with `heroLock` and the same clip as `back`:
 * type and light then stand behind a figure that is really moving.
 */
export const matte = (src: string, startFrom = 0, playbackRate = 1): MediaSource => ({kind: 'video', src, startFrom, playbackRate, alpha: true});
export const node = (n: React.ReactNode): MediaSource => ({kind: 'node', node: n});

export const isMediaSource = (x: unknown): x is MediaSource =>
  !!x && typeof x === 'object' && 'kind' in (x as object) && ['image', 'video', 'node'].includes((x as {kind: string}).kind);

export const resolveSrc = (src: string) => (/^(https?:|data:|blob:|\/)/.test(src) ? src : staticFile(src));

export const Media: React.FC<{
  source: MediaSource;
  fit?: 'cover' | 'contain';
  style?: React.CSSProperties;
  position?: string;
}> = ({source, fit = 'cover', style, position = 'center'}) => {
  const {fps} = useVideoConfig();
  const base: React.CSSProperties = {width: '100%', height: '100%', objectFit: fit, objectPosition: position, display: 'block', ...style};
  if (source.kind === 'image') return <Img src={resolveSrc(source.src)} style={base} />;
  if (source.kind === 'video')
    return (
      <OffthreadVideo
        src={resolveSrc(source.src)}
        trimBefore={Math.round(source.startFrom ?? 0)}
        playbackRate={source.playbackRate ?? 1}
        muted
        transparent={source.alpha === true}
        style={base}
        // fps is read so a clip conformed by asset_prep.py (same fps as the comp) stays frame-exact
        key={`${source.src}-${fps}`}
      />
    );
  return <div style={{width: '100%', height: '100%', position: 'relative', ...style}}>{source.node}</div>;
};

/**
 * The same moving foreground as numbered stills (`asset_prep.py matte-video --seq` writes
 * `<name>_seq/0001.webp ...`): the fallback when a machine cannot decode alpha video. Frame-exact by construction.
 */
export const MatteSequence: React.FC<{
  dir: string;
  count: number;
  /** Local frame shown; give `useCurrentFrame()` or a time-ramped value. Clamped to the sequence. */
  frame: number;
  ext?: string;
  fit?: 'cover' | 'contain';
  style?: React.CSSProperties;
}> = ({dir, count, frame, ext = 'webp', fit = 'cover', style}) => {
  const i = Math.min(count, Math.max(1, Math.round(frame) + 1));
  return <Img src={resolveSrc(`${dir}/${String(i).padStart(4, '0')}.${ext}`)} style={{width: '100%', height: '100%', objectFit: fit, display: 'block', ...style}} />;
};
