import * as THREE from 'three';
import { RAPIER, GROUPS, STEP } from './physics.js';

export const TREE = { base: 0.95, top: 5.0, pivot: 0.35, topY: 4.74 };
const TIP_MASS = 0.25;
const TIP_K = 46; // 枝先のバネ。重い飾りほど深くしなる
const TIP_C = 2 * 0.17 * Math.sqrt(TIP_K * TIP_MASS);
const BUCKETS = [0.35, 0.75, 1.15, 1.65];

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** +Z に伸びる枝。needle は 1 枚の細い三角形。 */
function sprayGeometry(len, seed, density) {
  const r = rng(seed);
  const pos = [], nor = [], col = [], bend = [];
  const dark = new THREE.Color('#0e2b1c'), mid = new THREE.Color('#1f5636'), light = new THREE.Color('#5c9660');
  const c = new THREE.Color(), d = new THREE.Vector3(), side = new THREE.Vector3(), n = new THREE.Vector3();
  const v = (p, normal, color) => {
    pos.push(p.x, p.y, p.z); nor.push(normal.x, normal.y, normal.z);
    col.push(color.r, color.g, color.b); bend.push(Math.max(0, p.z / len));
  };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), tip = new THREE.Vector3();
  const needles = (from, dir, L, start) => {
    const count = Math.ceil(L * density);
    for (let i = 0; i < count; i++) {
      const t = start + (1 - start) * ((i + r()) / count);
      const ang = r() * Math.PI * 2;
      side.set(Math.cos(ang), Math.sin(ang) * 0.75 + 0.12, 0);
      side.addScaledVector(dir, -side.dot(dir)).normalize();
      d.copy(dir).multiplyScalar(0.75 + 0.5 * t).addScaledVector(side, 1 - 0.45 * t).normalize();
      const nl = 0.085 + r() * 0.05;
      a.copy(from).addScaledVector(dir, L * t);
      tip.copy(a).addScaledVector(d, nl);
      b.crossVectors(d, side).normalize().multiplyScalar(0.0095);
      n.copy(side).multiplyScalar(0.8); n.y += 0.7; n.normalize();
      c.copy(dark).lerp(mid, Math.min(1, a.z / len + 0.25 + r() * 0.2));
      v(a.clone().add(b), n, c); v(a.clone().sub(b), n, c);
      c.lerp(light, 0.35 + r() * 0.4); v(tip, n, c);
    }
  };
  const twig = (from, dir, L, w) => {
    const g = new THREE.CylinderGeometry(w * 0.35, w, L, 4, 1, true);
    g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    g.translate(from.x, from.y, from.z);
    const ng = g.toNonIndexed(), p = ng.attributes.position, no = ng.attributes.normal;
    c.set('#3b2a1c');
    for (let i = 0; i < p.count; i++) v(new THREE.Vector3().fromBufferAttribute(p, i), new THREE.Vector3().fromBufferAttribute(no, i), c);
  };
  const Z = new THREE.Vector3(0, 0, 1), O = new THREE.Vector3();
  twig(O, Z, len, 0.018);
  needles(O, Z, len, 0.15);
  let s = 1;
  for (let z = len * 0.14; z < len * 0.93; z += 0.062) {
    s = -s;
    const t = z / len;
    const L = Math.max(0.07, len * 0.42 * (1 - t) ** 0.8 * (0.75 + r() * 0.4));
    const dir = new THREE.Vector3(s * (0.75 + r() * 0.2), (r() - 0.45) * 0.55, 0.75).normalize();
    const from = new THREE.Vector3(0, 0, z);
    twig(from, dir, L, 0.007);
    needles(from, dir, L, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(bend, 1));
  return g;
}

const bendShader = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aT;\nattribute vec3 aBend;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aBend * aT * aT;');
};

export class Tree {
  constructor(scene, world, { lite = false } = {}) {
    this.world = world;
    this.group = new THREE.Group();
    this.group.position.y = TREE.pivot;
    scene.add(this.group);
    this.lean = new THREE.Vector2();
    this.leanV = new THREE.Vector2();
    this.shakeAmp = 0; this.shakePower = 190; this.shakeT = 0; this.shakeDir = new THREE.Vector2(1, 0);
    this.q = new THREE.Quaternion();

    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, TREE.pivot, 0));
    const col = (d) => world.createCollider(d.setCollisionGroups(GROUPS.tree).setFriction(0.9).setRestitution(0.05), this.body);
    col(RAPIER.ColliderDesc.cone(1.95, 1.0).setTranslation(0, 3.0 - TREE.pivot, 0));
    col(RAPIER.ColliderDesc.cylinder(0.5, 0.12).setTranslation(0, 0.6 - TREE.pivot, 0));
    this.potBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.cylinder(0.26, 0.4).setTranslation(0, 0.26, 0).setCollisionGroups(GROUPS.ground), this.potBody);

    this.buildBranches(lite);
    this.buildTrunk(scene);
    this.buildBulbs();
  }

  buildBranches(lite) {
    const r = rng(7), N = 138;
    this.tips = [];
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      const h = 1 - Math.sqrt(1 - u * 0.985); // 下ほど密
      const yaw = i * 2.39996 + (r() - 0.5) * 0.35;
      const L = (1.62 * (1 - h) ** 0.92 + 0.16) * (0.88 + r() * 0.2);
      const pitch = -0.2 + h * 0.75 + (r() - 0.5) * 0.18;
      const y = TREE.base + 0.12 + h * (TREE.top - TREE.base - 0.2) - TREE.pivot;
      const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const base = new THREE.Vector3(0, y, 0);
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ'));
      let b = 0;
      BUCKETS.forEach((v, k) => { if (Math.abs(v - L) < Math.abs(BUCKETS[b] - L)) b = k; });
      const rest = base.clone().addScaledVector(dir, L);
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(rest.x, rest.y + TREE.pivot, rest.z)
          .setGravityScale(0).lockRotations().setCanSleep(false).setLinearDamping(0));
      this.world.createCollider(
        RAPIER.ColliderDesc.ball(Math.min(0.17, 0.08 + L * 0.06)).setMass(TIP_MASS)
          .setCollisionGroups(GROUPS.tip).setFriction(0.6).setRestitution(0.1), body);
      this.tips.push({
        i, body, base, dir, L, quat, qInv: quat.clone().invert(), scale: L / BUCKETS[b], bucket: b, rest, h,
        restWorld: rest.clone(), pos: rest.clone(), bend: new THREE.Vector3(), out: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
        ornament: null, strain: 0,
      });
    }

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
    mat.onBeforeCompile = bendShader;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    depth.onBeforeCompile = bendShader;
    this.meshes = BUCKETS.map((len, b) => {
      const list = this.tips.filter((t) => t.bucket === b);
      const g = sprayGeometry(len, 11 + b, lite ? 80 : 118);
      const aBend = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aBend', aBend);
      const mesh = new THREE.InstancedMesh(g, mat, list.length);
      const m = new THREE.Matrix4(), s = new THREE.Vector3();
      list.forEach((t, k) => { t.slot = k; mesh.setMatrixAt(k, m.compose(t.base, t.quat, s.setScalar(t.scale))); });
      mesh.customDepthMaterial = depth;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return { mesh, aBend, list };
    });
    // 奥を埋める短い枝(物理なし)
    const fillN = lite ? 90 : 150;
    const fg = sprayGeometry(0.75, 99, lite ? 55 : 80);
    fg.setAttribute('aBend', new THREE.InstancedBufferAttribute(new Float32Array(fillN * 3), 3));
    const fill = new THREE.InstancedMesh(fg, mat, fillN);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
    for (let i = 0; i < fillN; i++) {
      const h = 1 - Math.sqrt(1 - ((i + 0.5) / fillN) * 0.97);
      e.set(0.1 - h * 0.7 + (r() - 0.5) * 0.7, i * 2.39996 + 1.1, 0);
      const k = (1.15 * (1 - h) + 0.14) / 0.75;
      m.compose(new THREE.Vector3(0, TREE.base + 0.05 + h * 3.95 - TREE.pivot, 0), q.setFromEuler(e), new THREE.Vector3(k, k, k));
      fill.setMatrixAt(i, m);
    }
    fill.castShadow = fill.receiveShadow = true; fill.frustumCulled = false;
    this.group.add(fill); this.fill = fill;
  }

  buildTrunk(scene) {
    const bark = new THREE.MeshStandardMaterial({ color: '#4a3323', roughness: 0.95 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.11, 4.45, 10), bark);
    trunk.position.y = 2.225 - 0.05; trunk.castShadow = true;
    this.group.add(trunk); this.trunk = trunk;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.62, 3.5, 16, 1), new THREE.MeshStandardMaterial({ color: '#0a2014', roughness: 1 }));
    core.position.y = 1.12 + 1.75 - TREE.pivot;
    this.group.add(core); this.core = core;

    const enamel = new THREE.MeshPhysicalMaterial({ color: '#f1efea', roughness: 0.32, clearcoat: 0.6 });
    const pts = [[0, 0], [0.31, 0], [0.33, 0.02], [0.4, 0.48], [0.43, 0.5], [0.43, 0.54], [0.39, 0.54], [0.37, 0.46], [0, 0.44]].map(([x, y]) => new THREE.Vector2(x, y));
    const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), enamel);
    pot.castShadow = pot.receiveShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.432, 0.012, 8, 64), new THREE.MeshStandardMaterial({ color: '#1f3f8f', roughness: 0.4 }));
    band.rotation.x = Math.PI / 2; band.position.y = 0.54;
    this.pot = new THREE.Group(); this.pot.add(pot, band); scene.add(this.pot);
  }

  buildBulbs() {
    const r = rng(42);
    this.bulbSets = [0, 1].map(() => []);
    for (const t of this.tips) {
      const n = t.L > 0.9 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        this.bulbSets[(t.i + k) % 2].push({ t, u: k ? 0.52 + r() * 0.1 : 0.8 + r() * 0.12, o: new THREE.Vector3((r() - 0.5) * 0.12, 0.05, 0) });
      }
    }
    const g = new THREE.SphereGeometry(0.02, 10, 8); g.scale(1, 1.35, 1);
    this.bulbMeshes = this.bulbSets.map((list) => {
      const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ffd08a' }), list.length);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
  }

  /** 枝の上の点(ツリー座標) */
  pointOn(t, u, offset, out) {
    out.copy(offset).applyQuaternion(t.quat).add(t.base).addScaledVector(t.dir, t.L * u);
    return out.addScaledVector(t.bend, u * u);
  }

  topWorld(out) { return out.set(0, TREE.topY - TREE.pivot, 0).applyQuaternion(this.q).add(this.group.position); }

  step() {
    // 枝先が受けた力を幹へ返す: 片側に吊るしすぎると本当に傾く
    let tx = 0, tz = 0;
    const f = Tree._f, w = Tree._w;
    for (const t of this.tips) {
      const p = t.body.translation(), v = t.body.linvel();
      t.pos.set(p.x, p.y, p.z);
      w.copy(t.rest).applyQuaternion(this.q); w.y += TREE.pivot;
      t.restWorld.copy(w);
      f.subVectors(t.pos, w);
      const len = f.length();
      t.strain += (len - t.strain) * 0.25;
      const ry = w.y - TREE.pivot;
      tx += ry * f.z * TIP_K - w.z * f.y * TIP_K;
      tz += w.x * f.y * TIP_K - ry * f.x * TIP_K;
      const k = TIP_K * (1 + len * 1.5);
      t.body.applyImpulse({ x: (-k * f.x - TIP_C * v.x) * STEP, y: (-k * f.y - TIP_C * v.y) * STEP, z: (-k * f.z - TIP_C * v.z) * STEP }, true);
    }
    const I = 26, K = 90, C = 4;
    let ax = tx / I, az = tz / I;
    if (this.shakeAmp > 0.01) {
      this.shakeT += STEP;
      const s = Math.sin(this.shakeT * Math.PI * 2 * 2.3) * this.shakeAmp;
      ax += this.shakeDir.x * s; az += this.shakeDir.y * s;
    }
    this.leanV.x += (ax - K * this.lean.x - C * this.leanV.x) * STEP;
    this.leanV.y += (az - K * this.lean.y - C * this.leanV.y) * STEP;
    this.lean.addScaledVector(this.leanV, STEP);
    this.lean.clampLength(0, 0.3);
    const a = this.lean.length();
    if (a > 1e-6) this.q.setFromAxisAngle(w.set(this.lean.x / a, 0, this.lean.y / a), a); else this.q.identity();
    this.body.setNextKinematicRotation(this.q);
  }

  render(time, twinkle) {
    this.group.quaternion.copy(this.q);
    const qi = Tree._q.copy(this.q).invert(), v = Tree._w;
    for (const t of this.tips) t.bend.subVectors(t.pos, t.restWorld).applyQuaternion(qi);
    for (const { aBend, list } of this.meshes) {
      for (const t of list) { v.copy(t.bend).applyQuaternion(t.qInv).divideScalar(t.scale); aBend.setXYZ(t.slot, v.x, v.y, v.z); }
      aBend.needsUpdate = true;
    }
    const m = Tree._m;
    this.bulbMeshes.forEach((mesh, s) => {
      this.bulbSets[s].forEach((b, i) => { this.pointOn(b.t, b.u, b.o, v); const g = this.bulbGrow ? this.bulbGrow(b.t.h) : 1; m.makeScale(g, g, g).setPosition(v); mesh.setMatrixAt(i, m); });
      mesh.instanceMatrix.needsUpdate = true;
      const k = twinkle * (0.8 + 0.2 * Math.sin(time * 1.1 + s * Math.PI));
      mesh.material.color.setRGB(1.0 * k, 0.56 * k, 0.16 * k);
    });
  }
}
Tree._f = new THREE.Vector3(); Tree._w = new THREE.Vector3(); Tree._q = new THREE.Quaternion(); Tree._m = new THREE.Matrix4();
