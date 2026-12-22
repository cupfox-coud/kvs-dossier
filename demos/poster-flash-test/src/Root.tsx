// Proof run for PosterFlashRun: the eight poster-grade flash looks on one figure, in one film's 3+1 palette.
//
// Assets: two cutouts in different poses and one scene still that a film already has (no generation), copied to
//   demos/poster-flash-test/public/hero_a.png, hero_b.png, scene.jpg
// Stills (one per poster, entrance finished):
//   node engine/kvs.mjs frames demos/poster-flash-test Posters 5,11,17,23,29,35,41,47 demos/poster-flash-test/out/stills
// Run:
//   node engine/kvs.mjs render demos/poster-flash-test Posters demos/poster-flash-test/out/posters.mp4
import React from 'react';
import {AbsoluteFill, Composition} from 'remotion';
import {BeatProvider, CinemaOptics, defaultFonts, Grain, gridSheet, PosterArt, PosterFlashRun, POSTERS, Theme, ThemeProvider} from '@arsenal';

const FPS = 30;
const EACH = 6; // 0.2 s per poster
const theme: Theme = {
  name: 'setsuna',
  palette: {base: '#E6E8EA', ink: '#0D0E11', primary: '#5B6875', accent: '#D8233A'},
  fonts: defaultFonts,
  symbols: ['1/8000s', 'ƒ/1.4 · ISO 3200', '刃長 2尺4寸', '銘 刹那', 'TC 00:00:00:01', 'F0001 → F1000'],
  lexicon: ['SETSUNA', 'ONE SECOND · 1000 FRAMES', 'SHUTTER', 'DRAW'],
};
const arts: PosterArt[] = [
  {hero: 'hero_a.png', scene: 'scene.jpg', focus: {x: 0.63, y: 0.21}},
  {hero: 'hero_b.png', scene: 'scene.jpg', focus: {x: 0.4, y: 0.27}},
];
const copy = {title: 'SETSUNA', cjk: '刹那', sub: 'ONE SECOND · 1000 FRAMES', code: 'N°003'};

const Posters: React.FC = () => (
  <ThemeProvider theme={theme}>
   <BeatProvider sheet={gridSheet(150, FPS, POSTERS.length * EACH)}>
    <AbsoluteFill style={{background: theme.palette.ink}}>
      <CinemaOptics bloom={0.25} halation={0.12} flare={0} vignette={0.18}>
        <PosterFlashRun arts={arts} cutFrames={POSTERS.map((_, i) => i * EACH)} copy={copy} seed={3} />
      </CinemaOptics>
      <Grain amount={0.05} />
    </AbsoluteFill>
   </BeatProvider>
  </ThemeProvider>
);

export const Root: React.FC = () => <Composition id="Posters" component={Posters} durationInFrames={POSTERS.length * EACH} fps={FPS} width={1920} height={1080} />;
