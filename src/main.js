import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createElement, Languages, ImagePlus, Hand, Snowflake, Lightbulb, LightbulbOff, Volume2, VolumeX, Share2, Link, Send, Download, TreePine, Trash2, X, RotateCcw } from 'lucide';
import { RAPIER, STEP, GROUPS, createWorld } from './physics.js';
import { Tree, TREE } from './tree.js';
import { Ornaments, TOP } from './ornaments.js';
import { decode, pattern, toBlob, hasAlpha } from './images.js';
import { STYLES, BALL_R, base, plainSpec, sizeOf } from './decor.js';
import { encode, parse, isShared, X_LIMIT } from './share.js';
import * as store from './store.js';
import * as sfx from './audio.js';
import { Gags, dayLine } from './gags.js';
import { Intro } from './intro.js';
import { t, text, lang, setLang, LANGS } from './i18n.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches;
const lite = touch || (navigator.hardwareConcurrency || 8) <= 4;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- 描画の土台
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
$('stage').append(renderer.domElement);
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
const target = V(0, 2.55, 0);

// 赤い書き割り: 床から壁へ継ぎ目なくつながる
const wallMat = new THREE.MeshStandardMaterial({ color: '#b3231f', roughness: 0.92, side: THREE.DoubleSide });
{
  const pts = [];
  for (let i = 0; i <= 20; i++) pts.push(new THREE.Vector2((i / 20) * 11 + 0.001, 0));
  for (let i = 1; i <= 16; i++) { const t = (i / 16) * Math.PI / 2; pts.push(new THREE.Vector2(11 + Math.sin(t) * 5, 5 - Math.cos(t) * 5)); }
  pts.push(new THREE.Vector2(16, 22));
  const room = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), wallMat);
  room.receiveShadow = true; scene.add(room);
}
{ // ツリースカート
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'); x.translate(512, 512);
  x.fillStyle = '#ddd5c6'; x.beginPath();
  for (let i = 0; i <= 360; i++) { const a = (i / 180) * Math.PI, r = 478 + 24 * Math.abs(Math.sin(a * 12)); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.fill();
  x.strokeStyle = '#27477f'; x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 428, 0, 7); x.stroke();
  x.beginPath(); for (let i = 0; i <= 96; i++) { const a = (i / 48) * Math.PI, r = 380 + (i % 2 ? 20 : -20); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke();
  x.beginPath(); x.arc(0, 0, 334, 0, 7); x.stroke();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const skirt = new THREE.Mesh(new THREE.CircleGeometry(1.75, 96), new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.95 }));
  skirt.rotation.x = -Math.PI / 2; skirt.position.y = 0.008; skirt.receiveShadow = true; scene.add(skirt);
}

const key = new THREE.DirectionalLight('#fff0dc', 3);
key.position.set(-4.5, 8.5, 6.5); key.target.position.set(0, 2, 0);
key.castShadow = true; key.shadow.mapSize.setScalar(lite ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
const rim = new THREE.DirectionalLight('#ffb9a0', 1); rim.position.set(5, 5, -5);
const glows = [[0.6, 2.5, 2.6], [2.1, 2.9, -1.4], [-2.2, 3.3, 0.7]].map(([x, y, z]) => { const l = new THREE.PointLight('#ffb35c', 0, 9, 1.6); l.position.set(x, y, z); return l; });
scene.add(key, key.target, rim, ...glows);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 1);
composer.addPass(bloom); composer.addPass(new OutputPass());

let night = 0, nightTo = 0, applied = -1;
function applyLight() {
  if (Math.abs(applied - night) < 1e-4) return;
  applied = night;
  const m = (d, n) => d + (n - d) * night;
  key.intensity = m(2.5, 0.16); rim.intensity = m(1.0, 0.12);
  scene.environmentIntensity = m(0.36, 0.07);
  glows.forEach((l) => { l.intensity = m(0.6, 13); });
  bloom.strength = m(0.1, 0.4); bloom.threshold = m(1.3, 1.08);
  renderer.toneMappingExposure = m(1.0, 1.05);
  ornaments?.setNight(night);
}

// ---------------------------------------------------------------- 世界
let ornaments;
const world = await createWorld();
const events = new RAPIER.EventQueue(true);
const tree = new Tree(scene, world, { lite });
ornaments = new Ornaments(scene, world, tree, () => { refreshRescue(); save(); });
ornaments.onHang = () => sfx.hang();
ornaments.onDrop = () => refreshRescue();

const props = [];
{
  const papers = [['stripe', '#27477f', '#f1ece2'], ['dot', '#f1ece2', '#b3231f'], ['zig', '#e3b64f', '#f1ece2'], ['dot', '#9fc4dc', '#f1ece2'], ['stripe', '#f1ece2', '#1f5636']];
  const rib = ['#e3b64f', '#27477f', '#b3231f', '#b3231f', '#e3b64f'];
  [[-1.25, 0.95, 0.72, 0.5, 0.6], [1.2, 1.0, 0.56, 0.56, 0.56], [0.55, 1.55, 0.62, 0.26, 0.42], [-1.75, 0.1, 0.46, 0.7, 0.46], [1.85, 0.1, 0.8, 0.34, 0.5]].forEach(([x, z, w, h, d], i) => {
    const map = new THREE.CanvasTexture(pattern(...papers[i])); map.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group(), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const rm = new THREE.MeshStandardMaterial({ color: rib[i], roughness: 0.45 });
    add(new RoundedBoxGeometry(w, h, d, 2, 0.015), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
    add(new THREE.BoxGeometry(0.07, h + 0.01, d + 0.01), rm); add(new THREE.BoxGeometry(w + 0.01, h + 0.01, 0.07), rm);
    for (const k of [-1, 1]) { const b = add(new THREE.TorusGeometry(0.075, 0.02, 8, 24), rm); b.scale.set(1, 0.62, 1.7); b.position.set(k * 0.08, h / 2 + 0.04, 0); b.rotation.z = k * 0.4; }
    scene.add(g);
    const yaw = i * 0.7 - 0.5;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, h / 2 + 0.01, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setAngularDamping(0.4).setCcdEnabled(true));
    const mass = w * h * d * 7;
    const c = world.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setMass(mass).setFriction(0.7).setRestitution(0.12).setCollisionGroups(GROUPS.loose).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    const o = { prop: true, group: g, body, collider: c, half: V(w / 2, h / 2, d / 2), mass, R: 0.3, sound: 'soft', prevV: V() };
    props.push(o); ornaments.byCollider.set(c.handle, o);
  });
}

// ---------------------------------------------------------------- 雪玉
const SNOW_MAX = 24, FLAKES = 500, CLUMPS = 80;
const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
const balls = [];
const ballGeo = new THREE.IcosahedronGeometry(0.1, 2);
const flakes = { mesh: new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.02, 0), white, FLAKES), list: [] };
const clumps = { mesh: new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 1), white, CLUMPS), list: [], next: 0 };
flakes.mesh.count = clumps.mesh.count = 0; flakes.mesh.frustumCulled = clumps.mesh.frustumCulled = false;
clumps.mesh.castShadow = true;
tree.group.add(clumps.mesh); scene.add(flakes.mesh);

function throwSnow(ray, at) {
  const thrown = balls.filter((b) => !b.lump); if (thrown.length >= SNOW_MAX) burst(thrown[0]);
  const from = ray.origin.clone().addScaledVector(ray.direction, 1.2); from.y -= 0.25;
  // 狙った点に届くよう、重力ぶんだけ上へ投げる
  const n = V().copy(camera.position).sub(target).setY(0).normalize();
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, V(0, 0, 0).addScaledVector(n, 0.8));
  const aim = at || ray.intersectPlane(plane, V()) || ray.at(10, V());
  const T = Math.max(0.2, from.distanceTo(aim) / 15), v = aim.sub(from).divideScalar(T); v.y += 0.5 * 9.81 * T;
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(from.x, from.y, from.z).setLinvel(v.x, v.y, v.z).setCcdEnabled(true));
  const collider = world.createCollider(RAPIER.ColliderDesc.ball(0.1).setMass(0.32).setRestitution(0.05).setCollisionGroups(GROUPS.snow).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
  const mesh = new THREE.Mesh(ballGeo, white); mesh.castShadow = true; mesh.position.copy(from); scene.add(mesh);
  const o = { snow: true, body, collider, mesh, life: 4, hit: 0, prevV: v.clone(), sound: 'soft', mass: 0.32, R: 0.1 };
  balls.push(o); ornaments.byCollider.set(collider.handle, o);
  sfx.toss();
}
const WHITE = new THREE.Color('#ffffff'), PAPER = ['#e3b64f', '#f1ece2', '#9fc4dc', '#e98a83', '#5c9660'].map((c) => new THREE.Color(c));
function confetti(p) {
  for (let k = 0; k < 70 && flakes.list.length < FLAKES; k++) flakes.list.push({ c: PAPER[k % 5], p: p.clone(), v: V((Math.random() - 0.5) * 3.6, 2 + Math.random() * 4, (Math.random() - 0.5) * 3.6), life: 1.4 + Math.random() * 1.4, s: 0.8 + Math.random() });
}
function burst(o) {
  const i = balls.indexOf(o); if (i < 0) return;
  balls.splice(i, 1); ornaments.byCollider.delete(o.collider.handle);
  const p = o.body.translation(), P = V(p.x, p.y, p.z);
  world.removeRigidBody(o.body); scene.remove(o.mesh);
  if (o.lump) {
    if (Math.random() < 0.3) sfx.puff(0.35);
    for (let k = 0; k < 7 && flakes.list.length < FLAKES; k++) flakes.list.push({ c: WHITE, p: P.clone(), v: V((Math.random() - 0.5) * 1.5, Math.random() * 1.1, (Math.random() - 0.5) * 1.5), life: 1.2 + Math.random() * 1.6, s: 0.7 + Math.random() });
    return;
  }
  sfx.puff();
  for (let k = 0; k < 26 && flakes.list.length < FLAKES; k++) {
    flakes.list.push({ c: WHITE,  p: P.clone(), v: V(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(3.2).addScaledVector(o.prevV, 0.08), life: 0.7 + Math.random() * 0.8, s: 0.5 + Math.random() });
  }
  // 近くの枝に雪が残る
  const near = tree.tips.map((t) => ({ t, d: t.pos.distanceTo(P) })).filter((x) => x.d < 0.75).sort((a, b) => a.d - b.d).slice(0, 3);
  for (const { t } of near) {
    clumps.list[clumps.next] = { t, u: 0.7 + Math.random() * 0.28, o: V((Math.random() - 0.5) * 0.12, 0.05, 0), s: 0.6 + Math.random() * 0.7, hold: 1.1 + Math.random() * 1.1 };
    clumps.next = (clumps.next + 1) % CLUMPS;
    t.body.applyImpulse({ x: o.prevV.x * 0.07, y: o.prevV.y * 0.07, z: o.prevV.z * 0.07 }, true);
  }
  tree.leanV.x += o.prevV.z * 0.006; tree.leanV.y -= o.prevV.x * 0.006;
}

/** 枝が速く動くと、積もった雪が耐えきれずに落ちる。軽くなった枝は跳ね上がる */
function shed() {
  clumps.list.forEach((c, i) => {
    if (!c) return;
    const v = c.t.body.linvel(), sp = Math.hypot(v.x, v.y, v.z) * c.u;
    if (sp < c.hold || Math.random() > (sp - c.hold) * 0.12) return;
    clumps.list[i] = null;
    const p = tree.pointOn(c.t, c.u, c.o, V()).applyQuaternion(tree.q).add(tree.group.position), R = 0.05 * c.s;
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setLinvel(v.x * 0.6, v.y * 0.4, v.z * 0.6).setLinearDamping(0.5));
    const collider = world.createCollider(RAPIER.ColliderDesc.ball(R).setMass(0.03).setCollisionGroups(GROUPS.lump).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), body);
    const mesh = new THREE.Mesh(clumps.mesh.geometry, white); mesh.scale.set(c.s, c.s * 0.8, c.s); mesh.castShadow = true; mesh.position.copy(p); scene.add(mesh);
    const o = { snow: true, lump: true, body, collider, mesh, life: 4, prevV: V(v.x, v.y, v.z), sound: 'soft', mass: 0.03, R };
    balls.push(o); ornaments.byCollider.set(collider.handle, o);
    for (let k = 0; k < 4 && flakes.list.length < FLAKES; k++) flakes.list.push({ c: WHITE, p: p.clone(), v: V((Math.random() - 0.5) * 0.9, Math.random() * 0.3, (Math.random() - 0.5) * 0.9), life: 0.8 + Math.random() * 0.8, s: 0.4 + Math.random() * 0.6 });
    c.t.body.applyImpulse({ x: 0, y: 0.05 * c.s, z: 0 }, true);
  });
}

// ---------------------------------------------------------------- カメラ
const dom = renderer.domElement;
let controls;
let fitDist = 11;
// 描画が追いつかない端末では解像度を段階的に下げる
const LEVELS = lite ? [1.6, 1.3, 1] : [1.5, 1.25, 1];
let level = 0, slowT = 0, frames = 0;
function adapt(ms) {
  slowT += ms; frames++;
  if (slowT < 1200) return;
  const avg = slowT / frames; slowT = frames = 0;
  if (avg > 21 && avg < 200 && level < LEVELS.length - 1 && document.visibilityState === 'visible') { level++; resize(); renderer.shadowMap.autoUpdate = level < 2; }
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, LEVELS[level])); renderer.setSize(w, h);
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  camera.aspect = w / h;
  const tan = Math.tan((camera.fov * Math.PI) / 360);
  const d = Math.min(14.4, Math.max(7.3 / (2 * tan), 4.5 / (2 * tan * camera.aspect)));
  // 下のパネルのぶん、ツリーを少し上に見せる
  camera.setViewOffset(w, h, 0, Math.round(h * (w < 1000 ? 0.1 : 0.055)), w, h);
  const dir = controls ? camera.position.clone().sub(target).normalize() : V(0.12, 0.09, 1).normalize();
  const k = controls ? camera.position.distanceTo(target) / fitDist : 1;
  fitDist = d; camera.position.copy(target).addScaledVector(dir, d * k);
  if (controls) { controls.minDistance = 3.2; controls.maxDistance = Math.min(14.8, d * 1.2); }
}
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- 手
const hand = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 10, 0));
const handPos = V(0, 10, 0), handTo = V(0, 10, 0);
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let tool = 'hand', brush = 0, aim = null, grab = null, // tool: hand つかむ / snow 雪玉 / hang 選んだ飾りをタップで付ける
  press = null, snap = null, selected = null, shaking = false, shakeSince = 0;

const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.011, 10, 40), new THREE.MeshBasicMaterial({ color: '#fff4d8', depthTest: false, transparent: true }));
ring.visible = false; ring.renderOrder = 10; scene.add(ring);

function setRay(x, y) { ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); camera.updateMatrixWorld(); ray.setFromCamera(ndc, camera); return ray.ray; }

function pick(x, y) {
  const r = setRay(x, y), o = r.origin, d = r.direction;
  const wall = world.castRay(new RAPIER.Ray(o, d), 40, true, undefined, GROUPS.treeRay);
  const block = wall ? wall.timeOfImpact + 0.25 : Infinity;
  let best = null, bt = Infinity;
  const c = V(), pad = touch ? 0.09 : 0.03;
  for (const it of ornaments.list) {
    if (it.state === 'flying') continue;
    const p = it.body.translation(); c.set(p.x, p.y, p.z).sub(o);
    const t = c.dot(d), miss = Math.sqrt(Math.max(0, c.lengthSq() - t * t));
    if (miss < it.bound + pad && t < bt && t < block) { best = it; bt = t; }
  }
  for (const it of props) {
    const h = world.castRay(new RAPIER.Ray(o, d), 40, true, undefined, undefined, undefined, undefined, (cc) => cc.handle === it.collider.handle);
    if (h && h.timeOfImpact < bt && h.timeOfImpact < block) { best = it; bt = h.timeOfImpact; }
  }
  return best && { o: best, t: bt };
}

function toScreen(p, out) {
  out.copy(p).project(camera);
  return out.set((out.x + 1) / 2 * innerWidth, (1 - out.y) / 2 * innerHeight, out.z);
}
/** 指の近くにある、空いている枝先 */
function nearTip(x, y, R = 70) {
  const s = V(), w = V(), view = V().copy(camera.position).sub(target).setY(0).normalize();
  let any = null, ad = Infinity, best = null, bd = R;
  for (const t of [...tree.tips, TOP]) {
    if (t !== TOP && (t.L < 0.3 || t.out.dot(view) < -0.1)) continue;
    ornaments.tipPos(t, w); toScreen(w, s);
    let d = Math.hypot(s.x - x, s.y - y);
    if (t !== TOP) d += (1 - t.out.dot(view)) * 12;
    if (d < ad) { ad = d; any = t; }
    if (d < bd && ornaments.isFree(t)) { bd = d; best = t; }
  }
  return { any, best, ad };
}

/** タップした場所の空いている枝先。枝から離れた場所なら null、埋まっていれば少し遠くまで探す */
function tapTip(x, y) {
  const { best, ad } = nearTip(x, y, 80);
  return best ?? (ad < 60 ? nearTip(x, y, 170).best : null);
}
function hangAt(x, y) {
  let tip = tapTip(x, y);
  if (!tip && queue.length && nearTip(x, y).ad < 60 && ornaments.makeRoom()) tip = tapTip(x, y);
  if (!tip) return false;
  const img = queue.shift(), p = ornaments.tipPos(tip, V());
  const o = ornaments.create(img ? imageSpec(img) : plainSpec(shape, dockSize(), brush), p.addScaledVector(V().copy(camera.position).sub(p).normalize(), 0.9));
  select(null); aim = null; ornaments.flyTo(o, tip);
  if (img) { ornaments.clearAround(tip, o.R, viewDir()); if (!queue.length && !loading) setTool('hand'); showQueue(); }
  refreshRescue(); save(); return true;
}

// 選んだ画像は列に並べ、ツリーをタップするたびに先頭から1枚ずつ付ける。途中でやめたら残りは空いた枝へ自動で吊るす
const queue = []; let loading = 0;
const imageSpec = (img) => ({ shape: !shapeTouched && img.alpha ? 'cutout' : shape, size: 'm', img: img.id });
function hangAuto(img, delay = 0) {
  const R = 0.24; let tip;
  while (!(tip = ornaments.bestTip(viewDir(), R))) if (!ornaments.makeRoom()) break;
  const o = ornaments.create(imageSpec(img), setRay(innerWidth / 2, innerHeight * 0.92).at(4.5, V()));
  if (tip) { ornaments.flyTo(o, tip, delay); ornaments.clearAround(tip, R, viewDir()); } else toast(t('full'));
}
function flushQueue() {
  if (!queue.length) return;
  queue.splice(0).forEach((img, i) => hangAuto(img, i * 0.06)); showQueue(); refreshRescue(); save();
}
function showQueue() {
  const n = queue.length; $('queue').hidden = !n; if (!n) return;
  const c = queue[0].canvas, g = $('queueImg').getContext('2d'), k = Math.max(80 / c.width, 80 / c.height);
  g.clearRect(0, 0, 80, 80); g.drawImage(c, 40 - c.width * k / 2, 40 - c.height * k / 2, c.width * k, c.height * k);
  $('queueText').textContent = t('queue', n); $('queueAuto').textContent = t('queueAuto');
}

function moveHand(x, y) {
  const r = setRay(x, y);
  if (grab.o.prop) { r.at(grab.t, handTo); handTo.y = Math.max(0.1, handTo.y); return; }
  const { any, best, ad } = nearTip(x, y);
  snap = best;
  const w = ornaments.tipPos(any, V());
  const near = Math.max(0, 1 - ad / 260);
  const depth = w.sub(r.origin).dot(r.direction) - 0.12;
  const free = Math.min(camera.position.distanceTo(target) - 1.7, 40);
  r.at(free + (depth - free) * near, handTo);
  handTo.y = Math.max(0.15 + grab.o.capY * 2, handTo.y);
}

function startGrab(p, x, y) {
  const { o, t } = p;
  select(null);
  setRay(x, y);
  const at = ray.ray.at(t, V());
  if (o.prop) {
    const q = o.body.rotation(), bp = o.body.translation();
    const local = at.clone().sub(V(bp.x, bp.y, bp.z)).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w).invert());
    handPos.copy(at); hand.setTranslation(at, true);
    grab = { o, t, joint: world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, local), hand, o.body, true) };
    o.body.setAngularDamping(3);
  } else {
    const g = V(0, o.capY, 0).applyQuaternion(o.group.quaternion).add(o.group.position);
    handPos.copy(g); hand.setTranslation(g, true);
    grab = { o, from: o.tip }; ornaments.hold(o, hand); sfx.rustle();
  }
  moveHand(x, y);
  document.body.classList.add('grabbing');
}
function endGrab() {
  const { o, joint } = grab; grab = null; ring.visible = false;
  document.body.classList.remove('grabbing');
  if (joint) { world.removeImpulseJoint(joint, true); o.body.setAngularDamping(0.4); clampV(o); return; }
  if (snap) { ornaments.attach(o, snap); if (snap === TOP) sfx.hang(); else sfx.hang(); } else { ornaments.detach(o); clampV(o); }
  snap = null; refreshRescue(); save();
}
function clampV(o) { const v = o.body.linvel(), l = Math.hypot(v.x, v.y, v.z); if (l > 9) o.body.setLinvel({ x: v.x / l * 9, y: v.y / l * 9, z: v.z / l * 9 }, true); }

$('stage').addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (press || (e.pointerType === 'mouse' && e.button !== 0)) { if (press && !press.hit) press.multi = true; return; }
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, hit: tool !== 'snow' ? pick(e.clientX, e.clientY) : null };
  if (press.hit) { controls.enabled = false; try { dom.setPointerCapture(e.pointerId); } catch {} }
}, true);
addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id) {
    if (!press && e.pointerType === 'mouse' && e.target === dom && tool === 'hang') { aim = tapTip(e.clientX, e.clientY); dom.style.cursor = aim ? 'copy' : pick(e.clientX, e.clientY) ? 'grab' : ''; } else if (!press && e.pointerType === 'mouse') aim = null;
    if (!press && e.pointerType === 'mouse' && e.target === dom && tool !== 'hang') dom.style.cursor = tool === 'snow' ? 'crosshair' : pick(e.clientX, e.clientY) ? 'grab' : '';
    return;
  }
  if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > (touch ? 9 : 5)) { press.moved = true; if (press.hit) startGrab(press.hit, press.x, press.y); }
  if (grab) moveHand(e.clientX, e.clientY);
});
function release(e) {
  if (!press || e.pointerId !== press.id) return;
  const p = press; press = null; controls.enabled = true;
  if (grab) return endGrab();
  if (p.moved || p.multi || e.type === 'pointercancel') return;
  const r = setRay(e.clientX, e.clientY);
  if (tool === 'snow') return throwSnow(r, gags.aim(r));
  if (!(p.hit && !p.hit.o.prop) && gags.tap(r)) return select(null);
  if (tool === 'hang' && !p.hit?.o.prop && hangAt(e.clientX, e.clientY)) return;
  if (p.hit && !p.hit.o.prop) { select(p.hit.o); nudge(p.hit.o); } else {
    if (p.hit && !gags.tapPresent(p.hit.o)) p.hit.o.body.applyImpulse({ x: 0, y: p.hit.o.mass * 2.4, z: 0 }, true);
    select(null);
  }
}
addEventListener('pointerup', release); addEventListener('pointercancel', release);
function nudge(o) {
  const d = V().subVectors(o.group.position, camera.position).setY(0).normalize().multiplyScalar(o.mass * 0.7);
  o.body.applyImpulse(d, true);
  o.body.applyTorqueImpulse({ x: 0, y: o.mass * o.R * o.R * 3, z: 0 }, true);
}

controls = new OrbitControls(camera, dom);
Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: 0.07, rotateSpeed: 0.75, minPolarAngle: 0.7, maxPolarAngle: Math.PI / 2 + 0.03 });
controls.target.copy(target); resize(); controls.update();

// ---------------------------------------------------------------- UI
const icon = (I) => createElement(I, { width: 18, height: 18, 'stroke-width': 1.5, 'aria-hidden': 'true' });
const put = (el, I, label, text) => { el.replaceChildren(icon(I)); if (text) el.append(Object.assign(document.createElement('span'), { textContent: text })); if (!text) { el.setAttribute('aria-label', label); el.title = label; } };
const SHAPES = [
  ['ball', '<circle cx="12" cy="14" r="7"/><path d="M12 7V3M10.5 7h3"/>'],
  ['photo', '<rect x="5" y="4" width="14" height="17" rx="1.5"/><path d="M7.5 6.5h9v9h-9z"/>'],
  ['medal', '<circle cx="12" cy="13" r="8"/><circle cx="12" cy="13" r="5.2"/><path d="M12 5V2.5"/>'],
  ['box', '<rect x="4.5" y="9" width="15" height="12" rx="1.5"/><path d="M12 9v12M12 9C9 9 7 7.8 7.6 5.8 8.3 3.8 11.400 5 12 9c.6-4 3.700-5.200 4.400-3.200C17 7.800 15 9 12 9"/>'],
  ['star', '<path d="m12 3.500 2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 17.300l-5.400 2.900 1.100-6.100-4.500-4.200 6.100-.8z"/>'],
  ['cutout', '<path d="M12 6.500c4.500 0 7 2.500 7 6.200S16 20.500 12 20.500 5 16.500 5 12.700s2.500-6.200 7-6.200z" stroke-dasharray="2.600 2.200"/><circle cx="12" cy="4" r="1.500"/><circle cx="12" cy="13.500" r="3"/>'],
];
let shape = 'ball', shapeTouched = false;
function shapeButtons(el, onPick) {
  const bs = SHAPES.map(([id, d], i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'radio'); b.dataset.id = id;
    b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg><span></span>`; text(() => { b.lastChild.textContent = t('shapes')[i]; });
    b.onclick = () => onPick(id); el.append(b); return b;
  });
  return (cur) => bs.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === cur)));
}
const markShape = shapeButtons($('shapes'), (id) => { shape = id; shapeTouched = true; markShape(id); setTool('hang'); });
markShape(shape);
const markTag = shapeButtons($('tagShapes'), (id) => {
  if (!selected) return;
  const s = selected.spec;
  select(ornaments.rebuild(selected, s.img ? { shape: id } : { whole: plainSpec(id, sizeOf(s), s.style ?? 0) }));
});
const sizeBtns = ['s', 'm', 'l'].map((id, i) => {
  const b = Object.assign(document.createElement('button')); text(() => { b.textContent = t('sizes')[i]; }); b.setAttribute('role', 'radio');
  b.onclick = () => selected && select(ornaments.rebuild(selected, selected.spec.shape === 'plain' ? { r: BALL_R[id], own: 1 } : selected.spec.shape === 'mikan' ? { r: { s: 0.13, m: 0.17, l: 0.24 }[id] } : { size: id }));
  $('tagSizes').append(b); return [id, b];
});
text(() => {
  put($('pick'), ImagePlus, '', t('pick')); put($('toolHand'), Hand, '', t('hand')); put($('toolSnow'), Snowflake, '', t('snow')); put($('reset'), RotateCcw, t('reset')); put($('share'), Share2, '', t('share'));
  for (const [id, k] of [['toolHand', 'hand'], ['toolSnow', 'snow'], ['share', 'share']]) { $(id).setAttribute('aria-label', t(k)); $(id).title = t(k); } // 狭い画面では文字が隠れる
  $('lang').setAttribute('aria-label', t('lang')); $('langBox').title = t('lang'); $('lead').textContent = t('lead'); $('shareImg').alt = t('photoAlt');
});
$('langBox').prepend(icon(Languages)); for (const l in LANGS) $('lang').append(Object.assign(new Option(LANGS[l], l), { lang: l }));
$('lang').value = lang(); $('lang').onchange = () => setLang($('lang').value);
// 色と柄の見本。押して選ぶとツリーのタップで付けられ、引っぱり出すと好きな枝に吊るせる
const swatchBg = STYLES.map((s, i) => (s.pattern ? `url(${base(i).toDataURL()})` : ''));
function swatches(el, onPick, drag) {
  const bs = STYLES.map((s, i) => {
    const b = document.createElement('button'), dot = document.createElement('i');
    text(() => { const c = t('colors')[i]; b.title = c; b.setAttribute('aria-label', drag ? t('hangColor', c) : c); });
    if (s.pattern) dot.style.backgroundImage = swatchBg[i]; else dot.style.backgroundColor = s.color;
    b.append(dot); el.append(b);
    let start = null, dragged = false;
    if (drag) {
      b.addEventListener('pointerdown', (e) => { sfx.unlock(); dragged = false; if (!press && e.button === 0) start = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
      addEventListener('pointermove', (e) => { if (!start || e.pointerId !== start.id || Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) return; dragged = true; start = null; pullOut(i, e); });
      for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { start = null; });
    }
    b.onclick = (e) => { if (!dragged) onPick(i, e); dragged = false; };
    return b;
  });
  return (cur) => bs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === cur)));
}
const dockSize = () => (shape === 'ball' ? 'm' : 's');
const markDock = swatches($('swatches'), (i, e) => {
  if (e.detail) { const same = tool === 'hang' && !queue.length && brush === i; brush = i; return setTool(same ? 'hand' : 'hang', false); }
  // キーボードではツリーを指せないので、空いている枝へ自動で吊るす
  const o = ornaments.create(plainSpec(shape, dockSize(), i), setRay(innerWidth / 2, innerHeight * 0.92).at(4.5, V()));
  let tip = ornaments.bestTip(viewDir(), o.R);
  if (!tip && ornaments.makeRoom()) tip = ornaments.bestTip(viewDir(), o.R);
  if (tip) { ornaments.flyTo(o, tip); ornaments.clearAround(tip, o.R, viewDir()); } else toast(t('full'));
  refreshRescue(); save();
}, true);
function pullOut(i, e) {
  if (tool !== 'hand') setTool('hand');
  const p = setRay(e.clientX, e.clientY).at(camera.position.distanceTo(target) - 1.7, V()), o = ornaments.create(plainSpec(shape, dockSize(), i), p);
  o.group.position.copy(p); o.group.updateMatrixWorld();
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: true, hit: { o, t: 0 } }; controls.enabled = false;
  startGrab(press.hit, e.clientX, e.clientY);
}
const markSwatch = swatches($('tagSwatches'), (i) => {
  if (!selected) return; const s = selected.spec;
  select(ornaments.rebuild(selected, { whole: plainSpec(s.shape === 'mikan' ? 'ball' : s.shape, sizeOf(s), i) }));
});
text(() => { put($('tagRemove'), Trash2, t('remove')); put($('tagClose'), X, t('close')); $('shake').textContent = t('shake'); $('shake').title = t('shakeHint'); });

function setLamp(n) { nightTo = n ? 1 : 0; document.body.classList.toggle('night', n); $('lamp').setAttribute('aria-pressed', String(n)); put($('lamp'), n ? LightbulbOff : Lightbulb, t(n ? 'lampOn' : 'lampOff')); try { localStorage.tsuruNight = n ? 1 : ''; } catch {} }
$('lamp').onclick = () => setLamp(!nightTo);
function setSound(on) { sfx.sound.on = on; try { localStorage.tsuruSound = on ? '' : 'off'; } catch {} $('sound').setAttribute('aria-pressed', String(on)); put($('sound'), on ? Volume2 : VolumeX, t(on ? 'mute' : 'unmute')); }
$('sound').onclick = () => { sfx.unlock(); setSound(!sfx.sound.on); };
function setTool(to, images = to === 'hang' && queue.length > 0) {
  if (!images) flushQueue();
  const was = tool; tool = to; aim = null;
  $('toolHand').setAttribute('aria-checked', String(to === 'hand')); $('toolSnow').setAttribute('aria-checked', String(to === 'snow')); markDock(to === 'hang' && !images ? brush : -1);
  dom.style.cursor = to === 'snow' ? 'crosshair' : '';
  if (to !== 'hand') { select(null); if (to !== was && !images) toast(t(to === 'snow' ? 'snowHint' : 'hangHint')); }
}
$('toolHand').onclick = () => setTool('hand'); $('toolSnow').onclick = () => setTool('snow');

const shakeOn = (e) => {
  e.preventDefault(); sfx.unlock(); if (shaking) return;
  shaking = true; shakeSince = simTime;
  const r = V(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize();
  tree.shakeDir.set(-r.z, -r.x).normalize(); tree.shakeT = 0;
};
const shakeOff = () => { if (shaking) shakeEnd = Math.max(simTime, shakeSince + 0.45); shaking = false; };
let shakeEnd = 0, simTime = 0;
$('shake').addEventListener('pointerdown', shakeOn);
$('shake').addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) shakeOn(e); });
for (const n of ['pointerup', 'pointercancel', 'blur', 'keyup']) addEventListener(n, shakeOff);
$('shake').addEventListener('contextmenu', (e) => e.preventDefault());

let toastT;
function toast(s) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 2600); }

function refreshRescue() {
  const n = ornaments.loose().length, b = $('rescue');
  b.hidden = !n || !!grab || !!queue.length || (!!selected && innerWidth < 1000);
  if (n) b.textContent = t('rescue', n);
}
$('rescue').onclick = () => {
  sfx.unlock(); select(null);
  const dir = viewDir();
  ornaments.loose().sort((x, y) => !!y.spec.img - !!x.spec.img).forEach((o, i) => { const t = o.spec.shape === 'mikan' && !ornaments.topper ? TOP : ornaments.bestTip(dir, o.R); if (t) ornaments.flyTo(o, t, i * 0.07); });
  refreshRescue();
};
const viewDir = () => V().copy(camera.position).sub(target).setY(0).normalize();

function select(o) {
  selected = o && !o.dead ? o : null;
  $('tag').hidden = !selected; document.body.classList.toggle('tagged', !!selected); refreshRescue(); $('string').style.display = selected ? '' : 'none';
  if (!selected) return;
  const s = o.spec;
  markTag(s.shape === 'plain' ? 'ball' : s.shape); markSwatch(s.img ? -1 : s.style);
  const cur = s.shape === 'mikan' ? (s.r < 0.15 ? 's' : s.r < 0.2 ? 'm' : 'l') : sizeOf(s);
  sizeBtns.forEach(([id, b]) => b.setAttribute('aria-checked', String(id === cur)));
  $('tagImage').textContent = t(s.img ? 'changeImg' : 'addImg');
  placeTag(true);
}
const tagP = { x: 0, y: 0 }, ts = V();
function placeTag(jump) {
  if (!selected) return;
  if (selected.dead) return select(null);
  toScreen(V(0, selected.capY, 0).applyQuaternion(selected.group.quaternion).add(selected.group.position), ts);
  const el = $('tag'), w = el.offsetWidth, h = el.offsetHeight, small = innerWidth < 1000;
  const right = ts.x >= innerWidth / 2 - 8;
  // ツリーに重ならないよう、木の横まで糸を伸ばす
  const half = (1.95 / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(target))) * innerHeight;
  const side = right ? Math.max(ts.x + 80, innerWidth / 2 + half) : Math.min(ts.x - 80, innerWidth / 2 - half) - w;
  const x = small ? (innerWidth - w) / 2 : Math.min(innerWidth - w - 24, Math.max(24, side));
  const y = small ? innerHeight - h - 12 : Math.min(innerHeight - h - 130, Math.max(84, ts.y - 20));
  const k = jump ? 1 : 0.16; tagP.x += (x - tagP.x) * k; tagP.y += (y - tagP.y) * k;
  el.classList.toggle('left', !small && !right); el.classList.toggle('up', small);
  el.style.transform = `translate(${tagP.x}px, ${tagP.y}px)`;
  const hb = $('hole').getBoundingClientRect(), hx = hb.x + hb.width / 2, hy = hb.y + hb.height / 2;
  $('string').setAttribute('d', `M${ts.x} ${ts.y} Q${(ts.x + hx) / 2} ${Math.max(ts.y, hy) + 26} ${hx} ${hy}`);
}
$('tagClose').onclick = () => select(null);
$('tagRemove').onclick = () => { const o = selected; select(null); if (o) ornaments.remove(o); };
$('tagImage').onclick = () => $('fileOne').click();
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!selected && tool === 'hang') setTool('hand'); select(null); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); $('tagRemove').onclick(); }
});

// ---------------------------------------------------------------- 画像の取り込み
const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
async function importImage(file) {
  const c = await decode(file), alpha = hasAlpha(c), id = `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const rec = ornaments.addImage(id, c, aniso);
  toBlob(c, alpha ? 'image/png' : 'image/jpeg', 0.9).then((b) => store.putImage(id, b)).catch(() => toast(t('noStore')));
  return rec;
}
async function addFiles(files, at) {
  if (visiting) return;
  const list = [...files].filter((f) => f.type.startsWith('image/') || /\.(heic|heif|avif|png|jpe?g|webp|gif|svg)$/i.test(f.name));
  if (!list.length) return toast(t('notImg'));
  let fail = 0, n = 0; loading++;
  for (const f of list) {
    try {
      const img = await importImage(f);
      const tip = at && n === 0 ? nearTip(at.x, at.y, 110).best : null;
      if (at) { // ドロップは落とした枝へ。2枚目からは自動
        if (tip) { const o = ornaments.create(imageSpec(img), setRay(at.x, at.y).at(4.5, V())); ornaments.flyTo(o, tip); ornaments.clearAround(tip, 0.24, viewDir()); } else hangAuto(img, n * 0.06);
      } else if (n && tool !== 'hang') hangAuto(img); // 読み込み中にほかの道具へ移った
      else { if (tool === 'hang' && !queue.length) markDock(-1); queue.push(img); if (tool !== 'hang') setTool('hang', true); showQueue(); refreshRescue(); }
      n++;
      await new Promise((r) => setTimeout(r, 30));
    } catch { fail++; }
  }
  loading--; if (!at && !queue.length && !loading && n && tool === 'hang') setTool('hand');
  if (fail) toast(t('failN', fail));
  save();
}
$('queueAuto').onclick = () => setTool('hand'); text(showQueue);
$('pick').onclick = () => { sfx.unlock(); $('file').click(); };
$('file').onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
$('fileOne').onchange = async (e) => {
  const f = e.target.files[0], o = selected; e.target.value = ''; if (!f || !o) return;
  try {
    const img = await importImage(f);
    if (!o.dead) select(ornaments.rebuild(o, { img: img.id, shape: o.spec.shape === 'plain' || o.spec.shape === 'mikan' ? 'ball' : o.spec.shape, size: o.spec.size || 'm' }));
  } catch { toast(t('fail1')); }
};
let dragDepth = 0;
const isFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
const dropState = (on) => { $('drop').hidden = !on; if (!on) { dragDepth = 0; ring.visible = false; snap = null; } };
addEventListener('dragenter', (e) => { if (isFiles(e)) { e.preventDefault(); dragDepth++; dropState(true); } });
addEventListener('dragover', (e) => { if (isFiles(e)) { e.preventDefault(); snap = nearTip(e.clientX, e.clientY, 110).best; } });
addEventListener('dragleave', (e) => { if (isFiles(e) && --dragDepth <= 0) dropState(false); });
addEventListener('drop', (e) => { if (!isFiles(e)) return; e.preventDefault(); dropState(false); sfx.unlock(); addFiles(e.dataTransfer.files, { x: e.clientX, y: e.clientY }); });
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])]; if (f.length) addFiles(f); });

// ---------------------------------------------------------------- 小ネタ
const gags = new Gags({ lite, warm: (o) => renderer.compileAsync(o, camera, scene), scene, world, tree, ornaments, props, camera, balls, burst, confetti, toast, view: () => viewDir(), isNight: () => nightTo === 1, ready: () => ready,
  setTitle: (s) => { document.querySelector('.brand h1').textContent = s; }, changed: () => { refreshRescue(); save(); } });
text(() => { $('day').textContent = dayLine(); gags.title = ''; setLamp(nightTo === 1); setSound(sfx.sound.on); refreshRescue(); if (selected) $('tagImage').textContent = t(selected.spec.img ? 'changeImg' : 'addImg'); });

// ---------------------------------------------------------------- シェア
const visiting = isShared(location.hash);
let card = null, link = '', xLink = '', linkJob = 0;
// リンクカードを読む側は JS を動かさないので、日本語以外で使う人は英語のカードが付いた en/ のアドレスを送る。中身は同じアプリ
const homeUrl = () => location.origin + location.pathname.replace(/(en\/)?(index\.html)?$/, '') + (lang() === 'ja' ? '' : 'en/');
$('send').hidden = !navigator.share;
const XLOGO = [['path', { d: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z', fill: 'currentColor', stroke: 'none' }]];
const canCopyPhoto = !touch && !!window.ClipboardItem && !!navigator.clipboard?.write;
text(() => {
  put($('copy'), Link, '', t('copy')); put($('photo'), Download, '', t('photo')); put($('send'), Send, '', t('send')); put($('shareClose'), X, t('close')); put($('postX'), XLOGO, '', t('postX'));
  $('hintX').textContent = t(canCopyPhoto ? 'xCopy' : navigator.share ? 'xSend' : 'xSave');
});

/** いまの見た目を 4:5 の写真に切り出す */
function snapshot() {
  // 画面の形に関係なく、いまの角度からツリー全体を 4:5 に収めて撮る
  const W = 1080, H = 1350, pos = camera.position.clone(), c = document.createElement('canvas'); c.width = W; c.height = H;
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); composer.setPixelRatio(1); composer.setSize(W, H);
  camera.aspect = W / H; camera.clearViewOffset();
  camera.position.sub(target).setLength(Math.min(15.5, 7.5 / (2 * Math.tan((camera.fov * Math.PI) / 360)))).add(target); camera.updateMatrixWorld();
  composer.render(); c.getContext('2d').drawImage(dom, 0, 0, W, H);
  camera.position.copy(pos); resize(); camera.updateMatrixWorld(); composer.render();
  return c;
}
async function makeLink() {
  const job = ++linkJob; link = xLink = ''; $('copy').disabled = $('postX').disabled = true;
  const pics = visiting || $('withImages').checked, data = ornaments.serialize(), room = X_LIMIT - homeUrl().length;
  const [h, x] = await Promise.all([visiting ? { hash: location.hash } : encode(data, ornaments.images, pics), visiting && location.hash.length <= room ? { hash: location.hash, dropped: 0 } : encode(data, ornaments.images, pics, room)]);
  if (job !== linkJob) return;
  link = homeUrl() + h.hash; xLink = homeUrl() + x.hash; const over = pics ? x.dropped : 0;
  $('dropX').hidden = !over; $('dropX').textContent = t('xOver', over); $('copy').disabled = $('postX').disabled = false;
}
$('share').onclick = async () => {
  if (queue.length) setTool('hand');
  sfx.unlock(); sfx.shutter(); select(null); card = null; $('photo').disabled = true;
  if (intro.playing) { intro.finish(); applied = -1; frame(performance.now()); } // 演出の途中でも、完成した姿を撮る
  const c = snapshot();
  document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 60);
  $('shareImg').src = c.toDataURL('image/jpeg', 0.85);
  $('imageOpt').hidden = visiting || !ornaments.list.some((o) => o.spec.img);
  $('sharePanel').showModal(); $('copy').focus({ preventScroll: true });
  makeLink().catch(() => toast(t('linkFail')));
  card = new File([await toBlob(c)], 'tsuru-tree.png', { type: 'image/png' }); $('photo').disabled = false;
};
$('withImages').onchange = () => makeLink();
$('shareClose').onclick = () => $('sharePanel').close();
$('sharePanel').onclick = (e) => { if (e.target === $('sharePanel')) $('sharePanel').close(); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(link); } catch {
    const t = Object.assign(document.createElement('textarea'), { value: link }); $('sharePanel').append(t); t.select(); document.execCommand('copy'); t.remove();
  }
  put($('copy'), Link, '', t('copied')); setTimeout(() => put($('copy'), Link, '', t('copy')), 1800);
};
$('postX').onclick = async () => {
  const url = `https://x.com/intent/post?${new URLSearchParams({ text: `${t('post')} ${t('tagX')}`, url: xLink })}`;
  // 写真のコピーは、新しいタブに移る前に済ませる
  if (canCopyPhoto && card) { try { await Promise.race([navigator.clipboard.write([new ClipboardItem({ 'image/png': card })]), new Promise((ok) => setTimeout(ok, 700))]); } catch {} }
  open(url, '_blank', 'noopener');
};
$('photo').onclick = () => {
  if (!card) return;
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(card), download: card.name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('send').onclick = async () => {
  const say = t('post'), files = card ? [card] : [];
  try { await navigator.share(files.length && navigator.canShare?.({ files, text: say, url: link }) ? { files, text: say, url: link } : { text: say, url: link }); } catch {}
};
addEventListener('hashchange', () => location.reload());

async function loadShared() {
  const { items, images } = await parse(location.hash);
  await Promise.all(images.map(async (b, i) => { try { ornaments.addImage(`s${i}`, await decode(b), aniso); } catch {} }));
  place(items);
}
function visitMode() {
  document.body.classList.add('visiting'); text(() => { $('lead').textContent = t('visiting'); put($('pick'), TreePine, '', t('own')); });
  $('pick').onclick = () => { history.replaceState(null, '', homeUrl()); location.reload(); };
}

// ---------------------------------------------------------------- 保存と復元
let saveT, ready = false;
function save() { if (!ready || visiting) return; clearTimeout(saveT); saveT = setTimeout(async () => {
  try {
    const data = ornaments.serialize(); await store.saveState(data);
    const used = new Set(data.map((d) => d.spec.img)); if (selected || press) return;
    for (const k of await store.imageKeys()) if (!used.has(k)) await store.deleteImage(k);
  } catch {}
}, 700); }

function defaults() {
  const pickFrom = tree.tips.filter((t) => t.L > 0.34 && t.rest.y > 0.95);
  const chosen = [];
  while (chosen.length < 34) {
    let best, s = -1;
    for (const t of pickFrom) { if (chosen.includes(t)) continue; const d = chosen.length ? Math.min(...chosen.map((c) => c.rest.distanceTo(t.rest))) : 1; if (d > s) { s = d; best = t; } }
    chosen.push(best);
  }
  chosen.forEach((t, i) => { const r = [0.115, 0.145, 0.1, 0.13][i % 4]; ornaments.attach(ornaments.create({ shape: 'plain', r, style: (i * 5 + (i % 3)) % 7 }, V(0, 1, 0)), t, true); });
}
async function restore() {
  let data; try { data = await store.loadState(); } catch {}
  if (!Array.isArray(data)) return defaults();
  await Promise.all([...new Set(data.map((d) => d.spec.img).filter(Boolean))].map(async (id) => {
    try { const b = await store.getImage(id); if (b) ornaments.addImage(id, await decode(b), aniso); } catch {}
  }));
  place(data);
}
function place(data) {
  data.forEach((d, i) => {
    if (d.spec.img && !ornaments.images.has(d.spec.img)) return;
    const a = i * 2.4, o = ornaments.create(d.spec, V(Math.sin(a) * 2.4, 0.6 + (i % 5) * 0.4, Math.cos(a) * 2.4));
    const tip = d.tip === TOP ? TOP : tree.tips[d.tip];
    if (tip && ornaments.isFree(tip)) ornaments.attach(o, tip, true);
  });
}
$('reset').onclick = () => {
  if (!confirm(t('resetAsk'))) return;
  queue.length = 0; showQueue(); setTool('hand');
  select(null); [...ornaments.list].forEach((o) => ornaments.remove(o, true)); clumps.list.length = clumps.next = 0; gags.restorePresents();
  defaults(); refreshRescue(); save(); raise();
};

// ---------------------------------------------------------------- ループ
const m4 = new THREE.Matrix4(), tmp = V(), sc = V(), qI = new THREE.Quaternion(), prevHand = V();
function physics() {
  simTime += STEP;
  const held = shaking || simTime < shakeEnd;
  tree.shakeAmp += ((held ? tree.shakePower * Math.min(2.4, 1 + Math.max(0, simTime - shakeSince - 1.5) * 0.3) : 0) - tree.shakeAmp) * (held ? 0.03 : 0.06);
  if (held && Math.random() < 0.03) sfx.rustle();
  handPos.lerp(handTo, grab ? 0.16 : 1);
  if (grab) hand.setNextKinematicTranslation(handPos);
  // 短く押したときは揺れるだけ。押しつづけると落ちはじめる
  ornaments.step(simTime < 1 || ((held || tree.shakeAmp > 8) && simTime - shakeSince < 1.1));
  for (const o of [...props, ...balls]) { const v = o.body.linvel(); o.prevV.set(v.x, v.y, v.z); }
  if (ready) { gags.step(); shed(); }
  tree.step();
  world.step(events);
  const pop = new Set(), knocked = new Set();
  events.drainCollisionEvents((h1, h2, on) => {
    if (!on) return;
    const a = ornaments.byCollider.get(h1), b = ornaments.byCollider.get(h2);
    if (a?.snow) pop.add(a); if (b?.snow) pop.add(b);
    if ((a?.snow && b?.cat) || (b?.snow && a?.cat)) gags.cat.scare();
    if (a?.snow || b?.snow) { const t = a?.snow ? b : a; if (!(a?.lump || b?.lump) && t?.state === 'hung' && t.tip !== TOP && Math.random() < 0.4) knocked.add(t); }
    const o = a && !a.snow ? a : b; if (!o || o.snow) return;
    const other = o === a ? b : a;
    const sp = other ? tmp.subVectors(o.prevV, other.prevV).length() : o.prevV.length();
    if (sp > 0.7) sfx.hit(o.sound, sp, o.R);
  });
  for (const o of balls) { o.life -= STEP; if (o.life < 0) pop.add(o); }
  pop.forEach(burst);
  if (knocked.size) { knocked.forEach((o) => ornaments.detach(o)); refreshRescue(); save(); }
  for (let i = flakes.list.length; i--;) { const f = flakes.list[i]; f.life -= STEP; f.v.y -= 6 * STEP; f.v.multiplyScalar(1 - 1.4 * STEP); f.p.addScaledVector(f.v, STEP); if (f.p.y < 0.015) { f.p.y = 0.015; f.v.set(0, 0, 0); } if (f.life < 0) flakes.list.splice(i, 1); }
}

// ---------------------------------------------------------------- はじめの演出
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const intro = new Intro({ tree, ornaments, props, stands: [tree.pot, gags.mochi],
  onStar: () => { confetti(tree.topWorld(V()).add(V(0, 0.2, 0))); sfx.pop(); },
  turn: (a) => { camera.position.sub(target).applyAxisAngle(V(0, 1, 0), a).add(target); } });
/** 少し横を向いた所から始めて、回りながら正面で止まる */
function raise() { if (calm) return; intro.finish(); intro.start(); }
for (const n of ['pointerdown', 'keydown', 'wheel']) addEventListener(n, () => intro.hurry(), { capture: true, passive: true });

let last = performance.now(), acc = 0, tick = 0;
function frame(now) {
  adapt(now - last);
  if (!renderer.shadowMap.autoUpdate) renderer.shadowMap.needsUpdate = (tick ^= 1) === 1;
  const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt;
  const max = lite ? 5 : 8; let n = 0;
  while (acc >= STEP && n++ < max) { physics(); acc -= STEP; }
  if (acc > STEP * 2) acc = 0;
  night += (nightTo - night) * (1 - Math.exp(-dt * 5)); if (Math.abs(night - nightTo) < 0.002) night = nightTo;
  applyLight();
  controls.update(); ornaments.view.copy(viewDir());
  tree.render(now / 1000, (1.25 + night * 2.6) * intro.lit);
  ornaments.render(dt, handPos); gags.render(now / 1000, dt);
  for (const o of props) { const p = o.body.translation(), r = o.body.rotation(); o.group.position.set(p.x, p.y, p.z); o.group.quaternion.set(r.x, r.y, r.z, r.w); }
  if (intro.playing) { intro.step(dt); glows.forEach((l) => { l.intensity = (0.6 + 12.4 * night) * intro.lit; }); if (!intro.playing) applied = -1; }
  for (const o of balls) { const p = o.body.translation(); o.mesh.position.set(p.x, p.y, p.z); }
  flakes.mesh.count = flakes.list.length;
  flakes.list.forEach((f, i) => { flakes.mesh.setMatrixAt(i, m4.compose(f.p, qI, sc.setScalar(f.s * Math.min(1, f.life * 3)))); flakes.mesh.setColorAt(i, f.c); });
  if (flakes.mesh.instanceColor) flakes.mesh.instanceColor.needsUpdate = true;
  flakes.mesh.instanceMatrix.needsUpdate = true;
  clumps.mesh.count = clumps.list.length;
  clumps.list.forEach((c, i) => { if (!c) { clumps.mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; } tree.pointOn(c.t, c.u, c.o, tmp); clumps.mesh.setMatrixAt(i, m4.compose(tmp, qI, sc.set(c.s, c.s * 0.65, c.s))); });
  clumps.mesh.instanceMatrix.needsUpdate = true;
  const mark = snap ?? (press ? null : aim); ring.visible = !!mark;
  if (mark) { ornaments.tipPos(mark, ring.position); ring.quaternion.copy(camera.quaternion); }
  placeTag();
  composer.render();
}

setSound(sfx.sound.on);
let savedNight = ''; try { savedNight = localStorage.tsuruNight; } catch {}
setLamp(!!savedNight); night = nightTo;
if (visiting) { visitMode(); try { await loadShared(); } catch { toast(t('badLink')); defaults(); } } else await restore();
for (let i = 0; i < 90; i++) physics(); // 最初の揺れを落ち着かせる
ready = true; refreshRescue(); raise(); last = performance.now();
renderer.setAnimationLoop(frame);
requestAnimationFrame(() => $('loading')?.classList.add('done'));
setTimeout(() => $('loading')?.remove(), 1200);
if (import.meta.env.DEV) {
  const alone = () => { renderer.setAnimationLoop(null); gags.cat.model.root.visible = true; tree.group.visible = false; props.forEach((p) => { p.group.visible = false; }); ornaments.list.forEach((x) => { x.group.visible = false; }); if (gags.mochi) gags.mochi.visible = false; };
  const base = { dt: 1 / 60, y: 0, yaw: 0, v: 0, turn: 0, sit: 0, swat: 0, arm: 1, toy: null, look: null, happy: 0, night: false };
  window.__cat = (o, cam, look) => {
    alone(); for (let i = 0; i < 90; i++) gags.cat.model.update({ ...base, time: 1 + i / 60, pos: V(0, 0, 3), ...o });
    camera.clearViewOffset(); camera.position.set(...cam); camera.lookAt(...look); composer.render(); return 'ok';
  };
  // 接地中の足の滑り(cm)と、関節の急な動き(1コマの角度)を測る
  window.__check = (drive, n) => {
    alone(); const M = gags.cat.model, slip = {}, jerk = {}, prev = {}, plant = {}, low = {};
    for (let i = 0; i < n; i++) {
      M.update({ ...base, time: i / 60, ...drive(i) }); M.root.updateMatrixWorld(true); if (i < 60) { for (const k in M.b) prev[k] = M.b[k].quaternion.clone(); continue; }
      for (const f of M.foot) { const nm = (f.front ? 'fing' : 'toe') + f.n, p = M.b[nm].getWorldPosition(V()).divideScalar(0.024); low[nm] = Math.min(low[nm] ?? 9, p.y); if (f.u < 0) { if (plant[nm]) slip[nm] = Math.max(slip[nm] || 0, p.distanceTo(plant[nm])); else plant[nm] = p; } else plant[nm] = null; }
      for (const k in M.b) { const a = (prev[k].angleTo(M.b[k].quaternion) * 180) / Math.PI; if (a > (jerk[k]?.[0] || 0)) jerk[k] = [+a.toFixed(1), i]; prev[k].copy(M.b[k].quaternion); }
    }
    const r2 = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(2)]));
    return JSON.stringify({ slip: r2(slip), low: r2(low), jerk: Object.entries(jerk).sort((a, b) => b[1][0] - a[1][0]).slice(0, 5) });
  };
  // 動きを連続写真で見る。drive(i) がそのコマの状態を返す
  window.__strip = (drive, { from = 0, n = 9, every = 5, cam = [3.3, 0.6, 0.2], look = [0, 0.36, 0], cols = 3 } = {}) => {
    alone(); const el = document.getElementById('strip') || document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'strip' })); el.style.cssText = 'position:fixed;inset:0;z-index:99;width:100vw;height:100vh';
    const rows = Math.ceil(n / cols), W = 1280 / cols, H = 800 / rows; el.width = 1280; el.height = 800; const x = el.getContext('2d'); camera.clearViewOffset();
    for (let i = 0, k = 0; k < n; i++) {
      const st = { ...base, time: i / 60, ...drive(i) }; gags.cat.model.update(st);
      if (i >= from && (i - from) % every === 0) { const c = V(...cam).applyAxisAngle(V(0, 1, 0), st.camYaw ?? 0).add(st.pos), l = V(...look).add(st.pos); camera.position.copy(c); camera.lookAt(l); composer.render(); const s = renderer.domElement, sc2 = Math.max(W / s.width, H / s.height), sw = W / sc2, sh = H / sc2; x.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, (k % cols) * W, Math.floor(k / cols) * H, W, H); k++; }
    }
    return 'ok';
  };
}
if (import.meta.env.DEV) window.__santa = async (o, cam, look, hide = true) => {
  gags.santa.load(); await gags.santa.loading; const M = gags.santa.model; renderer.setAnimationLoop(null); if (hide) { tree.group.visible = false; props.forEach((p) => { p.group.visible = false; }); ornaments.list.forEach((x) => { x.group.visible = false; }); }
  M.root.visible = true; M.root.position.set(0, 3, 0); M.root.rotation.y = 0; M.root.updateMatrixWorld(true); camera.clearViewOffset(); camera.position.set(...cam); camera.lookAt(...look); const t1 = o.t ?? 1; for (let t = Math.max(0, t1 - 1.5); t <= t1; t += 1 / 60) M.update({ t, dt: 1 / 60, wob: 0, look: camera.position, ...o, ...{ t } }); composer.render(); return 'ok';
};
if (import.meta.env.DEV) window.__t = { intro, raise, frame, composer, gags, select, toast, setTool, queue, get tool() { return tool; }, homeUrl, simulate: (n) => { for (let i = 0; i < n; i++) physics(); }, ornaments, tree, world, addFiles, physics, toScreen, scene, renderer, camera, V, TOP, get grab() { return grab; }, get snap() { return snap; }, props, balls, clumps, flakes, burst, shake: (on) => (on ? shakeOn({ preventDefault() {} }) : shakeOff()) };
