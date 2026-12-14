// Remotion config shared by every film. Films live OUTSIDE engine/ (demos/*, projects/*),
// so webpack must resolve packages from engine/node_modules and the "@arsenal" alias.
import {Config} from '@remotion/cli/config';
import path from 'node:path';

const engine = process.cwd();
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setChromiumOpenGlRenderer('angle');
Config.setConcurrency(8);
Config.setOverwriteOutput(true);
Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: {
    ...c.resolve,
    modules: [path.join(engine, 'node_modules'), 'node_modules'],
    alias: {...(c.resolve?.alias ?? {}), '@arsenal': path.join(engine, 'src', 'arsenal')},
  },
}));
