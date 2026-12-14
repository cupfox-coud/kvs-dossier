// FATHOM · 3C · one sentence, one poster per beat, all of it print:
//   beat 1  fog   10 994   ink plate over a misregistered teal plate, dots climbing the figures
//   beat 2  ink   METRES   cut into slabs that slide against each other, solid / outline
//   beat 3  ink   BELOW    a wall of isometric cubes rolls in from the left; the word is the lit cubes
//   beat 4  fog   BELOW    a second wave turns every cube a third of a circle and swaps the inks; on its last half-beat the wall
//                          opens from where she will stand, so the beat itself already belongs to the next shot
// The cubes are flat drawing (rhombille tiling: three rhombi per hexagon), so a 120 degree turn lands exactly on itself.
// WALL says when it opens: OPEN frames before the cut the paper behind the cubes is gone, TAIL frames after it the last one is.
import React, {useMemo} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {clamp01, Ease, GroundPlate, hash2, lerp, mix, ratchet, Shake, speedRamp, useBeat, useTheme} from '@arsenal';
import type {Palette} from '@arsenal';
import {Big, BigClip, dotPath, env, H, InkBar, Mono, Reg, Scale, Svg, Ticks, W, widthAt} from './kit';

const fitH = (text: string, w: number, fam: string) => w / widthAt(text, 1, fam);

// beat 1 --------------------------------------------------------------------------------------
const Figures: React.FC<{t: number; C: Palette}> = ({t, C}) => {
  const theme = useTheme();
  const w = 1964;
  const h = fitH('10 994', w, theme.fonts.display);
  const y = 92;
  const box: [number, number, number, number] = [-22, y, w, h];
  const slam = (late: number) => (i: number) => {
    const p = Ease.expoOut(clamp01((t + 2.2 - late - i * 0.5) / 7));
    return {y: (i % 2 ? 1 : -1) * 760 * (1 - p)};
  };
  const slip = 15 + 44 * Math.exp(-0.3 * t) + t * 0.3;
  const dots = useMemo(() => dotPath({box: [0, 300, W, 560], cell: 15, ang: 0.5236, tone: (_x, v) => clamp01((v - 400) / 380) * 1.05}), []);
  const facts: [string, string][] = [['36 070', 'FEET'], ['6 012', 'FATHOMS'], ['1 086', 'BAR'], ['14.6', 'SECONDS OF ECHO']];
  return (
    <AbsoluteFill style={{background: C.base}}>
      <GroundPlate color={C.base} ink={C.ink} mode="lines" cell={26} vignette={0} shift={[t * 1.4, 0]} />
      <Svg>
        <defs>
          <BigClip id="c3-fig" text="10 994" box={box} />
        </defs>
        <g transform={`translate(${-slip} ${slip * 0.72})`}>
          <Big text="10 994" box={box} fill={C.primary} char={slam(1.2)} />
        </g>
        <g style={{mixBlendMode: 'multiply'}}>
          <Big text="10 994" box={box} fill={C.ink} char={slam(0)} />
        </g>
        {t > 3 ? (
          <g clipPath="url(#c3-fig)">
            <path d={dots} fill={C.primary} transform={`translate(0 ${lerp(420, 0, Ease.expoOut(clamp01((t - 3) / 7))) - t * 1.2})`} />
          </g>
        ) : null}
        <rect x={54} y={y + h + 34} width={W - 108} height={5} fill={C.ink} />
        <Big text="METRES" box={[54, y + h + 66, null, 136]} fill={C.ink} />
        {facts.map(([n, u], i) => {
          const p = Ease.backOut(clamp01((t - 1 - i) / 6));
          return (
            <g key={u} transform={`translate(${680 + i * 300} ${y + h + 66 + (1 - p) * 60})`} opacity={p > 0 ? 1 : 0}>
              <line x1={-24} x2={-24} y1={0} y2={136} stroke={C.ink} strokeWidth={1.6} />
              <Big text={n} box={[0, 0, null, 74]} fill={i === 3 ? C.primary : C.ink} />
              <text x={0} y={128} fontFamily={theme.fonts.mono} fontWeight={600} fontSize={17} letterSpacing={2.6} fill={C.ink}>
                {u}
              </text>
            </g>
          );
        })}
        <Reg x={W - 54} y={58} color={C.ink} r={13} />
        <Reg x={W - 54 - slip * 0.6} y={58 + slip * 0.4} color={C.primary} r={13} />
        <InkBar x={W / 2 - 64} y={46} s={24} colors={[C.ink, mix(C.ink, C.primary, 0.5), C.primary, mix(C.primary, C.base, 0.5), C.accent]} />
      </Svg>
      <Mono at={[54, 46]} size={15} weight={600} color={C.ink}>{'CHALLENGER DEEP   11°21′N  142°12′E'}</Mono>
    </AbsoluteFill>
  );
};

// beat 2 --------------------------------------------------------------------------------------
const SLABS = 7;
const Metres: React.FC<{t: number; C: Palette; turn: number}> = ({t, C, turn}) => {
  const theme = useTheme();
  const w = 1812;
  const h = fitH('METRES', w, theme.fonts.display);
  const y0 = (H - h) / 2 + 6;
  const sh = h / SLABS;
  const nudge = 7; // keeps the cuts off the horizontal strokes of S and E
  const open = 1 - speedRamp(clamp01((t + 1) / 15), {hit: 0.42, drift: 0.16});
  return (
    <AbsoluteFill style={{background: C.ink}}>
      <GroundPlate color={C.ink} ink={C.base} mode="grid" cell={60} vignette={0} shift={[0, t * 2]} />
      <Svg>
        <Scale cx={1500} cy={H / 2} r={760} inner={640} color={C.primary} n={240} turn={turn} sw={1.6} />
        <defs>
          {Array.from({length: SLABS}).map((_, i) => (
            <clipPath key={i} id={`c3-s${i}`}>
              <rect x={-900} y={y0 + i * sh + (i === 0 ? -8 : nudge)} width={W + 1800} height={sh + (i === 0 ? 8 + nudge : i === SLABS - 1 ? 12 : 0)} />
            </clipPath>
          ))}
        </defs>
        {Array.from({length: SLABS}).map((_, i) => {
          const dir = i % 2 ? 1 : -1;
          const dx = dir * (14 + open * (420 + 260 * hash2(i, 9)));
          const solid = i % 2 === 0;
          return (
            <g key={i} transform={`translate(${dx} 0)`}>
              <g clipPath={`url(#c3-s${i})`}>
                <Big text="METRES" box={[54, y0, w, h]} fill={solid ? C.base : C.primary} />
              </g>
              <line x1={-900} x2={W + 900} y1={y0 + i * sh + nudge} y2={y0 + i * sh + nudge} stroke={C.ink} strokeWidth={i ? 6 : 0} />
            </g>
          );
        })}
        {/* the reading line runs down one slab per two frames and stops on the last cut */}
        {(() => {
          const y = y0 + nudge + sh * lerp(0, SLABS - 2, Ease.quartOut(clamp01((t + 1) / 12)));
          return (
            <g>
              <line x1={0} x2={W} y1={y} y2={y} stroke={C.accent} strokeWidth={4} />
              <path d={`M${W - 54} ${y - 16}L${W - 24} ${y}L${W - 54} ${y + 16}Z`} fill={C.accent} />
            </g>
          );
        })()}
        <Ticks x={54} y={H - 108} len={W - 108} step={18.1} color={C.base} size={[12, 28]} major={10} shift={t * 5} sw={1.7} />
      </Svg>
      <Mono at={[54, 54]} size={16} weight={600} color={C.base}>{'1 METRE = 0.546 807 FATHOM\nONE FATHOM = TWO OPEN ARMS'}</Mono>
      <Mono at={[W - 54, 54]} right size={16} weight={600} color={C.base}>{'P = ρgh\nρ = 1 025 kg m⁻³'}</Mono>
    </AbsoluteFill>
  );
};

// beats 3 and 4 --------------------------------------------------------------------------------
const R = 92;
const DX = Math.sqrt(3) * R;
const DY = 1.5 * R;
type Cell = {x: number; y: number; i: number; d: number; u: number};
const CELLS: Cell[] = (() => {
  const out: Cell[] = [];
  let i = 0;
  for (let r = -1; r * DY < H + 2 * R; r++)
    for (let c = -1; c * DX < W + 1.5 * DX; c++) {
      const x = c * DX + (r & 1 ? DX / 2 : 0);
      const y = r * DY + 34;
      out.push({x, y, i, d: (x + 0.42 * y) / (W + 0.42 * H), u: hash2(i, 77)});
      i++;
    }
  return out;
})();
const at = (deg: number) => `${(Math.cos((deg * Math.PI) / 180) * (R + 0.6)).toFixed(2)} ${(Math.sin((deg * Math.PI) / 180) * (R + 0.6)).toFixed(2)}`;
const FACES = [`M0 0L${at(210)}L${at(270)}L${at(330)}Z`, `M0 0L${at(90)}L${at(150)}L${at(210)}Z`, `M0 0L${at(330)}L${at(30)}L${at(90)}Z`];
const LAMP = 123; // the one lit cube, bottom left, clear of the word
export const WALL = {open: 7, tail: 3};
const EYE = [0.622 * W, 0.4 * H]; // her helmet on the first frame of 3D

const Wall: React.FC<{f: number; wall: number; flip: number; len: number; C: Palette; clip?: string; word: boolean}> = ({f, wall, flip, len, C, clip, word}) => {
  const dark = [mix(C.ink, C.primary, 0.62), mix(C.ink, C.primary, 0.28), C.ink];
  const light = [C.base, mix(C.base, C.primary, 0.34), mix(C.base, C.primary, 0.72)];
  return (
    <g clipPath={clip}>
      {CELLS.map((c) => {
        const p = clamp01((f - wall + 2.4 - c.d * 9) / 6);
        if (p <= 0) return null;
        const q = f < flip ? 0 : clamp01((f - flip + 1.6 - c.d * 5) / 4); // nothing turns before the beat
        const away = Math.hypot((c.x - EYE[0]) / W, (c.y - EYE[1]) / H) / 0.88;
        const o = clamp01((f - (len - WALL.open) - away * 4.2 - c.u * 1.1) / 3.8);
        const scale = Ease.backOut(p, 1.1) * (1 - 0.2 * Math.sin(Math.PI * q)) * (1 - Ease.quartIn(o));
        if (scale <= 0.01) return null;
        const turn = -120 * (1 - Ease.quartOut(p)) + 120 * Ease.expoInOut(q) + 60 * Ease.quartIn(o);
        const lit = word !== q > 0.5;
        const tone = lit ? light : dark;
        return (
          <g key={c.i} transform={`translate(${c.x.toFixed(2)} ${c.y.toFixed(2)}) rotate(${turn.toFixed(2)}) scale(${scale.toFixed(3)})`}>
            {FACES.map((d, k) => (
              <path key={k} d={d} fill={c.i === LAMP && k === 0 && !word ? C.accent : tone[k]} />
            ))}
            {/* engraved shading: the side face is ruled, the far face dotted */}
            <path d={FACES[1]} fill={`url(#c3-rule-${lit ? 'l' : 'd'})`} />
            <path d={FACES[2]} fill={`url(#c3-dot-${lit ? 'l' : 'd'})`} />
            <path d={FACES.join('')} fill="none" stroke={C.ink} strokeWidth={2.4} strokeLinejoin="round" />
          </g>
        );
      })}
    </g>
  );
};

const Below: React.FC<{f: number; wall: number; flip: number; len: number; C: Palette}> = ({f, wall, flip, len, C}) => {
  const theme = useTheme();
  const w = 1830;
  const h = Math.min(fitH('BELOW', w, theme.fonts.display), 800);
  const drift = 10 * speedRamp(clamp01((f - wall) / (len - wall)), {hit: 0.2, drift: 0.6});
  const box: [number, number, number, number] = [(W - w) / 2, (H - h) / 2 - 8 + drift * 0.4, w, h];
  return (
    <AbsoluteFill style={{transform: `scale(${1 + drift * 0.002})`}}>
      <Svg>
        <defs>
          <BigClip id="c3-below" text="BELOW" box={box} />
          {(['l', 'd'] as const).map((k) => (
            <React.Fragment key={k}>
              <pattern id={`c3-rule-${k}`} width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
                <rect width={9} height={2.2} fill={k === 'l' ? C.primary : C.primary} fillOpacity={k === 'l' ? 0.75 : 0.6} />
              </pattern>
              <pattern id={`c3-dot-${k}`} width={11} height={11} patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
                <circle cx={5.5} cy={5.5} r={k === 'l' ? 2.6 : 1.9} fill={k === 'l' ? C.ink : C.primary} fillOpacity={k === 'l' ? 0.55 : 0.7} />
              </pattern>
            </React.Fragment>
          ))}
        </defs>
        <Wall f={f} wall={wall} flip={flip} len={len} C={C} word={false} />
        <Wall f={f} wall={wall} flip={flip} len={len} C={C} word clip="url(#c3-below)" />
        {/* a contour where the word sits, drawn once the wave has passed */}
        {f > wall + 7 && f < len - WALL.open + 2 ? <Big text="BELOW" box={box} fill="none" stroke={C.ink} sw={7} opacity={clamp01((f - wall - 7) / 3) * (1 - clamp01((f - len + WALL.open) / 2))} /> : null}
      </Svg>
    </AbsoluteFill>
  );
};

export const ShotTitle: React.FC<{len: number; flips: number[]}> = ({len, flips}) => {
  const f = useCurrentFrame();
  const C = useTheme().palette;
  const beat = useBeat();
  const [metres, wall, flip] = flips;
  const covered = f > wall + 14;
  return (
    <AbsoluteFill style={{background: f >= len - WALL.open ? undefined : C.ink, overflow: 'hidden'}}>
      <Shake hits={[0, ...flips]} amp={12} seed={36} overscan={1.014}>
        {f < metres ? <Figures t={f} C={C} /> : covered ? null : <Metres t={f - metres} C={C} turn={ratchet(beat, 0.5, 6)} />}
        {f >= wall ? <Below f={f} wall={wall} flip={flip} len={len} C={C} /> : null}
      </Shake>
      {f >= wall + 4 && f < len - WALL.open ? (
        <AbsoluteFill>
          <Mono at={[54, 50 - 70 * env(f, [wall + 4], 0.7)]} size={16} weight={600} color={f >= flip ? C.ink : C.base} style={{background: f >= flip ? C.base : C.ink, border: `2px solid ${f >= flip ? C.ink : C.base}`, padding: '7px 14px'}}>
            {'1 CUBE = 100 m'}
          </Mono>
          <Mono at={[W - 54, H - 92 + 70 * env(f, [wall + 4], 0.7)]} right size={16} weight={600} color={f >= flip ? C.ink : C.base} style={{background: f >= flip ? C.base : C.ink, border: `2px solid ${f >= flip ? C.ink : C.base}`, padding: '7px 14px'}}>
            {'SEA LEVEL  + 10 994 m'}
          </Mono>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
