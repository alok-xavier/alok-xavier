// Redraws the animated car on the profile page.
//
//   npm install
//   node make.mjs path/to/alok-xavier.github.io      (that repo holds the 3D car)
//
// 1. Bundles the car with scene.jsx, which films it and turns each frame into characters.
// 2. Runs that in a hidden browser (set BROWSER to use something other than Edge).
// 3. Packs the frames, and the few letters of the font they use, into ../f1-dark.svg and ../f1-light.svg.
import {spawn} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import subsetFont from 'subset-font';

const site = process.argv[2];
if (!site) { console.error('Usage: node make.mjs path/to/alok-xavier.github.io'); process.exit(1); }
const BROWSER = process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const FONT = 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2';
mkdirSync('.build', {recursive: true});

/* 1. Bundle */
let s = readFileSync(`${site}/src/components/Interests/F1Scene.js`, 'utf8').replace("import {isSoftwareGL} from '@site/src/lib/hooks';", 'const isSoftwareGL = () => false;');
// Greys in place of the livery: only light and shade survive the change to text
const grey = {paint: '#8d8d8d', night: '#3c3c3c', carbon: '#2c2c2c', tyre: '#1e1e1e', cover: '#6a6a6a', titanium: '#9a9a9a', helmet: '#e8e8e8'};
for (const [k, v] of Object.entries(grey)) s = s.replace(new RegExp(`(${k}: new THREE\\.\\w+\\(\\{color: ')#\\w+`), `$1${v}`);
s += '\nexport {useMaterials, Core, FrontWing, Nose, Halo, Sidepods, Engine, RearWing, Floor, Wheels, Environment};\n';
writeFileSync('.build/F1Scene.js', s);
await build({entryPoints: ['scene.jsx'], bundle: true, outfile: '.build/scene.js', format: 'iife', loader: {'.js': 'jsx', '.woff2': 'dataurl'}, define: {'process.env.NODE_ENV': '"production"'}, minify: true, logLevel: 'warning'});
writeFileSync('.build/scene.html', '<!doctype html><meta charset=utf-8><body style="margin:0;background:#0d1117"><script src="scene.js"></script>');

/* 2. Film */
const port = 9355, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = spawn(BROWSER, ['--headless=new', '--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${port}`, `--user-data-dir=${resolve('.build/profile')}`, pathToFileURL('.build/scene.html').href], {stdio: 'ignore'});
let tab;
for (let i = 0; i < 40 && !tab; i++) { await wait(250); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
if (!tab) { browser.kill(); throw new Error('The browser did not start'); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const waiting = {};
ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting[d.id]?.(d.result); };
const send = (method, params = {}) => new Promise((r) => { waiting[++id] = r; ws.send(JSON.stringify({id, method, params})); });
const run = async (expression) => {
  const r = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description);
  return r.result.value;
};
await wait(800);
const {COLS, ROWS, FRAMES, SECONDS} = await run('window.meta');

/* 3. Pack */
const CW = 4.42, RH = 7.9;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rows = (list) => list.map((s, r) => { const lead = s.length - s.trimStart().length; return s ? `<text x="${+(lead * CW).toFixed(1)}" y="${+((r + 1) * RH - 1.6).toFixed(1)}">${esc(s.trimStart())}</text>` : ''; }).join('');
for (const theme of ['dark', 'light']) {
  const frames = [];
  for (let i = 0; i < FRAMES; i += 8) frames.push(...await run(`film('${theme}', ${JSON.stringify([...Array(8).keys()].map((k) => k + i))})`));
  const [dim, ...inks] = theme === 'dark' ? ['#3d444d', '#656c76', '#9198a1', '#d1d7e0'] : ['#c4ccd4', '#a3acb6', '#6e7781', '#32383f'];
  const used = [...new Set(frames.flatMap((f) => [...f.car, ...f.air]).join(''))].join('');
  const font = (await subsetFont(readFileSync(FONT), used, {targetFormat: 'woff2'})).toString('base64');
  const n = frames.length, w = +(COLS * CW).toFixed(1), h = +(ROWS * RH).toFixed(1), moving = n > 1;
  const css = `@font-face{font-family:M;src:url(data:font/woff2;base64,${font})}text{font:700 ${+(CW / .6).toFixed(3)}px M,ui-monospace,Menlo,Consolas,monospace;white-space:pre;font-variant-ligatures:none;font-feature-settings:"liga" 0,"calt" 0;fill:${dim}}${inks.map((k, i) => `.t${i} text{fill:${k}}`).join('')}` + (moving ? `.f{visibility:hidden;animation:f ${SECONDS}s step-end infinite}@keyframes f{0%{visibility:visible}${(100 / n).toFixed(4)}%,100%{visibility:hidden}}@media(prefers-reduced-motion:reduce){.f{animation:none}.f0{visibility:visible}}` : '');
  const body = frames.map((f, i) => `<g${moving ? ` class="f f${i}" style="animation-delay:${((i - n) * SECONDS / n).toFixed(3)}s"` : ''}>${rows(f.air)}${inks.map((_, k) => `<g class="t${k}">${rows(f.car.map((s, r) => [...s].map((ch, c) => +f.tone[r][c] === k && f.tone[r][c] !== " " ? ch : " ").join("").trimEnd()))}</g>`).join("")}</g>`).join('\n');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img"><title>A Formula 1 car at speed, drawn in text characters</title><style>${css}</style>${body}</svg>\n`;
  writeFileSync(`../f1-${theme}.svg`, svg);
  console.log(`f1-${theme}.svg`, Math.round(svg.length / 1024) + ' KB');
}
await send('Browser.close');
process.exit();
