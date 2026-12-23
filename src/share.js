// 飾りつけをリンクの # 以降に詰める。# 以降はサーバーに送られない
import { SHAPE_IDS, SIZE_IDS, STYLES, sizeOf } from './decor.js';
import { canvas, toBlob, flatten } from './images.js';

const PREFIX = '#t=1.', MAX_ITEMS = 160, MAX_IMAGES = 60, BUDGET = 8000; // LINE の 1 万字制限に収める
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 4096) s += String.fromCharCode(...u8.subarray(i, i + 4096)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());

async function shrink(rec, budget) {
  const src = rec.canvas;
  for (const px of [160, 128, 96, 72, 56, 40]) {
    const k = Math.min(1, px / Math.max(src.width, src.height)), c = canvas(Math.max(1, Math.round(src.width * k)), Math.max(1, Math.round(src.height * k)));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
    for (const q of [0.72, 0.5]) {
      let b = await toBlob(c, 'image/webp', q);
      if (b.type !== 'image/webp') b = await toBlob(rec.alpha ? flatten(c, '#f3efe6') : c, 'image/jpeg', q);
      if (b.size * 1.34 <= budget || (px === 40 && q === 0.5)) return b64(new Uint8Array(await b.arrayBuffer()));
    }
  }
}

/** items: Ornaments.serialize() の配列 */
export async function encode(items, images, withImages) {
  const ids = withImages ? [...new Set(items.map((d) => d.spec.img).filter((id) => id && images.has(id)))].slice(0, MAX_IMAGES) : [];
  let n = 0;
  const rows = items.slice(0, MAX_ITEMS).map(({ spec: s, tip }) => {
    const t = tip === 'top' ? -1 : tip === null ? -2 : tip;
    if (s.img) { const sh = Math.max(0, SHAPE_IDS.indexOf(s.shape)), sz = SIZE_IDS.indexOf(s.size), k = ids.indexOf(s.img); return k >= 0 ? [3, t, sh, sz, k] : [2, t, sh, sz, [0, 1, 2, 3][n++ % 4]]; }
    if (s.shape === 'mikan') return [1, t];
    if (s.shape === 'plain') return [0, t, Math.round(s.r * 1000), s.style];
    return [2, t, SHAPE_IDS.indexOf(s.shape), SIZE_IDS.indexOf(sizeOf(s)), s.style];
  });
  const head = b64(await pipe(new TextEncoder().encode(JSON.stringify(rows)), new CompressionStream('deflate-raw')));
  const pics = await Promise.all(ids.map((id) => shrink(images.get(id), (BUDGET - head.length) / ids.length)));
  return PREFIX + [head, ...pics].join('.');
}

export const isShared = (hash) => hash.startsWith(PREFIX);

/** 他人が作った文字列なので、範囲を確かめたものだけ通す */
export async function parse(hash) {
  if (hash.length > 120000) throw new Error('too long');
  const [head, ...pics] = hash.slice(PREFIX.length).split('.');
  const rows = JSON.parse(new TextDecoder().decode(await pipe(unb64(head), new DecompressionStream('deflate-raw'))));
  if (!Array.isArray(rows)) throw new Error('format');
  const int = (v, lo, hi) => { if (!Number.isInteger(v) || v < lo || v > hi) throw new Error('range'); return v; };
  const images = pics.slice(0, MAX_IMAGES).map((p) => new Blob([unb64(p)]));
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
