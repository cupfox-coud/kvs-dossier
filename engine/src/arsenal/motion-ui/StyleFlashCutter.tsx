import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {MediaSource} from '../core/Media';
import {Palette, useTheme} from '../core/theme';
import {hash2} from '../core/random';
import {ShaderLayer, SceneCamera} from '../shaders/ShaderLayer';
import {StyleName} from '../shaders/glsl';
import {Chip} from './hud';

export type FlashCut = {
  style: StyleName;
  /** Optional per-cut source (else `source`), so cuts can alternate poses / clips. */
  source?: MediaSource;
  /** Colour roles for this cut, e.g. {ink: base, base: ink} for a negative. */
  palette?: Partial<Palette>;
  label?: string;
  zoom?: number;
  x?: number;
  y?: number;
  rot?: number;
  scale?: number;
  ground?: string; // DOM ground behind a transparent source for this cut
};

/**
 * Multi-style flash cutter: 5-9 hard cuts on the beat grid, each cut one print/screen language,
 * one reframing, one ground colour. One source (PNG / TK66 clip / 3D scene) becomes nine looks.
 *  cuts[i] is shown from cutFrames[i] until cutFrames[i+1] (local frames, from beats.json).
 * Each cut punches in (scale overshoot that settles in ~4 frames): never a linear zoom.
 */
export const StyleFlashCutter: React.FC<{
  source: MediaSource;
  cuts: FlashCut[];
  cutFrames: number[];
  fit?: 'cover' | 'contain';
  showLabels?: boolean;
  sceneCamera?: SceneCamera;
  fill?: boolean;
}> = ({source, cuts, cutFrames, fit = 'cover', showLabels = true, sceneCamera, fill = true}) => {
  const frame = useCurrentFrame();
  const {height} = useVideoConfig();
  const theme = useTheme();
  let idx = -1;
  for (let i = 0; i < cutFrames.length; i++) if (frame >= cutFrames[i]) idx = i;
  if (idx < 0) return null;
  const cut = cuts[idx % cuts.length];
  const local = frame - cutFrames[idx];
  const k = Math.exp(-0.55 * local);
  const zoom = (cut.zoom ?? 1 + hash2(idx, 3) * 0.5) * (1 + 0.22 * k);
  const x = cut.x ?? (hash2(idx, 5) - 0.5) * 0.12;
  const y = cut.y ?? (hash2(idx, 7) - 0.5) * 0.08;
  const rot = (cut.rot ?? (hash2(idx, 9) - 0.5) * 0.14) * (1 + k);
  const pal = {...theme.palette, ...(cut.palette ?? {})};
  // every distinct source stays mounted (textures stay loaded); only the active one is visible
  const sources = [source, ...cuts.map((c) => c.source).filter((s): s is MediaSource => !!s)].filter((s, i, a) => a.indexOf(s) === i);
  return (
    <AbsoluteFill style={{background: cut.ground ?? pal.base, overflow: 'hidden'}}>
      {sources.map((src, si) => {
        const active = src === (cut.source ?? source);
        return (
          <ShaderLayer
            key={si}
            source={src}
            style={active ? cut.style : 'none'}
            palette={cut.palette}
            scale={cut.scale}
            fit={fit}
            fill={fill}
            view={{x, y, zoom, rot}}
            chroma={k * 10}
            seed={idx}
            sceneCamera={sceneCamera}
            styleCss={{visibility: active ? 'visible' : 'hidden'}}
          />
        );
      })}
      {showLabels ? (
        <div style={{position: 'absolute', left: '3.5%', bottom: '6%', display: 'flex', gap: 14, alignItems: 'center', transform: `translateX(${-k * 60}px)`}}>
          <Chip bg={pal.ink} color={pal.base} size={height * 0.028}>{String(idx + 1).padStart(2, '0')}/{String(cuts.length).padStart(2, '0')}</Chip>
          <Chip bg={pal.accent} color={pal.ink} size={height * 0.028}>{(cut.label ?? cut.style).toUpperCase()}</Chip>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
