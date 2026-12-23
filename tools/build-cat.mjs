// 骨と筋肉の丸みをなめらかに融合して、継ぎ目のない猫のメッシュを作る: node tools/build-cat.mjs
import { writeFileSync } from 'node:fs';
import { BONES, EYE, SPINE, TAIL } from '../src/cat-rig.js';

const B = Object.fromEntries(BONES.map(([n], i) => [n, i])), P = Object.fromEntries(BONES.map(([n, , p]) => [n, p]));
const { hypot, max, min, exp, sin, abs, PI, floor } = Math;
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const ell = (c, r) => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const k0 = hypot(x / r[0], y / r[1], z / r[2]), k1 = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1; };
const cone = (a, b, ra, rb) => { const d = b.map((v, i) => v - a[i]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * d[0] + py * d[1] + pz * d[2]) / L); return hypot(px - d[0] * h, py - d[1] * h, pz - d[2] * h) - mix(ra, rb, h); }; };

const groups = [];
const G = (k, join, prims) => groups.push({ k, join, prims: prims.map(([bone, f]) => ({ b: B[bone], f })) });
G(4.2, 0, [
  ['hips', ell([0, 20.3, -11.5], [4.7, 5.2, 5.6])], ['hips', ell([0, 20.6, -7], [4.5, 5, 5])], ['back1', ell([0, 19.8, -3.6], [4.65, 5.3, 5])], ['back3', ell([0, 19.5, 0.8], [4.8, 5.6, 5.2])],
  ['chest', ell([0, 19.4, 5.5], [5, 6.4, 6.6])], ['chest', ell([0, 21.2, 10], [4.2, 4.8, 4.6])], ['chest', ell([0, 17.6, 11], [3.2, 3.9, 3.4])],
]);
G(2.6, 3.2, [['neck', cone([0, 22.8, 11], [0, 25.1, 13.4], 4.1, 3.8)], ['neck2', cone([0, 25.1, 13.4], [0, 27.4, 15.8], 3.8, 3.5)], ['neck', cone([0, 20.6, 13], [0, 23.3, 15], 2.8, 2.7)], ['neck2', cone([0, 23.3, 15], [0, 26, 17], 2.7, 2.6)]]);
G(1.15, 2.2, [
  ['head', ell([0, 30.9, 18.4], [4.15, 3.75, 4.5])], ['head', ell([0, 30.1, 20.2], [3.75, 3.0, 3.2])],
  ...[1, -1].map((s) => ['head', ell([2.35 * s, 29.0, 19.7], [2.15, 2.2, 2.6])]),
  ['head', cone([0, 31.6, 21.2], [0, 29.75, 23.95], 1.25, 0.82)],
  ...[1, -1].map((s) => ['head', ell([0.82 * s, 28.65, 23.5], [1.12, 0.9, 1.25])]), ['head', ell([0, 27.75, 22.7], [1.25, 0.85, 1.35])], ['head', ell([0, 28.2, 20.8], [2.0, 1.5, 2.2])],
]);
for (const [s, k] of [['L', 1], ['R', -1]]) {
  const h = P[`hand${s}`], f = P[`foot${s}`];
  G(1.8, 2.6, [[`scap${s}`, ell([2.75 * k, 22, 7.6], [1.7, 3.6, 2.9])], [`arm${s}`, ell([3.0 * k, 18.6, 9.3], [2.2, 4.4, 3.4])], [`arm${s}`, cone(P[`arm${s}`], P[`fore${s}`], 2.7, 2.0)], [`fore${s}`, cone(P[`fore${s}`], h, 1.95, 1.22)]]);
  G(0.55, 0.9, [[`hand${s}`, cone(h, [h[0], 1.9, 9.1], 1.25, 1.35)], [`fing${s}`, ell([h[0], 1.45, 9.7], [1.6, 1.35, 1.9])], ...[-1.05, -0.36, 0.36, 1.05].map((d) => [`fing${s}`, ell([h[0] + d, 0.95, 11.2 - abs(d) * 0.45], [0.52, 0.78, 0.95])])]);
  G(2.2, 3, [[`thigh${s}`, ell([3.4 * k, 17.6, -10.6], [2.5, 5, 4.8])], [`thigh${s}`, cone(P[`thigh${s}`], P[`shin${s}`], 3.7, 2.5)], [`shin${s}`, cone(P[`shin${s}`], f, 2.4, 1.12)]]);
  G(0.6, 0.9, [[`foot${s}`, cone(f, [f[0], 1.9, -12.2], 1.12, 1.25)], [`toe${s}`, ell([f[0], 1.4, -11.4], [1.5, 1.3, 2.1])], ...[-1, -0.34, 0.34, 1].map((d) => [`toe${s}`, ell([f[0] + d, 0.92, -9.6 - abs(d) * 0.4], [0.5, 0.75, 0.95])])]);
}
G(1.2, 1.8, Array.from({ length: TAIL }, (_, i) => { const a = P[`tail${i}`], b = P[`tail${i + 1}`] ?? [0, a[1] - 0.1, a[2] - 1.6]; return [`tail${i}`, cone(a, b, 1.35 - i * 0.034, 1.32 - i * 0.034)]; }));

const eyes = [1, -1].map((s) => ell([EYE.x * s, EYE.y, EYE.z + 0.6], [EYE.r * 0.98, EYE.r * 0.76, EYE.r * 1.5]));
function sdf(x, y, z) {
  let d = 1e9;
  for (const g of groups) { let e = 1e9; for (const p of g.prims) e = e > 1e8 ? p.f(x, y, z) : smin(e, p.f(x, y, z), g.k); d = d > 1e8 ? e : smin(d, e, g.join); }
  for (const e of eyes) { const h = -e(x, y, z); if (h > -0.5) d = -smin(-d, -h, 0.35); }
  return d;
}

// ---- surface nets
const H = 0.43, lo = [-8.6, -0.7, -45.5], n = [Math.ceil(17.2 / H), Math.ceil(37 / H), Math.ceil(72.5 / H)], I = (i, j, k) => i + n[0] * (j + n[1] * k);
const F = new Float32Array(n[0] * n[1] * n[2]);
for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[I(i, j, k)] = sdf(lo[0] + i * H, lo[1] + j * H, lo[2] + k * H);
const id = new Int32Array(F.length).fill(-1), V = [];
for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
  let c = 0, s = [0, 0, 0];
  const at = (a, b, e) => F[I(i + a, j + b, k + e)];
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (const [p, q] of [[[0, a, b], [1, a, b]], [[a, 0, b], [a, 1, b]], [[a, b, 0], [a, b, 1]]]) {
    const u = at(...p), v = at(...q); if (u < 0 === v < 0) continue; const t = u / (u - v); c++; for (let m = 0; m < 3; m++) s[m] += mix(p[m], q[m], t);
  }
  if (c) { id[I(i, j, k)] = V.length; V.push([lo[0] + (i + s[0] / c) * H, lo[1] + (j + s[1] / c) * H, lo[2] + (k + s[2] / c) * H]); }
}
const T = [];
const quad = (a, b, c, d, f) => { if (min(a, b, c, d) < 0) return; f ? T.push(a, b, c, a, c, d) : T.push(a, c, b, a, d, c); };
for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
  const o = F[I(i, j, k)] < 0;
  if (o !== F[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], o);
  if (o !== F[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], o);
  if (o !== F[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], o);
}

// ---- 柄(キジ白)・毛の長さ・骨の重み
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k); let r = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) r += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); return r * 2 - 1; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mx = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const TAUPE = rgb('#a48a69'), ASH = rgb('#77654f'), DARK = rgb('#2a2019'), WHITE = rgb('#f5f0e7'), RUST = rgb('#b27a4c'), PINK = rgb('#c98f80'), CREAM = rgb('#d9c7a8');
const nv = V.length, buf = Buffer.alloc(8 + nv * 28 + T.length * 2);
buf.writeUInt32LE(nv, 0); buf.writeUInt32LE(T.length, 4);
const off = { pos: 8, nor: 8 + nv * 8, col: 8 + nv * 12, flow: 8 + nv * 16, si: 8 + nv * 20, sw: 8 + nv * 24, idx: 8 + nv * 28 };
// 骨の重みは、まず近い骨に割り当ててから表面づたいにならす。関節が折れ目にならず、隣の足にも漏れない
const nb = BONES.length, nbr = V.map(() => new Set());
for (let t = 0; t < T.length; t += 3) for (let m = 0; m < 3; m++) { nbr[T[t + m]].add(T[t + ((m + 1) % 3)]); nbr[T[t + m]].add(T[t + ((m + 2) % 3)]); }
let WT = new Float64Array(nv * nb), WN = new Float64Array(nv * nb);
const rounds = V.map(([x, y, z], i) => {
  const ds = []; for (const g of groups) for (const p of g.prims) ds.push([p.b, p.f(x, y, z)]);
  const dm = min(...ds.map((d) => d[1])); let sum = 0; const w = {}; for (const [b, d] of ds) w[b] = max(w[b] || 0, exp(-(d - dm) / 0.45)); for (const b in w) sum += w[b];
  // 胴は前後の位置で背骨に割りふる
  const mid = SPINE.map((b, i) => (i === 0 ? -11 : i === SPINE.length - 1 ? 6.5 : (P[b][2] + P[SPINE[i + 1]][2]) / 2)); let tw = 0; for (const b of SPINE) { tw += w[B[b]] || 0; delete w[B[b]]; }
  let q = 0; while (q < mid.length - 2 && z > mid[q + 1]) q++; const fz = clamp((z - mid[q]) / (mid[q + 1] - mid[q])); if (tw > 0) { w[B[SPINE[q]]] = tw * (1 - fz); w[B[SPINE[q + 1]]] = tw * fz; }
  let R = 0; for (const b in w) { WT[i * nb + +b] = w[b] / sum; const n = BONES[b][0]; R += (w[b] / sum) * (/^(hips|back|chest|neck)/.test(n) ? 44 : /^(scap|arm|thigh)/.test(n) ? 34 : /^(fore|shin|tail)/.test(n) ? 16 : /^(hand|foot)/.test(n) ? 8 : /^head/.test(n) ? 12 : 5); }
  return R;
});
for (let it = 0; it < 60; it++) {
  for (let i = 0; i < nv; i++) { const a = clamp(rounds[i] - it) * 0.6, q = nbr[i]; for (let b = 0; b < nb; b++) { const c = WT[i * nb + b]; let s = 0; if (a > 0) for (const j of q) s += WT[j * nb + b]; WN[i * nb + b] = a > 0 && q.size ? c + (s / q.size - c) * a : c; } }
  [WT, WN] = [WN, WT];
}
V.forEach(([x, y, z], i) => {
  const e = 0.12; let N = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)]; const l = hypot(...N) || 1; N = N.map((v) => v / l);
  let W = Array.from({ length: nb }, (_, b) => [b, WT[i * nb + b]]).sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = W.reduce((a, b) => a + b[1], 0); W = W.map(([b, v]) => [b, v / sum]);
  const part = (names) => W.reduce((a, [b, v]) => a + (names.some((q) => BONES[b][0].startsWith(q)) ? v : 0), 0);
  const head = part(['head']), tail = part(['tail']), arm = part(['fore', 'hand', 'fing']), leg = part(['shin', 'foot', 'toe']), up = part(['arm', 'thigh', 'scap']), body = 1 - head - tail - arm - leg, ax = abs(x);
  const nz = noise(x * 0.35, y * 0.35, z * 0.35), nf = noise(x * 1.7, y * 1.7, z * 1.7);
  let c = mx(TAUPE, ASH, clamp(0.45 + nz * 0.5 + nf * 0.22));
  const band = (t, a = 0.05, b = 0.6) => ss(a, b, sin(t * PI * 2) + nf * 0.3);
  // 胴の縦じまと背すじ
  c = mx(c, DARK, body * 0.82 * band(z / 3.3 + nz * 0.55 + (22 - y) * 0.035) * ss(13.5, 18.5, y));
  c = mx(c, DARK, body * 0.8 * (1 - ss(0.7, 2.3, ax + nf * 0.4)) * ss(22.5, 24.5, y));
  c = mx(c, DARK, up * 0.35 * band(y / 3 + z * 0.12 + nz * 0.4));
  c = mx(c, DARK, (arm + leg) * 0.72 * band(y / 2.7 + nz * 0.25) * (N[2] * (arm > leg ? 1 : -1) > -0.75 ? 1 : 0.4));
  c = mx(c, DARK, tail * 0.88 * max(band(z / 3.6 + nz * 0.12, -0.1, 0.5), ss(-38, -40, z)));
  // 白い胸・おなか・足先
  const bib = body * ss(0.1, 0.55, N[2] - (ax - 2.2) * 0.22 + nf * 0.15) * ss(7, 9.5, z) * (1 - ss(25, 27.5, y)) + part(['neck']) * ss(-0.05, 0.5, N[2] * 0.75 - N[1] * 0.5 + nf * 0.12);
  c = mx(c, WHITE, clamp(bib)); c = mx(c, WHITE, body * ss(0.3, 0.75, -N[1] + nf * 0.15) * 0.95); c = mx(c, WHITE, (up + arm + leg) * 0.85 * ss(0.35, 0.8, -Math.sign(x) * N[0]));
  c = mx(c, WHITE, arm * (1 - ss(4.2, 5.4, y + nz * 0.9))); c = mx(c, WHITE, leg * (1 - ss(5.4, 6.8, y + nz * 1.1)));
  let fur = 0.95 + body * 0.25 + tail * 0.55 - arm * 0.45 - leg * 0.45 + clamp(bib) * 0.55 + part(['neck']) * 0.35;
  if (y < 2.6) fur = min(fur, 0.28);
  if (head > 0.4) {
    const de = hypot(ax - EYE.x, y - EYE.y, z - EYE.z - 0.6), dm2 = hypot(ax * 0.8, (y - 28.2) * 0.95, z - 24), k = ss(0.4, 0.7, head);
    let h = mx(c, TAUPE, k * 0.75);
    h = mx(h, DARK, k * 0.85 * ss(0.15, 0.7, sin((ax / (1.25 + (33 - y) * 0.05)) * PI * 2 - 0.4) + nf * 0.2) * ss(31.7, 32.6, y + (z - 20) * 0.15)); // 額の M
    h = mx(h, DARK, k * 0.7 * band((y * 0.95 + z * 0.42) / 2.0 + 0.2) * ss(2.7, 3.4, ax) * (1 - ss(20.5, 22, z)));
    h = mx(h, RUST, k * 0.5 * (1 - ss(0.4, 1.3, ax)) * ss(29.4, 30.2, y) * ss(20, 22, z));
    h = mx(h, CREAM, k * 0.9 * (1 - ss(1.7, 2.35, de)));
    h = mx(h, WHITE, k * clamp((1 - ss(2.3, 3.1, dm2 + nf * 0.2)) + (1 - ss(27.6, 28.9, y - (22 - z) * 0.12 + nf * 0.3)) * ss(17, 19, z)));
    h = mx(h, DARK, k * 0.75 * (1 - ss(1.1, 1.4, de)));
    c = h; fur = mix(fur, 0.42 + 0.6 * ss(2.8, 4.2, ax) * (1 - ss(20, 22, z)) + 0.25 * (1 - ss(17, 20, z)), k);
    fur *= mix(1, 0.3, 1 - ss(1.6, 3, dm2)) * ss(1.3, 2.1, de);
  }
  if (y < 0.55) { c = mx(c, PINK, 0.6); fur = 0.05; }
  // 毛の流れ
  let f = arm + leg > 0.5 ? [0, -1, -0.1] : tail > 0.5 ? [0, -0.1, -1] : head > 0.5 ? [x * 0.12, 0.05, -1] : [Math.sign(x) * 0.1, -0.55, -1]; const dn = f[0] * N[0] + f[1] * N[1] + f[2] * N[2]; f = f.map((v, m) => v - N[m] * dn); const fl = max(1, hypot(...f));
  [x, y, z].forEach((v, m) => buf.writeInt16LE(Math.round(v * 512), off.pos + i * 8 + m * 2));
  N.forEach((v, m) => buf.writeInt8(Math.round(v * 127), off.nor + i * 4 + m)); buf.writeInt8(Math.round(clamp(fur / 2.2) * 127), off.nor + i * 4 + 3);
  c.forEach((v, m) => buf.writeUInt8(Math.round(clamp(v, 0, 255)), off.col + i * 4 + m)); buf.writeUInt8(255, off.col + i * 4 + 3);
  f.forEach((v, m) => buf.writeInt8(Math.round((v / fl) * 127), off.flow + i * 4 + m));
  const q = [0, 1, 2, 3].map((m) => Math.round((W[m]?.[1] ?? 0) * 255)); q[0] += 255 - q.reduce((a, b) => a + b); q.forEach((v, m) => { buf.writeUInt8(W[m]?.[0] ?? 0, off.si + i * 4 + m); buf.writeUInt8(v, off.sw + i * 4 + m); });
});
if (nv > 65535) throw new Error(`too many vertices ${nv}`);
T.forEach((v, i) => buf.writeUInt16LE(v, off.idx + i * 2));
// 面の向きを法線で確かめる
let ok = 0; for (let t = 0; t < 3000; t += 3) { const [a, b, c] = [T[t], T[t + 1], T[t + 2]].map((q) => V[q]), u = b.map((v, m) => v - a[m]), w = c.map((v, m) => v - a[m]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], g = [sdf(a[0] + 0.1, ...a.slice(1)) - sdf(a[0] - 0.1, ...a.slice(1)), sdf(a[0], a[1] + 0.1, a[2]) - sdf(a[0], a[1] - 0.1, a[2]), sdf(a[0], a[1], a[2] + 0.1) - sdf(a[0], a[1], a[2] - 0.1)]; if (x[0] * g[0] + x[1] * g[1] + x[2] * g[2] > 0) ok++; }
writeFileSync(new URL('../src/cat.bin', import.meta.url), buf);
console.log({ vertices: nv, triangles: T.length / 3, facingOut: `${ok}/1000`, kb: Math.round(buf.length / 1024) });
