// A butterfly in 3D, filmed one still at a time and rebuilt as coloured, dithered pixels.
import * as THREE from 'three';
import './meadow.js';

const CELLS = 104, OVER = 5, FRAMES = 75, BEAT = 5;     // sprite size in cells, samples per cell, frames in one wing sequence, its seconds
const TURN = Math.PI * 2;

/* Wings: drawn flat, x forward along the body and y out to the tip, then bent as they beat */
const FORE = 'M .20 0 C .42 .45 .74 1.10 .98 1.62 C 1.02 1.78 .84 1.80 .66 1.70 C .42 1.56 .28 1.40 .10 1.26 C -.06 1.12 -.16 .60 -.16 0 Z';
const HIND = 'M .10 0 C .10 .45 .06 .92 -.10 1.12 C -.30 1.30 -.62 1.26 -.84 1.08 C -1.02 .92 -1.06 .74 -1.22 .56 C -1.30 .42 -1.16 .36 -1.00 .40 C -.76 .34 -.46 .16 -.24 0 Z';
const S = 512, K = S / 2.6;
function paint(path, stops, root, reach, veins) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), p = new Path2D(path);
  g.setTransform(K, 0, 0, K, S * .56, S * .06);
  const grad = g.createRadialGradient(...root, 0, ...root, reach);
  stops.forEach(([at, col]) => grad.addColorStop(at, col));
  g.fillStyle = grad; g.fill(p); g.save(); g.clip(p);
  g.lineCap = 'round'; g.strokeStyle = 'rgba(96,12,58,.75)';
  veins.forEach(([x, y, bx, by]) => { g.lineWidth = .026; g.beginPath(); g.moveTo(0, .02); g.quadraticCurveTo(bx, by, x, y); g.stroke(); });
  g.lineWidth = .17; g.strokeStyle = 'rgba(126,16,74,.9)'; g.stroke(p);          // dark margin
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const foreTex = paint(FORE, [[0, '#ffd9ec'], [.22, '#f7b4ee'], [.48, '#ef8fdc'], [.72, '#ee5fa6'], [1, '#c92a72']], [.1, .35], 1.55,
  [[1, 1.7, .4, .7], [.72, 1.72, .28, .8], [.46, 1.6, .16, .8], [.24, 1.4, .06, .7], [.02, 1.2, -.04, .6]]);
const hindTex = paint(HIND, [[0, '#ffe3f0'], [.25, '#f59ad6'], [.55, '#e65aa8'], [.8, '#b83a9c'], [1, '#8d2a8c']], [-.15, .25], 1.2,
  [[-.05, 1.15, .04, .5], [-.35, 1.25, -.08, .6], [-.65, 1.2, -.22, .6], [-.95, 1, -.4, .5], [-1.2, .5, -.6, .3]]);

const scene = new THREE.Scene(), insect = new THREE.Group(); scene.add(insect);
scene.add(new THREE.AmbientLight('#ffffff', 1.9));
const sun = new THREE.DirectionalLight('#fff4fb', 2.3); sun.position.set(1.5, 5, 3); scene.add(sun);

const N = 28;
function wing(tex, side) {
  const g = new THREE.PlaneGeometry(1, 1, N, N), flat = [];
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const px = uv.getX(i) * S, py = (1 - uv.getY(i)) * S;
    flat.push([(px - S * .56) / K, (py - S * .06) / K]);
  }
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({map: tex, side: THREE.DoubleSide, alphaTest: .5}));
  m.userData = {flat, side}; insect.add(m); return m;
}
const wings = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([side, hind]) => Object.assign(wing(hind ? hindTex : foreTex, side), {hind}));

const skin = new THREE.MeshLambertMaterial({color: '#7b3a63'}), fur = new THREE.MeshLambertMaterial({color: '#a8588a'});
const blob = (x, y, r, sx, mat, tilt = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat); m.position.set(x, y, 0); m.scale.set(sx, 1, 1); m.rotation.z = tilt; insect.add(m); };
blob(.08, .01, .1, 1.7, fur); blob(.3, .03, .075, 1, skin); blob(-.42, -.06, .068, 5.2, skin, .14);
for (const s of [-1, 1]) {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(.35, .07, s * .02), new THREE.Vector3(.6, .3, s * .1), new THREE.Vector3(.86, .4, s * .24));
  insect.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, .013, 6), skin));
  const tip = new THREE.Mesh(new THREE.SphereGeometry(.034, 10, 8), fur); tip.position.set(.86, .4, s * .24); insect.add(tip);
}

/* Seven beats in five seconds, easing into a short glide once per sequence */
const glide = (u) => Math.exp(-(((u - .78) / .11) ** 2));
const angle = (u) => { const v = ((u % 1) + 1) % 1, q = glide(v); return (1 - q) * (.42 + .92 * Math.sin(TURN * 7 * u)) + q * (.34 + .1 * Math.sin(TURN * 7 * u)); };

const cam = new THREE.PerspectiveCamera(24.6, 1, .1, 50); cam.position.set(2.1, 3.9, 7.4); cam.lookAt(-.02, .14, 0);
const R = CELLS * OVER;
let gl, grab;
function pose(i) {
  const u = i / FRAMES;
  for (const w of wings) {
    const p = w.geometry.attributes.position;
    w.userData.flat.forEach(([x, y], k) => {
      const r = Math.max(0, y), a = angle(u - .010 * r - (w.hind ? .012 : 0)) - (w.hind ? .06 : 0);    // the tips trail behind the roots
      p.setXYZ(k, x, r * Math.sin(a) + .02 - (w.hind ? .012 : 0), w.userData.side * (.05 + r * Math.cos(a)));
    });
    p.needsUpdate = true; w.geometry.computeVertexNormals();
  }
  insect.position.y = -.10 * Math.sin(TURN * 7 * u - .9) * (1 - glide(u));
  insect.rotation.set(.10 * Math.sin(TURN * u + 1), .16 * Math.sin(TURN * u), .26 + .07 * Math.sin(TURN * 2 * u));
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const PALETTE = {
  dark: ['#8e2a63', '#b8347c', '#d94a8c', '#ee6aa9', '#f08cd0', '#eaa9ee', '#f8cfe6', '#fff0f7'],
  light: ['#5e1240', '#8f1d5c', '#b92a72', '#d9438c', '#dd5fb4', '#c077d6', '#e58fc0', '#f0a9cf'],
};
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
window.film = (theme, list) => {
  if (!gl) {
    gl = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}); gl.setSize(R, R, false); document.body.append(gl.domElement);
    grab = new OffscreenCanvas(CELLS, CELLS).getContext('2d', {willReadFrequently: true}); grab.imageSmoothingQuality = 'high';
  }
  const pal = PALETTE.dark.map(rgb);
  return list.map((i) => {
    pose(i); gl.render(scene, cam);
    grab.clearRect(0, 0, CELLS, CELLS); grab.drawImage(gl.domElement, 0, 0, CELLS, CELLS);
    const d = grab.getImageData(0, 0, CELLS, CELLS).data, rows = [];
    for (let y = 0; y < CELLS; y++) {
      let row = '';
      for (let x = 0; x < CELLS; x++) {
        const k = (y * CELLS + x) * 4, a = d[k + 3] / 255; let ch = a > .45 ? 'o' : '.';              // o: inside the outline but unlit
        if (a > .3) {
          const L = (.3 * d[k] + .59 * d[k + 1] + .11 * d[k + 2]) / 255;
          const ink = theme === 'dark' ? .27 + 1.12 * L : 1.12 - .72 * L;      // on white, shade is what needs the ink
          if (ink * Math.min(1, a * 1.3) > BAYER[(y % 4) * 4 + (x % 4)]) {
            const b = 1.12; let best = 0, bd = 1e9;
            pal.forEach((p, j) => { const q = (p[0] - d[k] * b) ** 2 + (p[1] - d[k + 1] * b) ** 2 * 1.4 + (p[2] - d[k + 2] * b) ** 2; if (q < bd) { bd = q; best = j; } });
            ch = best;
          }
        }
        row += ch;
      }
      rows.push(row);
    }
    return rows;
  });
};
const BACKING = {dark: '#1d0c1b', light: '#fff4fa'};     // so the hills don't show through the wings
window.meta = {CELLS, FRAMES, BEAT, PALETTE, BACKING};
