// Proof shot for the moving-foreground sandwich: type and light BEHIND a figure that is really moving,
// under one lens, entered by a whip cut. No shake, no beat pulse, no card.
//
// Assets (cut once from a clip the studio already has, no generation):
//   uv run --project tools python tools/asset_prep.py matte-video <clip.mp4> demos/optics-test/public/draw --start 0.6 --dur 2.8 --bg --seq
// Render:
//   node engine/kvs.mjs render demos/optics-test Sandwich demos/optics-test/out/sandwich.mp4
//   node engine/kvs.mjs frames demos/optics-test Sandwich 9,30,62 demos/optics-test/out/stills
import React from 'react';
import {AbsoluteFill, Composition, useCurrentFrame} from 'remotion';
import {
  BeatProvider, Bokeh, CinemaOptics, defaultFonts, Ease, Grain, gridSheet, Letterbox, matte, MatteSequence, Media, prog, SandwichStage, speedRamp, Theme, ThemeProvider, vid, WhipCut,
} from '@arsenal';

const FPS = 30;
const FRAMES = 84;
const CUT = 10; // the whip lands here
const theme: Theme = {
  name: 'optics-test',
  palette: {base: '#0a0c11', ink: '#e9eef5', primary: '#8fb4d9', accent: '#d8432f'},
  fonts: defaultFonts,
  symbols: ['刹', '那'],
  lexicon: ['SETSUNA'],
};
const P = theme.palette;

/** Giant type that is a light source: the lens outside blooms it, the figure in front cuts it. */
const Word: React.FC<{f: number}> = ({f}) => {
  const land = prog(f, CUT - 2, 12, Ease.expoOut);
  const creep = speedRamp(Math.max(0, f - CUT) / (FRAMES - CUT));
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
      <div
        style={{
          fontFamily: "'Noto Serif SC', '思源宋体', 'SimSun', serif",
          fontWeight: 900,
          fontSize: 640,
          lineHeight: 1,
          letterSpacing: `${-0.04 + creep * 0.05}em`,
          color: '#dbe8f8',
          opacity: land,
          transform: `translate(${-40 + creep * 30}px, -30px) scale(${1.25 - 0.25 * land})`,
          textShadow: `0 0 40px ${P.primary}`,
          whiteSpace: 'nowrap',
        }}
      >
        刹那
      </div>
    </AbsoluteFill>
  );
};

const Macro: React.FC = () => (
  <AbsoluteFill style={{transform: 'scale(2.4) translate(14%, -6%)', filter: 'brightness(0.8)'}}>
    <Media source={vid('draw_bg.mp4')} />
  </AbsoluteFill>
);

const Stand: React.FC<{seq?: boolean}> = ({seq}) => {
  const f = useCurrentFrame();
  const k = speedRamp(Math.max(0, f - CUT) / (FRAMES - CUT));
  return (
    <SandwichStage
      back={vid('draw_bg.mp4')}
      backFilter="brightness(0.62) saturate(0.85)"
      midBehind={<Word f={f} />}
      hero={seq ? <MatteSequence dir="draw_fg_seq" count={FRAMES} frame={f} /> : matte('draw_fg.webm')}
      heroLock
      front={<Bokeh count={7} blur={30} opacity={0.35} colors={[P.primary, P.ink]} />}
      camera={{x: -30 + k * 60, zoom: 1 + k * 0.05}}
      depth={{midBehind: 0.75}}
      drift={3}
    />
  );
};

const Shot: React.FC<{seq?: boolean}> = ({seq}) => {
  const f = useCurrentFrame();
  // one swell of the streak as the word lands; otherwise the lens just sits there
  const swell = Math.exp(-0.35 * Math.max(0, f - CUT)) * (f >= CUT ? 1 : 0);
  return (
    <ThemeProvider theme={theme}>
      <BeatProvider sheet={gridSheet(120, FPS, FRAMES)}>
        <CinemaOptics bloom={0.55} threshold={0.6} halation={0.3} halationColor={P.accent} flare={0.55 + swell * 0.45} flareThreshold={0.58} flareLength={220} flareColor={P.primary} vignette={0.5}>
          <WhipCut at={CUT} span={4} dir="left" from={<Macro />} to={<Stand seq={seq} />} />
        </CinemaOptics>
        <Letterbox open={1} color="#000" />
        <Grain />
      </BeatProvider>
    </ThemeProvider>
  );
};

export const Root: React.FC = () => (
  <>
    <Composition id="Sandwich" component={() => <Shot />} width={1920} height={1080} fps={FPS} durationInFrames={FRAMES} />
    <Composition id="SandwichSeq" component={() => <Shot seq />} width={1920} height={1080} fps={FPS} durationInFrames={FRAMES} />
  </>
);
