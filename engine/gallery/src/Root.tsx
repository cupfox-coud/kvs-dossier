// Arsenal gallery: one segment per part, with stand-in assets (public/hero.png, public/clip.mp4).
// Purpose: prove every part renders with PNG, video and 3D input and re-colours with the theme.
// Run: node kvs.mjs render gallery Gallery      (or tools/healthcheck.py)
import React from 'react';
import {AbsoluteFill, Composition, Sequence, useCurrentFrame} from 'remotion';
import {
  CineStage3D, GlassGlyphRain, LightCoreAstrolabe, MirrorLightTunnel,
  BeatProvider, Bokeh, Ease, FormulaField, Grain, gridSheet, GroundPlate, Halo, img, ImpactFrames, ImpactTitle, IsoCubeFlip, Letterbox,
  node, ParametricSculpture, PolygonTunnel, prog, RadarDossierCard, SandwichStage, SandwichText, ShaderLayer, Shake, SlantPanels, SpeedLines,
  speedRamp, Stage3D, StyleFlashCutter, SymbolVoxelCloud, TacticalHUD, Theme, ThemeProvider, TickerBand, useImageTexture, vid, VoronoiShatter, defaultFonts, cutsBetween,
} from '@arsenal';

const themes: Theme[] = [
  {name: 'A', palette: {base: '#e8e4d8', ink: '#14161c', primary: '#1f6f8b', accent: '#ffb000'}, fonts: defaultFonts, symbols: ['λ=c/f', 'Δp', '∇·v=0', 'ρgh', '∮', 'Re', 'ψ', 'ω²', '≈', '∂u/∂t'], lexicon: ['DEPTH', 'SONAR', 'TIDE', 'PHASE', 'DRIFT']},
  {name: 'B', palette: {base: '#101014', ink: '#f2efe6', primary: '#c8102e', accent: '#34e0a1'}, fonts: defaultFonts, symbols: ['♪', '♯', '𝄞', '4/4', '♭', 'ff', 'BPM', '~', '∿'], lexicon: ['GAIN', 'TEMPO', 'PITCH', 'LOOP', 'MIX']},
];
const FPS = 30;
const SEG = 45;
const HERO = img('hero.png');
const CLIP = vid('clip.mp4');

const Scene3D: React.FC<{f: number; colors: string[]}> = ({f, colors}) => (
  <ParametricSculpture form="bloom" colors={colors} open={prog(f, 0, 30, Ease.expoOut)} spin={speedRamp(f / 45) * 1.2} twist={f * 0.03} />
);

const Segments: React.FC<{theme: Theme}> = ({theme}) => {
  const P = theme.palette;
  const sheet = gridSheet(120, FPS, 2000);
  const seg: React.FC<{f: number}>[] = React.useMemo(() => [
    // 0 sandwich with PNG hero over video back
    ({f}) => (
      <SandwichStage
        back={CLIP}
        backFilter="brightness(0.6) saturate(0.7)"
        midBehind={<><Halo size={1.1} cy={0.48} color={P.base} /><SandwichText text="SANDWICH" color={P.primary} size={0.5} y={0.42} /></>}
        hero={HERO}
        rim={P.accent}
        front={<><Bokeh /><TacticalHUD reticle={[0.5, 0.4]} /></>}
        camera={{x: speedRamp(f / SEG) * 120 - 60, zoom: 1 + speedRamp(f / SEG) * 0.08}}
      />
    ),
    // 1 sandwich with 3D back and video hero node
    ({f}) => (
      <SandwichStage
        back={<><GroundPlate /><Stage3D camera={{position: [0, 0, 7]}}><Scene3D f={f} colors={[P.ink, P.primary, P.accent]} /></Stage3D></>}
        midBehind={<SandwichText text="DEPTH" mode="split" color={P.ink} size={0.7} />}
        hero={HERO}
        rim={P.primary}
        front={<FormulaField travel={f * 0.08} focus={9} depth={[1, 6]} count={14} />}
        camera={{x: -40 + speedRamp(f / SEG) * 80}}
      />
    ),
    // 2 lens on video
    ({f}) => <ShaderLayer source={CLIP} style="hatch" lens={{shape: 'ellipse', cx: 0.25 + speedRamp(f / SEG) * 0.5, cy: 0.5, rx: 0.2, ry: 0.32, ring: 5}} />,
    // 3 band lens on PNG over plate
    ({f}) => <><GroundPlate mode="dots" /><ShaderLayer source={HERO} fit="contain" style="blueprint" fill lens={{shape: 'band', pos: 0.15 + speedRamp(f / SEG) * 0.7, width: 0.3, angle: 0.25, ring: 4}} /></>,
    // 4 lens on 3D scene
    ({f}) => <><GroundPlate color={P.ink} ink={P.base} /><ShaderLayer source={node(<><ambientLight intensity={2} /><directionalLight position={[3, 5, 6]} intensity={2} /><Scene3D f={f} colors={[P.base, P.primary, P.accent]} /></>)} style="ascii" fill lens={{shape: 'rect', cx: 0.5, cy: 0.5, rx: 0.1 + speedRamp(f / SEG) * 0.3, ry: 0.36, ring: 4}} /></>,
    // 5 flash cutter on PNG (9 styles, 5 frames each)
    () => (
      <StyleFlashCutter
        source={HERO}
        fit="contain"
        cutFrames={[0, 5, 10, 15, 20, 25, 30, 35, 40]}
        cuts={[{style: 'benday'}, {style: 'stencil', palette: {base: P.primary, primary: P.base}}, {style: 'ascii'}, {style: 'blueprint'}, {style: 'riso'}, {style: 'pixel'}, {style: 'hatch'}, {style: 'silhouette', palette: {base: P.accent}}, {style: 'glitch'}]}
      />
    ),
    // 6 flash cutter on video
    () => <StyleFlashCutter source={CLIP} cutFrames={[0, 8, 15, 23, 30, 38]} cuts={[{style: 'film'}, {style: 'benday'}, {style: 'crt'}, {style: 'thermal'}, {style: 'lineart'}, {style: 'glitch'}]} />,
    // 7 voxel cloud + tunnel
    ({f}) => (
      <><GroundPlate color={P.ink} ink={P.base} mode="lines" />
        <Stage3D camera={{position: [0, 0, 9 - speedRamp(f / SEG) * 2]}}>
          <PolygonTunnel colors={[P.primary, P.base, P.accent]} fade={P.ink} travel={Ease.expoInOut(f / SEG) * 30} roll={f * 0.01} />
          <SymbolVoxelCloud text="动势∑KVS" colors={[P.base, P.primary, P.accent]} assemble={f / 30} explode={(f - 36) / 9} size={7} />
        </Stage3D></>
    ),
    // 8 iso cubes
    ({f}) => <><GroundPlate /><Stage3D camera={{ortho: 5, position: [0, 0, 30]}} lights={false}><IsoCubeFlip progress={Ease.quartInOut(f / SEG)} faces={[P.primary, P.ink, P.base]} cols={26} rows={26} /></Stage3D></>,
    // 9 voronoi shatter with texture
    ({f}) => <Shatter f={f} />,
    // 10 title + panels
    ({f}) => f < 22 ? <ImpactTitle lines={['IMPACT', 'TITLE']} flips={[6, 12, 18]} sub="POSITIVE / NEGATIVE" kicker="KVS GALLERY" /> : <Sequence from={22}><SlantPanels panels={[{source: CLIP}, {source: HERO, tint: P.primary}, {source: CLIP}, {source: HERO}]} /><TickerBand text="SLANT PANELS" /></Sequence>,
    // 11 dossier card with PNG, then video hero
    ({f}) => <RadarDossierCard hero={HERO} title="Dossier" subtitle="NEW ENTRY" code="KVS-011" bleedWord="RADAR" cjk="高密度档案卡" stats={[{label: 'PWR', value: 0.9}, {label: 'SPD', value: 0.6}, {label: 'RNG', value: 0.8}, {label: 'TEC', value: 0.7}, {label: 'DEF', value: 0.45}, {label: 'LCK', value: 0.75}]} facts={[['CLASS', 'S-RANK'], ['ORIGIN', 'CODE NATIVE'], ['MASS', '12.4 KG'], ['RANGE', '300 M']]} tags={['TRANSPARENT PNG', 'TK66 CLIP', '3D SCENE']} flips={[30]} />,
  ], [theme]);
  const frame = useCurrentFrame();
  return (
    <BeatProvider sheet={sheet}>
      <ThemeProvider theme={theme}>
        <AbsoluteFill style={{background: P.base}}>
          {seg.map((S, i) => (
            <Sequence key={i} from={i * SEG} durationInFrames={SEG}>
              <Shake drift={4} onBeat={i === 0 ? 8 : 0}><Inner S={S} /></Shake>
              {i === 2 ? <Letterbox open={prog(frame - i * SEG, 0, 20, Ease.expoOut)} /> : null}
              {i === 9 ? <SpeedLines opacity={0.25} /> : null}
              <ImpactFrames at={[0]} mode={i % 2 ? 'white' : 'primary'} length={1} />
            </Sequence>
          ))}
          <Grain />
        </AbsoluteFill>
      </ThemeProvider>
    </BeatProvider>
  );
};
const Inner: React.FC<{S: React.FC<{f: number}>}> = ({S}) => {
  const f = useCurrentFrame();
  return <S f={f} />;
};
const Shatter: React.FC<{f: number}> = ({f}) => {
  const map = useImageTexture('plate.jpg');
  return <><GroundPlate mode="dots" /><Stage3D camera={{position: [0, 0, 6.2]}} lights={false}><VoronoiShatter progress={Math.max(0, (f - 8) / 37)} map={map} impact={[0.4, 0.5]} /></Stage3D></>;
};


// Cinema-grade 3D (cine.tsx): one composition per part, so `kvs.mjs frames gallery Cine 20,75,130` gives the three looks.
const CINE = 60;
const CineReel: React.FC = () => {
  const f = useCurrentFrame();
  const k = Math.floor(f / CINE);
  const t = (f % CINE) / CINE;
  const e = Ease.expoOut(t);
  const gold = '#d6a756';
  return (
    <AbsoluteFill style={{background: '#030305'}}>
      {k === 0 ? (
        <CineStage3D camera={{position: [2.6 - e * 0.9, -3.4 + e * 0.6, 7.6 - e * 0.8], lookAt: [0.2, 0, 0], fov: 38}} env={{rim: '#5fd2ff'}} bloom={{strength: 0.5, radius: 0.6, threshold: 1}} dof={{focus: 8.3 - e * 0.7, aperture: 0.0022, maxblur: 0.007}}>
          <LightCoreAstrolabe metal={gold} metal2="#aeb6c0" core="#ffd9a6" open={Ease.quartOut(Math.min(1, t * 1.4))} spin={speedRamp(t) * 1.4} needle={speedRamp(t) * 0.8} scale={-speedRamp(t) * 0.5} coreGain={1 + e * 0.5} rayTurn={t * 0.3} />
        </CineStage3D>
      ) : k === 1 ? (
        <CineStage3D camera={{position: [0, 0, 8], lookAt: [0, 0, 0], fov: 42}} env={{rim: '#7fe0ff', key: '#eaf6ff'}} exposure={1.3} bloom={{strength: 0.6, radius: 0.7, threshold: 1}} dof={{focus: 6.5, aperture: 0.003, maxblur: 0.012}}>
          <GlassGlyphRain position={[0, 0, 5]} count={110} area={[15, 9, 14]} size={0.95} symbols={['∑', '∂', 'λ', '∮', 'π', '守', '飞', '∇', 'ψ', '≈', 'Δ', '∞']} fall={speedRamp(t) * 5} tumble={speedRamp(t) * 2.2} burst={Math.max(0, (t - 0.72) / 0.28)} />
        </CineStage3D>
      ) : (
        <CineStage3D camera={{position: [0.25, -0.2, 1], lookAt: [0, 0, -30], fov: 62, roll: t * 0.25}} haze={0.035} bloom={{strength: 0.55, radius: 0.6, threshold: 1}}>
          <MirrorLightTunnel sides={6} metal={gold} lights={['#ffd27a', '#fff3d6', '#ff9a3d']} core="#fff0c8" travel={Ease.expoInOut(t) * 26} />
        </CineStage3D>
      )}
      <Grain />
    </AbsoluteFill>
  );
};

export const Root: React.FC = () => (
  <>
    <Composition id="Gallery" component={() => <Segments theme={themes[0]} />} width={1920} height={1080} fps={FPS} durationInFrames={SEG * 12} />
    <Composition id="GalleryB" component={() => <Segments theme={themes[1]} />} width={1920} height={1080} fps={FPS} durationInFrames={SEG * 12} />
    <Composition id="Cine" component={CineReel} width={1920} height={1080} fps={FPS} durationInFrames={CINE * 3} />
  </>
);
