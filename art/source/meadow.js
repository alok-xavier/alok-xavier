// What the butterfly flies through: misty hills, a low moon and two sprigs of white blossom.
// Everything is drawn once and dithered like the butterfly. Only the sprigs and petals move, and the SVG does that.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const lit = (x, y, ink) => ink > BAYER[(y % 4) * 4 + (x % 4)];
const TURN = Math.PI * 2;
const random = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

const LOOK = {
  dark: {
    hills: ['#262c47', '#33335a', '#453a68'], moon: '#6d5f86', star: '#4b5172', strength: 1,
    bloom: ['#332b48', '#5d5075', '#877799', '#b3a4bd', '#d9ccde'], heart: '#c99a55', leaf: ['#1f3335', '#2f4a47', '#4a6b5f'],
  },
  light: {
    hills: ['#ecdcee', '#dcc6e4', '#c8add6'], moon: '#f8cfdc', star: null, strength: .9,
    bloom: ['#8d6b9b', '#bf98c2', '#e3bfd8', '#f6dfeb', '#fff7fb'], heart: '#e5a33c', leaf: ['#4f7566', '#76a08a', '#a3c4b0'],
  },
};

/* Cells to PNG, enlarged so a browser that smooths images still shows square pixels */
const BIG = 3;
function png(w, h, at) {
  const c = document.createElement('canvas'); c.width = w * BIG; c.height = h * BIG; const g = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const col = at(x, y); if (col) { g.fillStyle = col; g.fillRect(x * BIG, y * BIG, BIG, BIG); } }
  return c.toDataURL('image/png');
}

const peak = (x, at, height, width) => height * Math.exp(-(Math.abs((x - at) / width) ** 1.6));
function hills(theme, W, H) {
  const look = LOOK[theme], rnd = random(77);
  const ridges = [
    (x) => .66 * H - peak(x, .30 * W, 44, 34) - peak(x, .47 * W, 24, 26) - peak(x, .86 * W, 34, 38) + 1.6 * Math.sin(x * .16) + .8 * Math.sin(x * .43),
    (x) => .82 * H - peak(x, .06 * W, 38, 36) - peak(x, .64 * W, 32, 40) - peak(x, .97 * W, 20, 24) + 1.6 * Math.sin(x * .13 + 1) + .8 * Math.sin(x * .37),
    (x) => .99 * H - peak(x, .25 * W, 24, 46) - peak(x, .80 * W, 27, 42) + 1.4 * Math.sin(x * .11 + 2) + .7 * Math.sin(x * .41),
  ];
  const moon = {x: .715 * W, y: .27 * H, r: 17};
  const stars = new Set(Array.from({length: 46}, () => `${Math.floor(rnd() * W)},${Math.floor(rnd() ** 1.5 * H * .55)}`));
  // Grass along the foot of the picture, thicker around the two sprigs
  const blades = Array.from({length: W}, (_, x) => 2 + 4 * rnd() + (rnd() < .22 ? 5 * rnd() : 0) + peak(x, .11 * W, 5, 12) * rnd() + peak(x, .80 * W, 6, 13) * rnd());
  return png(W, H, (x, y) => {
    const up = H - y;
    if (up <= blades[x] && Math.min(x, W - 1 - x) / 22 > BAYER[(y % 4) * 4 + (x % 4)]) return look.leaf[up > blades[x] * .6 && x % 3 ? 1 : 0];
    const side = Math.min(1, Math.min(x, W - 1 - x) / 26);                 // melts away at both sides, so there is no box
    let layer = -1; ridges.forEach((f, i) => { if (y >= f(x)) layer = i; });
    if (layer >= 0) {
      const depth = y - ridges[layer](x), ink = (depth < 1.2 ? .8 : .58 * Math.exp(-depth / 13) + .07) * side * look.strength;
      return lit(x, y, ink) ? look.hills[layer] : null;
    }
    const m = Math.hypot(x - moon.x, y - moon.y);
    if (m < moon.r) return lit(x, y, .42 + .5 * (moon.y - y + moon.r) / (2 * moon.r)) ? look.moon : null;
    if (m < moon.r + 11 && lit(x, y, .2 * (1 - (m - moon.r) / 11))) return look.hills[1];
    return look.star && stars.has(`${x},${y}`) && side > .3 ? look.star : null;
  });
}

/* A sprig: a leaning stem, leaves, and a cone of small five-petalled flowers, lit from the upper left */
function sprig(theme, W, H, seed, lean) {
  const K = 5, c = document.createElement('canvas'); c.width = W * K; c.height = H * K;
  const g = c.getContext('2d', {willReadFrequently: true}), rnd = random(seed); g.scale(K, K);
  const base = [W / 2 - lean * .5, H], stem = (t) => [base[0] + lean * t * t, H - (H - 7) * t];
  g.lineCap = 'round'; g.strokeStyle = 'rgb(0,90,0)'; g.lineWidth = 1.5; g.beginPath(); for (let t = 0; t <= 1; t += .05) g.lineTo(...stem(t)); g.stroke();
  const leaf = (t, s, len) => {
    const [x, y] = stem(t); g.save(); g.translate(x, y); g.rotate(s * .95 - (s > 0 ? 0 : 0)); g.scale(1, 1);
    g.fillStyle = `rgb(0,${s < 0 ? 200 : 120},0)`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .24, -len * .5, 0, -len); g.quadraticCurveTo(-len * .24, -len * .5, 0, 0); g.fill();
    g.strokeStyle = 'rgb(0,60,0)'; g.lineWidth = .7; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * .85); g.stroke(); g.restore();
  };
  [[.08, 1, 19], [.12, -1, 21], [.24, 1, 17], [.27, -1, 16], [.37, 1, 11]].forEach((l) => leaf(...l));
  const n = 74, blooms = Array.from({length: n}, (_, i) => {
    const t = .36 + .64 * (i / n) ** .92, wide = 15 * (1 - ((t - .36) / .64)) ** .75 + 1.5, a = rnd() * TURN, [x, y] = stem(t);
    return {x: x + Math.cos(a) * wide * Math.sqrt(rnd()), y: y + Math.sin(a) * wide * .45 + 2, r: 4.6 * (1 - .5 * (t - .36) / .64) * (.8 + .4 * rnd()), z: rnd(), spin: rnd() * TURN, cx: x, wide};
  }).sort((a, b) => a.z - b.z);
  for (const b of blooms) {
    const light = .24 + .5 * b.z - .24 * (b.x - b.cx) / (b.wide + 1);
    for (let p = 0; p < 5; p++) {
      const a = b.spin + p * TURN / 5, up = -(Math.sin(a) + Math.cos(a)) * .12, v = Math.round(255 * Math.max(.05, Math.min(1, light + up + .12)));
      g.save(); g.translate(b.x + Math.cos(a) * b.r * .52, b.y + Math.sin(a) * b.r * .46); g.rotate(a);
      g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, 0, b.r * .5, b.r * .33, 0, 0, TURN); g.fill();
      g.restore();
    }
    if (b.z > .55 && b.r > 3) { g.fillStyle = 'rgb(255,0,0)'; g.beginPath(); g.arc(b.x, b.y, .75, 0, TURN); g.fill(); }
  }
  const small = document.createElement('canvas'); small.width = W; small.height = H; const s = small.getContext('2d', {willReadFrequently: true});
  s.imageSmoothingQuality = 'high'; s.drawImage(c, 0, 0, W, H);
  const d = s.getImageData(0, 0, W, H).data, look = LOOK[theme];
  return png(W, H, (x, y) => {
    const k = (y * W + x) * 4, [r, v, b] = [d[k], d[k + 1], d[k + 2]]; if (d[k + 3] < 110) return null;
    if (r > 120 && v < r * .62) return look.heart;
    const wobble = BAYER[(y % 4) * 4 + (x % 4)] - .5;                       // dither between neighbouring shades
    if (v > r * 1.5 + 12) return look.leaf[Math.max(0, Math.min(2, Math.round(v / 255 * 2.4 + wobble)))];
    return look.bloom[Math.max(0, Math.min(4, Math.round(v / 255 * 4.2 + wobble * 1.1)))];
  });
}

window.meadow = (theme, W, H) => ({hills: hills(theme, W, H), near: sprig(theme, 74, 92, 4211, 16), far: sprig(theme, 62, 72, 907, -13), petal: LOOK[theme].bloom.slice(theme === 'dark' ? 2 : 1)});
