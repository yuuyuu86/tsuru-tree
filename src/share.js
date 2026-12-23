// 飾りつけをリンクの # 以降に詰める。# 以降はサーバーに送られない
import { SHAPE_IDS, SIZE_IDS, STYLES, sizeOf } from './decor.js';
import { canvas, toBlob, flatten } from './images.js';

// #t=1. は画像を1枚ずつ並べた旧形式。#t=2. は全部の画像をまとめて圧縮する
const V1 = '#t=1.', V2 = '#t=2.', MAX_ITEMS = 160, MAX_IMAGES = 60;
export const LINE_LIMIT = 8200, X_LIMIT = 4000; // LINE は1万字まで。X は 4096 字を超えるとリンクとして扱わない
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode(...u8.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());

// 上ほどきれい。全部の画像を同じ段にそろえると、JPEG の共通部分がまとめて縮む
const LEVELS = [[160, 0.72], [160, 0.5], [128, 0.6], [112, 0.5], [96, 0.6], [96, 0.4], [80, 0.45], [72, 0.35], [64, 0.4], [56, 0.35], [48, 0.4], [40, 0.35], [36, 0.3], [32, 0.3], [28, 0.3], [24, 0.3], [20, 0.3], [16, 0.3]];
async function shrink(rec, [px, q]) {
  const src = rec.canvas, k = Math.min(1, px / Math.max(src.width, src.height)), c = canvas(Math.max(1, Math.round(src.width * k)), Math.max(1, Math.round(src.height * k)));
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
  let b = await toBlob(c, 'image/webp', q);
  if (b.type !== 'image/webp') b = await toBlob(rec.alpha ? flatten(c, '#f3efe6') : c, 'image/jpeg', q);
  return new Uint8Array(await b.arrayBuffer());
}
async function pack(pics) {
  const out = new Uint8Array(pics.reduce((a, p) => a + p.length + 2, 1)); let o = 0; out[o++] = pics.length;
  for (const p of pics) { out[o++] = p.length >> 8; out[o++] = p.length & 255; }
  for (const p of pics) { out.set(p, o); o += p.length; }
  return b64(await pipe(out, new CompressionStream('deflate-raw')));
}
function unpack(u8) {
  const n = Math.min(u8[0], MAX_IMAGES), out = []; let o = 1 + u8[0] * 2;
  for (let i = 0; i < n; i++) { const len = (u8[1 + i * 2] << 8) | u8[2 + i * 2]; if (o + len > u8.length) throw new Error('format'); out.push(new Blob([u8.subarray(o, o + len)])); o += len; }
  return out;
}

/** items: Ornaments.serialize() の配列。limit 文字に収まる中で一番きれいな画像を選び、それでも入らない画像は無地にする */
export async function encode(items, images, withImages, limit = LINE_LIMIT) {
  const all = withImages ? [...new Set(items.map((d) => d.spec.img).filter((id) => id && images.has(id)))] : [], cache = new Map();
  const level = async (ids, l) => pack(await Promise.all(ids.map((id) => { const key = `${l} ${id}`; if (!cache.has(key)) cache.set(key, shrink(images.get(id), LEVELS[l])); return cache.get(key); })));
  for (let count = Math.min(all.length, MAX_IMAGES); ; count--) {
    const ids = all.slice(0, count), head = V2 + (await header(items, ids));
    if (!count) return { hash: head, dropped: all.length };
    let lo = 0, hi = LEVELS.length - 1, best = null;
    while (lo <= hi) { const mid = (lo + hi) >> 1, body = await level(ids, mid); if (head.length + 1 + body.length <= limit) { best = body; hi = mid - 1; } else lo = mid + 1; }
    if (best) return { hash: `${head}.${best}`, dropped: all.length - count };
  }
}
function header(items, ids) {
  let n = 0;
  const rows = items.slice(0, MAX_ITEMS).map(({ spec: s, tip }) => {
    const t = tip === 'top' ? -1 : tip === null ? -2 : tip;
    if (s.img) { const sh = Math.max(0, SHAPE_IDS.indexOf(s.shape)), sz = SIZE_IDS.indexOf(s.size), k = ids.indexOf(s.img); return k >= 0 ? [3, t, sh, sz, k] : [2, t, sh, sz, [0, 1, 2, 3][n++ % 4]]; }
    if (s.shape === 'mikan') return [1, t];
    if (s.shape === 'plain') return [0, t, Math.round(s.r * 1000), s.style];
    return [2, t, SHAPE_IDS.indexOf(s.shape), SIZE_IDS.indexOf(sizeOf(s)), s.style];
  });
  return pipe(new TextEncoder().encode(JSON.stringify(rows)), new CompressionStream('deflate-raw')).then(b64);
}

export const isShared = (hash) => hash.startsWith(V1) || hash.startsWith(V2);

/** 他人が作った文字列なので、範囲を確かめたものだけ通す */
export async function parse(hash) {
  if (hash.length > 120000) throw new Error('too long');
  const [head, ...pics] = hash.slice(V1.length).split('.');
  const rows = JSON.parse(new TextDecoder().decode(await pipe(unb64(head), new DecompressionStream('deflate-raw'))));
  if (!Array.isArray(rows)) throw new Error('format');
  const int = (v, lo, hi) => { if (!Number.isInteger(v) || v < lo || v > hi) throw new Error('range'); return v; };
  const images = hash.startsWith(V1) ? pics.slice(0, MAX_IMAGES).map((p) => new Blob([unb64(p)])) : pics[0] ? unpack(await pipe(unb64(pics[0]), new DecompressionStream('deflate-raw'))) : [];
  const items = rows.slice(0, MAX_ITEMS).map((r) => {
    const t = int(r[1], -2, 999), tip = t === -1 ? 'top' : t === -2 ? null : t;
    if (r[0] === 1) return { tip, spec: { shape: 'mikan', r: 0.17, own: 1 } };
    if (r[0] === 0) return { tip, spec: { shape: 'plain', r: int(r[2], 80, 260) / 1000, style: int(r[3], 0, STYLES.length - 1), own: 1 } };
    const base = { shape: SHAPE_IDS[int(r[2], 0, 5)], size: SIZE_IDS[int(r[3], 0, 2)] };
    if (r[0] === 2) return { tip, spec: base.shape === 'ball' ? { shape: 'plain', r: { s: 0.17, m: 0.22, l: 0.26 }[base.size], style: int(r[4], 0, STYLES.length - 1), own: 1 } : { ...base, style: int(r[4], 0, STYLES.length - 1), own: 1 } };
    return { tip, spec: { ...base, img: `s${int(r[4], 0, images.length - 1)}` } };
  });
  return { items, images };
}
