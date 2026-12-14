// Single source for colour and type in this film. Values mirror director-bible.json.
import {defaultFonts, Theme} from '@arsenal';
import bible from '../director-bible.json';

export const theme: Theme = {
  name: 'fathom',
  palette: bible.palette,
  fonts: {...defaultFonts, cjkSerif: "'Noto Serif SC', '思源宋体', serif"},
  symbols: bible.symbols,
  lexicon: bible.lexicon,
};
export const FPS = bible.format.fps;
export const FRAMES = bible.format.frames;
export const W = bible.format.width;
export const H = bible.format.height;
