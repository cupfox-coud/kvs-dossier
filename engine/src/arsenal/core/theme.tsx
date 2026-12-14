import React, {createContext, useContext} from 'react';

/**
 * 3+1 palette. Every film re-derives it from its own subject (see knowledge/02).
 *  base    : the ground (paper / void). Largest area.
 *  ink     : the opposite pole of base. Type, linework, negative cards.
 *  primary : the one saturated theme colour.
 *  accent  : the "+1". Under ~5% of any frame: beat hits, one data point, one rim light.
 */
export type Palette = {base: string; ink: string; primary: string; accent: string};
export type Theme = {
  name: string;
  palette: Palette;
  fonts: {display: string; serif: string; sans: string; mono: string; cjk: string; cjkSerif: string; math: string};
  /** Discipline / culture symbol pool used by formula fields, halos, voxel clouds, HUD read-outs. */
  symbols: string[];
  /** Short words used as micro-copy on HUDs, cards, tickers. */
  lexicon: string[];
};

export const defaultFonts: Theme['fonts'] = {
  display: "'Anton', 'Bebas Neue', 'Impact', sans-serif",
  serif: "'Bodoni Moda 11pt', 'Noto Serif SC', Georgia, serif",
  sans: "'Barlow Condensed', 'Noto Sans SC', sans-serif",
  mono: "'Source Code Pro', 'Cascadia Mono', Consolas, monospace",
  cjk: "'Noto Sans SC', 'Microsoft YaHei UI', sans-serif",
  cjkSerif: "'Noto Serif SC', '思源宋体', serif",
  math: "'Cambria Math', 'Segoe UI Symbol', 'Noto Serif SC', serif",
};

/** Neutral placeholder so components render in isolation. A real film MUST supply its own theme. */
export const neutralTheme: Theme = {
  name: 'neutral-placeholder',
  palette: {base: '#e9e9e4', ink: '#111214', primary: '#5a6cff', accent: '#ffd400'},
  fonts: defaultFonts,
  symbols: ['∑', '∫', '∂', '∇', 'λ', 'π', '∞', '≈', '√', 'Δ'],
  lexicon: ['INDEX', 'SIGNAL', 'FRAME', 'DEPTH', 'PHASE'],
};

const Ctx = createContext<Theme>(neutralTheme);
export const ThemeProvider: React.FC<{theme: Theme; children: React.ReactNode}> = ({theme, children}) => (
  <Ctx.Provider value={theme}>{children}</Ctx.Provider>
);
export const useTheme = () => useContext(Ctx);

// ---- colour helpers (hex only) ----
export const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(v.slice(0, 2), 16) / 255, parseInt(v.slice(2, 4), 16) / 255, parseInt(v.slice(4, 6), 16) / 255];
};
export const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${a})`;
};
export const mix = (a: string, b: string, t: number) => {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const c = A.map((v, i) => Math.round((v + (B[i] - v) * t) * 255));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
