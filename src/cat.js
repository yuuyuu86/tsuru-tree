// リアルな猫: 骨格・歩行の足運び・視線・毛並み
import * as THREE from 'three';
import { BONES, EYE, SPINE, TAIL } from './cat-rig.js';
import meshUrl from './cat.bin?url';

const SCALE = 0.024; // cm → シーンの単位(高さ2mのツリーに対する実物比)
const REST = Object.fromEntries(BONES.map(([n, , p]) => [n, p]));
const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const smooth = (t) => t * t * (3 - 2 * t);
const vec = () => new THREE.Vector3(), PARENT = Object.fromEntries(BONES.map(([n, p]) => [n, p]));
const OFF = Object.fromEntries(BONES.map(([n, p, at]) => [n, new THREE.Vector3(...at).sub(p ? new THREE.Vector3(...REST[p]) : vec())]));
const [t1, t2, t3, t4, t5, t6, t7, t8, t9, t10, t11, t12, t13] = Array.from({ length: 13 }, vec), [q1, q2, q3, q4, q5] = Array.from({ length: 5 }, () => new THREE.Quaternion());
const e1 = new THREE.Euler(), eul = (x, y, z) => q2.setFromEuler(e1.set(x, y, z, 'YXZ')), fm = new THREE.Matrix4(), fz = vec();
/** 骨の軸と曲がる軸から向きを作る */
const frame = (dir, hinge, out) => out.setFromRotationMatrix(fm.makeBasis(hinge, dir, fz.crossVectors(hinge, dir)));
/** 伸びきる直前・たたみきる直前をゆるめて、ひざやひじがカクッと跳ねないようにする */
const softReach = (d, max, min) => { const a = 0.9, hi = max - 0.05, lo = min + 1.4; if (d > hi - a) d = hi - a * Math.exp(-(d - hi + a) / a); if (d < lo + 1) d = lo + Math.exp(-(lo + 1 - d)); return d; };
const IK = {}, HAND = {};
for (const s of ['L', 'R']) {
  HAND[s] = OFF[`fing${s}`].clone().normalize();
  for (const [a, b, c] of [[`arm${s}`, `fore${s}`, `hand${s}`], [`thigh${s}`, `shin${s}`, `foot${s}`]]) {
    const v1 = OFF[b].clone(), v2 = OFF[c].clone(), n = v1.clone().add(v2).normalize(), p = v1.clone().addScaledVector(n, -v1.dot(n)).normalize(), h = p.clone().cross(n), q = () => new THREE.Quaternion();
    IK[a] = { L1: v1.length(), L2: v2.length(), q1: frame(v1.clone().normalize(), h, q()).invert(), q2: frame(v2.clone().normalize(), h, q()).invert() };
  }
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function geometry(ab) {
  const [nv, ni] = new Uint32Array(ab, 0, 2); let o = 8;
  const raw = new Int16Array(ab, o, nv * 4); o += nv * 8;
  const nor = new Int8Array(ab, o, nv * 4); o += nv * 4; const col = new Uint8Array(ab, o, nv * 4); o += nv * 4;
  const flow = new Int8Array(ab, o, nv * 4); o += nv * 4; const si = new Uint8Array(ab, o, nv * 4); o += nv * 4; const sw = new Uint8Array(ab, o, nv * 4); o += nv * 4;
  const idx = new Uint16Array(ab.slice(o, o + ni * 2));
  const pos = new Float32Array(nv * 3), n3 = new Float32Array(nv * 3), c3 = new Float32Array(nv * 3), fl = new Float32Array(nv * 4), c = new THREE.Color();
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = raw[i * 4 + k] / 512; n3[i * 3 + k] = nor[i * 4 + k] / 127; fl[i * 4 + k] = flow[i * 4 + k] / 127; }
    fl[i * 4 + 3] = (nor[i * 4 + 3] / 127) * 2.2;
    c.setRGB(col[i * 4] / 255, col[i * 4 + 1] / 255, col[i * 4 + 2] / 255, THREE.SRGBColorSpace).toArray(c3, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n3, 3)); g.setAttribute('color', new THREE.BufferAttribute(c3, 3));
  g.setAttribute('aFur', new THREE.BufferAttribute(fl, 4));
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(si), 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(new Uint8Array(sw), 4, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/** 毛の層。h は根元 0 → 毛先 1 */
function furMaterial(h) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  m.envMapIntensity = 0.8;
  m.onBeforeCompile = (s) => {
    s.uniforms.uH = { value: h };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFur; uniform float uH; varying vec3 vP; varying float vLen;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vP = position; vLen = aFur.w;
        transformed += (normal * 0.5 * uH + aFur.xyz * 0.85 * pow(uH, 1.35)) * aFur.w;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uH; varying vec3 vP; varying float vLen;
        float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vP * 6.2, id = floor(q), f = fract(q) - 0.5; float r = h31(id);
        if (uH > 0.0 && (vLen < 0.08 || r < uH * 0.82 || length(f) > 0.74 - uH * 0.42)) discard;
        diffuseColor.rgb *= (0.86 + 0.28 * h31(id + 7.0)) * mix(vLen < 0.12 ? 1.0 : 0.5, 1.16, uH);`);
  };
  m.customProgramCacheKey = () => 'cat-fur';
  return m;
}

function eyeTexture(pupil) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#120c08'; x.fillRect(0, 0, 256, 256);
  const g = x.createRadialGradient(128, 128, 14, 128, 128, 112); g.addColorStop(0, '#c99a4e'); g.addColorStop(0.5, '#b07f3c'); g.addColorStop(0.85, '#7a5427'); g.addColorStop(1, '#2e1d10');
  x.fillStyle = g; x.beginPath(); x.arc(128, 128, 112, 0, 7); x.fill();
  for (let i = 0; i < 150; i++) { const a = Math.random() * 6.3, r = 40 + Math.random() * 66; x.strokeStyle = i % 2 ? 'rgb(240 205 140 / 0.16)' : 'rgb(60 34 14 / 0.2)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(128 + Math.cos(a) * 26, 128 + Math.sin(a) * 26); x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.stroke(); }
  const p = x.createRadialGradient(128, 128, pupil * 0.86, 128, 128, pupil * 1.08); p.addColorStop(0, '#080504'); p.addColorStop(1, 'rgb(8 5 4 / 0)');
  x.fillStyle = p; x.beginPath(); x.ellipse(128, 128, pupil * 1.08, pupil * 1.08, 0, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function earGeometry(back) {
  const U = 16, W = 12, pos = [], col = [], idx = [], c = new THREE.Color();
  for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) {
    const v = j / W, u = (i / U) * 2 - 1, w = 2.05 * (1 - v) ** 0.68 + 0.12, cup = (1 - u * u) * 1.15 * (1 - v * 0.75);
    pos.push(u * w, v * 4.1, -cup - (back ? 0.13 * (1 - Math.abs(u) ** 6) : 0) + 0.5 * v * v);
    if (back) c.set('#6d5a45').lerp(new THREE.Color('#33271e'), 0.35 + 0.5 * v); else c.set('#d3a08f').lerp(new THREE.Color('#e9dcc6'), Math.min(1, Math.abs(u) ** 2.5 * 1.1 + (1 - v) ** 3 * 0.75));
    c.toArray(col, col.length);
  }
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, b = a + 1, d = a + U + 1, e = d + 1; if (back) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

class CatModel {
  constructor(geo, lite) {
    const root = this.root = new THREE.Group(); root.scale.setScalar(SCALE); root.visible = false;
    this.b = {}; const list = [];
    for (const [n, p, at] of BONES) { const b = new THREE.Bone(); b.name = n; const q = p ? REST[p] : [0, 0, 0]; b.position.set(at[0] - q[0], at[1] - q[1], at[2] - q[2]); (p ? this.b[p] : root).add(b); this.b[n] = b; list.push(b); }
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    const skeleton = new THREE.Skeleton(list, list.map((b) => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).invert()));
    const N = lite ? 7 : 12;
    for (let i = 0; i <= N; i++) {
      const m = new THREE.SkinnedMesh(geo, furMaterial(i / N)); m.bind(skeleton, new THREE.Matrix4());
      m.castShadow = i === 0; m.receiveShadow = i % 3 === 0; m.frustumCulled = false; root.add(m);
    }
    this.face(); this.phase = 0.7; this.move = this.run = this.turn = this.acc = this.flex = this.hp = 0;
    this.X = Object.fromEntries(BONES.map(([n]) => [n, new THREE.Vector3(...REST[n])])); this.Q = Object.fromEntries(BONES.map(([n]) => [n, new THREE.Quaternion()]));
    this.foot = [['L', 1, true], ['R', -1, true], ['L', 1, false], ['R', -1, false]].map(([n, k, front]) => ({ n, k, front, at: vec(), from: vec(), home: vec(), p3: vec(), u: -1, g: 0, lift: 0, air: 0, dz: 0, ry: 0, scap0: OFF[`scap${n}`].clone() }));
    this.tail = Array.from({ length: TAIL }, () => ({ x: 0, z: 0, vx: 0, vz: 0 }));
    this.look = { yaw: 0, pitch: 0 }; this.blinkT = 2; this.blink = 0; this.earT = 1;
  }

  face() {
    const head = this.b.head, H = REST.head, at = (x, y, z) => new THREE.Vector3(x - H[0], y - H[1], z - H[2]);
    const dark = new THREE.MeshStandardMaterial({ color: '#2b1a14', roughness: 0.6 });
    this.eyeMat = new THREE.MeshPhysicalMaterial({ map: (this.eyeDay = eyeTexture(66)), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#ffcf8a', emissiveIntensity: 0 });
    this.eyeNight = eyeTexture(92);
    const lidMat = new THREE.MeshStandardMaterial({ color: '#c4a886', roughness: 1 }), lashMat = new THREE.MeshStandardMaterial({ color: '#2a1c14', roughness: 0.9 });
    this.eyes = [1, -1].map((s) => {
      const g = new THREE.Group(); g.position.copy(at(EYE.x * s, EYE.y, EYE.z)); g.rotation.set(-0.06, s * 0.3, s * 0.1); head.add(g);
      const R = EYE.r * 0.99, ball = new THREE.SphereGeometry(R, 32, 24), p = ball.attributes.position, uv = ball.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * R), 0.5 + p.getY(i) / (2 * R));
      const turn = new THREE.Group(); g.add(turn); turn.add(new THREE.Mesh(ball, this.eyeMat));
      // 目に入る光。これがあると表情がやわらかく見える
      const glint = (r, x, y) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' })), d = new THREE.Vector3(x, y, 0); d.z = Math.sqrt(1 - x * x - y * y); m.position.copy(d).multiplyScalar(R * 1.03); m.lookAt(d.multiplyScalar(R * 3)); g.add(m); };
      glint(R * 0.15, -0.22, 0.2); glint(R * 0.07, 0.2, -0.2);
      const up = new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lidMat), low = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat);
      g.add(up, low); const lash = new THREE.Mesh(new THREE.TorusGeometry(R * 1.055, R * 0.055, 8, 48).rotateX(Math.PI / 2), lashMat); up.add(lash);
      return { g, turn, up, low, s };
    });
    const earIn = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
    this.ears = [1, -1].map((s) => {
      const g = new THREE.Group(); g.position.copy(at(2.55 * s, 32.7, 17.9)); head.add(g);
      for (const back of [false, true]) { const m = new THREE.Mesh(earGeometry(back), earIn); m.castShadow = m.receiveShadow = true; g.add(m); }
      const hair = new THREE.MeshStandardMaterial({ color: '#f1e8da', roughness: 0.9 });
      for (let i = 0; i < 9; i++) { const h = new THREE.Mesh(new THREE.ConeGeometry(0.07, 1.5 + (i % 3) * 0.45, 4).translate(0, 0.8, 0), hair); h.position.set(-s * (1.35 - i * 0.12), 0.25 + i * 0.12, -0.25); h.rotation.set(0.35, 0, s * (0.15 - i * 0.12)); g.add(h); }
      return { g, s };
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#b87769', roughness: 0.42, clearcoat: 0.35 }));
    { const p = nose.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (0.62 + 0.38 * (p.getY(i) * 0.5 + 0.5) * 1.6)); nose.geometry.computeVertexNormals(); }
    nose.position.copy(at(0, 29.45, 24.62)); nose.scale.set(0.6, 0.42, 0.36); head.add(nose);
    const line = (pts, r, mat) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => at(...q))), 12, r, 5), mat); head.add(m); return m; };
    line([[0, 29.1, 24.72], [0, 28.7, 24.6], [0, 28.3, 24.3]], 0.055, dark);
    for (const s of [1, -1]) {
      line([[0, 28.3, 24.3], [0.5 * s, 27.98, 24.42], [1.15 * s, 27.98, 23.95], [1.7 * s, 28.2, 23.1]], 0.05, dark);
      const w = new THREE.MeshStandardMaterial({ color: '#fffdf6', roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.12 });
      for (let i = 0; i < 6; i++) { const y = 28.4 + (i % 3) * 0.38, z = 24 - Math.floor(i / 3) * 0.5, L = 5.6 - Math.floor(i / 3) * 0.8, k = (i % 3) - 0.8; line([[1.25 * s, y, z], [(1.25 + L * 0.5) * s, y + 0.35 + k * 0.45, z - 0.5], [(1.25 + L) * s, y - 0.55 + k * 1.15, z - 2.2]], 0.032, w); }
      for (let i = 0; i < 3; i++) line([[(1.6 + i * 0.4) * s, 32.5, 21.3], [(2 + i * 0.7) * s, 34, 21.7], [(2.6 + i * 1.1) * s, 35 - i * 0.2, 21.2]], 0.026, w);
    }
  }

  // ---- 骨を「体の座標での向き」で置いていく。X: 関節の位置、Q: 向き
  place(n, q) {
    const p = PARENT[n], b = this.b[n];
    if (p) { b.quaternion.copy(this.Q[p]).invert().multiply(q); this.X[n].copy(b.position).applyQuaternion(this.Q[p]).add(this.X[p]); } else { b.quaternion.copy(q); this.X[n].copy(b.position); }
    this.Q[n].copy(q);
  }

  /** 2本の骨 a→b で関節 c を E に届かせる。pole はひじ・ひざの向く方向 */
  ik(a, b, c, E, pole) {
    const S = this.X[a], r = IK[a], n = t1.subVectors(E, S), D = softReach(n.length(), r.L1 + r.L2, Math.abs(r.L1 - r.L2)); n.normalize();
    const x = (r.L1 ** 2 - r.L2 ** 2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, r.L1 ** 2 - x * x)), p = t2.copy(pole).addScaledVector(n, -pole.dot(n)).normalize();
    const hinge = t3.crossVectors(p, n), J = t4.copy(n).multiplyScalar(x).addScaledVector(p, h), d2 = t5.copy(n).multiplyScalar(D).sub(J).normalize();
    this.place(a, frame(J.normalize(), hinge, q1).multiply(r.q1)); this.place(b, frame(d2, hinge, q1).multiply(r.q2));
  }

  /** 足を1歩ずつ踏み替える。着いた足は床(ワールド)に固定するので、曲がっても止まっても滑らない */
  feet(o, dt, s, v, run) {
    const cx = o.pos.x / SCALE, cz = o.pos.z / SCALE, w = o.turn || 0, going = v > 5;
    const cyc = clamp(13 + 0.29 * v, 18, 56), duty = lerp(0.64, 0.33, run), T = cyc / Math.max(v, 5), narrow = this.move * (1 - s);
    const world = (out, x, z, px, pz, yaw) => out.set(px + x * Math.cos(yaw) + z * Math.sin(yaw), 0, pz - x * Math.sin(yaw) + z * Math.cos(yaw));
    if (going) this.phase = (this.phase + dt / T) % 1;
    const prev = this.prevPh ?? this.phase; this.prevPh = this.phase;
    for (const f of this.foot) {
      const hx = f.k * (f.front ? lerp(lerp(3.2, 1.9, narrow), 2.4, s) : lerp(lerp(3.5, 2.3, narrow), 5.2, s)), hz = f.front ? lerp(9.4, 4, s) : lerp(-11.6, -4.6, s);
      const home = world(f.home, hx, hz, cx, cz, o.yaw), far = f.at.distanceTo(home);
      if (!f.ready || far > 45) { f.at.copy(home); f.yaw = o.yaw; f.ready = true; f.u = -1; f.g = 0; }
      const off = f.front ? (f.k > 0 ? lerp(0.75, 0.5, run) : lerp(0.25, 0.6, run)) : f.k > 0 ? 0 : lerp(0.5, 0.1, run), p = (this.phase + off) % 1, was = (prev + off) % 1;
      f.p = going ? p : 0;
      if (f.u < 0) {
        const other = this.foot.some((q) => q !== f && q.u >= 0);
        const lift = going ? (p >= duty && (was < duty || was > p)) || far > cyc * duty * 0.62 : !other && !(o.swat > 0) && (far > 1.5 || Math.abs(wrap(f.yaw - o.yaw)) > 0.35);
        if (lift) { f.u = 0; f.from.copy(f.at); f.yaw0 = f.yaw; f.g0 = f.g; f.T = going ? clamp((1 - duty) * T, 0.13, 0.34) : 0.24; f.h = going ? lerp(2.1, 4.5, run) : 1.3 + Math.min(1, far * 0.12); }
      }
      if (f.u >= 0) {
        f.u = Math.min(1, f.u + dt / f.T);
        const rest = (1 - f.u) * f.T, ya = o.yaw + w * rest, ahead = going ? v * rest : 0, half = going ? v * duty * T * 0.5 : 0;
        const to = world(t1, hx, hz + half, cx + Math.sin(ya) * ahead, cz + Math.cos(ya) * ahead, ya), e = smooth(f.u);
        f.at.lerpVectors(f.from, to, e); f.yaw = f.yaw0 + wrap(ya - f.yaw0) * e;
        f.lift = Math.sin(Math.PI * f.u ** 0.85) * f.h;
        const curl = (f.front ? 1.05 : 0.7) * (going ? 1 : 0.45), land = f.front && going ? -0.32 : 0; // 前足は手首を反らせて着く f.g = f.u < 0.38 ? lerp(f.g0, curl, smooth(f.u / 0.38)) : f.u < 0.85 ? lerp(curl, land, smooth((f.u - 0.38) / 0.47)) : land;
        if (f.u >= 1) { f.u = -1; f.lift = 0; }
      } else { f.lift = 0; const roll = going ? smooth(clamp((f.p / duty - 0.5) / 0.5, 0, 1)) * (f.front ? 0.6 : 0.5) : 0; f.g += (roll - f.g) * Math.min(1, dt * 16); }
      // 体から見た位置
      const dx = f.at.x - cx, dz = f.at.z - cz, c = Math.cos(o.yaw), n = Math.sin(o.yaw);
      f.p3.set(dx * c - dz * n, f.lift, dx * n + dz * c); f.dz = f.p3.z - hz; f.air = f.u >= 0 ? Math.sin(Math.PI * f.u) : 0; f.ry = wrap(f.yaw - o.yaw);
    }
  }

  update(o) {
    const dt = Math.min(o.dt, 0.05), { time } = o, b = this.b, X = this.X, s = smooth(o.sit), v = (o.v || 0) / SCALE, k = (r) => 1 - Math.exp(-dt * r);
    this.root.position.set(o.pos.x, o.y, o.pos.z); this.root.rotation.y = o.yaw;
    this.move += (smooth(clamp((v - 2) / 16, 0, 1)) - this.move) * k(9); this.run += (smooth(clamp((v - 85) / 70, 0, 1)) - this.run) * k(10);
    this.turn += ((o.turn || 0) - this.turn) * k(8); this.acc += (clamp((v - (this.v0 ?? v)) / Math.max(dt, 1e-3) / 400, -1, 1) - this.acc) * k(6); this.v0 = v;
    const run = this.run, m = this.move, [LF, RF, LH, RH] = this.foot;
    this.feet(o, dt, s, v, run);

    // 飾りに手を出すときの勢い
    const su = o.swat > 0 ? 1 - o.swat : -1, reachY = su >= 0 && o.toy ? clamp((o.toy.y / SCALE - 32) / 16, 0, 1) : 0, env = su >= 0 ? smooth(clamp(su / 0.3, 0, 1)) * (1 - smooth(clamp((su - 0.62) / 0.38, 0, 1))) : 0, reach = env * reachY, arm = o.arm ? RF : LF;

    // 胴体の動きは、いま足がどこにあるかから決める
    const hd = clamp((LH.dz - RH.dz) / 18, -1, 1), fd = clamp((LF.dz - RF.dz) / 18, -1, 1), up = 1 - s;
    const flexTo = run * clamp((LH.dz + RH.dz - LF.dz - RF.dz) / 34, -1, 1); this.flex += (flexTo - this.flex) * k(24); const flex = this.flex;
    const w = clamp(this.turn * 0.14, -0.34, 0.34) * up, breath = Math.sin(time * 2.4);
    const lx = ((LH.air - RH.air) * -0.45 + (LF.air - RF.air) * -0.3) * up - (su >= 0 ? arm.k * env * 1.1 : 0);
    b.hips.position.set(lx, lerp(20.5 - 0.9 * m - 0.5 * m * hd * hd - run * 1.2 + run * 1.3 * Math.abs(flex), 6.9, s), lerp(-11, -12, s) + 1.8 * flex);
    // 骨盤から胸へ [縦, 横, ひねり] を渡し、間の背骨は曲線でつなぐ
    const hr = (LH.air - RH.air) * -0.05 * up, cr = (LF.air - RF.air) * -0.04 * up + (su >= 0 ? arm.k * env * 0.1 : 0);
    const keys = [
      [lerp(-0.34 * flex - this.acc * 0.1, -0.95, s) - 0.1 * reach, -0.11 * hd * up - w * 0.6, hr],
      [lerp(-0.1 * flex - this.acc * 0.07, -0.86, s) - 0.2 * reach, -0.05 * hd * up - w * 0.15, hr * 0.5],
      [lerp(0.14 * flex - this.acc * 0.04 + 0.03 * m * fd * fd, -0.72, s) - 0.34 * reach, -0.04 * fd * up + w * 0.3, cr * 0.5],
      [lerp(0.3 * flex + 0.04 * m * fd * fd, -0.52, s) - 0.48 * reach + 0.006 * breath, -0.09 * fd * up + w * 0.7 + arm.k * env * -0.12, cr],
    ];
    SPINE.forEach((name, i) => {
      const u = (i / (SPINE.length - 1)) * 3, a = Math.min(2, Math.floor(u)), t = u - a, K = (c) => { const p0 = keys[Math.max(0, a - 1)][c], p1 = keys[a][c], p2 = keys[a + 1][c], p3 = keys[Math.min(3, a + 2)][c]; return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); };
      this.place(name, eul(K(0), K(1), K(2)));
    });
    b.back3.scale.set(1 + 0.012 * breath, 1 + 0.008 * breath, 1);

    for (const f of this.foot) {
      const n = f.n;
      if (f.front) {
        // 肩甲骨: 前に出す足と一緒に滑り、体重が乗ると持ち上がる
        const fwd = clamp(f.dz / 10, -1, 1), hit = su >= 0 && f === arm ? env : 0;
        b[`scap${n}`].position.copy(f.scap0).add(t1.set(0, (0.1 - f.air * 0.75 - 0.5 * fwd * fwd) * m * up, fwd * 1.5 * up));
        this.place(`scap${n}`, q3.copy(this.Q.chest).multiply(eul(-0.32 * fwd * up - 0.45 * hit, 0, 0)));
        this.X[`arm${n}`].copy(b[`arm${n}`].position).applyQuaternion(this.Q[`scap${n}`]).add(X[`scap${n}`]);
        const S = X[`arm${n}`], hq = q4.setFromEuler(e1.set(f.g, f.ry, 0, 'YXZ')), F = t6.set(f.p3.x, REST[`fing${n}`][1] + f.lift, f.p3.z); let curl = f.air * 0.45;
        if (hit || (su >= 0 && f === arm)) {
          // 引いて、横から払って、もどす
          const y = o.toy ? t7.set(o.toy.x / SCALE, o.toy.y / SCALE, o.toy.z / SCALE) : t7.set(0, 34, 0); const dx = y.x - o.pos.x / SCALE, dz = y.z - o.pos.z / SCALE, c = Math.cos(o.yaw), q = Math.sin(o.yaw);
          const T = o.toy ? t7.set(dx * c - dz * q, y.y - o.y / SCALE, dx * q + dz * c) : t7.set(0, 34, 22), out = f.k * 5, W = t8.set(T.x + out, T.y + 1.5, T.z - 4), Z = t9.set(T.x - out * 0.9, T.y - 4, T.z - 3);
          const P = t10; if (su < 0.34) P.lerpVectors(F, W, smooth(su / 0.34)); else if (su < 0.62) { const u = (su - 0.34) / 0.28, a = 1 - u; P.copy(T).multiplyScalar(2).addScaledVector(W, -0.5).addScaledVector(Z, -0.5).multiplyScalar(2 * u * a).addScaledVector(W, a * a).addScaledVector(Z, u * u); } else P.lerpVectors(Z, F, smooth((su - 0.62) / 0.38));
          const d = t11.subVectors(P, S), len = Math.min(d.length(), 16.6); d.normalize(); P.copy(S).addScaledVector(d, len); F.copy(P);
          q5.setFromUnitVectors(HAND[n], d); hq.slerp(q5, env); curl = lerp(curl, -0.35, env);
        }
        const E = t12.copy(OFF[`fing${n}`]).applyQuaternion(hq).negate().add(F);
        this.ik(`arm${n}`, `fore${n}`, `hand${n}`, E, t13.set(f.k * 0.12, 0, -1).applyQuaternion(this.Q.chest)); this.place(`hand${n}`, hq);
        this.place(`fing${n}`, q3.setFromEuler(e1.set(lerp(curl, f.g - 0.3, env * (hit ? 1 : 0)), f.ry, 0, 'YXZ')));
      } else {
        X[`thigh${n}`].copy(b[`thigh${n}`].position).applyQuaternion(this.Q.hips).add(X.hips);
        const g = lerp(f.g, -1.05, s), fq = q4.setFromEuler(e1.set(g, f.ry + f.k * 0.22 * s, 0, 'YXZ')), E = t12.copy(OFF[`toe${n}`]).applyQuaternion(fq).negate().add(t6.set(f.p3.x, REST[`toe${n}`][1] + f.lift * 0.9, f.p3.z));
        this.ik(`thigh${n}`, `shin${n}`, `foot${n}`, E, t13.set(f.k * lerp(0.14, 0.5, s), 0, 1)); this.place(`foot${n}`, fq);
        this.place(`toe${n}`, q3.setFromEuler(e1.set(f.air * 0.5, f.ry + f.k * 0.22 * s, 0, 'YXZ')));
      }
    }

    // 頭: 体が揺れても向きは保つ。歩くときは低く前へ、曲がるときは先に行き先を見る
    let ty = this.turn * 0.22 + Math.sin(time * 0.5) * 0.06, tp = 0.04;
    if (o.look) { const h = this.root.worldToLocal(CatModel.v.copy(o.look)); ty = clamp(Math.atan2(h.x, Math.max(2, h.z - X.head.z + 4)), -1.05, 1.05); tp = clamp(-Math.atan2(h.y - X.head.y - 3, Math.max(4, Math.hypot(h.x, h.z - X.head.z))), -0.8, 0.4); }
    this.look.yaw += (clamp(ty, -1.05, 1.05) - this.look.yaw) * k(5); this.look.pitch += (tp - this.look.pitch) * k(5);
    const { yaw, pitch } = this.look, low = lerp(lerp(0.12, 0.36, m), -0.2, s) + run * 0.3, hp = o.happy ? smooth(Math.min(1, o.happy * 2)) : 0; this.hp += (hp - this.hp) * k(7);
    this.place('neck', eul(low + pitch * 0.25, yaw * 0.3 + w * 0.7, 0)); this.place('neck2', eul(low * 0.75 + pitch * 0.5, yaw * 0.6 + w * 0.7, 0));
    this.place('head', eul(pitch - this.hp * 0.14 + run * 0.05, yaw, this.hp * Math.sin(time * 3) * 0.16 + Math.sin(time * 0.7) * 0.025 * up));

    // しっぽ: 付け根から先へ遅れて伝わる
    const wag = su >= 0 || (s > 0.9 && o.toy) ? 1 : 0.4, rate = s > 0.5 ? (o.toy ? 3.2 : 1.5) : 2;
    this.tail.forEach((t, i) => {
      const f = i / (TAIL - 1), wave = Math.sin(time * rate - f * 4.6) * (0.012 + f * 0.062) * wag;
      const bend = f < 0.55 ? 0.055 : lerp(0.055, -0.15, (f - 0.55) / 0.45); // 立てたしっぽは先だけ軽く曲がる
      const stand = i === 0 ? lerp(-0.2 + 0.85 * m, 0.1, run) : lerp(bend * (0.5 + 0.5 * m), 0.014, run), sit = i === 0 ? 0.42 : i < 4 ? 0.17 : f > 0.75 ? Math.max(0, wave) * 1.4 : 0;
      const tx = lerp(stand, sit, s) - flex * 0.06, tz = lerp(wave - hd * 0.02 + this.turn * 0.025, (i < 2 ? 0.05 : i < 9 ? 0.27 : 0.09) + wave * 0.5, s), K = 150 - f * 95, C = 14 - f * 6, h = dt / 2;
      for (let q = 0; q < 2; q++) { t.vx += ((tx - t.x) * K - t.vx * C) * h; t.vz += ((tz - t.z) * K - t.vz * C) * h; t.x += t.vx * h; t.z += t.vz * h; }
      b[`tail${i}`].rotation.set(t.x, t.z, 0);
    });

    // まばたきと耳
    if ((this.blinkT -= dt) < 0) { this.blinkT = 2 + Math.random() * 4; this.blink = 1; }
    this.blink = Math.max(0, this.blink - dt / 0.22);
    const shut = Math.max(Math.sin(this.blink * Math.PI), o.happy ? Math.min(1, o.happy) : 0);
    for (const e of this.eyes) { e.up.rotation.set(lerp(-0.6, 0.3, shut), 0, -e.s * lerp(0.24, 0.12, shut)); /* 目頭側を上げる。逆に傾けるとにらんだ顔になる */ e.low.rotation.x = lerp(0.68, 0.2, shut); e.turn.rotation.y = -e.s * 0.2 + clamp(this.look.yaw * 0.12, -0.12, 0.12); }
    this.eyeMat.map = o.night ? this.eyeNight : this.eyeDay;
    if ((this.earT -= dt) < 0) { this.earT = 1.5 + Math.random() * 3; this.flick = Math.random() < 0.5 ? 1 : -1; this.fk = 1; }
    this.fk = Math.max(0, (this.fk || 0) - dt / 0.25);
    for (const e of this.ears) { const f = this.flick === e.s ? Math.sin(this.fk * Math.PI * 2) * 0.35 : 0; e.g.rotation.set(-0.1 - run * 0.6, e.s * (0.42 + f + run * 0.7), -e.s * 0.3); }
  }
}
CatModel.v = new THREE.Vector3();
const ss = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));

export async function loadCat(scene, lite) {
  const r = await fetch(meshUrl); if (!r.ok) throw new Error('cat');
  const cat = new CatModel(geometry(await r.arrayBuffer()), lite); scene.add(cat.root); return cat;
}
