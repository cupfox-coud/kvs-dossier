// Shared by remotion.config.ts (CLI) and kvs.mjs (Node API).
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const engine = path.dirname(fileURLToPath(import.meta.url));
export const webpackOverride = (c) => ({
  ...c,
  resolve: {
    ...c.resolve,
    modules: [path.join(engine, 'node_modules'), 'node_modules'],
    alias: {...(c.resolve?.alias ?? {}), '@arsenal': path.join(engine, 'src', 'arsenal')},
  },
});
