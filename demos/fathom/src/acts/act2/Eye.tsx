// FATHOM · ACT 2 · 2C "the eye" (f405-453), clip_visor.
// Two plates with the depth printed across them slam shut over 2B, open on closed lashes, snap wide when the eyes
// open on the bar, shear on beat 13, then swallow everything into one line for the vacuum.
// The clip has a breathing mask our hero does not wear. The lower plate therefore never goes below source y = SAFE
// (a few px into the top of the mask arc) and carries a tab over that arc, so the mask cannot appear.
import React from 'react';
import {AbsoluteFill, Freeze} from 'remotion';
import {Ease, ShaderLayer, clamp01, hash2, lerp, mix, prog, punch, rgba, speedRamp, useTheme, vid} from '@arsenal';
import {DepthFigure} from './Furniture';
import {H, IRIS_L, IRIS_R, IRIS_R0, Pt, W} from './track';
import {T2, barAt, env, metres} from './clock';

const VISOR = vid('clip_visor.mp4');
const SAFE = 566; // lowest source row the plate edge may reveal (mask arc starts at 556, covered by the tab)
const AXIS = 970; // source x between the eyes
const MID = H / 2;

type Shot = {f: number; t: T2; depth: number};

/** Source frame: lids stay down until the bar, are half open ON the bar, wide two frames later, then hold. */
const srcAt = (f: number, t: T2) =>
  f < t.open ? Math.max(0, f - t.c) : 17 + 8 * Ease.quartOut(clamp01((f - t.open + 1) / 7)) + 22 * Ease.quartInOut(clamp01((f - t.open - 2) / (t.end - t.open - 2)));

/** Edges of the two plates (px) and the zoom of the picture between them. */
export const slitAt = (f: number, t: T2) => {
  if (f < t.c) {
    const p = prog(f, t.c - 9, 8, Ease.quartIn);
    return {top: lerp(-60, MID - 3, p), bottom: lerp(H + 60, MID + 3, p), rest: 650, zoom: 1.72, drain: 0, shear: 0};
  }
  const a = prog(f, t.c - 1, 12, Ease.expoOut);
  const b = prog(f, t.open - 1, 9, Ease.expoOut);
  const creep = speedRamp((f - t.c) / (t.end - t.c), {hit: 0.2, drift: 0.6});
  const shut = prog(f, t.split + 4, t.end - t.split - 5, Ease.quartInOut);
  const rest = lerp(650, 722, b); // where the lower plate rests: the picture hangs on this line
  const top = lerp(MID - 3, lerp(418 - 10 * creep, 236, b), a);
  const bottom = lerp(MID + 3, rest, a);
  return {
    top: lerp(top, MID - 1.5, shut),
    bottom: lerp(bottom, MID + 1.5, shut),
    rest,
    zoom: lerp(1.74, 1.94, b) * punch(f, [t.open], 0.06, 0.35) * (1 + 0.015 * creep),
    drain: prog(f, t.split + 3, t.line - t.split - 3, Ease.quartInOut),
    shear: 60 * prog(f, t.split - 1, 8, Ease.expoOut) * (1 - prog(f, t.split + 5, 9, Ease.quartInOut)),
  };
};

const STRIP = 40; // ruled label strip along each plate edge
// the figure: five digits fill the frame width exactly (2.64 em), condensed like the FATHOM of 2B
const FIG = 728;
const FIG_Y = 1.16;
const FIG_H = FIG * 0.86 * FIG_Y;

/** Screen position of a source point of the visor clip. */
const place = (S: Pt, zoom: number, rest: number): Pt => [W / 2 + (S[0] - AXIS) * zoom, rest - (SAFE - S[1]) * zoom];

// ------------------------------------------------------------------ plates
const BOTTOM = 10994; // m, the deepest sounding there is
const PX_M = 0.92; // px per metre of the sounding tape
/** Free channels of the figure (px from its centre): between the 1 and the 0, and at the thousands space. */
const CHANNELS = [-630, -177];

/**
 * Soundings run only in the two channels no digit can enter, as a tape that rolls with the depth: shallower ones climb
 * away in the upper plate, deeper ones come up to meet the edge in the lower one, and after the last there are none.
 */
const Channels: React.FC<{up: boolean; depth: number; length: number; strip: number}> = ({up, depth, length, strip}) => {
  const theme = useTheme();
  const c = theme.palette.base;
  const step = 50;
  const items: React.ReactNode[] = [];
  const v0 = up ? Math.floor(depth / step) * step : Math.floor(depth / step) * step + step;
  for (let k = 0; k < 14; k++) {
    const v = v0 + (up ? -k : k) * step;
    const d = strip + 26 + Math.abs(v - depth) * PX_M; // distance from the plate's inner edge
    if (v > BOTTOM || d > length) break;
    const big = v % 250 === 0;
    const fs = big ? 22 : 16;
    items.push(
      ...CHANNELS.map((x, i) => (
        <text key={`${v}-${i}`} x={x + (hash2(v / step, 7 + i) - 0.5) * (i ? 44 : 10)} y={(up ? -d : d) + fs * 0.32} textAnchor="middle" fontFamily={theme.fonts.serif} fontStyle="italic" fontSize={fs} fill={c} fillOpacity={big ? 0.95 : 0.6}>
          {v + (i ? 0 : Math.round(hash2(v / step, 3) * 18) - 9)}
          <tspan dy={fs * 0.28} fontSize={fs * 0.66}>
            {Math.floor(hash2(v / step, 11 + i) * 10)}
          </tspan>
        </text>
      )),
    );
  }
  return (
    <svg width={1} height={1} style={{position: 'absolute', left: W / 2, [up ? 'bottom' : 'top']: up ? -1 : 0, overflow: 'visible'}}>
      {items}
    </svg>
  );
};

/** `half`: which side of the sheared frame this copy is for. Each half then prints a whole read-out of its own. */
const Plates: React.FC<Shot & {s: ReturnType<typeof slitAt>; half?: -1 | 0 | 1}> = ({f, t, depth, s, half = 0}) => {
  const theme = useTheme();
  const P = theme.palette;
  const open = f >= t.open;
  const flash = env(f, [t.open], 0.55);
  const numeral = mix(P.primary, P.base, open ? Math.min(1, flash * 1.1) : 0);
  // the two halves of the figure slide into register; they lock when the eyes open
  const lag = 130 * (1 - prog(f, t.c - 8, t.open - t.c + 8, Ease.quartInOut));
  const shift = depth * 0.8;
  const sink = 420 * s.drain;
  const strip = STRIP * (1 - s.drain);
  const grid = `linear-gradient(${rgba(P.base, 0.06)} 1px, transparent 1px), linear-gradient(90deg, ${rgba(P.base, 0.06)} 1px, transparent 1px)`;
  const mono: React.CSSProperties = {position: 'absolute', fontFamily: theme.fonts.mono, fontSize: 14, letterSpacing: '0.2em', color: P.base, whiteSpace: 'pre', lineHeight: '20px'};
  const lid = open ? Math.round(100 * Ease.quartOut(clamp01((f - t.open + 1) / 7))) : 0;
  const text = clamp01(1 - 5 * s.drain); // micro type leaves before its strip starts to fold
  const bed = strip + 26 + (BOTTOM - depth) * PX_M; // the sea floor rises to the edge of the lower plate and stops there
  const ruler = (up: boolean) => (
    <svg width={W} height={14} style={{position: 'absolute', left: 0, [up ? 'bottom' : 'top']: 0}}>
      {Array.from({length: 121}).map((_, i) => {
        const x = (((i * 16 - shift) % (121 * 16)) + 121 * 16) % (121 * 16);
        const L = i % 5 ? 6 : 13;
        return <line key={i} x1={x} x2={x} y1={up ? 14 - L : 0} y2={up ? 14 : L} stroke={P.base} strokeWidth={i % 5 ? 1 : 2} />;
      })}
    </svg>
  );
  const plate = (up: boolean) => {
    const edge = up ? s.top : s.bottom;
    const size = MID + 160;
    return (
      <div style={{position: 'absolute', left: 0, width: W, height: size, top: up ? edge - size : edge, background: P.ink, overflow: 'hidden', backgroundImage: grid, backgroundSize: '60px 60px', backgroundPosition: `${-shift * 0.25}px ${up ? size : 0}px`}}>
        <AbsoluteFill style={{background: P.ink, opacity: s.drain}} />
        {/* the ground she is falling towards: hatched as rock, it fills the lower plate when the last metre is read */}
        {!up && bed < size ? (
          <div style={{position: 'absolute', left: 0, width: W, top: bed, bottom: 0, opacity: text, borderTop: `2px solid ${rgba(P.base, 0.55)}`, backgroundImage: `repeating-linear-gradient(135deg, ${rgba(P.base, 0.2)} 0 1.5px, transparent 1.5px 14px)`}} />
        ) : null}
        {text > 0 ? (
          <AbsoluteFill style={{opacity: text, transform: `translateX(${(up ? 1 : -1) * lag}px)`}}>
            <Channels up={up} depth={depth} length={size} strip={strip} />
          </AbsoluteFill>
        ) : null}
        {/* figure: printed across both plates, cut by the slit */}
        <div style={{position: 'absolute', left: 0, width: W, [up ? 'bottom' : 'top']: strip, height: MID - 0, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: W / 2, [up ? 'bottom' : 'top']: -FIG_H / 2 - sink, height: FIG_H, width: 0}}>
            <DepthFigure value={depth} size={FIG} unit={false} color={numeral} style={{left: 0, top: 0, transform: `translateX(-50%) translateX(${(up ? 1 : -1) * lag}px) scaleY(${FIG_Y})`, transformOrigin: '50% 0'}} />
          </div>
        </div>
        {/* ruled strip */}
        <div style={{position: 'absolute', left: 0, width: W, [up ? 'bottom' : 'top']: 0, height: strip, background: P.ink, overflow: 'hidden', [up ? 'borderBottom' : 'borderTop']: `2px solid ${P.base}`, opacity: 1 - s.drain}}>
          {ruler(up)}
          {up ? (
            <>
              <div style={{...mono, opacity: text, left: 96, top: 4}}>{'OCULAR 01 — THE SOUNDER 测深者'}</div>
              <div style={{...mono, opacity: text, left: 590, top: 4}}>{`LID ${String(lid).padStart(3, '0')} %`}</div>
              <div style={{...mono, opacity: text, right: 96, top: 4, textAlign: 'right'}}>{`P = ρgh   ${barAt(depth).toFixed(0)} bar`}</div>
            </>
          ) : (
            <>
              <div style={{...mono, opacity: text, left: 96, top: 16}}>{'φ 11°21′N  λ 142°12′E'}</div>
              <div style={{...mono, opacity: text, right: 96, top: 16, textAlign: 'right'}}>{'TL = 20 log r   c = 1449.2 + 4.6T'}</div>
            </>
          )}
        </div>
      </div>
    );
  };
  // tab on the lower plate: the read-out that covers the bridge of the mask
  const tw = 210;
  const th = 50 * (1 - s.drain);
  return (
    <AbsoluteFill>
      {plate(true)}
      {plate(false)}
      {th > 2 ? (
        <div style={{position: 'absolute', left: W / 2 - tw - 26, width: 2 * tw + 52, top: s.bottom - th, height: th + 3, background: P.base, clipPath: `polygon(26px 0, calc(100% - 26px) 0, 100% 100%, 0 100%)`}}>
          <div style={{position: 'absolute', left: 28, right: 0, top: 2, bottom: 0, background: P.ink, clipPath: `polygon(0 0, calc(100% - 28px) 0, calc(100% - 2px) 100%, -26px 100%)`}} />
          <div style={{position: 'absolute', left: half > 0 ? tw + 31 : 26, width: half ? tw - 5 : 2 * tw, top: 10, opacity: text, textAlign: 'center', fontFamily: theme.fonts.display, fontSize: 32, lineHeight: 1, letterSpacing: '0.04em', color: P.base, whiteSpace: 'nowrap'}}>
            {half > 0 ? null : <span style={{display: 'inline-block', width: 12, height: 12, borderRadius: 6, background: open ? P.accent : 'transparent', border: `2px solid ${open ? P.accent : P.base}`, marginRight: 14, verticalAlign: '4px'}} />}
            {half > 0 ? `${metres(Math.round(barAt(depth)))} bar` : `${metres(depth)} m`}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ reticle
const Reticle: React.FC<{x: number; y: number; r: number; p: number; spin: number; lock: boolean; color: string}> = ({x, y, r, p, spin, lock, color}) => {
  const theme = useTheme();
  const P = theme.palette;
  const s = 1 + 1.1 * (1 - p);
  return (
    <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
      <g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={color}>
        <circle r={r * 1.5} strokeWidth={2} />
        <g transform={`rotate(${spin})`}>
          <circle r={r * 1.95} strokeWidth={5} strokeDasharray={`${r * 0.9} ${r * 1.1}`} />
        </g>
        {Array.from({length: 48}).map((_, i) => {
          const a = (i / 48) * Math.PI * 2;
          const L = i % 12 === 0 ? 30 : i % 4 === 0 ? 13 : 7;
          return <line key={i} x1={Math.cos(a) * r * 1.5} y1={Math.sin(a) * r * 1.5} x2={Math.cos(a) * (r * 1.5 - L)} y2={Math.sin(a) * (r * 1.5 - L)} strokeWidth={i % 12 === 0 ? 3 : 1.2} />;
        })}
        {lock ? <circle r={5} fill={P.accent} stroke="none" /> : null}
      </g>
    </svg>
  );
};

/** The picture between the plates, for the whole frame or one half of it. */
const Picture: React.FC<Shot & {s: ReturnType<typeof slitAt>; half: -1 | 0 | 1}> = ({f, t, depth, s, half}) => {
  const theme = useTheme();
  const P = theme.palette;
  const src = Math.max(0, Math.min(47, Math.round(srcAt(f, t))));
  const open = f >= t.open;
  const hit = Math.max(env(f, [t.open], 0.42), env(f, [t.split], 0.42), 0.5 * env(f, [t.c], 0.5));
  const view = {zoom: s.zoom, x: 0.5 - AXIS / W, y: (s.rest / H - 0.5) / s.zoom - (SAFE / H - 0.5), rot: 0};
  const [lx, ly] = place(IRIS_L, s.zoom, s.rest);
  const [rx, ry] = place(IRIS_R, s.zoom, s.rest);
  const grow = prog(f, t.open, 8, Ease.expoOut);
  const R = Math.max(4, 172 * grow);
  // before the bar the reticle hunts along the closed lashes; it locks when the eye is there
  const hunt = lerp(lx, rx, prog(f, t.c + 1, 11, Ease.expoInOut));
  const lockP = open ? prog(f, t.open - 1, 8, Ease.expoOut) : 0.55;
  const left = half === -1;
  return (
    <AbsoluteFill style={{clipPath: `polygon(0 ${s.top - 1}px, ${W}px ${s.top - 1}px, ${W}px ${s.bottom + 1}px, 0 ${s.bottom + 1}px)`, background: P.ink}}>
      <Freeze frame={src}>
        <ShaderLayer
          source={VISOR}
          view={view}
          chroma={15 * hit}
          style={open ? 'lineart' : 'none'}
          lens={!open ? undefined : left ? {shape: 'rect', cx: 0.25, cy: 0.5, rx: 0.3, ry: 0.6} : half === 1 ? {shape: 'rect', cx: -1, cy: 0.5, rx: 0.1, ry: 0.1} : {shape: 'ellipse', cx: lx / W, cy: ly / H, rx: R / W, ry: R / H}}
        />
      </Freeze>
      {open && half === 0 ? (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
          <circle cx={lx} cy={ly} r={R + 3} fill="none" stroke={P.ink} strokeWidth={7} />
          <circle cx={lx} cy={ly} r={R + 14} fill="none" stroke={P.ink} strokeWidth={1.5} strokeDasharray="3 9" />
        </svg>
      ) : null}
      <Reticle x={open ? rx : hunt} y={open ? ry : s.rest - (SAFE - 500) * s.zoom} r={IRIS_R0 * s.zoom} p={lockP} spin={depth * 0.11 + f * 1.4} lock={open} color={P.ink} />
      {open ? (
        <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
          <line x1={rx + IRIS_R0 * s.zoom * 2.2} y1={ry} x2={rx + IRIS_R0 * s.zoom * 2.2 + 300 * grow} y2={ry} stroke={P.ink} strokeWidth={2} />
          <line x1={0} y1={ly} x2={lx - R - 22} y2={ly} stroke={P.ink} strokeWidth={2} strokeDasharray="20 8 4 8" />
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};

/** Only the plates, for the last frames of 2B. */
export const Guillotine: React.FC<Shot> = (q) => <Plates {...q} s={slitAt(q.f, q.t)} />;

export const Eye: React.FC<Shot> = (q) => {
  const {f, t} = q;
  const theme = useTheme();
  const P = theme.palette;
  const s = slitAt(f, t);
  const body = (half: -1 | 0 | 1) => (
    <>
      <Picture {...q} s={s} half={half} />
      <Plates {...q} s={s} half={s.shear > 0.5 ? half : 0} />
    </>
  );
  // ACT 3 opens on this hairline (full width, 2.4 px) and runs it back to a point
  const line = prog(f, t.line - 4, 4, Ease.quartOut);
  return (
    <AbsoluteFill style={{background: P.ink, overflow: 'hidden'}}>
      {s.shear > 0.5 ? (
        ([-1, 1] as const).map((h) => (
          <AbsoluteFill key={h} style={{clipPath: h < 0 ? `polygon(0 0, ${W / 2 - 5}px 0, ${W / 2 - 5}px ${H}px, 0 ${H}px)` : `polygon(${W / 2 + 5}px 0, ${W}px 0, ${W}px ${H}px, ${W / 2 + 5}px ${H}px)`}}>
            <AbsoluteFill style={{transform: `translateY(${h * s.shear}px)`}}>{body(h)}</AbsoluteFill>
          </AbsoluteFill>
        ))
      ) : (
        body(f > t.split ? -1 : 0)
      )}
      {/* from the last beat only the line is lit */}
      {f >= t.line ? <AbsoluteFill style={{background: P.ink}} /> : null}
      {line > 0 ? <div style={{position: 'absolute', left: (W / 2) * (1 - line), width: W * line, top: MID - 1.2, height: 2.4, background: P.base}} /> : null}
    </AbsoluteFill>
  );
};
