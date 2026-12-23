// 小ネタ置き場
import * as THREE from 'three';
import { RAPIER, GROUPS, STEP } from './physics.js';
import { TOP } from './ornaments.js';
import { loadCat } from './cat.js';
import * as sfx from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const rand = (a, b) => a + Math.random() * (b - a);
const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
function part(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}

/** 今日の日付のひとこと */
export function dayLine(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  if (m === 12 && day === 25) return '今日はクリスマス';
  if (m === 12 && day === 24) return '今夜はクリスマスイブ';
  if (m === 12 && day > 25) return `もう${day}日ですが、飾っておきましょう`;
  if (m === 1 && day <= 7) return '年が明けても、飾っておきましょう';
  const days = Math.round((new Date(d.getFullYear(), 11, 24) - new Date(d.getFullYear(), d.getMonth(), day)) / 864e5);
  return `イブまであと${days}日`;
}

// ---------------------------------------------------------------- 猫
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
class Cat {
  constructor(g) {
    this.g = g; this.state = 'away'; this.t = rand(16, 24); this.sit = 0; this.pos = V(9, 0, 0); this.yaw = this.v = this.w = 0;
    loadCat(g.scene, g.lite).then((m) => { this.model = m; }).catch(() => {}); // 読めなければ猫は来ないだけ
    const w = g.world;
    this.body = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(9, 0.46, 0));
    this.collider = w.createCollider(RAPIER.ColliderDesc.capsule(0.3, 0.2).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
      .setCollisionGroups(GROUPS.cat).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), this.body);
    this.collider.setEnabled(false);
    g.ornaments.byCollider.set(this.collider.handle, { cat: true, prevV: V(), sound: 'soft', R: 0.2 });
  }

  /** ちょうどいい高さに下がっている飾りを探す */
  findToy() {
    const { ornaments, view } = this.g;
    const v = view(), right = V().crossVectors(UP, v);
    // 横顔が見えて、プレゼントの箱をよけられる場所を選ぶ
    const side = (o) => Math.abs(o.tip.out.dot(right)), clear = (o) => {
      const p = this.spot(o), d = this.homeFor(p).sub(p), L = d.lengthSq();
      return this.g.props.every((q) => { if (!q.body.isEnabled()) return true; const t = q.body.translation(), a = V(t.x, 0, t.z).sub(p), k = Math.max(0, Math.min(1, a.dot(d) / L)); return a.addScaledVector(d, -k).length() > Math.hypot(q.half.x, q.half.z) + (k < 0.05 ? 0.3 : 0.2); });
    };
    const c = ornaments.list.filter((o) => o.state === 'hung' && o.tip !== TOP && o.group.position.y - o.R < 1.25 && o.tip.out.dot(v) > -0.1 && Math.hypot(o.group.position.x, o.group.position.z) > 0.75);
    const seen = c.filter((o) => Math.abs(this.spot(o).setY(0.5).project(this.g.camera).x) < 0.8), good = seen.filter(clear), list = (good.length ? good : seen.length ? seen : c).sort((a, b) => side(b) - side(a));
    return list[Math.floor(Math.random() * Math.min(3, list.length))];
  }

  spot(o) { const p = V(o.group.position.x, 0, o.group.position.z); return p.addScaledVector(p.clone().normalize(), 0.54); }
  homeFor(p) { const v = this.g.view(), right = V().crossVectors(UP, v); return right.multiplyScalar(p.dot(right) >= 0 ? 7.2 : -7.2).addScaledVector(v, 2.2); }

  come() {
    if (this.state !== 'away' || !this.model) return false;
    const view = this.g.view(), right = V().crossVectors(UP, view);
    this.toy = this.findToy();
    this.goal = this.toy ? this.spot(this.toy) : V().addScaledVector(view, 1.5).addScaledVector(right, rand(-1, 1));
    this.home = this.homeFor(this.goal);
    this.pos.copy(this.home); this.speed = this.v = 1.15; this.w = 0; this.swats = 0; this.state = 'walk'; this.sit = 0;
    this.yaw = Math.atan2(this.goal.x - this.pos.x, this.goal.z - this.pos.z);
    return true;
  }
  leave(speed) { this.state = 'leave'; this.speed = speed; this.swat = 0; }
  scare() { if (this.state === 'away' || (this.state === 'leave' && this.speed > 3)) return; sfx.meow(true); this.hop = 0.35; this.leave(5.4); }
  pet() { if (this.state === 'away') return; sfx.meow(false); this.happy = 2; if (this.state === 'sit') this.t = Math.max(this.t, 2.2); }

  /** 向いている方へしか進めない。曲がりは弧を描き、着く前に減速する */
  walkTo(to) {
    const dx = to.x - this.pos.x, dz = to.z - this.pos.z, d = Math.hypot(dx, dz), run = this.speed > 3;
    const err = this.steer(Math.atan2(dx, dz), run ? 9 : 3.6, run ? 8 : 2.3);
    this.drive(Math.min(this.speed, Math.sqrt(1.7 * Math.max(0, d - 0.02))) * Math.max(0, Math.cos(err)) ** 2, run ? 16 : 1.9);
    return d < 0.05 || (d < 0.18 && this.v < 0.1);
  }
  steer(to, k, max) { const e = wrap(to - this.yaw); this.w += (Math.max(-max, Math.min(max, e * k)) - this.w) * Math.min(1, STEP * 9); this.yaw += this.w * STEP; return e; }
  drive(v, a) { this.v += Math.max(-a * STEP, Math.min(a * STEP, v - this.v)); this.pos.x += Math.sin(this.yaw) * this.v * STEP; this.pos.z += Math.cos(this.yaw) * this.v * STEP; }
  /** 座ったまま向きを変える。少しのずれなら首だけで追う */
  turn(to) { const e = wrap(to - this.yaw); this.facing = Math.abs(e) > (this.facing ? 0.06 : 0.3); this.steer(this.facing ? to : this.yaw, 2.5, 1.3); }

  step() {
    this.happy = Math.max(0, (this.happy || 0) - STEP); this.hop = Math.max(0, (this.hop || 0) - STEP);
    if (this.state === 'away') { if ((this.t -= STEP) < 0 && !document.hidden) this.come(); return; }
    if (this.state === 'walk') {
      this.sit = Math.max(0, this.sit - STEP * 3);
      if (this.walkTo(this.goal)) { this.state = 'sit'; this.t = 1.1; }
    } else if (this.state === 'sit') {
      this.sit = Math.min(1, this.sit + STEP * 1.15); this.drive(0, 2);
      const o = this.toy, ok = o && !o.dead && o.state === 'hung';
      const at = ok ? o.group.position : null;
      if (ok && !this.happy) this.turn(Math.atan2(at.x - this.pos.x, at.z - this.pos.z));
      else this.turn(Math.atan2(this.g.camera.position.x - this.pos.x, this.g.camera.position.z - this.pos.z));
      this.t -= STEP;
      if (this.swat > 0) {
        const before = this.swat; this.swat = Math.max(0, this.swat - STEP / 0.5);
        if (before > 0.5 && this.swat <= 0.5 && ok) this.hit(o);
      } else if (this.t < 0) {
        if (ok && this.swats < 4) { this.swats++; this.swat = 1; this.t = this.swats === 3 ? 1.5 : rand(0.75, 1.1); }
        else if (this.state === 'sit' && !this.meowed) { this.meowed = true; sfx.meow(false); this.t = 2.4; }
        else { this.meowed = false; this.leave(1.15); }
      }
    } else if (this.state === 'leave') {
      this.sit = Math.max(0, this.sit - STEP * (this.speed > 3 ? 8 : 1.6));
      if (this.sit < 0.35 && this.walkTo(this.home)) { this.state = 'away'; this.t = rand(45, 80); }
    }
    const inside = Math.hypot(this.pos.x, this.pos.z) < 3.1 && this.state !== 'away';
    if (inside !== this.collider.isEnabled()) this.collider.setEnabled(inside);
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: 0.46 + this.y(), z: this.pos.z });
    this.body.setNextKinematicRotation({ x: 0, y: Math.sin(this.yaw / 2), z: 0, w: Math.cos(this.yaw / 2) });
  }
  y() { return this.hop ? Math.sin((this.hop / 0.35) * Math.PI) * 0.45 : 0; }

  hit(o) {
    const last = this.swats >= 4, s = this.swats % 2 ? -1 : 1; // 払った手の内側へ飛ぶ
    const d = V(o.group.position.x, 0, o.group.position.z).normalize(), side = V().crossVectors(UP, d).multiplyScalar(s * 1.7).addScaledVector(d, last ? 1 : -0.5);
    o.body.applyImpulse({ x: side.x * o.mass, y: o.mass * 0.9, z: side.z * o.mass }, true);
    sfx.hit(o.sound, 4, o.R);
    if (last) { this.g.ornaments.detach(o); this.g.changed(); }
  }

  render(time, dt) {
    if (!this.model) return;
    this.model.root.visible = this.state !== 'away';
    if (this.state === 'away') return;
    const toy = this.toy && !this.toy.dead && this.toy.state === 'hung' ? this.toy.group.position : null;
    const look = this.happy || !toy || this.state === 'leave' ? (this.state === 'sit' ? this.g.camera.position : null) : toy;
    this.model.update({ dt, time, pos: this.pos, y: this.y(), yaw: this.yaw, v: this.v, turn: this.w, sit: this.sit, swat: this.swat || 0, arm: this.swats % 2, toy, look, happy: this.happy, night: this.g.isNight() });
  }
}

// ---------------------------------------------------------------- サンタ
class Santa {
  constructor(g) { this.g = g; this.state = 'away'; this.t = rand(7, 11); this.pos = V(0, -50, 0); this.vel = V(); this.build(); }
  build() {
    const e = (c, k = 0.35) => std(c, { emissive: c, emissiveIntensity: k });
    const root = this.root = new THREE.Group(); root.visible = false; this.g.scene.add(root);
    const red = e('#d32f2a', 0.6), white = e('#fff6ea', 0.5), brown = e('#8a5a35', 0.5), gold = e('#e3b64f', 0.6), skin = e('#f0b998', 0.45), navy = e('#27477f', 0.6);
    const sled = this.sled = new THREE.Group(); root.add(sled);
    const s = new THREE.Shape(); s.moveTo(-0.75, 0.75); s.quadraticCurveTo(-0.8, 0, -0.35, 0); s.lineTo(0.45, 0); s.quadraticCurveTo(0.85, 0.05, 0.8, 0.45); s.quadraticCurveTo(0.6, 0.3, 0.3, 0.32); s.lineTo(-0.3, 0.32); s.closePath();
    part(sled, new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }).translate(0, 0, -0.3), navy);
    for (const z of [-0.26, 0.26]) { const r = part(sled, new THREE.CapsuleGeometry(0.025, 1.4, 4, 8).rotateZ(Math.PI / 2), gold, 0.05, -0.16, z); r.castShadow = false; }
    part(sled, new THREE.SphereGeometry(0.28, 20, 16), red, 0.12, 0.55, 0); part(sled, new THREE.TorusGeometry(0.26, 0.04, 8, 24).rotateX(Math.PI / 2), white, 0.12, 0.47, 0);
    const head = this.head = new THREE.Group(); head.position.set(0.14, 0.92, 0); sled.add(head);
    part(head, new THREE.SphereGeometry(0.15, 18, 14), skin); part(head, new THREE.SphereGeometry(0.15, 18, 14), white, 0.05, -0.09, 0).scale.set(1, 1, 1.05);
    part(head, new THREE.TorusGeometry(0.145, 0.035, 8, 20).rotateX(Math.PI / 2), white, 0, 0.07, 0);
    const hat = part(head, new THREE.ConeGeometry(0.14, 0.32, 16), red, -0.05, 0.24, 0); hat.rotation.z = 0.35; part(head, new THREE.SphereGeometry(0.05, 10, 8), white, -0.12, 0.4, 0);
    part(sled, new THREE.SphereGeometry(0.33, 18, 14), brown, -0.42, 0.55, 0).scale.set(0.9, 1.1, 0.85);
    this.deer = [1.75, 2.75].map((x, i) => {
      const d = new THREE.Group(); d.position.x = x; root.add(d);
      part(d, new THREE.CapsuleGeometry(0.15, 0.42, 6, 14).rotateZ(Math.PI / 2), brown, 0, 0.25, 0);
      const n = part(d, new THREE.CapsuleGeometry(0.07, 0.24, 4, 10), brown, 0.32, 0.48, 0); n.rotation.z = -0.5;
      part(d, new THREE.CapsuleGeometry(0.075, 0.12, 6, 12).rotateZ(Math.PI / 2), brown, 0.47, 0.64, 0);
      part(d, new THREE.SphereGeometry(i ? 0.055 : 0.03, 12, 10), i ? new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.35, 0.2) }) : std('#2a1a14'), 0.61, 0.64, 0);
      for (const z of [-0.07, 0.07]) { const a = part(d, new THREE.CapsuleGeometry(0.014, 0.24, 3, 6), gold, 0.38, 0.83, z); a.rotation.x = z * 5; const b = part(d, new THREE.CapsuleGeometry(0.012, 0.1, 3, 6), gold, 0.44, 0.86, z * 1.3); b.rotation.z = -0.9; }
      d.legs = [[-0.2, -0.08], [-0.2, 0.08], [0.2, -0.08], [0.2, 0.08]].map(([lx, lz]) => { const l = new THREE.Group(); l.position.set(lx, 0.18, lz); d.add(l); part(l, new THREE.CapsuleGeometry(0.03, 0.26, 4, 8), brown, 0, -0.16, 0); return l; });
      return d;
    });
    const rein = part(root, new THREE.CapsuleGeometry(0.01, 2.0, 3, 6).rotateZ(Math.PI / 2), gold, 1.8, 0.42, 0); rein.castShadow = false;
    root.scale.setScalar(0.72);
  }
  come() {
    if (this.state !== 'away') return;
    const view = this.g.view(), right = V().crossVectors(UP, view), s = this.dir = Math.random() < 0.5 ? 1 : -1;
    this.pos.copy(right).multiplyScalar(-s * 10).addScaledVector(view, -3.6); this.pos.y = 4.85;
    this.vel.copy(right).multiplyScalar(s * 2.1);
    this.root.rotation.y = Math.atan2(-this.vel.z, this.vel.x);
    this.state = 'fly'; this.t = 20 / 2.1; this.life = 0; this.gifts = 3; this.wob = 0; this.root.visible = true;
  }
  hit() {
    if (this.state !== 'fly') return; this.wob = 1.6; sfx.hohoho(); this.g.shower(this.pos, this.gifts); this.gifts = 0;
  }
  step() {
    if (this.state === 'away') { if (this.g.isNight()) this.t -= STEP; if (this.t < 0) this.come(); return; }
    this.life += STEP; this.t -= STEP; this.wob = Math.max(0, this.wob - STEP);
    this.pos.addScaledVector(this.vel, STEP);
    if (Math.floor(this.life / 0.42) !== Math.floor((this.life - STEP) / 0.42)) sfx.jingle();
    for (const b of this.g.balls) { const p = b.body.translation(); if (Math.hypot(p.x - this.pos.x, p.y - this.pos.y - 0.4, p.z - this.pos.z) < 1.0) { this.g.burst(b); this.hit(); break; } }
    if (this.t < 0) { this.state = 'away'; this.t = rand(35, 60); this.root.visible = false; }
  }
  render() {
    if (this.state === 'away') return;
    const t = this.life; this.root.position.copy(this.pos); this.root.position.y += Math.sin(t * 1.7) * 0.18;
    this.root.rotation.z = Math.cos(t * 1.7) * 0.07; this.sled.rotation.z = Math.sin(this.wob * 16) * 0.22 * Math.min(1, this.wob); this.head.rotation.x = Math.sin(this.wob * 20) * 0.4 * Math.min(1, this.wob);
    this.deer.forEach((d, i) => { d.position.y = Math.sin(t * 5 + i) * 0.06; d.legs.forEach((l, k) => { l.rotation.z = Math.sin(t * 9 + i + (k > 1 ? Math.PI : 0)) * 0.6; }); });
  }
}

// ---------------------------------------------------------------- まとめ
export class Gags {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.cat = new Cat(this); this.santa = new Santa(this);
    const mochi = new THREE.MeshPhysicalMaterial({ color: '#fbf8f1', roughness: 0.55, clearcoat: 0.25 }), wood = std('#d8ac74', { roughness: 0.7 });
    this.mochi = new THREE.Group(); this.mochi.visible = false; this.scene.add(this.mochi);
    part(this.mochi, new THREE.CylinderGeometry(0.62, 0.72, 0.2, 4).rotateY(Math.PI / 4), wood, 0, 0.1, 0); part(this.mochi, new THREE.BoxGeometry(1.36, 0.05, 1.36), wood, 0, 0.215, 0);
    part(this.mochi, new THREE.SphereGeometry(0.62, 40, 24), mochi, 0, 0.42, 0).scale.y = 0.36; part(this.mochi, new THREE.SphereGeometry(0.44, 40, 24), mochi, 0, 0.74, 0).scale.y = 0.4;
    this.opened = 0; this.title = ''; this.newYear = false;
  }

  step() { this.cat.step(); this.santa.step(); }

  render(time, dt) {
    this.cat.render(time, dt); this.santa.render();
    const top = this.ornaments.topper, ny = !!top && top.spec.shape === 'mikan' && top.state === 'hung';
    if (ny !== this.newYear) {
      this.newYear = ny; this.mochi.visible = ny; this.tree.pot.visible = !ny;
      if (ny && this.ready()) { sfx.koto(); this.toast('気の早い鏡餅になりました'); }
    }
    const bare = !this.ornaments.list.some((o) => o.state !== 'loose'), title = ny ? '正月ツリー' : bare ? 'ただの木' : 'つるツリー';
    if (title !== this.title) { this.title = title; this.setTitle(title); }
  }

  /** プレゼントは3回たたくと開く */
  tapPresent(o) {
    o.taps = (o.taps || 0) + 1;
    if (o.taps < 3) return false;
    const p = o.group.position.clone(); o.taps = 0;
    o.body.setEnabled(false); o.group.visible = false; this.opened++;
    this.confetti(p); sfx.pop();
    const hasMikan = this.ornaments.list.some((x) => x.spec.shape === 'mikan');
    if (!hasMikan) { this.spawn({ shape: 'mikan', r: 0.17, own: 1 }, p, V(0, 4.6, 0)); this.toast('みかんが出てきました'); }
    else if (this.cat.come()) this.toast('においにつられて猫が来ます');
    else for (let i = 0; i < 3; i++) this.spawn({ shape: 'plain', r: rand(0.1, 0.14), style: Math.floor(Math.random() * 7) }, p, V(rand(-1, 1), 4.4, rand(-1, 1)));
    this.changed();
    return true;
  }
  spawn(spec, p, v) {
    const o = this.ornaments.create(spec, V(p.x, Math.max(0.4, p.y + 0.2), p.z));
    o.body.setLinvel(v, true); o.body.setAngvel({ x: rand(-4, 4), y: rand(-4, 4), z: rand(-4, 4) }, true); return o;
  }
  /** サンタの落とし物。吊るした画像があれば、その画像のはこ */
  shower(from, n) {
    if (!n) return;
    const imgs = [...new Set(this.ornaments.list.map((o) => o.spec.img).filter(Boolean))], p = from.clone(), r = Math.hypot(p.x, p.z);
    if (r > 2.9) { p.x *= 2.9 / r; p.z *= 2.9 / r; }
    for (let i = 0; i < n; i++) {
      const spec = imgs.length ? { shape: 'box', size: 's', img: imgs[Math.floor(Math.random() * imgs.length)] } : { shape: 'plain', r: 0.13, style: [1, 4, 5][i % 3] };
      this.spawn(spec, V(p.x + rand(-0.4, 0.4), p.y - 0.4 - i * 0.35, p.z + rand(-0.3, 0.3)), V(rand(-0.6, 0.6), 0.5, rand(0, 0.8)));
    }
    this.toast('サンタが落とし物をしました'); this.changed();
  }
  restorePresents() { for (const o of this.props) if (!o.body.isEnabled()) { o.body.setEnabled(true); o.group.visible = true; o.taps = 0; } }

  near(ray, p, R) { return V().copy(p).sub(ray.origin).dot(ray.direction) > 0 && ray.distanceToPoint(p) < R; }
  /** 雪玉の的。サンタなら動きを先読みする */
  aim(ray) {
    if (this.santa.state !== 'fly' || !this.near(ray, V(0, 0.4, 0).add(this.santa.pos), 1.3)) return null;
    const T = this.camera.position.distanceTo(this.santa.pos) / 15;
    return V(0, 0.4, 0).add(this.santa.pos).addScaledVector(this.santa.vel, T);
  }
  tap(ray) {
    if (this.cat.state !== 'away' && this.near(ray, V(0, 0.5, 0).add(this.cat.pos), 0.55)) { this.cat.pet(); return true; }
    if (this.santa.state === 'fly' && this.near(ray, V(0, 0.4, 0).add(this.santa.pos), 0.9)) { this.santa.hit(); return true; }
    return false;
  }
}
