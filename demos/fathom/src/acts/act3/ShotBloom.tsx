// FATHOM · 3B · the bloom (bars 9 and 10, up to the half of bar 10). TK66 clip_bloom, never bare:
//   world D  the clip in the film's inks, living lime kept; CONTACT in outline; the bright bells pass IN FRONT of the letters
//   world L  the same frame as a two-ink negative plate on fog paper; CONTACT solid ink behind a fog keyline (black bells and
//            black letters never touch), and the bells light up again where they pass inside a letter
//   the sonar window shows L inside D and steps along the word, two letters per beat
//   on the bar the sheet is cut into five panels, D / L alternating, sliding against each other; they swap on the next beat
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {clamp01, Ease, ImpactFrames, lerp, prog, rgba, Shake, speedRamp, useTheme} from '@arsenal';
import {ClipFx} from './fx';
import type {View} from './fx';
import {Big, BigClip, Border, EdgeScreen, env, H, inkOf, Mono, Reg, Snow, Svg, Ticks, W} from './kit';

const CLIP = 'clip_bloom.mp4';
const SRC: [number, number] = [9, 90];
const BOX: [number, number, number, number] = [54, 262, W - 108, 556];
const PANELS = 5;

/** Left and right ink edge of every letter of CONTACT, in px. */
const useLetters = () => {
  const fam = useTheme().fonts.display;
  const k = inkOf('CONTACT', fam);
  const sx = BOX[2] / (k.l + k.r);
  const xs = k.xk.map((x) => BOX[0] + (x + k.l) * sx);
  return (i: number, j: number): [number, number] => [xs[i] - 12, j >= 6 ? BOX[0] + BOX[2] + 16 : xs[j + 1] + 4];
};

/** The word breathes on the swell, the same in both worlds. */
const sway = (f: number) => 5 * Math.sin(f / 13);

const WorldD: React.FC<{at: number; view: View; dy?: number; k: number; f: number}> = ({at, view, dy = 0, k, f}) => {
  const C = useTheme().palette;
  return (
    <AbsoluteFill style={{background: C.ink}}>
      <ClipFx clip={CLIP} at={at} mode="grade" view={view} gain={1.12} gamma={0.92} lime={1} limeT={0.1} />
      <Svg>
        <Big text="CONTACT" kern box={[BOX[0], BOX[1] + dy + sway(f), BOX[2], BOX[3]]} stroke={C.base} sw={6} fill="none" char={(i) => ({y: 170 * k * (1 + 0.28 * Math.abs(i - 3))})} />
      </Svg>
      {/* same frame, only its bright bodies: the bells swim in front of the type */}
      <ClipFx clip={CLIP} at={at} mode="key" view={view} gain={1.12} gamma={0.92} lime={1} limeT={0.1} keyRange={[0.36, 0.5]} />
    </AbsoluteFill>
  );
};

const WorldL: React.FC<{at: number; view: View; dy?: number; f: number}> = ({at, view, dy = 0, f}) => {
  const C = useTheme().palette;
  const box: [number, number, number, number] = [BOX[0], BOX[1] + dy + sway(f), BOX[2], BOX[3]];
  return (
    <AbsoluteFill style={{background: C.base}}>
      <ClipFx clip={CLIP} at={at} mode="plate" view={view} gain={1.15} gamma={0.95} cell={10} />
      <Svg>
        <defs>
          <BigClip id="a3-contact" text="CONTACT" box={box} />
        </defs>
        <Big text="CONTACT" kern box={box} fill={C.ink} stroke={C.base} sw={34} />
        <Big text="CONTACT" kern box={box} fill={C.ink} />
      </Svg>
      <AbsoluteFill style={{clipPath: 'url(#a3-contact)'}}>
        <ClipFx clip={CLIP} at={at} mode="key" view={view} gain={1.12} gamma={0.92} lime={1} limeT={0.1} keyRange={[0.4, 0.56]} />
      </AbsoluteFill>
      {/* the contour goes over the bells: a letter is never open at the edge */}
      <Svg>
        <Big text="CONTACT" kern box={box} fill="none" stroke={C.ink} sw={12} />
      </Svg>
    </AbsoluteFill>
  );
};

export const ShotBloom: React.FC<{len: number; beats: number[]; bar: number}> = ({len, beats, bar}) => {
  const f = useCurrentFrame();
  const C = useTheme().palette;
  const letters = useLetters();
  let n = 0;
  for (let i = 0; i < beats.length; i++) if (f >= beats[i]) n = i;
  const t = f - beats[n];
  const q = clamp01(t / ((beats[n + 1] ?? len) - beats[n]));
  // the clip surges on every beat and eases out of it
  const per = (SRC[1] - SRC[0]) / beats.length;
  const at = SRC[0] + per * (n + 0.62 * Ease.quartOut(q) + 0.38 * q);
  const inBar = f >= bar;
  const p = speedRamp(f / len, {hit: 0.2, drift: 0.55});
  const base: View = {x: lerp(0.02, -0.018, p), y: lerp(-0.012, 0.012, p), zoom: 1.16 + 0.07 * p + 0.05 * env(f, beats, 0.4)};

  // ---- window: two letters per beat
  const stops: [number, number][] = [letters(0, 1), letters(2, 3), letters(4, 5), letters(5, 6)];
  const slide = speedRamp(clamp01((t + 1) / 14), {hit: 0.3, drift: 0.03});
  const here = stops[Math.min(n, 3)];
  const prev = stops[Math.max(0, Math.min(n, 3) - 1)];
  const wx0 = lerp(n ? prev[0] : -320, here[0], slide);
  const wx1 = lerp(n ? prev[1] : -40, here[1], speedRamp(clamp01((t + 2) / 14), {hit: 0.22, drift: 0.02}));
  const win = {x: wx0, y: 96, w: wx1 - wx0, h: H - 192};

  // ---- panels after the bar
  const swap = n >= beats.length - 1 && inBar;
  const pw = W / PANELS;
  const open = prog(f, len - 7, 7, Ease.expoIn) * (pw / 2 + 2);
  const off = inBar ? (swap ? -1 : 1) * (34 + 62 * speedRamp(clamp01(t / 14), {hit: 0.4, drift: 0.25})) : 0;
  const clip = (which: 0 | 1, grow: number) => {
    let d = '';
    for (let i = 0; i < PANELS; i++) if ((i + (swap ? 1 : 0)) % 2 === which) d += `M${i * pw - grow} 0H${(i + 1) * pw + grow}V${H}H${i * pw - grow}Z`;
    return `path('${d}')`;
  };
  const shiftV = (px: number): View => ({...base, y: base.y + px / H / base.zoom});
  const count = Math.round(lerp(1, 208, Ease.quartOut(clamp01(f / (len - 12)))));

  return (
    <AbsoluteFill style={{background: C.ink, overflow: 'hidden'}}>
      <Shake hits={beats} amp={inBar ? 12 : 7} seed={35} overscan={1.012}>
        {inBar ? (
          <AbsoluteFill>
            <AbsoluteFill style={{clipPath: clip(0, 0)}}>
              <WorldD at={at} view={shiftV(-off)} dy={-off} k={0} f={f} />
            </AbsoluteFill>
            <AbsoluteFill style={{clipPath: clip(1, open)}}>
              <WorldL at={at} view={shiftV(off)} dy={off} f={f} />
            </AbsoluteFill>
            <Svg>
              {Array.from({length: PANELS + 1}).map((_, i) => (
                <line key={i} x1={i * pw} x2={i * pw} y1={0} y2={H} stroke={C.ink} strokeWidth={5} />
              ))}
              {Array.from({length: PANELS}).map((_, i) => {
                const dark = (i + (swap ? 1 : 0)) % 2 === 0;
                const c = dark ? C.base : C.ink;
                return (
                  <g key={i} transform={`translate(${i * pw} 0)`}>
                    <Ticks x={5} y={110} len={H - 220} step={15} vertical color={c} size={[7, 15]} shift={(dark ? -1 : 1) * off * 1.6} />
                  </g>
                );
              })}
            </Svg>
            {Array.from({length: PANELS}).map((_, i) => {
              const dark = (i + (swap ? 1 : 0)) % 2 === 0;
              return (
                <Mono key={i} at={[i * pw + 26, dark ? 48 : H - 104]} size={14} weight={600} color={dark ? C.base : C.ink} style={{background: dark ? C.ink : C.base, padding: '5px 11px 6px'}}>
                  {`${String(i + 1).padStart(2, '0')}  ${dark ? ['478 nm', '490 nm', '555 nm', '520 nm', '478 nm'][i] : 'NEGATIVE'}\n${['BELL', 'ECHO', 'NEAREST', 'ECHO', 'SWARM'][i]} ${String(count - i * 7).padStart(3, '0')}`}
                </Mono>
              );
            })}
          </AbsoluteFill>
        ) : (
          <AbsoluteFill>
            <WorldD at={at} view={base} k={env(f, [0], 0.5)} f={f} />
            <AbsoluteFill style={{clipPath: `inset(${win.y}px ${W - win.x - win.w}px ${H - win.y - win.h}px ${win.x}px)`}}>
              <WorldL at={at} view={base} f={f} />
            </AbsoluteFill>
            <Snow f={f} n={46} seed={12} color={C.base} rise={-1.1} />
            <Svg>
              <rect x={win.x} y={win.y} width={win.w} height={win.h} fill="none" stroke={C.accent} strokeWidth={4} />
              <Ticks x={win.x + win.w + 8} y={win.y} len={win.h} step={12} vertical color={C.accent} size={[7, 15]} shift={-f * 2.2 - 40 * env(f, beats, 0.3)} />
              {[[win.x, win.y], [win.x + win.w, win.y + win.h]].map(([x, y], i) => (
                <Reg key={i} x={x} y={y} r={15} color={C.accent} sw={2} />
              ))}
              {/* the tabs stay clear of the neat line when the window stands at the sheet's edge */}
              <rect x={Math.max(win.x, 46)} y={win.y - 34} width={196} height={30} fill={C.accent} />
              <rect x={Math.min(win.x + win.w, W - 46) - 128} y={win.y + win.h + 5} width={128} height={30} fill={C.accent} />
            </Svg>
            <Mono at={[Math.max(win.x, 46) + 11, win.y - 31]} size={15} weight={600} color={C.ink} track={0.1}>{`WINDOW 0${n + 1}/04`}</Mono>
            <Mono at={[Math.min(win.x + win.w, W - 46) - 117, win.y + win.h + 8]} size={15} weight={600} color={C.ink} track={0.1}>{`${[478, 490, 520, 555][Math.min(n, 3)]} nm`}</Mono>
          </AbsoluteFill>
        )}
      </Shake>
      {inBar ? null : (
        <>
          <EdgeScreen o={0.8} />
          <Border color={rgba(C.base, 0.8)} shift={f * 2 + 90 * p} labels={false} />
          {/* ink tabs in line with the window's own tabs: bells drift behind them. The first waits until the word has risen past it */}
          {f >= 4 ? <Mono at={[46, 995]} size={14} weight={600} color={C.base} style={{background: C.ink, padding: '4px 11px'}}>{`ECHO ${String(count).padStart(3, '0')} / 208 AT −10 994 m`}</Mono> : null}
          <Mono at={[W - 46, 57]} right size={14} weight={600} color={C.base} style={{background: C.ink, padding: '4px 11px'}}>LIVING LIGHT</Mono>
        </>
      )}
      <ImpactFrames at={[0]} mode="duotone" length={1} />
      <ImpactFrames at={[bar]} mode="invert" length={1} />
    </AbsoluteFill>
  );
};
