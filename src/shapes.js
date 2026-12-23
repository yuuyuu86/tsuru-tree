import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RAPIER } from './physics.js';

export const SIZES = { s: 0.17, m: 0.24, l: 0.33 };
const brass = new THREE.MeshStandardMaterial({ color: '#d9b061', metalness: 0.95, roughness: 0.28 });
const paper = new THREE.MeshStandardMaterial({ color: '#f6f4ef', roughness: 0.75 });
const ribbon = new THREE.MeshStandardMaterial({ color: '#f1efea', roughness: 0.5 });

/** 正方形の UV を、縦横比 a の画像の中央やや上に合わせる */
function cover(geo, a, target = 1) {
  const uv = geo.attributes.uv, k = a / target;
  for (let i = 0; i < uv.count; i++) {
    let u = uv.getX(i), v = uv.getY(i);
    if (k > 1) u = 0.5 + (u - 0.5) / k;
    else v = (1 - k) * 0.65 + v * k;
    uv.setXY(i, u, v);
  }
  return geo;
}
function planar(geo, R) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / (2 * R) + 0.5; uv[i * 2 + 1] = p.getY(i) / (2 * R) + 0.5; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
const twoSided = (front) => mergeGeometries([front, front.clone().rotateY(Math.PI)]);

function ballGeometry(R, a) {
  const g = new THREE.SphereGeometry(R, 32, 32, 0, Math.PI), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / R, y = p.getY(i) / R, z = Math.max(0, p.getZ(i) / R);
    const s = Math.hypot(x, y), th = Math.atan2(s, z) / (Math.PI / 2);
    const k = s > 1e-5 ? (0.45 * s + 0.55 * th) / s : 0.8;
    uv.setXY(i, 0.5 + x * k * 0.5, 0.5 + y * k * 0.5);
  }
  return twoSided(cover(g, a));
}

function starShape(R) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? R * 0.56 : R, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return s.closePath(), s;
}

export function starGeometry(R, depth) {
  return new THREE.ExtrudeGeometry(starShape(R), { depth, bevelEnabled: true, bevelSize: R * 0.05, bevelThickness: R * 0.07, bevelSegments: 2 }).translate(0, 0, -depth / 2);
}

function cap(y, scale = 1) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.035, 20), brass);
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0045, 8, 20), brass);
  r.position.y = 0.032; g.add(c, r); g.scale.setScalar(scale); g.position.y = y;
  return g;
}

/** spec: { shape, size | r, style } / tex: { map, aspect, cut, cutAspect } */
export function buildOrnament(spec, tex) {
  const R = spec.r ?? SIZES[spec.size], group = new THREE.Group();
  const mats = [];
  const imageMat = (map, o = {}) => {
    const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0, ...o });
    mats.push(m); return m;
  };
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  let capY = R, bound = R, desc, sound = 'soft', mass = 0.42 * (R / 0.24) ** 2.2;
  const a = tex?.aspect ?? 1;
  const cyl = (h, r) => RAPIER.ColliderDesc.cylinder(h / 2, r).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 });

  switch (spec.shape) {
    case 'photo': {
      const ia = Math.min(1.5, Math.max(0.68, a)), area = R * R * 2.9;
      const iw = Math.sqrt(area * ia), ih = iw / ia, m = R * 0.13, bot = R * 0.36;
      const w = iw + m * 2, h = ih + m + bot;
      add(new RoundedBoxGeometry(w, h, 0.02, 2, 0.008), paper);
      const pl = cover(new THREE.PlaneGeometry(iw, ih).translate(0, (bot - m) / 2, 0.0112), a, ia);
      add(twoSided(pl), imageMat(tex.map, { roughness: 0.3, clearcoat: 0.5 }));
      capY = h / 2; bound = Math.max(w, h) / 2; mass *= 0.5;
      desc = RAPIER.ColliderDesc.cuboid(w / 2, h / 2, 0.018);
      break;
    }
    case 'medal': {
      const d = 0.05;
      add(new THREE.CylinderGeometry(R * 0.97, R * 0.97, d * 0.8, 64).rotateX(Math.PI / 2), brass);
      add(new THREE.TorusGeometry(R * 0.96, 0.024, 12, 72), brass);
      const face = planar(new THREE.CircleGeometry(R * 0.93, 64), R * 0.93).translate(0, 0, d / 2);
      add(twoSided(cover(face, a)), imageMat(tex.map, { clearcoat: 1, clearcoatRoughness: 0.08 }));
      capY = R * 1.0; mass *= 0.9; sound = 'glass'; desc = cyl(d, R);
      break;
    }
    case 'box': {
      const s = R * 1.5;
      const g = new RoundedBoxGeometry(s, s, s, 3, s * 0.05);
      add(cover(g, a), imageMat(tex.map));
      const t = 0.006, b = s * 0.11, rb = spec.style === 0 || spec.style === 4 ? brass : ribbon;
      add(new THREE.BoxGeometry(b, s + t, s + t), rb); add(new THREE.BoxGeometry(s + t, s + t, b), rb);
      for (const k of [-1, 1]) {
        const bow = add(new THREE.TorusGeometry(s * 0.13, s * 0.035, 8, 24), rb);
        bow.scale.set(1, 0.65, 1.6); bow.position.set(k * s * 0.14, s * 0.56, 0); bow.rotation.z = k * 0.4;
      }
      capY = s / 2; bound = s * 0.75; mass *= 1.35; desc = RAPIER.ColliderDesc.cuboid(s / 2, s / 2, s / 2);
      break;
    }
    case 'star': {
      const S = R * 1.2, d = 0.055;
      add(starGeometry(S, d), brass);
      const face = planar(new THREE.ShapeGeometry(starShape(S * 0.97)), S * 0.82).translate(0, 0, d / 2 + S * 0.075);
      add(twoSided(cover(face, a)), imageMat(tex.map, { clearcoat: 0.8 }));
      capY = S * 1.02; bound = S; mass *= 0.85; sound = 'glass'; desc = cyl(d + 0.04, S * 0.74);
      break;
    }
    case 'cutout': {
      const ca = tex.cutAspect, h = 2.5 * R * Math.min(1, 1.15 / Math.sqrt(ca)), w = h * ca, d = 0.036;
      const m = imageMat(tex.cut, { alphaTest: 0.5, roughness: 0.15, clearcoat: 1 });
      const edge = new THREE.MeshStandardMaterial({ map: tex.cut, alphaTest: 0.5, color: '#dfe6ea', roughness: 0.2, side: THREE.DoubleSide });
      mats.push(edge);
      const pl = new THREE.PlaneGeometry(w, h);
      add(twoSided(pl.clone().translate(0, 0, d / 2)), m);
      for (let i = 0; i < 7; i++) { const e = add(pl.clone().translate(0, 0, (i / 6 - 0.5) * d * 0.9), edge); e.castShadow = i === 3; }
      capY = h / 2 - 0.015; bound = Math.max(w, h) / 2; mass *= 0.55; sound = 'glass';
      desc = RAPIER.ColliderDesc.cuboid(w * 0.42, h * 0.46, d / 2);
      break;
    }
    default: {
      const g = ballGeometry(R, a);
      if (tex) {
        add(g, imageMat(tex.map, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 }));
        add(new THREE.TorusGeometry(R * 1.0, R * 0.022, 8, 72), brass);
      }
      sound = 'glass'; desc = RAPIER.ColliderDesc.ball(R);
    }
  }
  const c = cap(capY + 0.012, spec.shape === 'cutout' || spec.shape === 'photo' ? 0.7 : 1);
  group.add(c);
  return { group, mats, R, capY: capY + 0.045, bound, mass, desc, sound };
}

/** 画像なしの丸い飾り */
export function plainMaterial(style, patternMap) {
  const o = { roughness: 0.2, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 };
  return new THREE.MeshPhysicalMaterial(patternMap ? { ...o, metalness: 0.05, roughness: 0.35, map: patternMap } : { ...o, ...style });
}
export function buildPlain(r, mat) {
  const group = new THREE.Group();
  const m = new THREE.Mesh(ballGeometry(r, 1), mat); m.castShadow = m.receiveShadow = true;
  group.add(m, cap(r + 0.012));
  return { group, mats: [], R: r, capY: r + 0.045, bound: r, mass: 0.42 * (r / 0.24) ** 2.2, desc: RAPIER.ColliderDesc.ball(r), sound: 'glass' };
}

/** みかん。てっぺんに載せると何かが起きる */
export function buildMikan(r) {
  const group = new THREE.Group();
  const g = new THREE.SphereGeometry(r, 40, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r, dent = 1 - 0.13 * Math.exp(-((1 - Math.abs(y)) * 14)); p.setY(i, p.getY(i) * 0.8 * dent); }
  g.computeVertexNormals();
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  add(g, new THREE.MeshPhysicalMaterial({ color: '#f08a1d', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.5 }), 0);
  const green = new THREE.MeshStandardMaterial({ color: '#3f7a3a', roughness: 0.7 });
  add(new THREE.CylinderGeometry(r * 0.05, r * 0.07, r * 0.22, 8), green, r * 0.78);
  const leaf = add(new THREE.SphereGeometry(r * 0.32, 16, 8), green, r * 0.86); leaf.scale.set(1.3, 0.1, 0.6); leaf.position.x = r * 0.36; leaf.rotation.z = 0.3;
  return { group, mats: [], R: r, capY: r * 0.88, bound: r, mass: 0.3, desc: RAPIER.ColliderDesc.ball(r * 0.88), sound: 'soft' };
}
export { brass };
