// Redraws the butterfly on the profile page:  npm install, then  node make-butterfly.mjs
//
// butterfly.js models it in 3D and films one five-second wing sequence; meadow.js draws what it flies through.
// This script packs both into
// ../butterfly-dark.svg and ../butterfly-light.svg and sends them across the page along a wandering path.
// Give frame numbers (node make-butterfly.mjs 0,2,4) to get a test sheet in .build instead.
// Set BROWSER to use something other than Edge.
import {spawn} from 'node:child_process'; import {mkdirSync, writeFileSync} from 'node:fs'; import {resolve} from 'node:path'; 
import {pathToFileURL} from 'node:url'; import {gzipSync} from 'node:zlib'; import {build} from 'esbuild';

const which = process.argv[2] || 'all', port = 9356;
const BROWSER = process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
mkdirSync('.build', {recursive: true});
await build({entryPoints: ['butterfly.js'], bundle: true, outfile: '.build/butterfly.js', format: 'iife', minify: true, logLevel: 'warning'});
writeFileSync('.build/butterfly.html', '<!doctype html><meta charset=utf-8><body style="margin:0;background:#0d1117"><script src="butterfly.js"></script>');
const p = spawn(BROWSER, ['--headless=new', '--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', `--remote-debugging-port=${port}`, `--user-data-dir=${resolve('.build/profile')}`, pathToFileURL('.build/butterfly.html').href], {stdio: 'ignore'});
setTimeout(() => { console.log('TIMED OUT'); p.kill(); process.exit(1); }, 60000).unref();
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let t;
for (let i = 0; i < 40 && !t; i++) { await wait(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const cb = {};
ws.onmessage = (m) => { const d = JSON.parse(m.data); cb[d.id]?.(d.result); };
const send = (method, params = {}) => new Promise((r) => { cb[++id] = r; ws.send(JSON.stringify({id, method, params})); });
const run = async (e) => { const r = await send('Runtime.evaluate', {expression: e, returnByValue: true}); if (r.exceptionDetails) { console.log(r.exceptionDetails.exception?.description); process.exit(1); } return r.result.value; };
await wait(700); const {CELLS, FRAMES, BEAT, PALETTE, BACKING} = await run('window.meta');

const PX = 2.9, W = 840, H = 340, SECONDS = 20, SIDE = CELLS * PX, TURN = Math.PI * 2;
const list = which === 'all' ? [...Array(FRAMES).keys()] : which.split(',').map(Number);
for (const theme of ['dark', 'light']) {
  const frames = []; for (let i = 0; i < list.length; i += 25) frames.push(...await run(`film('${theme}', ${JSON.stringify(list.slice(i, i + 25))})`));
  // One path per colour: every lit cell is a short dash, one cell thick
  const under = (rows) => '<path class="b" d="' + rows.map((row, y) => [...row.matchAll(/[^.]+/g)].map((r) => `M${r.index} ${y}.5h${r[0].length}`).join('')).join('') + '"/>';
  const draw = (rows) => under(rows) + PALETTE[theme].map((_, c) => {
    let d = '', px = 0, py = 0, first = true;
    rows.forEach((row, y) => { for (let x = 0; x < CELLS; x++) if (row[x] == c) { let n = 1; while (row[x + n] == c) n++; d += first ? `M${x} ${y}.5h${n}` : `m${x - px} ${y - py}h${n}`; first = false; px = x + n; py = y; x += n; } });
    return d ? `<path class="c${c}" d="${d}"/>` : '';
  }).join('');
  const edge = frames.reduce((n, f) => n + [...f[0], ...f[CELLS - 1], ...f.map((r) => r[0] + r[CELLS - 1]).join('')].filter((c) => c !== '.').length, 0); console.log(theme, 'cells touching the frame edge:', edge);
  let css = `.b{stroke:${BACKING[theme]}}` + PALETTE[theme].map((c, i) => `.c${i}{stroke:${c}}`).join(''), body;
  if (which === 'all') {
    // Across the page once, with a wandering height and pace. It starts and ends out of sight, so the loop has no jump
    const steps = 80, path = [...Array(steps + 1).keys()].map((k) => { const u = k / steps;
      const x = -SIDE * .95 + (W + SIDE * .9) * u + 26 * Math.sin(TURN * 3 * u) , y = (H - SIDE) / 2 + 15 * Math.sin(TURN * 2 * u + .6) + 9 * Math.sin(TURN * 5 * u);
      return `${+(u * 100).toFixed(2)}%{transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)}`; }).join('');
    const {hills, near, far, petal} = await run(`meadow('${theme}', ${Math.round(W / PX)}, ${Math.round(H / PX)})`);
    // Sprigs lean with the wind from their roots; petals cross on it, each at its own height and pace
    const picture = (src, w, h, x, extra = '') => `<image href="${src}" x="${x}" y="${(H - h * PX).toFixed(1)}" width="${(w * PX).toFixed(1)}" height="${(h * PX).toFixed(1)}"${extra}/>`;
    const petals = [[40, 20, 0, 3], [150, 10, 3.1, 2], [95, 20, 11.5, 2], [215, 10, 7.2, 3], [20, 20, 15.2, 2], [180, 20, 6, 3]].map(([y, s, late, size], i) =>
      `<g class="p" style="animation-duration:${s}s;animation-delay:-${late}s"><path style="stroke:${petal[i % petal.length]}" transform="translate(0 ${y}) scale(${PX})" d="M1 .5h${size - 1}M0 1.5h${size}M0 2.5h${size - 1}"/></g>`).join('');
    css += `image{image-rendering:pixelated}.w{transform-box:fill-box;transform-origin:50% 100%;animation:w 5s ease-in-out infinite alternate}.v{animation-duration:4s;animation-delay:-1.5s}@keyframes w{from{transform:skewX(-2.6deg)}to{transform:skewX(3.2deg)}}`
      + `.p{animation:p linear infinite}@keyframes p{0%{transform:translate(-20px,-14px)}25%{transform:translate(200px,34px)}50%{transform:translate(420px,22px)}75%{transform:translate(640px,78px)}100%{transform:translate(860px,70px)}}`
      + `.fly{animation:fly ${SECONDS}s linear infinite}@keyframes fly{${path}}.f{visibility:hidden;animation:f ${BEAT}s step-end infinite}@keyframes f{0%{visibility:visible}${(100 / FRAMES).toFixed(4)}%,100%{visibility:hidden}}`
      + `@media(prefers-reduced-motion:reduce){.fly{animation:none;transform:translate(${((W - SIDE) / 2).toFixed(0)}px,${((H - SIDE) / 2).toFixed(0)}px)}.f{animation:none}.f8{visibility:visible}.w,.p{animation:none}.p{visibility:hidden}}`;
    body = picture(hills, Math.round(W / PX), Math.round(H / PX), 0) + picture(far, 62, 72, 60, ' class="w v"') + `<g class="fly"><g transform="scale(${PX})">${frames.map((f, i) => `<g class="f f${i}" style="animation-delay:${((i - FRAMES) * BEAT / FRAMES).toFixed(3)}s">${draw(f)}</g>`).join('\n')}</g></g>` + petals + picture(near, 74, 92, 596, ' class="w"');
  } else body = frames.map((f, i) => `<g transform="translate(${(i % 4) * 210} ${Math.floor(i / 4) * 210}) scale(${210 / CELLS})">${draw(f)}</g>`).join('');
  const h = which === 'all' ? H : Math.ceil(frames.length / 4) * 210;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img"><title>A pink butterfly flying across the page</title><style>path{fill:none;stroke-width:1.02}${css}</style>${body}</svg>\n`;
  const out = which === 'all' ? `../butterfly-${theme}.svg` : `.build/butterfly-test-${theme}.svg`; writeFileSync(out, svg);
  console.log(out, Math.round(svg.length / 1024) + ' KB,', Math.round(gzipSync(svg).length / 1024) + ' KB gzipped');
}
await send('Browser.close'); process.exit();
