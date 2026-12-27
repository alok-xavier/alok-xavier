// Films the F1 car from the portfolio, one still per frame, and rebuilds every still in characters.
import React, {useRef} from 'react';
import * as THREE from 'three';
import {createRoot, useFrame, extend} from '@react-three/fiber';
import {useMaterials, Core, FrontWing, Nose, Halo, Sidepods, Engine, RearWing, Floor, Wheels, Environment} from './.build/F1Scene.js';
import font from '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2';

extend(THREE);
export const COLS = 190, ROWS = 48, FRAMES = 96, SECONDS = 12;
const PX = 8, PY = 14;                    // pixels sampled per character
const W = COLS * PX, H = ROWS * PY, RATIO = .56;   // shape of one character on the page
const TURN = Math.PI * 2;
const off = {current: false}, dt = SECONDS / FRAMES;

const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(20210802);
const SPAN = 13;
const STREAKS = Array.from({length: 64}, () => ({
  x: rnd() * SPAN, y: rnd() < .6 ? 0 : .1 + rnd() * 1.9, z: (rnd() < .5 ? -1 : 1) * (1.25 + rnd() * 2.2),
  len: .5 + rnd() * 1.5, laps: 5 + Math.floor(rnd() * 5),   // whole laps, so the loop has no seam
}));
const streakMat = new THREE.MeshBasicMaterial({color: new THREE.Color(0, 0, 1), toneMapped: false, depthWrite: false});

function Scene({clock}) {
  const M = useMaterials();
  const body = useRef(), air = useRef();
  const spin = useRef(TURN * 13 / SECONDS), steer = useRef(0);
  useFrame(({camera, scene}) => {
    scene.environmentIntensity = .45;
    const a = clock.i / FRAMES * TURN;
    steer.current = Math.sin(a * 2) * .1;
    body.current.position.y = Math.sin(a * 9) * .008;
    const u = a + .82, at = u + .2 * Math.sin(2 * u),   // quicker past the head-on views
       d = 9.3;
    camera.position.set(Math.cos(at) * d, 1.95 + .75 * Math.cos(a + .5), Math.sin(at) * d);
    camera.lookAt(0, .33, 0);
    air.current.children.forEach((m, i) => {
      const s = STREAKS[i];
      m.position.x = ((s.x - s.laps * SPAN * clock.i / FRAMES) % SPAN + SPAN) % SPAN - SPAN / 2;
    });
  });
  const both = [-1, 1];
  return (
    <>
      <Environment />
      <ambientLight intensity={.15} />
      <directionalLight position={[2, 7, 3]} intensity={3.4} />
      <directionalLight position={[-5, 2.5, -3]} intensity={1.2} />
      <group ref={body}>
        <Core M={M} /><FrontWing M={M} /><Nose M={M} /><Halo M={M} /><Sidepods M={M} sides={both} />
        <Engine M={M} firing={off} /><RearWing M={M} firing={off} /><Floor M={M} firing={off} />
      </group>
      <Wheels M={M} sides={both} spin={spin} steer={steer} />
      <group ref={air}>
        {STREAKS.map((s, i) => <mesh key={i} position={[0, s.y, s.z]} material={streakMat} renderOrder={-1}><boxGeometry args={[s.len, .022, .022]} /></mesh>)}
      </group>
    </>
  );
}

/* Smooth surfaces use a plain ramp from light to dark; only edges are matched to characters by shape,
   as ink in 2 x 3 zones of the cell */
const RAMP = ' .:-=+*#%@', EDGES = `.,'"\`-_=~/\\|()<>[]{}!^LJ7TYVvPFbdqpr;:+*#%@`;
const ZX = 2, ZY = 3;
function zones(get, w, h) {
  const v = new Float32Array(ZX * ZY);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) v[Math.floor(y / h * ZY) * ZX + Math.floor(x / w * ZX)] += get(x, y);
  return v.map((n) => n * ZX * ZY / (w * h));
}
async function glyphs() {
  const f = new FontFace('Mono', `url(${font})`, {weight: '700'}); await f.load(); document.fonts.add(f);
  const w = 56, h = 100, c = new OffscreenCanvas(w, h), g = c.getContext('2d', {willReadFrequently: true});
  const all = [...EDGES].map((ch) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `700 ${w / .6}px Mono`; g.fillText(ch, 0, 77);
    const d = g.getImageData(0, 0, w, h).data; return {ch, v: zones((x, y) => d[(y * w + x) * 4] / 255, w, h)};
  });
  const top = Math.max(...all.flatMap((a) => [...a.v]));
  all.forEach((a) => (a.v = a.v.map((n) => n / top)));
  return all;
}

let ready;
async function start() {
  const canvas = document.createElement('canvas'); document.body.append(canvas); canvas.width = W; canvas.height = H;
  const clock = {i: 0}, root = createRoot(canvas);
  await root.configure({size: {width: W, height: H, top: 0, left: 0}, dpr: 1, frameloop: 'never',
    gl: {antialias: true, alpha: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0},
    camera: {position: [6, 2, 6], fov: 21.8}});
  const store = root.render(<Scene clock={clock} />);
  await new Promise((r) => setTimeout(r, 1200));
  const {camera} = store.getState();
  camera.aspect = COLS * RATIO / ROWS; camera.manual = true; camera.updateProjectionMatrix();
  const grab = new OffscreenCanvas(W, H).getContext('2d', {willReadFrequently: true});
  const set = await glyphs();
  let time = 0;
  const shoot = (i) => { clock.i = i; store.getState().advance(time += dt); };
  shoot(0); shoot(0);
  return {canvas, grab, set, shoot};
}

window.film = async (theme, list) => {
  const {canvas, grab, set, shoot} = await (ready ??= start());
  const out = [];
  for (const i of list) {
    shoot(i);
    grab.clearRect(0, 0, W, H); grab.drawImage(canvas, 0, 0);
    const d = grab.getImageData(0, 0, W, H).data, car = [], air = [], tone = [];
    for (let r = 0; r < ROWS; r++) {
      let a = '', b = '', k3 = '';
      for (let c = 0; c < COLS; c++) {
        let solid = 0, streak = 0, light = 0;
        const v = zones((x, y) => {
          const k = ((r * PY + y) * W + c * PX + x) * 4, al = d[k + 3] / 255;
          if (!al) return 0;
          if (d[k + 2] - d[k] > 60 && d[k] < 60) { streak += al; return 0; }
          const L = (.3 * d[k] + .59 * d[k + 1] + .11 * d[k + 2]) / 255;
          solid += al; light += al * L;
          // Dark page: light is ink. Light page: shade is ink. Either way every part keeps some.
          return al * (theme === 'dark' ? .16 + .84 * L ** 1.15 : .14 + .86 * (1 - L) ** 1.3);
        }, PX, PY);
        const n = PX * PY;
        if (solid / n < .06) { a += ' '; k3 += ' '; b += streak / n > .09 ? '-' : streak / n > .02 ? '.' : ' '; continue; }
        const hi = Math.max(...v), lo = Math.min(...v), mean = v.reduce((p, q) => p + q) / v.length;
        let best = RAMP[Math.max(1, Math.min(9, Math.round(mean * 9.6)))];
        if (hi - lo > .2) {
          const e = v.map((q) => hi * Math.max(0, (q - lo * .55) / (hi - lo * .55)) ** 1.3);
          let bd = 1e9;
          for (const g of set) { let q = 0; for (let j = 0; j < e.length; j++) q += (g.v[j] - e[j]) ** 2; if (q < bd) { bd = q; best = g.ch; } }
        }
        const L = light / solid;
        a += best; b += ' '; k3 += theme === 'dark' ? (L > .55 ? 2 : L > .2 ? 1 : 0) : (L < .22 ? 2 : L < .6 ? 1 : 0);
      }
      car.push(a.trimEnd()); air.push(b.trimEnd()); tone.push(k3);
    }
    out.push({car, air, tone});
  }
  return out;
};
window.meta = {COLS, ROWS, FRAMES, SECONDS};
