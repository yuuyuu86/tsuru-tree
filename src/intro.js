// ツリーが組み上がるはじめの演出。物理は最初から完成した姿で動いていて、ここでは見た目だけを変える
import * as THREE from 'three';
import { TOP } from './ornaments.js';
import { TREE } from './tree.js';

export const LENGTH = 3.9, TURN = 0.75; // 秒、回り込む角度
const sat = (x) => Math.min(1, Math.max(0, x)), at = (t, from, dur) => sat((t - from) / dur);
const out = (x) => 1 - (1 - x) ** 3, inOut = (x) => x * x * (3 - 2 * x);
const back = (x, s = 1.5) => 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2;
/** 高さ1から落ちて、2回小さく弾む */
const drop = (x) => (x < 0.55 ? 1 - (x / 0.55) ** 2 : x < 0.83 ? 0.09 * (1 - ((x - 0.69) / 0.14) ** 2) : x < 1 ? 0.018 * (1 - ((x - 0.915) / 0.085) ** 2) : 0);
const branchAt = (h) => 0.6 + h * 1.15;

export class Intro {
  constructor({ tree, ornaments, props, stands, onStar, turn }) {
    Object.assign(this, { tree, ornaments, props, stands, onStar, turn });
    this.t = LENGTH; this.rate = 1; this.lit = 1;
    const E = new THREE.Euler(0, 0, 0, 'YXZ'), m = new THREE.Matrix4(), s = new THREE.Vector3();
    // 立てる前の枝は、幹にそって上へたたんである
    const limb = (mesh, i, base, quat, scale, h) => { E.setFromQuaternion(quat, 'YXZ'); return { mesh, i, base, quat, scale, h, fold: new THREE.Quaternion().setFromEuler(E.set(-1.42, E.y, 0)) }; };
    this.limbs = tree.meshes.flatMap(({ mesh, list }) => list.map((t) => limb(mesh, t.slot, t.base, t.quat, t.scale, t.h)));
    for (let i = 0; i < tree.fill.count; i++) {
      const p = new THREE.Vector3(), q = new THREE.Quaternion(); tree.fill.getMatrixAt(i, m); m.decompose(p, q, s);
      this.limbs.push(limb(tree.fill, i, p, q, s.x, sat((p.y + TREE.pivot - TREE.base) / 3.95)));
    }
    this.starY = ornaments.star.position.y;
    this.meshes = [...tree.meshes.map((x) => x.mesh), tree.fill];
  }
  get playing() { return this.t < LENGTH; }
  start() {
    this.t = 0; this.rate = 1; this.starred = false; this.turned = 0; this.turn(-TURN);
    this.cast = this.ornaments.list.map((o) => ({ o, from: o.tip === TOP ? 0 : o.tip ? branchAt(o.tip.h) + 0.7 + Math.random() * 0.15 : 2.3 + Math.random() * 0.4 }));
    this.pose(0);
  }
  /** 待たずに触った人には、残りを早送りする */
  hurry() { if (this.playing) this.rate = 7; }
  finish() { if (this.playing) { this.t = LENGTH; this.turn(TURN - this.turned); this.pose(LENGTH); } }
  step(dt) {
    if (!this.playing) return;
    this.t = Math.min(LENGTH, this.t + Math.min(dt, 0.07) * this.rate);
    const a = TURN * inOut(this.t / LENGTH); this.turn(a - this.turned); this.turned = a;
    if (!this.starred && this.t > 3.02) { this.starred = true; this.onStar(); }
    this.pose(this.t);
  }
  pose(t) {
    const { tree } = this, m = Intro._m, q = Intro._q, p = Intro._p, s = Intro._s;
    // 鉢が落ちてきて、少しつぶれて戻る
    const k = at(t, 0, 0.65), sq = Math.sin(at(t, 0.34, 0.26) * Math.PI) * 0.12;
    for (const g of this.stands) { g.position.y = drop(k) * 3.4; g.scale.set(1 + sq, 1 - sq, 1 + sq); }
    const up = out(at(t, 0.4, 1.0)); tree.trunk.visible = up > 0; tree.trunk.scale.y = Math.max(0.001, up); tree.trunk.position.y = -0.05 + 2.225 * up;
    const c = inOut(at(t, 0.8, 1.1)); tree.core.visible = c > 0; tree.core.scale.set(c, Math.max(0.001, c), c); tree.core.position.y = 1.12 - TREE.pivot + 1.75 * c;
    for (const l of this.limbs) {
      const x = at(t, branchAt(l.h), 0.75);
      q.slerpQuaternions(l.fold, l.quat, x < 1 ? back(x, 1.9) : 1);
      l.mesh.setMatrixAt(l.i, m.compose(l.base, q, s.setScalar(l.scale * out(sat(x * 1.8)))));
    }
    for (const mesh of this.meshes) mesh.instanceMatrix.needsUpdate = true;
    // 電飾は枝が開いてから付き、星が載った瞬間にぱっと灯る
    tree.bulbGrow = t < LENGTH ? (h) => back(at(t, branchAt(h) + 0.55, 0.35)) : null;
    this.lit = t < 3.02 ? 0.12 : 1 + 1.1 * (1 - at(t, 3.02, 0.85)) ** 2 * at(t, 3.02, 0.06);
    // てっぺんの星(または代わりに載せた飾り)は、最後に回りながら降りてくる
    const y = at(t, 2.45, 0.57), fall = (1 - y * y) * 2.2, spin = (1 - out(y)) * 7, puff = 1 + 0.22 * Math.sin(at(t, 3.02, 0.35) * Math.PI), star = this.ornaments.star;
    star.visible = y > 0 && !this.ornaments.topper; star.position.y = this.starY + fall; star.rotation.y = spin; star.scale.setScalar(puff);
    for (const { o, from } of this.cast) {
      if (o.dead) continue;
      if (o.tip === TOP) { const g = o.group; g.visible = y > 0; g.position.y += fall; g.rotateY(spin); g.scale.setScalar(puff); continue; }
      const x = at(t, from, 0.42), v = o.grow = x > 0 ? Math.max(0.01, back(x, 2)) : 0; o.group.visible = v > 0; o.group.scale.setScalar(v || 0.01);
      p.set(0, o.capY * (1 - v), 0).applyQuaternion(o.group.quaternion); o.group.position.add(p); // 糸の先から膨らむ
    }
    this.props.forEach((o, i) => { const x = at(t, 1.5 + i * 0.16, 0.6); o.group.visible = x > 0 && o.body.isEnabled(); o.group.position.y += drop(x) * 2.6; });
    if (t >= LENGTH) { for (const { o } of this.cast) { o.grow = undefined; o.group.visible = true; o.group.scale.setScalar(1); } this.cast = []; }
  }
}
Intro._m = new THREE.Matrix4(); Intro._q = new THREE.Quaternion(); Intro._p = new THREE.Vector3(); Intro._s = new THREE.Vector3();
