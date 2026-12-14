#!/usr/bin/env node
// Kinetic Vision Studio launcher. Films live outside engine/ (demos/<name>, projects/<name>);
// this runs the Remotion CLI from engine/ with the film's entry file and public folder.
//
//   node kvs.mjs studio <filmDir>
//   node kvs.mjs render <filmDir> [compId=Film] [out.mp4] [-- extra remotion flags]
//   node kvs.mjs still  <filmDir> <compId> <frame> [out.png]
//   node kvs.mjs frames <filmDir> <compId> <f1,f2,...> <outDir>     (used by tools/frame_inspector.py)
//   node kvs.mjs selftest
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const engine = path.dirname(fileURLToPath(import.meta.url));

// Scratch space. Remotion writes its bundle (with a copy of public/), the extracted clips and the raw frames to the system
// temp folder, and they stay there whenever a run is cut off (after `frames`, always): one day of stills put 23 GB on C:
// until a render died with ENOSPC. So every run works in its own folder under engine/.tmp, on the project's drive, and
// removes it at the end; folders of killed runs are swept at the next start.
const scratchRoot = path.join(engine, '.tmp');
const remove = (dir, tries) => {
  for (let i = 1; fs.existsSync(dir); i++) {
    try {
      fs.rmSync(dir, {recursive: true, force: true});
    } catch {
      // Chrome needs a moment to let go of its profile; what is still open after the last try is swept at the next start
    }
    if (i >= tries || !fs.existsSync(dir)) return;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
};
const openScratch = () => {
  const own = path.join(scratchRoot, String(process.pid));
  fs.mkdirSync(scratchRoot, {recursive: true});
  for (const name of fs.readdirSync(scratchRoot)) {
    const dir = path.join(scratchRoot, name);
    let alive = false;
    try {
      process.kill(Number(name), 0);
      alive = true;
    } catch (e) {
      alive = e.code === 'EPERM';
    }
    // a launcher can die while its render lives on: leave anything that was written to in the last half hour
    const touched = Math.max(0, ...[dir, ...fs.readdirSync(dir).map((n) => path.join(dir, n))].map((d) => fs.statSync(d, {throwIfNoEntry: false})?.mtimeMs ?? 0));
    if (name === String(process.pid) || (!alive && Date.now() - touched > 30 * 60e3)) remove(dir, 1);
  }
  fs.mkdirSync(own, {recursive: true});
  process.env.TEMP = process.env.TMP = process.env.TMPDIR = own;
  process.on('exit', () => remove(own, 12));
  const {bavail, bsize} = fs.statfsSync(own);
  const gb = (bavail * bsize) / 1e9;
  if (gb < 4) console.error(`kvs: only ${gb.toFixed(1)} GB free on the project's drive; a render needs about 2 GB of scratch space`);
};
const [cmd, ...rest] = process.argv.slice(2);
const split = rest.indexOf('--');
const args = split >= 0 ? rest.slice(0, split) : rest;
const extra = split >= 0 ? rest.slice(split + 1) : [];

const remotion = (a) => {
  const bin = path.join(engine, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
  const r = spawnSync(process.execPath, [bin, ...a], {cwd: engine, stdio: 'inherit'});
  if (r.status !== 0) process.exit(r.status ?? 1);
};
if (['selftest', 'studio', 'render', 'still', 'frames'].includes(cmd)) openScratch();
const film = (dir) => {
  const abs = path.resolve(process.cwd(), dir);
  const entry = path.join(abs, 'src', 'index.ts');
  if (!fs.existsSync(entry)) {
    console.error(`kvs: ${entry} not found`);
    process.exit(2);
  }
  const pub = path.join(abs, 'public');
  fs.mkdirSync(pub, {recursive: true});
  fs.mkdirSync(path.join(abs, 'out'), {recursive: true});
  return {abs, entry, pub};
};

if (cmd === 'selftest') {
  const out = path.join(engine, 'out', 'selftest.mp4');
  remotion(['render', path.join(engine, 'src', 'selftest', 'index.ts'), 'Probe', out, ...extra]);
  console.log('SELFTEST_OK ' + out);
} else if (cmd === 'studio') {
  const f = film(args[0]);
  remotion(['studio', f.entry, '--public-dir', f.pub, ...extra]);
} else if (cmd === 'render') {
  const f = film(args[0]);
  const comp = args[1] ?? 'Film';
  const out = path.resolve(process.cwd(), args[2] ?? path.join(f.abs, 'out', `${comp}.mp4`));
  // bt709 + limited range is what players and video sites expect; Remotion's default hands on the JPEG frames' full-range bt601
  remotion(['render', f.entry, comp, out, '--public-dir', f.pub, '--codec', 'h264', '--crf', '16', '--pixel-format', 'yuv420p', '--color-space', 'bt709', ...extra]);
  console.log('RENDER_OK ' + out);
} else if (cmd === 'still') {
  const f = film(args[0]);
  const out = path.resolve(process.cwd(), args[3] ?? path.join(f.abs, 'out', `${args[1]}_${args[2]}.png`));
  remotion(['still', f.entry, args[1], out, '--frame', String(args[2]), '--public-dir', f.pub, ...extra]);
  console.log('STILL_OK ' + out);
} else if (cmd === 'frames') {
  const f = film(args[0]);
  const outDir = path.resolve(process.cwd(), args[3]);
  fs.mkdirSync(outDir, {recursive: true});
  // One bundle, one browser, many stills. Sharing the browser matters: the style shader compiles once (it used to
  // cost ~20 s on every still that has a ShaderLayer), after that a still takes well under a second.
  const {bundle} = await import('@remotion/bundler');
  const {selectComposition, renderStill, openBrowser} = await import('@remotion/renderer');
  const {webpackOverride} = await import('./webpack-override.mjs');
  const serveUrl = await bundle({entryPoint: f.entry, publicDir: f.pub, webpackOverride});
  const puppeteerInstance = await openBrowser('chrome', {chromiumOptions: {gl: 'angle'}});
  const composition = await selectComposition({serveUrl, id: args[1], chromiumOptions: {gl: 'angle'}, puppeteerInstance});
  for (const fr of args[2].split(',').map(Number)) {
    const frame = Math.max(0, Math.min(composition.durationInFrames - 1, fr));
    const output = path.join(outDir, `f${String(frame).padStart(5, '0')}.jpg`);
    await renderStill({composition, serveUrl, output, frame, imageFormat: 'jpeg', jpegQuality: 92, chromiumOptions: {gl: 'angle'}, puppeteerInstance});
    console.log('FRAME ' + output);
  }
  await puppeteerInstance.close({silent: true}).catch(() => {}); // lets go of its files, so the scratch folder can be removed
  console.log('FRAMES_OK ' + outDir);
  process.exit(0);
} else {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 10).join('\n'));
}
