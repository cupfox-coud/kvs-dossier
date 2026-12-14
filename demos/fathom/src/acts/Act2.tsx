// FATHOM · ACT 2 "DESCENT" (f240-453). Owned by act-builder #2.
//   2A  the plunge   clip_descent: impact prints, widescreen fall, one water column on chart paper, five strips
//   2B  the sounder  SandwichStage: trench / FATHOM + halo / hero_a / snow; a blueprint band steps down the suit
//   2C  the eye      clip_visor: a slit between two plates; the eyes open on the bar, everything drains into a line
// 2A -> 2B: the strips roll over like the drums of a depth counter. 2B -> 2C: the camera falls into the visor and
// the plates slam shut. Every event frame comes from the beat sheet (act2/clock.ts); nothing is typed by eye.
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Ease, Grain, prog, rgba, useBeat, useTheme} from '@arsenal';
import {depthAt, makeClock} from './act2/clock';
import {DIR, Plunge, stripState} from './act2/Plunge';
import {Sandwich} from './act2/Sandwich';
import {Eye, Guillotine} from './act2/Eye';
import {H} from './act2/track';

export const ACT2 = {from: 240, duration: 213};

export const Act2: React.FC = () => {
  const f = useCurrentFrame();
  const beat = useBeat();
  const theme = useTheme();
  const t = makeClock(beat, ACT2.from, ACT2.duration);
  const depth = depthAt(f, t);
  const q = {f, t, depth};
  const st = stripState(f, t);
  const rolling = f >= t.b - 7 && st.roll.some((r) => r < 0.9995);
  const paper = f < 2 || (f >= t.column && f < t.b);
  return (
    <AbsoluteFill style={{background: theme.palette.ink, overflow: 'hidden'}}>
      {f < t.b || rolling ? <Plunge {...q} /> : null}
      {f < t.c && rolling
        ? st.ranges.map((r, i) =>
            st.roll[i] > 0.0005 ? (
              <AbsoluteFill key={i} style={{clipPath: `polygon(${r[0]}px 0, ${r[1]}px 0, ${r[1]}px ${H}px, ${r[0]}px ${H}px)`}}>
                <AbsoluteFill style={{transform: `translateY(${DIR[i] * H * (st.roll[i] - 1)}px)`}}>
                  <Sandwich {...q} rolling />
                </AbsoluteFill>
              </AbsoluteFill>
            ) : null,
          )
        : null}
      {f >= t.b && f < t.c && !rolling ? <Sandwich {...q} /> : null}
      {f >= t.c - 9 && f < t.c ? <Guillotine {...q} /> : null}
      {f >= t.c ? <Eye {...q} /> : null}
      {/* house finish, as ACT 1 and ACT 3: halftone fall-off at the edges, grain */}
      <AbsoluteFill style={{opacity: paper ? 0.35 : f >= t.c ? 0.5 + 0.5 * prog(f, t.split + 3, t.line - t.split - 3, Ease.quartInOut) : 1, backgroundImage: `radial-gradient(${rgba(theme.palette.ink, 0.9)} 34%, transparent 36%)`, backgroundSize: '7px 7px', maskImage: 'radial-gradient(ellipse 78% 78% at 50% 50%, transparent 62%, #000 100%)', WebkitMaskImage: 'radial-gradient(ellipse 78% 78% at 50% 50%, transparent 62%, #000 100%)', pointerEvents: 'none'}} />
      <Grain amount={0.12} size={0.8} />
    </AbsoluteFill>
  );
};
