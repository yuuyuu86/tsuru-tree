// リアルなサンタ: 骨のあるトナカイ3頭・手綱を引くサンタ・そり
import * as THREE from 'three';
import { DEER, SANTA } from './santa-rig.js';
import meshUrl from './santa.bin?url';

const SCALE = 0.0066, { sin, cos, PI, max, min } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

/** 夜空の月明かりと街の照り返しをこのモデルだけに足す。シーン全体の光は増やさない */
function lit(m, k = 1, gloss = 0) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 L = normalize(vec3(-0.45, 0.62, 0.64)), H = normalize(L + normalize(vViewPosition)); float w = dot(normal, L) * 0.5 + 0.5, e = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += diffuseColor.rgb * (vec3(1.0, 0.86, 0.7) * w * w * 0.95 + vec3(0.16, 0.13, 0.17)) * ${k.toFixed(2)};
        totalEmissiveRadiance += e * (0.3 + 0.7 * max(normal.y, 0.0)) * vec3(0.12, 0.15, 0.23) * ${k.toFixed(2)} + ${gloss.toFixed(2)} * pow(max(dot(normal, H), 0.0), 38.0) * mix(vec3(1.0), diffuseColor.rgb * 1.6, 0.6); }`);
  };
  const key = `${k}|${gloss}|${m.userData.key || ''}`; m.customProgramCacheKey = () => key; return m;
}
const std = (color, o = {}, gloss = 0) => lit(new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o }), 1, gloss);

function fur(h, freq) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }); m.userData.key = 'fur';
  m.onBeforeCompile = (s) => {
    s.uniforms.uH = { value: h }; s.uniforms.uQ = { value: freq };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFur; uniform float uH; varying vec3 vP; varying float vLen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vLen = aFur.w; transformed += (normal * 0.55 * uH + aFur.xyz * 0.8 * pow(uH, 1.35)) * aFur.w;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uH, uQ; varying vec3 vP; varying float vLen;
        float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vP * uQ, id = floor(q), f = fract(q) - 0.5; float r = h31(id);
        if (uH > 0.0 && (vLen < 0.15 || r < uH * 0.8 || length(f) > 0.76 - uH * 0.4)) discard;
        diffuseColor.rgb *= (0.88 + 0.24 * h31(id + 7.0)) * mix(vLen < 0.2 ? 1.0 : 0.62, 1.14, uH);`);
  };
  return lit(m);
}

function parse(ab) {
  const hl = new Uint32Array(ab, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, hl))); let o = 4 + hl; const geo = {};
  for (const { name, nv, ni, furMax } of head.meshes) {
    const raw = new Int16Array(ab, o, nv * 4), nor = new Int8Array(ab, o + nv * 8, nv * 4), col = new Uint8Array(ab, o + nv * 12, nv * 4), flow = new Int8Array(ab, o + nv * 16, nv * 4);
    const pos = new Float32Array(nv * 3), n3 = new Float32Array(nv * 3), c3 = new Float32Array(nv * 3), fl = new Float32Array(nv * 4), c = new THREE.Color();
    for (let i = 0; i < nv; i++) {
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = raw[i * 4 + k] / 150; n3[i * 3 + k] = nor[i * 4 + k] / 127; fl[i * 4 + k] = flow[i * 4 + k] / 127; }
      fl[i * 4 + 3] = (nor[i * 4 + 3] / 127) * furMax; c.setRGB(col[i * 4] / 255, col[i * 4 + 1] / 255, col[i * 4 + 2] / 255, THREE.SRGBColorSpace).toArray(c3, i * 3);
    }
    const g = geo[name] = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n3, 3)); g.setAttribute('color', new THREE.BufferAttribute(c3, 3)); g.setAttribute('aFur', new THREE.BufferAttribute(fl, 4));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(ab.slice(o + nv * 20, o + nv * 24)), 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(new Uint8Array(ab.slice(o + nv * 24, o + nv * 28)), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(ab.slice(o + nv * 28, o + nv * 28 + ni * 2)), 1)); o += nv * 28 + Math.ceil(ni / 2) * 4;
  }
  return { geo, straps: head.straps };
}

function rig(root, bones) {
  const b = {}, at = {}, list = bones.map(([n, p, q]) => { const x = b[n] = new THREE.Bone(), o = p ? at[p] : [0, 0, 0]; at[n] = q; x.position.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]); (p ? b[p] : root).add(x); return x; });
  return { b, at, skeleton: new THREE.Skeleton(list, bones.map(([, , q]) => new THREE.Matrix4().makeTranslation(-q[0], -q[1], -q[2]))) };
}
function skin(root, geo, mats, skeleton) {
  for (const mat of mats) { const m = new THREE.SkinnedMesh(geo, mat); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; root.add(m); }
}
const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
/** 先が細くなる管。r は 0..1 → 太さ */
function tube(pts, r, seg = 24, sides = 8, closed = false) {
  const c = new THREE.CatmullRomCurve3(pts, closed), g = new THREE.TubeGeometry(c, seg, 1, sides, closed), p = g.attributes.position, n = g.attributes.normal, f = typeof r === 'number' ? () => r : r;
  for (let i = 0; i < p.count; i++) { const k = Math.floor(i / (sides + 1)) / seg, w = f(k) - 1; p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w); }
  return g;
}
function merge(list) {
  const pos = [], nor = [], idx = []; for (const g of list) { const o = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); idx.push(...[...g.index.array].map((i) => i + o)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** 角。後ろへ反って前へ戻る主軸に、枝を付ける */
function antlers() {
  const out = []; for (const k of [1, -1]) {
    const v = (x, y, z) => V(x * k, y, z), base = 1.9, main = [v(3.6, 145, 70), v(9, 156, 61), v(19, 171, 48), v(27, 188, 42), v(28, 204, 48), v(23, 216, 58)], at = (t) => new THREE.CatmullRomCurve3(main).getPoint(t);
    out.push(tube(main, (t) => lerp(base, 0.65, t) + 0.5 * max(0, 1 - t * 14), 36));
    const tine = (t, ...p) => out.push(tube([at(t), ...p], (q) => lerp(1.35, 0.4, q), 12, 7));
    tine(0.06, v(5, 152, 80), v(4, 158, 93), v(3, 166, 98)); tine(0.09, v(9, 158, 76), v(13, 166, 86), v(14, 174, 88)); tine(0.13, v(14, 158, 70), v(18, 162, 80));
    tine(0.52, v(31, 184, 34), v(34, 192, 27)); tine(0.7, v(32, 205, 38), v(35, 215, 35)); tine(0.8, v(31, 212, 50), v(33, 223, 51)); tine(0.9, v(27, 219, 53), v(29, 230, 58));
  }
  return merge(out);
}
/** 体に沿う革帯 */
function band(pts, o, width) {
  const n = pts.length, P = pts.map((p) => V(p[0] - o[0], p[1] - o[1], p[2] - o[2])), c = P.reduce((a, p) => a.add(p), V()).divideScalar(n), ax = P[0].clone().sub(c).cross(P[Math.floor(n / 4)].clone().sub(c)).normalize();
  const pos = [], nor = [], idx = [], prof = [[-1, -0.8], [-0.9, 0.35], [0, 0.7], [0.9, 0.35], [1, -0.8]];
  for (let i = 0; i <= n; i++) { const p = P[i % n], out = p.clone().sub(c).normalize(); for (const [a, b] of prof) { const q = p.clone().addScaledVector(ax, a * width).addScaledVector(out, b); pos.push(q.x, q.y, q.z); const m = out.clone().addScaledVector(ax, a * 0.6).normalize(); nor.push(m.x, m.y, m.z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------- そり
const RIM = [[-84, 122], [-78, 121], [-66, 112], [-50, 98], [-30, 84], [-5, 74], [25, 72], [48, 78], [64, 92], [76, 106], [90, 110]], KEEL = [[-84, 122], [-83, 102], [-77, 74], [-65, 46], [-44, 31], [-10, 28], [30, 28], [54, 31], [70, 45], [79, 72], [90, 110]];
const curve = (a) => new THREE.CatmullRomCurve3(a.map(([z, y]) => V(0, y, z)));
const half = (z, v) => (35 + 5 * sin(clamp((z + 84) / 170, 0, 1) * PI)) * (0.84 + 0.16 * sin(min(1, v * 1.15) * PI * 0.5));
function filigree() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#17324f'; x.fillRect(0, 0, 1024, 512);
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgb(90 140 180 / 0.25)'); g.addColorStop(1, 'rgb(0 0 0 / 0.35)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  x.strokeStyle = '#d9b25a'; x.lineCap = 'round'; x.lineWidth = 5; x.strokeRect(-20, 60, 1064, 392);
  const curl = (cx, cy, r, s, a0, w) => { x.lineWidth = w; x.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60, a = a0 + s * t * 8.2, q = r * (1 - t * 0.88); x.lineTo(cx + cos(a) * q, cy + sin(a) * q); } x.stroke(); };
  for (const k of [-1, 1]) { const at = (d) => 512 + k * d; curl(at(120), 236, 74, k, k > 0 ? PI : 0, 9); curl(at(262), 280, 62, -k, k > 0 ? PI : 0, 8); curl(at(382), 236, 48, k, k > 0 ? PI : 0, 7); x.lineWidth = 7; x.beginPath(); x.moveTo(512, 330); x.bezierCurveTo(at(150), 400, at(240), 150, at(440), 330); x.stroke(); x.fillStyle = '#d9b25a'; for (const [d, y, r] of [[60, 160, 9], [196, 180, 8], [326, 200, 7], [440, 290, 8], [196, 370, 7]]) { x.beginPath(); x.arc(at(d), y, r, 0, 7); x.fill(); } }
  x.fillStyle = '#d9b25a'; x.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2 - PI / 2, r = i % 2 ? 16 : 46; x.lineTo(512 + cos(a) * r, 236 + sin(a) * r); } x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function grid(nu, nv, at) {
  const pos = [], uv = [], idx = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = at(i / nu, j / nv); pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function sleigh(root, geo, skinned) {
  const paint = std('#ffffff', { map: filigree(), roughness: 0.3, side: THREE.DoubleSide }, 0.5), navy = std('#17324f', { roughness: 0.35, side: THREE.DoubleSide }, 0.4), gold = lit(new THREE.MeshStandardMaterial({ color: '#d6a243', roughness: 0.34, metalness: 0.6 }), 0.72, 0.55), wood = std('#5a3722', { roughness: 0.6 }, 0.15), velvet = std('#8c1418', { roughness: 0.95 });
  const rim = curve(RIM), keel = curve(KEEL), wall = (s) => (u, v) => { const a = keel.getPoint(u), b = rim.getPoint(u); return V(s * half(lerp(a.z, b.z, v), v), lerp(a.y, b.y, v), lerp(a.z, b.z, v)); };
  for (const s of [1, -1]) {
    mesh(root, grid(60, 10, wall(s)), paint);
    const line = (f) => Array.from({ length: 41 }, (_, i) => f(i / 40)); mesh(root, tube(line((u) => wall(s)(u, 1)), 1.9, 90), gold); mesh(root, tube(line((u) => wall(s)(u, 0)), 1.3, 90), gold);
    // 滑り板: 前でくるりと巻く
    const run = [[-92, 9], [-60, 5], [0, 4], [60, 5], [92, 11], [116, 28], [122, 50], [110, 64], [97, 58], [99, 47]].map(([z, y]) => V(s * 32, y, z)); mesh(root, tube(run, (t) => 2.6 - 0.9 * t, 90), gold);
    for (const z of [-56, -12, 34]) { mesh(root, tube([V(s * 32, 5, z - 9), V(s * 33, 17, z), V(s * 31, 30, z + 3)], 1.9, 14), wood); mesh(root, tube([V(s * 32, 5, z + 14), V(s * 33, 16, z + 5), V(s * 31, 30, z + 3)], 1.6, 14), wood); }
    mesh(root, tube([V(s * 32, 18, -70), V(s * 33, 17, 0), V(s * 32, 20, 72), V(s * 31, 38, 112)], 1.4, 40), wood);
  }
  for (const z of [-12, 34]) mesh(root, tube([V(-32, 17, z), V(32, 17, z)], 1.6, 4), wood);
  mesh(root, grid(60, 6, (u, v) => { const p = keel.getPoint(u); return V((v * 2 - 1) * half(p.z, 0), p.y, p.z); }), navy);
  const seat = mesh(root, new THREE.CapsuleGeometry(9, 50, 8, 20).rotateZ(PI / 2), velvet, 0, 58, -8); seat.scale.set(1, 0.9, 2.3);
  const back = mesh(root, new THREE.CapsuleGeometry(10, 46, 8, 20).rotateZ(PI / 2), velvet, 0, 84, -31); back.scale.set(1, 2.1, 0.55); back.rotation.x = -0.12;
  // 袋とプレゼント
  const sr = rig(root, [['sack', null, [0, 50, -46]]]); skin(root, geo.sack, [lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }))], sr.skeleton); mesh(root, tube(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * PI * 2; return V(cos(a) * 22, 113 + sin(a * 2) * 0.8, -47 + sin(a) * 17.4); }), 1.1, 60, 6, true), gold);
  const gift = (w, h, d, c, r, x, y, z, rx, ry, rz) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); root.add(g); mesh(g, new THREE.BoxGeometry(w, h, d), std(c, { roughness: 0.5 }, 0.15)); const m = std(r, { roughness: 0.35 }, 0.4); mesh(g, new THREE.BoxGeometry(w * 0.16, h + 0.5, d + 0.5), m); mesh(g, new THREE.BoxGeometry(w + 0.5, h + 0.5, d * 0.16), m); for (const k of [-1, 1]) { const b = mesh(g, new THREE.TorusGeometry(2.8, 0.8, 8, 18), m, k * 2.8, h / 2 + 1.6, 0); b.scale.set(1, 0.65, 1.8); b.rotation.z = k * 0.4; } };
  gift(15, 15, 15, '#f1ece2', '#b3231f', -7, 128, -49, 0.2, 0.5, 0.25); gift(12, 18, 12, '#2f6b47', '#e3b64f', 8, 129, -52, -0.15, 0.2, -0.3); gift(11, 10, 11, '#9fc4dc', '#f1ece2', 4, 130, -40, 0.35, 0.9, -0.1);
  const cane = tube([V(-13, 120, -40), V(-16, 138, -41), V(-17, 146, -41), V(-21, 151, -41), V(-26, 148, -41), V(-26, 143, -41)], 1.5, 40), col = []; for (let i = 0; i < cane.attributes.position.count; i++) { const on = Math.floor(Math.floor(i / 9) / 3) % 2; col.push(...(on ? [0.55, 0.02, 0.03] : [0.92, 0.88, 0.82])); } cane.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); mesh(root, cane, std('#ffffff', { vertexColors: true, roughness: 0.3 }, 0.4));
  // 前のランタン
  const la = skinned.lantern = new THREE.Group(); la.position.set(0, 122, 90); root.add(la); mesh(root, tube([V(0, 109, 88), V(0, 119, 97), V(0, 126, 94), V(0, 124, 90)], 0.9, 20), gold);
  mesh(la, new THREE.CylinderGeometry(3.6, 4.4, 1.4, 6), gold, 0, -13, 0); mesh(la, new THREE.ConeGeometry(5.2, 4, 6), gold, 0, -1.6, 0); mesh(la, new THREE.TorusGeometry(1.4, 0.4, 6, 14), gold, 0, 1.2, 0); for (let i = 0; i < 6; i++) mesh(la, new THREE.CylinderGeometry(0.35, 0.35, 9, 5), gold, sin((i / 6) * 2 * PI) * 3.6, -8, cos((i / 6) * 2 * PI) * 3.6);
  mesh(la, new THREE.SphereGeometry(2.3, 14, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.7, 0.9) }), 0, -8.5, 0).scale.y = 1.4;
  skinned.gold = gold;
}

// ---------------------------------------------------------------- 全体
const GAIT = [['arm', 'fore', 'cann', 'hoof', 'L', 0], ['arm', 'fore', 'cann', 'hoof', 'R', 0.13], ['thigh', 'shin', 'hock', 'toe', 'L', 0.52], ['thigh', 'shin', 'hock', 'toe', 'R', 0.63]];
const Y = V(0, 1, 0), d0 = V(), d1 = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
export class SantaModel {
  constructor({ geo, straps }, lite) {
    const root = this.root = new THREE.Group(); root.visible = false; const body = this.body = new THREE.Group(); body.scale.setScalar(SCALE); body.rotation.y = PI / 2; root.add(body); // モデルは +Z 向き、飛ぶ向きは +X
    const car = this.car = new THREE.Group(); body.add(car); sleigh(car, geo, this);
    this.santa(car, geo, lite);
    // トナカイ
    const n = lite ? 3 : 6, coat = Array.from({ length: n + 1 }, (_, i) => fur(i / n, 0.95)), horn = std('#b79a78', { roughness: 0.75 }, 0.1), hg = antlers(), red = std('#a3181b', { roughness: 0.55 }, 0.25), eye = std('#120b08', { roughness: 0.1 }, 1.6), bell = this.gold;
    const widths = [3.4, 2.6, 1.3, 1.2], nose = new THREE.SphereGeometry(4.6, 20, 16);
    this.deer = [[0, 470, 0], [30, 262, 0.31], [-30, 262, 0.17]].map(([x, z, ph], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); body.add(g); const r = rig(g, DEER), at = r.at; skin(g, geo.deer, coat, r.skeleton);
      const H = at.head; mesh(r.b.head, hg, horn).position.set(-H[0], -H[1], -H[2]);
      for (const k of [1, -1]) mesh(r.b.head, new THREE.SphereGeometry(2.3, 16, 12), eye, 7.3 * k - H[0], 139 - H[1], 79.6 - H[2]);
      if (!i) mesh(r.b.head, nose, std('#d01410', { roughness: 0.25, emissive: '#ff1a0c', emissiveIntensity: 1.5 }, 1.2), -H[0], 122.4 - H[1], 105.5 - H[2]);
      straps.forEach((s, j) => { mesh(r.b[s.bone], band(s.pts, at[s.bone], widths[j]), red); if (j < 2) s.pts.forEach((p, q) => { if (q % 3 === 0 && (j === 0 ? p[1] < 112 : p[1] < 92)) mesh(r.b[s.bone], new THREE.SphereGeometry(1.9, 10, 8), bell, p[0] * 1.06 - at[s.bone][0], p[1] - 0.8 - at[s.bone][1], p[2] + (j === 0 ? 2 : 0) - at[s.bone][2]); }); });
      const pin = (bone, x2, y, z2) => { const o = new THREE.Object3D(); o.position.set(x2 - at[bone][0], y - at[bone][1], z2 - at[bone][2]); r.b[bone].add(o); return o; };
      return { g, b: r.b, ph, y: 0, z, x, bit: [1, -1].map((k) => pin('head', 5.8 * k, 125, 90)), top: [1, -1].map((k) => pin('chest', 7 * k, 126, -1)), ring: [1, -1].map((k) => pin('neck', 14.5 * k, 120, 37)), tug: pin('chest', 0, 69, -1) };
    });
    // 手綱と引き革: 毎コマ張り直す細い管
    const pin = (p, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; }, [da, db, dc] = this.deer, hook = [16, 0, -16].map((x) => pin(car, x, 44, 76));
    const h = [pin(this.s.b.handL, -3, 2, 9), pin(this.s.b.handR, 3, 2, 9)];
    const rein = (d, sag) => [0, 1].flatMap((i) => [[h[i], d.top[i], sag, i], [d.top[i], d.ring[i], 0], [d.ring[i], d.bit[i], 1]]); this.lines = [...rein(da, 9), ...rein(db, 3), ...rein(dc, 3), [db.tug, hook[0], 4], [da.tug, hook[1], 7], [dc.tug, hook[2], 4]];
    this.rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.75, 1, 5), std('#5b3323', { roughness: 0.6 }, 0.2), this.lines.length * 12); this.rope.frustumCulled = false; body.add(this.rope);
    this.grip = h; this.wave = this.free = 0; this.tip = [0, 0, 0, 0];
  }
  santa(car, geo, lite) {
    const g = new THREE.Group(); g.position.set(0, 13, -2); car.add(g); const r = this.s = rig(g, SANTA), vc = (o, gl) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), 1, gl), n = lite ? 4 : 8, shells = (q) => Array.from({ length: n + 1 }, (_, i) => fur(i / n, q));
    const velvet = vc({ roughness: 0.95 }, 0); skin(g, geo.suit, [velvet], r.skeleton); skin(g, geo.hat, [velvet], r.skeleton); skin(g, geo.leather, [vc({ roughness: 0.4 }, 0.35)], r.skeleton); skin(g, geo.skin, [vc({ roughness: 0.55 }, 0.12)], r.skeleton);
    skin(g, geo.trim, shells(1.5), r.skeleton); skin(g, geo.hair, shells(1.9), r.skeleton);
    const H = r.at.head, on = (x, y, z) => [x - H[0], y - H[1], z - H[2]], white = std('#efe9e2', { roughness: 0.2 }, 0.3), iris = std('#3f6d8c', { roughness: 0.2 }, 0.3), dark = std('#0c0a0a', { roughness: 0.1 }, 1.4);
    this.eyes = [1, -1].map((k) => { const e = new THREE.Group(); e.position.set(...on(4.5 * k, 141.2, 11)); r.b.head.add(e); mesh(e, new THREE.SphereGeometry(2.45, 20, 16), white); mesh(e, new THREE.SphereGeometry(1.25, 16, 12), iris, 0, 0, 1.42); mesh(e, new THREE.SphereGeometry(0.75, 12, 10), dark, 0, 0, 2.02); return e; });
    for (const k of [1, -1]) { mesh(r.b.head, new THREE.TorusGeometry(3.7, 0.28, 8, 30), this.gold, ...on(4.6 * k, 140.2, 16)).rotation.y = k * 0.16; mesh(r.b.head, tube([V(...on(8.2 * k, 140.6, 15.4)), V(...on(11 * k, 141, 9)), V(...on(11.6 * k, 141, 0))], 0.26, 10, 5), this.gold); }
    mesh(r.b.head, tube([V(...on(1.1, 140.8, 16.5)), V(...on(0, 141.4, 17)), V(...on(-1.1, 140.8, 16.5))], 0.28, 8, 5), this.gold);
    const B = r.at.belly, bk = new THREE.Shape(); bk.moveTo(-6, -5); bk.lineTo(6, -5); bk.lineTo(6, 5); bk.lineTo(-6, 5); bk.closePath(); const hole = new THREE.Path(); hole.moveTo(-3.6, -2.7); hole.lineTo(3.6, -2.7); hole.lineTo(3.6, 2.7); hole.lineTo(-3.6, 2.7); hole.closePath(); bk.holes.push(hole);
    mesh(r.b.belly, new THREE.ExtrudeGeometry(bk, { depth: 1.4, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: 2 }), this.gold, -B[0], 84 - B[1], 27.6 - B[2]);
  }
  /** t: 飛んでいる時間, wob: 当たってからの残り秒数, look: 見る相手(ワールド座標) */
  update({ t, dt, wob, look }) {
    const hit = clamp(wob, 0, 1), s = this.s.b, w = PI * 2 * 1.55;
    this.deer.forEach((d, i) => {
      const p = t * w + d.ph * PI * 2, b = d.b; d.g.position.y = 5 * sin(p + 0.6) + 7 * sin(t * 1.7 - i * 0.5 + 0.8) + 8; d.g.rotation.x = 0.07 * sin(p + 2) - 0.04;
      b.loin.rotation.x = 0.13 * sin(p + 0.4); b.chest.rotation.x = -0.12 * sin(p + 0.4); b.neck.rotation.x = 0.16 + 0.1 * sin(p + 1.5); b.neck2.rotation.x = 0.06 + 0.06 * sin(p + 1.1); b.head.rotation.set(-0.12 - 0.13 * sin(p + 1.2), 0.1 * sin(t * 0.9 + i * 2), 0.04 * sin(t * 1.3 + i));
      b.tail.rotation.x = -0.5 - 0.25 * sin(p); for (const [e, k] of [['earL', 1], ['earR', -1]]) b[e].rotation.set(0, k * (0.35 + 0.1 * sin(t * 2.3 + i + k)), k * 0.1 * sin(p));
      for (const [a, f, c, h, sd, o] of GAIT) {
        const q = p + o * PI * 2, fwd = sin(q), sw = max(0, cos(q)) ** 1.3; // 前へ運ぶ間だけ関節をたたむ
        if (a === 'arm') { b[a + sd].rotation.x = -0.18 - 0.62 * fwd; b[f + sd].rotation.x = -0.12 - 0.75 * sw; b[c + sd].rotation.x = 0.12 + 1.75 * sw; b[h + sd].rotation.x = 0.2 + 0.75 * sw - 0.25 * max(0, fwd); }
        else { b[a + sd].rotation.x = 0.12 - 0.52 * fwd; b[f + sd].rotation.x = 0.1 + 0.75 * sw; b[c + sd].rotation.x = -0.1 - 0.95 * sw + 0.25 * max(0, -fwd); b[h + sd].rotation.x = 0.15 + 0.8 * sw; }
      }
    });
    this.car.position.y = 7 * sin(t * 1.7 - 1.3) + 4; this.car.rotation.x = 0.045 * cos(t * 1.7 - 1.3) - 0.03; this.car.rotation.z = 0.03 * sin(t * 1.1) + sin(wob * 13) * 0.1 * hit;
    this.lantern.rotation.set(0.12 * sin(t * 3.1), 0, 0.16 * sin(t * 2.6));
    // サンタ: 手綱さばき、笑うと肩が揺れる。当たるか時々、手を振る
    const laugh = hit * sin(t * 24), greet = max(hit, clamp(sin(t * 0.8 - 1.1) * 4 - 2.2, 0, 1)); this.wave += (greet - this.wave) * min(1, dt * 7); const v = this.wave * this.wave * (3 - 2 * this.wave), tug = sin(t * w * 0.5);
    s.belly.rotation.x = 0.03 * sin(t * 1.7) + 0.02 * laugh - 0.05 * hit; s.chest.rotation.set(-0.03 + 0.03 * tug * (1 - v) + 0.035 * laugh - 0.1 * hit, 0.12 * v * this.side(look), 0); s.belly.scale.setScalar(1 + 0.012 * laugh);
    if (look) { const m = s.chest, p = m.worldToLocal(look.clone()).sub(s.head.position); this.yaw = lerp(this.yaw || 0, clamp(Math.atan2(p.x, p.z), -1.05, 1.05) * (0.35 + 0.65 * v), min(1, dt * 4)); this.pit = lerp(this.pit || 0, clamp(-Math.atan2(p.y, Math.hypot(p.x, p.z)), -0.3, 0.35) * (0.4 + 0.6 * v), min(1, dt * 4)); }
    s.head.rotation.set((this.pit || 0) + 0.05 * laugh - 0.12 * hit, this.yaw || 0, 0.05 * sin(t * 1.2), 'YXZ'); for (const e of this.eyes) e.rotation.y = clamp((this.yaw || 0) * 0.35, -0.35, 0.35);
    // 顔が隠れないよう、見ている人から遠いほうの手を振る
    if (v < 0.02) this.free = this.side(look) > 0 ? 1 : 0; const n = this.free ? 'R' : 'L', o = this.free ? 'L' : 'R', k = this.free ? -1 : 1, sway = sin(t * 9);
    qa.setFromUnitVectors(d0.set(9 * k, -20, 15).normalize(), d1.set(0.86 * k, 0.42, 0.28).normalize()); qb.setFromUnitVectors(d0.set(-15 * k, -1, 27).normalize(), d1.set((0.22 + 0.34 * sway) * k, 1, 0.12).normalize().applyQuaternion(qc.copy(qa).invert())); // 腕から見て最短で曲げ、ねじらない
    s['arm' + n].quaternion.identity().slerp(qa, v); s['fore' + n].quaternion.identity().slerp(qb, v); s['hand' + n].rotation.set(0, 0, 0.3 * k * v * sin(t * 9 - 0.7));
    s['arm' + o].rotation.set(0.06 * tug, 0, 0); s['fore' + o].rotation.set(-0.08 * tug, 0, 0); s['hand' + o].rotation.set(0, 0, 0);
    // 帽子の先は風で遅れてなびく
    const T = this.tip, aim = [-0.25 + 0.3 * sin(t * 6.3) + 0.2 * sin(t * 9.7), 0.35 * sin(t * 4.1) - (this.yaw || 0) * 0.5]; for (let i = 0; i < 2; i++) { T[i + 2] += ((aim[i] - T[i]) * 60 - T[i + 2] * 7) * min(dt, 0.03); T[i] += T[i + 2] * min(dt, 0.03); }
    s.hat1.rotation.set(T[0] * 0.12, T[1] * 0.15, 0); s.hat2.rotation.set(T[0] * 0.4, T[1] * 0.4, 0); s.hat3.rotation.set(T[0] * 0.8, T[1] * 0.7, 0);
    this.ropes(t);
  }
  side(look) { if (!look) return 1; return this.car.worldToLocal(look.clone()).x > 0 ? 1 : -1; }
  ropes(t) {
    this.root.updateMatrixWorld(true); const inv = this.body.matrixWorld.clone().invert(), a = V(), b = V(), p = V(), q = V(), d = V(), Q = new THREE.Quaternion(), S = V(1, 1, 1), M = new THREE.Matrix4(); let n = 0;
    this.lines.forEach(([A, B, sag, hand], i) => {
      a.setFromMatrixPosition(A.matrixWorld).applyMatrix4(inv); if (hand !== undefined && hand === this.free) a.lerp(p.setFromMatrixPosition(this.grip[1 - hand].matrixWorld).applyMatrix4(inv), clamp(this.wave * 4, 0, 1)); // 手を振る間は、もう片方の手でまとめて持つ
      b.setFromMatrixPosition(B.matrixWorld).applyMatrix4(inv); const at = (u, o) => { o.lerpVectors(a, b, u); o.y -= 4 * u * (1 - u) * sag * (1 + 0.25 * sin(t * 7 + i)); return o; };
      for (let j = 0; j < 12; j++) { at(j / 12, p); at((j + 1) / 12, q); d.subVectors(q, p); S.y = d.length() * 1.03; Q.setFromUnitVectors(Y, d.normalize()); M.compose(p.lerp(q, 0.5), Q, S); this.rope.setMatrixAt(n++, M); }
    });
    this.rope.instanceMatrix.needsUpdate = true;
  }
}
export async function loadSanta(scene, lite) {
  const r = await fetch(meshUrl); if (!r.ok) throw new Error('santa');
  const m = new SantaModel(parse(await r.arrayBuffer()), lite); scene.add(m.root); return m;
}
