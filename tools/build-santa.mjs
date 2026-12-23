// サンタ・トナカイ・袋のメッシュを作る: node tools/build-santa.mjs
import { writeFileSync } from 'node:fs';
import { DEER, SANTA } from '../src/santa-rig.js';

const { hypot, max, min, exp, sin, cos, abs, PI, floor, round, ceil } = Math;
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
const ell = (c, r) => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const k0 = hypot(x / r[0], y / r[1], z / r[2]), k1 = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1; };
const cone = (a, b, ra, rb) => { const d = b.map((v, i) => v - a[i]), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * d[0] + py * d[1] + pz * d[2]) / L); return hypot(px - d[0] * h, py - d[1] * h, pz - d[2] * h) - mix(ra, rb, h); }; };
/** だ円の輪。tilt は前上がりの傾き */
const ring = (c, rx, rz, r, tilt = 0) => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const Y = y * cos(tilt) - z * sin(tilt), Z = y * sin(tilt) + z * cos(tilt), k = hypot(x / rx, Z / rz) || 1e-6, q = hypot(x, Z) * (1 - 1 / k); return hypot(q, Y) - r; };
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k); let r = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) r += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); return r * 2 - 1; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mx = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t)));
const LR = (f) => [1, -1].flatMap((k) => f(k > 0 ? 'L' : 'R', k));

/** groups: [なめらかさ, 他とのつなぎ, [[骨, 形], ...]] */
const field = (groups, after) => (x, y, z) => { let d = 1e9; for (const [k, join, prims] of groups) { let e = 1e9; for (const p of prims) e = e > 1e8 ? p[1](x, y, z) : smin(e, p[1](x, y, z), k); d = d > 1e8 ? e : smin(d, e, join); } return after ? after(d, x, y, z) : d; };

function build({ name, bones, groups, after, H, box, look, rounds, furMax = 1, occ }) {
  const sdf = field(groups, after), [lo, hi] = box, n = lo.map((v, i) => ceil((hi[i] - v) / H)), I = (i, j, k) => i + n[0] * (j + n[1] * k), F = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[I(i, j, k)] = sdf(lo[0] + i * H, lo[1] + j * H, lo[2] + k * H);
  const id = new Int32Array(F.length).fill(-1), V = [], T = [];
  const edges = []; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) edges.push([[0, a, b], [1, a, b]], [[a, 0, b], [a, 1, b]], [[a, b, 0], [a, b, 1]]);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0; const s = [0, 0, 0];
    for (const [p, q] of edges) { const u = F[I(i + p[0], j + p[1], k + p[2])], v = F[I(i + q[0], j + q[1], k + q[2])]; if (u < 0 === v < 0) continue; const t = u / (u - v); c++; for (let m = 0; m < 3; m++) s[m] += mix(p[m], q[m], t); }
    if (c) { id[I(i, j, k)] = V.length; V.push([lo[0] + (i + s[0] / c) * H, lo[1] + (j + s[1] / c) * H, lo[2] + (k + s[2] / c) * H]); }
  }
  const quad = (a, b, c, d, f) => { if (min(a, b, c, d) < 0) return; f ? T.push(a, b, c, a, c, d) : T.push(a, c, b, a, d, c); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const o = F[I(i, j, k)] < 0;
    if (o !== F[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], o);
    if (o !== F[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], o);
    if (o !== F[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], o);
  }
  const nv = V.length, nb = bones.length, B = Object.fromEntries(bones.map(([b], i) => [b, i])), nbr = V.map(() => new Set());
  if (nv > 65535) throw new Error(`${name}: ${nv}`);
  for (let t = 0; t < T.length; t += 3) for (let m = 0; m < 3; m++) { nbr[T[t + m]].add(T[t + ((m + 1) % 3)]); nbr[T[t + m]].add(T[t + ((m + 2) % 3)]); }
  let W = new Float64Array(nv * nb), W2 = new Float64Array(nv * nb);
  const R = V.map(([x, y, z], i) => {
    const w = {}; let dm = 1e9, sum = 0, r = 0; const ds = groups.flatMap((g) => g[2].map((p) => [B[p[0]], p[1](x, y, z)])); for (const d of ds) dm = min(dm, d[1]);
    for (const [b, d] of ds) w[b] = max(w[b] || 0, exp(-(d - dm) / 2)); for (const b in w) sum += w[b]; for (const b in w) { W[i * nb + +b] = w[b] / sum; r += (w[b] / sum) * rounds(bones[b][0]); } return r;
  });
  for (let it = 0; it < 40; it++) { for (let i = 0; i < nv; i++) { const a = clamp(R[i] - it) * 0.6, q = nbr[i]; for (let b = 0; b < nb; b++) { const c = W[i * nb + b]; let s = 0; if (a > 0) for (const j of q) s += W[j * nb + b]; W2[i * nb + b] = a > 0 && q.size ? c + (s / q.size - c) * a : c; } } [W, W2] = [W2, W]; }
  const size = nv * 28 + ceil(T.length / 2) * 4, buf = Buffer.alloc(size), o = { nor: nv * 8, col: nv * 12, flow: nv * 16, si: nv * 20, sw: nv * 24, idx: nv * 28 };
  V.forEach((p, i) => {
    const [x, y, z] = p, e = H * 0.3; let N = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)]; const l = hypot(...N) || 1; N = N.map((v) => v / l);
    let w = Array.from({ length: nb }, (_, b) => [b, W[i * nb + b]]).sort((a, b) => b[1] - a[1]).slice(0, 4); const sum = w.reduce((a, b) => a + b[1], 0); w = w.map(([b, v]) => [b, v / sum]);
    const part = (re) => w.reduce((a, [b, v]) => a + (re.test(bones[b][0]) ? v : 0), 0);
    let { c, fur = 0, f = [0, -1, 0] } = look(x, y, z, N, part);
    // くぼみを暗くする
    let ao = 0; for (const d of [2, 5, 10]) ao += clamp((occ || sdf)(x + N[0] * d, y + N[1] * d, z + N[2] * d) / d) / 3; c = c.map((v) => v * mix(0.42, 1, ao ** 0.8));
    const dn = f[0] * N[0] + f[1] * N[1] + f[2] * N[2]; f = f.map((v, m) => v - N[m] * dn); const fl = max(1, hypot(...f));
    p.forEach((v, m) => buf.writeInt16LE(round(v * 150), i * 8 + m * 2)); N.forEach((v, m) => buf.writeInt8(round(v * 127), o.nor + i * 4 + m)); buf.writeInt8(round(clamp(fur / furMax) * 127), o.nor + i * 4 + 3);
    c.forEach((v, m) => buf.writeUInt8(round(clamp(v, 0, 255)), o.col + i * 4 + m)); f.forEach((v, m) => buf.writeInt8(round((v / fl) * 127), o.flow + i * 4 + m));
    const q = [0, 1, 2, 3].map((m) => round((w[m]?.[1] ?? 0) * 255)); q[0] += 255 - q.reduce((a, b) => a + b); q.forEach((v, m) => { buf.writeUInt8(w[m]?.[0] ?? 0, o.si + i * 4 + m); buf.writeUInt8(v, o.sw + i * 4 + m); });
  });
  T.forEach((v, i) => buf.writeUInt16LE(v, o.idx + i * 2));
  console.log(name, nv, 'verts', round(size / 1024) + 'KB');
  return { meta: { name, nv, ni: T.length, furMax }, buf, sdf };
}

// ================================================================ トナカイ
const deerGroups = [
  [14, 0, [['hips', ell([0, 101, -54], [18, 20, 25])], ['loin', ell([0, 97, -22], [19.5, 22, 32])], ['chest', ell([0, 95, 14], [18.5, 25, 27])], ['chest', ell([0, 107, 20], [11, 15, 22])]]],
  [9, 14, [['neck', cone([0, 104, 30], [0, 121, 54], 15, 11)], ['neck2', cone([0, 121, 54], [0, 137, 67], 11, 9)], ['neck', cone([0, 90, 40], [0, 108, 59], 10, 8)], ['neck2', cone([0, 108, 59], [0, 126, 70], 8, 6.5)]]],
  [4.5, 7, [['head', ell([0, 137.5, 73], [8.4, 9, 11])], ['head', cone([0, 134, 80], [0, 122.5, 101], 6.8, 5)], ['head', cone([0, 129, 77], [0, 118.5, 98], 5.2, 3.6)], ['head', ell([0, 121, 102.5], [5.4, 4.9, 5])], ...LR((s, k) => [['head', ell([5.6 * k, 140.5, 79], [3, 2.6, 4])]])]],
  ...LR((s, k) => [
    [1.5, 2.5, [[`ear${s}`, cone([7 * k, 143.5, 67], [14 * k, 146.5, 64], 2.2, 3.1)], [`ear${s}`, cone([14 * k, 146.5, 64], [21.5 * k, 147.5, 61], 3.1, 0.9)]]],
    [5, 10, [[`arm${s}`, ell([11 * k, 93, 21], [8.5, 17, 12])], [`arm${s}`, cone([11 * k, 88, 21], [11 * k, 76, 18], 9, 7)]]],
    [3, 5, [[`fore${s}`, cone([11 * k, 76, 18], [10 * k, 50, 21.5], 6.8, 3.9)], [`fore${s}`, ell([10 * k, 47.5, 22.3], [4.3, 5, 4.6])]]],
    [2.4, 3, [[`cann${s}`, cone([10 * k, 46, 22], [10 * k, 17, 21], 3.5, 2.9)], [`cann${s}`, ell([10 * k, 15.5, 21], [3.6, 3.8, 4])]]],
    [2, 2.4, [[`hoof${s}`, cone([10 * k, 14, 21.5], [10 * k, 7, 25.5], 3.1, 3.7)], [`hoof${s}`, cone([10 * k, 5, 25], [10 * k, 2.6, 29], 4.7, 3)]]],
    [8, 12, [[`thigh${s}`, ell([10 * k, 94, -51], [8.6, 21, 18])], [`thigh${s}`, cone([11 * k, 88, -46], [12 * k, 74, -39], 12, 8.5)]]],
    [4, 7, [[`shin${s}`, cone([12 * k, 74, -39], [10.4 * k, 53, -61], 8.4, 4.4)], [`shin${s}`, cone([10.4 * k, 54, -64], [10 * k, 48, -68.5], 3, 3.4)]]],
    [2.6, 3.5, [[`hock${s}`, cone([10 * k, 48, -66], [10 * k, 17, -61], 4.3, 3.1)], [`hock${s}`, ell([10 * k, 15.5, -61], [3.7, 3.9, 4.1])]]],
    [2, 2.4, [[`toe${s}`, cone([10 * k, 14, -60.5], [10 * k, 7, -56.5], 3.2, 3.8)], [`toe${s}`, cone([10 * k, 5, -57], [10 * k, 2.6, -53], 4.8, 3)]]],
  ]),
  [2, 4, [['tail', cone([0, 107, -76], [0, 97, -84], 4.4, 2.6)]]],
];
const BROWN = rgb('#8a6c53'), DARK = rgb('#4b382b'), GREY = rgb('#a8957f'), CREAM = rgb('#eee5d6'), HOOF = rgb('#211a16'), PADS = rgb('#2b2220');
const deer = build({
  name: 'deer', bones: DEER, groups: deerGroups, H: 2.05, box: [[-32, -3, -92], [32, 154, 112]], furMax: 7,
  rounds: (b) => (/^(hips|loin|chest|neck)/.test(b) ? 24 : /^(arm|thigh)/.test(b) ? 16 : /^(fore|shin)/.test(b) ? 6 : /^head/.test(b) ? 6 : 3),
  look(x, y, z, N, part) {
    const neck = part(/^neck/), head = part(/^(head|ear)/), low = part(/^(cann|hoof|hock|toe)/), mid = part(/^(fore|shin)/), tail = part(/^tail/), ax = abs(x), nz = noise(x * 0.07, y * 0.07, z * 0.07), nf = noise(x * 0.4, y * 0.4, z * 0.4);
    let c = mx(BROWN, GREY, 0.3 + nz * 0.4 + nf * 0.2); c = mx(c, DARK, 0.45 * ss(112, 121, y + nf * 3) * (1 - neck - head));
    c = mx(c, CREAM, 0.55 * (1 - ss(5, 14, abs(y - 88 + nf * 3))) * (1 - ss(20, 34, abs(z + 18))) * (1 - neck)); // わき腹の明るい帯
    c = mx(c, CREAM, ss(0.35, 0.8, -N[1] + nf * 0.2) * (1 - low - mid)); c = mx(c, CREAM, ss(66, 77, -z + nf * 4) * ss(82, 94, y)); c = mx(c, CREAM, tail);
    c = mx(c, CREAM, neck * (0.72 + 0.4 * ss(0.3, -0.5, N[1]) + nf * 0.2) + part(/^chest/) * ss(30, 38, z + nf * 3) * 0.85);
    c = mx(c, DARK, (mid * 0.6 + low * 0.9) * (0.9 + nf * 0.2)); c = mx(c, CREAM, low * ss(7, 9, y) * (1 - ss(12, 15, y + nf * 2)) * 0.85);
    let fur = 2.7 + neck * 2 + 2.2 * neck * ss(0.2, -0.6, N[1] - N[2] * 0.4) + tail * 2 - (mid + low) * 1.7;
    if (head > 0.35) {
      const k = ss(0.35, 0.65, head), de = hypot(ax - 7.6, y - 139, z - 79.5); let h = mx(DARK, BROWN, 0.5 + nf * 0.3 - 0.4 * ss(82, 92, z));
      h = mx(h, CREAM, 0.9 * ss(94.5, 98, z + nf) ); h = mx(h, CREAM, 0.7 * ss(0.2, 0.7, -N[1])); h = mx(h, CREAM, 0.55 * (1 - ss(2.6, 4.4, de))); h = mx(h, PADS, 1 - ss(1.8, 2.6, de));
      h = mx(h, PADS, ss(103.6, 104.8, z + (y - 121) * 0.25) * 0.95); if (part(/^ear/) > 0.5) h = mx(h, CREAM, 0.6 * ss(0.1, 0.6, N[2]));
      c = mx(c, h, k); fur = mix(fur, z > 88 ? 0.5 : 1.2, k) * ss(1.8, 3.6, de) * (1 - ss(101, 104, z));
    }
    if (y < 7.6) { c = HOOF; fur = 0; }
    const f = low + mid > 0.5 ? [0, -1, 0] : head > 0.5 ? [0, 0.25, -1] : neck > 0.5 ? [0, -0.75, -0.6] : [0, -0.45, -1];
    return { c, fur: max(0, fur), f };
  },
});
// 革帯を体の表面にぴったり沿わせる
const strap = (bone, c, u, v, off, N = 40) => ({ bone, pts: Array.from({ length: N }, (_, i) => { const a = (i / N) * PI * 2, d = [0, 1, 2].map((m) => u[m] * cos(a) + v[m] * sin(a)); let r = 1; while (r < 60 && deer.sdf(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r) < 0) r += 0.25; return [0, 1, 2].map((m) => +(c[m] + d[m] * (r + off)).toFixed(2)); }) });
const straps = [strap('neck', [0, 103, 36], [1, 0, 0], [0, -0.87, 0.5], 2.6), strap('chest', [0, 96, -1], [1, 0, 0], [0, -1, 0], 1.6), strap('head', [0, 127, 90], [1, 0, 0], [0, -0.88, -0.47], 0.5), strap('head', [0, 134, 72], [1, 0, 0], [0, -0.95, 0.3], 0.7)];

// ================================================================ サンタ
const fold = (x, y, z) => (noise(x * 0.11, y * 0.16, z * 0.11) * 1.3 + sin(y * 0.42 + x * 0.06 + noise(x * 0.05, y * 0.04, z * 0.05) * 4) * 0.55) * ss(6, 13, abs(y - 84) + max(0, z - 27) * 2);
const torso = [['pelvis', ell([0, 68, -2], [27, 15, 25])], ['belly', ell([0, 84, 1], [26, 23, 24.5])], ['chest', ell([0, 107, -5], [23.5, 20, 18])]];
const suitG = [[9, 0, torso], ...LR((s, k) => [
  [5, 4, [[`arm${s}`, ell([21 * k, 115, -5], [10.5, 10.5, 10.5])], [`arm${s}`, cone([22 * k, 115, -5], [31 * k, 97, 10], 9.6, 8.6)]]],
  [4, 3.5, [[`fore${s}`, cone([31 * k, 97, 10], [17 * k, 96, 35], 8.8, 6.8)]]],
  [5, 6, [[`leg${s}`, cone([13 * k, 67, 0], [15 * k, 68, 38], 12.5, 10)], [`leg${s}`, cone([15 * k, 67, 40], [15 * k, 48, 43], 9.6, 8.6)]]],
])];
const hatG = [[4, 0, [['head', ell([0, 153.5, 0.5], [12.2, 6.5, 13.2])], ['hat1', cone([0, 155, -1], [0, 165, -9], 10.8, 8.2)], ['hat2', cone([0, 165, -9], [0, 165.5, -20], 8.2, 5.8)], ['hat3', cone([0, 165.5, -20], [0, 156, -28], 5.8, 3.4)]]]];
const frontTrim = [[0, 121, 13], [0, 110, 14.5], [0, 98, 20.5], [0, 86, 25], [0, 74, 24.5], [0, 62, 22]];
const trimG = [
  [2, 0, frontTrim.slice(1).map((p, i) => [i < 2 ? 'chest' : i < 4 ? 'belly' : 'pelvis', cone(frontTrim[i], p, 3.4, 3.4)])],
  [2, 2, [['chest', ring([0, 122, 0], 11.5, 11.5, 4.6, 0.12)]]],
  [2, 0.5, [['head', ring([0, 150, 0.8], 12.6, 13.6, 3.5, 0.16)]]], [2, 0.5, [['hat3', ell([0, 151.5, -30], [5, 5, 5])]]],
  ...LR((s, k) => [[2, 0.5, [[`fore${s}`, cone([19.6 * k, 96, 31], [17.4 * k, 96, 35], 9.6, 9.2)]]], [2, 0.5, [[`leg${s}`, ring([15 * k, 49, 43], 8.4, 8.4, 3.4)]]]]),
];
const skinG = [[3, 0, [['head', ell([0, 141, 1.5], [11, 13.5, 12.4])], ['head', ell([0, 146.5, 7], [8.6, 4, 6.2])], ...LR((s, k) => [['head', ell([5.6 * k, 136.6, 9.6], [4.6, 4, 4])]])]], [1.6, 2.2, [['head', cone([0, 143, 12.8], [0, 138.4, 15.8], 1.5, 2.2)], ['head', ell([0, 137.8, 16.4], [2.7, 2.4, 2.6])], ...LR((s, k) => [['head', ell([2 * k, 137.2, 15.2], [1.6, 1.4, 1.7])]])]],
  [1, 1.4, LR((s, k) => [['head', ell([11 * k, 139.5, 0], [1.8, 4, 2.8])]])], [0.6, 0.6, LR((s, k) => [['head', cone([0, 130.9, 16.2], [3.6 * k, 132.3, 14.8], 1.15, 0.7)]])]];
const lids = LR((s, k) => [ell([4.5 * k, 143.75, 11.1], [3.1, 1.7, 2.7]), ell([4.7 * k, 139.5, 11.3], [3, 1.45, 2.5])]);
const skinAfter = (d, x, y, z) => { for (const k of [1, -1]) d = -smin(-d, ell([4.5 * k, 141.2, 14.4], [3.2, 2, 3.2])(x, y, z), 1.6); for (const l of lids) d = smin(d, l(x, y, z), 0.7); return d; };
const hairG = [
  [4, 0, [['head', ell([0, 128.5, 7.5], [10.8, 9, 7.6])], ['head', ell([0, 118, 12], [9, 11.5, 6.6])], ['head', ell([0, 108.5, 16], [5.5, 9, 4.6])], ...LR((s, k) => [['head', cone([10.6 * k, 142, 3], [9.4 * k, 130, 7], 2.6, 4.6)]])]],
  [3, 3, [['head', ell([0, 138, -6], [11.8, 12, 8.8])]]],
  [1.4, 1, LR((s, k) => [['head', cone([1.2 * k, 134.6, 16.6], [6.4 * k, 133, 15], 2.1, 2)], ['head', cone([6.4 * k, 133, 15], [12 * k, 136.4, 10.6], 2, 0.6)]])],
  [1, 0.4, LR((s, k) => [['head', cone([2.4 * k, 146, 13.1], [5.4 * k, 147.1, 12.4], 1.1, 1.3)], ['head', cone([5.4 * k, 147.1, 12.4], [8.8 * k, 145.4, 10.2], 1.3, 0.7)]])],
];
const hairAfter = (d, x, y, z) => -smin(-d, ell([0, 131.9, 17], [3.7, 1.5, 4])(x, y, z), 0.7);
const leatherG = [...LR((s, k) => [
  [3, 0.5, [[`hand${s}`, ell([15 * k, 96, 42.5], [5.2, 6.2, 7])], [`hand${s}`, cone([14 * k, 99, 45], [12 * k, 93, 48], 4, 3.8)], [`hand${s}`, cone([12 * k, 98, 40], [9.5 * k, 100, 46], 2.6, 2.3)]]],
  [4, 0.5, [[`leg${s}`, cone([15 * k, 47, 43], [15 * k, 28, 45], 8.2, 7)], [`leg${s}`, cone([15 * k, 26, 46], [15 * k, 25, 57], 7, 6)]]],
])];
const coat = field(suitG);
const belt = (x, y, z) => max(coat(x, y, z) - 2.2, abs(y - 84) - 3.4, hypot(x, z + 1) - 33);
leatherG.push([0.5, 0.5, [['belly', belt]]]);
const all = [field(suitG), field(hatG), field(trimG), field(skinG, skinAfter), field(hairG), field(leatherG)], occ = (x, y, z) => { let d = 1e9; for (const f of all) d = min(d, f(x, y, z)); return d; };
const R = () => 5, RED = rgb('#b3161a'), RED2 = rgb('#8f0f14'), SNOW = rgb('#f6f1e8'), SKIN = rgb('#e6af90'), ROSE = rgb('#cf5f4c'), BLACK = rgb('#1f1917'), JUTE = rgb('#8d6a43'), JUTE2 = rgb('#6d4f30');
const cloth = (x, y, z) => ({ c: mx(RED, RED2, 0.4 + noise(x * 0.15, y * 0.15, z * 0.15) * 0.4 + noise(x, y, z) * 0.15) });
const S = { bones: SANTA, occ, rounds: R };
const parts = [deer,
  build({ ...S, name: 'suit', groups: suitG, after: (d, x, y, z) => d + fold(x, y, z), H: 2.1, box: [[-45, 36, -32], [45, 130, 56]], look: cloth }),
  build({ ...S, name: 'hat', groups: hatG, after: (d, x, y, z) => d + fold(x * 1.4, y * 1.2, z * 1.4) * 0.6, H: 1.3, box: [[-16, 140, -36], [16, 178, 18]], look: cloth }),
  build({ ...S, name: 'trim', groups: trimG, H: 1.6, box: [[-38, 36, -38], [38, 160, 58]], furMax: 3, look: (x, y, z) => ({ c: mx(SNOW, rgb('#ddd5c8'), 0.3 + noise(x * 0.5, y * 0.5, z * 0.5) * 0.4), fur: 2, f: [noise(x * 0.4, y * 0.4, z * 0.4), -0.4, noise(z * 0.4, x * 0.4, y * 0.4)] }) }),
  build({ ...S, name: 'skin', groups: skinG, after: skinAfter, H: 0.85, box: [[-15, 126, -13], [15, 157, 21]], look: (x, y, z) => { const ax = abs(x); let c = mx(SKIN, ROSE, 0.62 * (1 - ss(2, 5.4, hypot(ax - 6.2, y - 136.8, (z - 11) * 0.6))) + 0.6 * (1 - ss(1.6, 3.6, hypot(x, y - 137.6, (z - 17) * 0.7))) + noise(x, y, z) * 0.06); if (y < 132.6 && z > 14) c = rgb('#b4544a'); c = mx(c, rgb('#b87a62'), 0.45 * (1 - ss(1.5, 3, hypot(ax - 4.5, (y - 141.3) * 1.3)))); return { c }; } }),
  build({ ...S, name: 'hair', groups: hairG, after: hairAfter, H: 1.15, box: [[-16, 94, -18], [16, 154, 24]], furMax: 5, look: (x, y, z, N) => ({ c: mx(SNOW, rgb('#d8d2c9'), 0.35 + noise(x * 0.9, y * 0.25, z * 0.9) * 0.6), fur: y > 144 && z > 8 ? 0.9 : y > 132 && z > 11 ? 1.3 : 2.4 + 1.6 * ss(126, 108, y), f: y > 131.5 && z > 10 && abs(x) < 13 && y < 137 ? [Math.sign(x) * 1, 0.05, -0.3] : [Math.sign(x) * 0.12 + sin(y * 0.35 + x * 0.3) * 0.3, -1, 0.15] }) }),
  build({ ...S, name: 'leather', groups: leatherG, H: 1.5, box: [[-38, 14, -36], [38, 108, 70]], look: (x, y, z) => ({ c: mx(BLACK, rgb('#3a2d27'), 0.4 + noise(x * 0.3, y * 0.3, z * 0.3) * 0.5) }) }),
  build({ name: 'sack', bones: [['sack', null, [0, 50, -46]]], rounds: () => 0, groups: [[10, 0, [['sack', ell([0, 78, -47], [31, 34, 21])], ['sack', ell([0, 104, -47], [24, 20, 17])]]], [3, 5, [['sack', ring([0, 122, -47], 17, 13, 4)]]]],
    after: (d, x, y, z) => { const a = Math.atan2(x, z + 47); d += noise(x * 0.1, y * 0.1, z * 0.1) * 1.8 + sin(a * 11 + y * 0.05) * 0.75 * ss(88, 116, y); return -smin(-d, ell([0, 128, -47], [15.5, 14, 11.5])(x, y, z), 2); },
    H: 2.6, box: [[-38, 38, -74], [38, 132, -20]], look: (x, y, z) => ({ c: mx(JUTE, JUTE2, 0.4 + noise(x * 0.2, y * 0.2, z * 0.2) * 0.4 + (sin(x * 2.2) * sin(y * 2.2)) * 0.12) }) }),
];
let head = JSON.stringify({ meshes: parts.map((p) => p.meta), straps }); while ((Buffer.byteLength(head) + 4) % 4) head += ' ';
const h4 = Buffer.alloc(4); h4.writeUInt32LE(Buffer.byteLength(head)); const out = Buffer.concat([h4, Buffer.from(head), ...parts.map((p) => p.buf)]);
writeFileSync(new URL('../src/santa.bin', import.meta.url), out); console.log('total', round(out.length / 1024) + 'KB');
