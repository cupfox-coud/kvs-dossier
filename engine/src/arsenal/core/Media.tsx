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
  | {kind: 'video'; src: string; startFrom?: number; playbackRate?: number}
  | {kind: 'node'; node: React.ReactNode};

export const img = (src: string): MediaSource => ({kind: 'image', src});
export const vid = (src: string, startFrom = 0, playbackRate = 1): MediaSource => ({kind: 'video', src, startFrom, playbackRate});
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
        style={base}
        // fps is read so a clip conformed by asset_prep.py (same fps as the comp) stays frame-exact
        key={`${source.src}-${fps}`}
      />
    );
  return <div style={{width: '100%', height: '100%', position: 'relative', ...style}}>{source.node}</div>;
};
