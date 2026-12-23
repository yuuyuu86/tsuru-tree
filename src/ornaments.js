import * as THREE from 'three';
import { RAPIER, GROUPS, STEP } from './physics.js';
import { TREE } from './tree.js';
import { buildOrnament, buildPlain, buildMikan, plainMaterial, brass, starGeometry } from './shapes.js';
import { acrylic, flatten, hasAlpha } from './images.js';
import { STYLES, base, decorCanvas } from './decor.js';

export const TOP = 'top';
const MAX_THREAD = 420;
const V = () => new THREE.Vector3();
const a = V(), b = V(), c = V(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

/** 人が選んで置いた飾り。自動配置でどかさない */
const chosen = (o) => !!(o.spec.img || o.spec.own);

export class Ornaments {
  constructor(scene, world, tree, onChange) {
    Object.assign(this, { scene, world, tree, onChange });
    this.list = []; this.images = new Map(); this.decors = new Map(); this.byCollider = new Map(); this.nextId = 1; this.night = 0;
    this.topper = null; this.view = new THREE.Vector3(0, 0, 1);
    this.starMat = brass.clone(); this.starMat.emissive.set('#ffb545');
    this.star = new THREE.Mesh(starGeometry(0.3, 0.06), this.starMat);
    this.star.castShadow = true; this.star.position.y = TREE.topY - TREE.pivot + 0.18;
    tree.group.add(this.star);

    this.plainMats = [
      ...STYLES.map((s, i) => { if (!s.pattern) return plainMaterial({ color: s.color, metalness: s.metalness }); const t = new THREE.CanvasTexture(base(i)); t.colorSpace = THREE.SRGBColorSpace; return plainMaterial(null, t); }),
    ];
    this.thread = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 5), new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.8 }), MAX_THREAD);
    this.thread.frustumCulled = false; this.thread.count = 0;
    scene.add(this.thread);
  }

  // ---- 画像 ----
  /** 色や柄から作る、画像の代わりの絵 */
  decor(style, shape) {
    const key = `${style}/${shape === 'photo' || shape === 'cutout' ? shape : ''}`;
    if (!this.decors.has(key)) this.decors.set(key, this.record(key, decorCanvas(style, shape), 4));
    return this.decors.get(key);
  }
  addImage(id, canvas, maxAniso) { const rec = this.record(id, canvas, maxAniso); this.images.set(id, rec); return rec; }
  record(id, canvas, maxAniso) {
    const mk = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
    const alpha = hasAlpha(canvas);
    const rec = { id, alpha, aspect: canvas.width / canvas.height, map: mk(alpha ? flatten(canvas, '#f3efe6') : canvas), canvas };
    Object.defineProperty(rec, 'cut', { get() { if (!rec._cut) { const k = acrylic(canvas); rec._cut = mk(k); rec._ca = k.width / k.height; } return rec._cut; } });
    Object.defineProperty(rec, 'cutAspect', { get() { return void rec.cut, rec._ca; } });
    return rec;
  }

  // ---- 生成・削除 ----
  create(spec, position) {
    const built = spec.img ? buildOrnament(spec, this.images.get(spec.img)) : spec.shape === 'mikan' ? buildMikan(spec.r) : spec.shape !== 'plain' ? buildOrnament(spec, this.decor(spec.style, spec.shape)) : buildPlain(spec.r, this.plainMats[spec.style % this.plainMats.length]);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(position.x, position.y, position.z)
        .setLinearDamping(0.25).setAngularDamping(0.7).setCcdEnabled(true));
    const collider = this.world.createCollider(
      built.desc.setMass(built.mass).setFriction(0.5).setRestitution(built.sound === 'glass' ? 0.42 : 0.18)
        .setCollisionGroups(GROUPS.loose).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    const o = {
      id: this.nextId++, spec, ...built, body, collider, state: 'loose', tip: null, joint: null, pop: 0,
      rope: 0.1 + built.R * 0.25, prevV: V(),
    };
    o.group.userData.o = o;
    this.scene.add(o.group);
    this.byCollider.set(collider.handle, o);
    this.list.push(o);
    this.applyNight(o);
    return o;
  }

  remove(o, silent) {
    this.detach(o);
    this.byCollider.delete(o.collider.handle);
    this.world.removeRigidBody(o.body);
    this.scene.remove(o.group);
    o.group.traverse((n) => n.geometry?.dispose());
    o.mats.forEach((m) => m.dispose());
    this.list.splice(this.list.indexOf(o), 1);
    o.dead = true;
    if (!silent) this.onChange();
  }

  /** 形・大きさ・画像を変えて、同じ場所に吊るしなおす */
  rebuild(o, patch) {
    const tip = o.tip, state = o.state, p = o.body.translation();
    const spec = patch.whole ?? { ...o.spec, ...patch };
    if (spec.img) { delete spec.r; delete spec.style; delete spec.own; if (!patch.shape && spec.shape === 'mikan') spec.shape = 'ball'; }
    this.remove(o, true);
    const n = this.create(spec, V().set(p.x, p.y + 0.05, p.z));
    if (tip !== null && state !== 'loose') this.attach(n, tip, true);
    this.onChange();
    return n;
  }

  // ---- 吊るす・外す ----
  isFree(tip) { return tip === TOP ? !this.topper : !tip.ornament; }
  tipPos(tip, out) { return tip === TOP ? this.tree.topWorld(out) : out.copy(tip.pos); }

  attach(o, tip, place) {
    this.detach(o);
    o.state = 'hung'; o.tip = tip;
    if (tip === TOP) {
      this.topper = o; this.star.visible = false;
      const y = TREE.topY - TREE.pivot + o.capY * 0.86;
      o.body.setTranslation(a.set(0, y, 0).applyQuaternion(this.tree.q).add(this.tree.group.position), true);
      o.body.setRotation(this.tree.q, true); o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      const id = { x: 0, y: 0, z: 0, w: 1 };
      o.joint = this.world.createImpulseJoint(RAPIER.JointData.fixed({ x: 0, y, z: 0 }, id, { x: 0, y: 0, z: 0 }, id), this.tree.body, o.body, true);
      o.joint.setContactsEnabled(false);
    } else {
      tip.ornament = o;
      if (place) {
        const yaw = Math.atan2(tip.out.x, tip.out.z) + 0.5;
        o.body.setRotation(q1.setFromAxisAngle(UP, yaw), true);
        o.body.setTranslation({ x: tip.pos.x + tip.out.x * 0.05, y: tip.pos.y - o.capY - o.rope * 0.9, z: tip.pos.z + tip.out.z * 0.05 }, true);
        o.body.setLinvel({ x: 0, y: -0.4, z: 0 }, true);
      }
      o.joint = this.world.createImpulseJoint(RAPIER.JointData.rope(o.rope, { x: 0, y: 0, z: 0 }, { x: 0, y: o.capY, z: 0 }), tip.body, o.body, true);
      o.joint.setContactsEnabled(false);
      tip.strain = 0;
    }
    o.grace = 0.6;
    o.collider.setCollisionGroups(GROUPS.hung);
  }

  detach(o) {
    if (o.joint) { this.world.removeImpulseJoint(o.joint, true); o.joint = null; }
    if (o.tip === TOP) { this.topper = null; this.star.visible = true; } else if (o.tip) o.tip.ornament = null;
    o.tip = null; o.state = 'loose';
    if (o.fly) this.endFly(o);
    o.collider.setCollisionGroups(GROUPS.loose);
  }

  hold(o, hand) {
    this.detach(o);
    o.state = 'held';
    o.collider.setCollisionGroups(GROUPS.hung);
    o.body.wakeUp();
    o.joint = this.world.createImpulseJoint(RAPIER.JointData.rope(0.07, { x: 0, y: 0, z: 0 }, { x: 0, y: o.capY, z: 0 }), hand, o.body, true);
  }

  /** 弧を描いて枝先まで飛んでいく */
  flyTo(o, tip, delay = 0) {
    this.detach(o);
    o.state = 'flying'; o.tip = tip;
    if (tip === TOP) this.topper = o; else tip.ornament = o;
    const p = o.body.translation(), r = o.body.rotation();
    o.fly = { t: -delay, from: V().set(p.x, p.y, p.z), q0: new THREE.Quaternion(r.x, r.y, r.z, r.w) };
    o.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
    o.collider.setEnabled(false);
  }
  endFly(o) {
    o.fly = null;
    o.collider.setEnabled(true);
    o.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
  }

  /** 既存の飾りから離れていて、カメラから見える枝先を選ぶ */
  bestTip(camDir, R) {
    let best = null, score = -Infinity;
    const used = this.list.filter((o) => o.tip && o.tip !== TOP).map((o) => ({ p: o.tip.rest, img: chosen(o), R: o.R }));
    for (const t of this.tree.tips) {
      if (t.ornament || t.L < 0.42 || t.rest.y < 0.95) continue;
      let near = 1.6, clash = 0;
      for (const u of used) {
        const d = u.p.distanceTo(t.rest);
        if (u.img) near = Math.min(near, d);
        if (d < R + u.R + 0.06) clash += u.img ? 1.2 : 0.7;
      }
      const facing = t.out.dot(camDir);
      const s = near * 0.9 - clash + Math.min(0.55, facing) * 1.7 - Math.abs(t.h - 0.36) * 0.5 + (t.L / (1.62 * (1 - t.h) ** 0.92 + 0.16)) * 1.2 + Math.random() * 0.12;
      if (s > score) { score = s; best = t; }
    }
    return best;
  }

  /** 画像の前にかぶる無地の飾りを、反対側の枝へどかす */
  clearAround(tip, R, camDir) {
    if (tip === TOP) return;
    const back = camDir.clone().negate();
    for (const o of this.list) {
      if (chosen(o) || o.state !== 'hung' || o.tip === TOP || o.tip === tip) continue;
      if (o.tip.rest.distanceTo(tip.rest) < R + o.R + 0.26) { const t = this.bestTip(back, o.R); if (t) this.flyTo(o, t, 0.1); }
    }
  }

  /** 空きがないときは無地の飾りから譲る */
  makeRoom() {
    const p = this.list.find((o) => !chosen(o) && o.state === 'hung' && o.tip !== TOP && o.tip.L > 0.42);
    if (p) this.remove(p, true);
    return !!p;
  }

  loose() { return this.list.filter((o) => o.state === 'loose'); }

  // ---- 物理ステップ ----
  step(gentle) {
    for (const o of this.list) {
      if (o.fly) { this.stepFly(o); continue; }
      const v = o.body.linvel(); o.prevV.set(v.x, v.y, v.z);
      if (o.state !== 'hung' || o.tip === TOP) continue;
      o.grace -= STEP;
      // 正面が外を向くように、糸のよじれが戻る力
      const r = o.body.rotation(), w = o.body.angvel();
      a.set(0, 0, 1).applyQuaternion(q1.set(r.x, r.y, r.z, r.w)); a.y = 0;
      if (a.lengthSq() > 0.01) {
        a.normalize();
        // 手前の枝では見ている人のほうへ、奥の枝では外側へ向く
        b.copy(o.tip.out); if (b.dot(this.view) > -0.25) b.multiplyScalar(0.3).add(this.view).normalize();
        let s = a.z * b.x - a.x * b.z;
        if (a.dot(b) < 0) s = -s;
        const I = 0.4 * o.mass * o.R * o.R;
        o.body.applyTorqueImpulse({ x: 0, y: I * (14 * s - 1.6 * w.y) * STEP, z: 0 }, true);
      }
      // 枝が強く引かれすぎると外れる
      if (o.grace < 0 && !gentle && o.tip.strain > 0.34 + o.mass * 0.28 && Math.random() < 0.025) { this.detach(o); this.onDrop?.(o); }
    }
  }

  stepFly(o) {
    const f = o.fly; f.t += STEP;
    const t = Math.min(1, Math.max(0, f.t / 0.95)), e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const tip = o.tip, top = tip === TOP;
    this.tipPos(tip, b);
    if (top) b.y += o.capY * 0.86; else { b.y -= o.capY + o.rope * 0.9; b.addScaledVector(tip.out, 0.03); }
    a.lerpVectors(f.from, b, e);
    const out = top ? c.set(0, 0, 1) : tip.out;
    a.addScaledVector(out, Math.sin(e * Math.PI) * 0.9); a.y += Math.sin(e * Math.PI) * 0.5;
    const yaw = top ? 0 : Math.atan2(out.x, out.z) + 0.4;
    q1.setFromAxisAngle(UP, yaw); q1.slerpQuaternions(f.q0, q1, e);
    o.body.setTranslation(a, true); o.body.setRotation(q1, true);
    if (t >= 1) {
      if (top) this.topper = null; else tip.ornament = null;
      o.tip = null; this.endFly(o);
      this.attach(o, tip);
      if (!top) o.body.setLinvel({ x: tip.out.x * 0.3, y: -0.8, z: tip.out.z * 0.3 }, true);
      this.onHang?.(o); this.onChange();
    }
  }

  setNight(n) { this.night = n; this.starMat.emissiveIntensity = n * 0.55; this.list.forEach((o) => this.applyNight(o)); }
  applyNight(o) { for (const m of o.mats) if (m.emissiveMap) m.emissiveIntensity = 0.02 + this.night * (m.alphaTest ? 0.08 : 0.2); }

  // ---- 描画 ----
  render(dt, hand) {
    let n = 0;
    const seg = (p, q, w) => {
      if (n >= MAX_THREAD) return;
      c.subVectors(q, p); const L = c.length(); if (L < 1e-4) return;
      q1.setFromUnitVectors(UP, c.divideScalar(L));
      m4.compose(Ornaments._p.addVectors(p, q).multiplyScalar(0.5), q1, Ornaments._s.set(w, L, w));
      this.thread.setMatrixAt(n++, m4);
    };
    const mid = Ornaments._mid;
    for (const o of this.list) {
      const p = o.body.translation(), r = o.body.rotation();
      o.group.position.set(p.x, p.y, p.z); o.group.quaternion.set(r.x, r.y, r.z, r.w);
      if (o.pop < 1) { o.pop = Math.min(1, o.pop + dt / 0.28); o.group.scale.setScalar(0.3 + 0.7 * (1 - (1 - o.pop) ** 3)); }
      const grow = o.grow ?? 1; // はじめの演出で、まだ出ていない飾りは糸も描かない
      if (!o.joint || o.tip === TOP || !grow) continue;
      if (o.state === 'held') a.copy(hand); else a.copy(o.tip.pos);
      b.set(0, o.capY, 0).applyQuaternion(o.group.quaternion).add(o.group.position);
      const L = o.state === 'held' ? 0.07 : o.rope, slack = Math.max(0, L - a.distanceTo(b));
      mid.addVectors(a, b).multiplyScalar(0.5); mid.y -= slack * 0.5;
      seg(a, mid, grow); seg(mid, b, grow);
    }
    this.thread.count = n; this.thread.instanceMatrix.needsUpdate = true;
  }

  serialize() {
    return this.list.map((o) => ({ spec: o.spec, tip: o.tip === TOP ? TOP : o.tip ? o.tip.i : null }));
  }
}
Ornaments._p = V(); Ornaments._s = V(); Ornaments._mid = V();
