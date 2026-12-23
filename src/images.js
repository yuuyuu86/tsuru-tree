// 画像はすべてブラウザの中だけで処理・保存する
const MAX = 1024;

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

export async function decode(blob) {
  let src;
  try { src = await createImageBitmap(blob); } catch {
    src = await new Promise((ok, ng) => {
      const url = URL.createObjectURL(blob), im = new Image();
      im.onload = () => { URL.revokeObjectURL(url); ok(im); };
      im.onerror = () => { URL.revokeObjectURL(url); ng(new Error('decode')); };
      im.src = url;
    });
  }
  const w = src.width || 512, h = src.height || 512, k = Math.min(1, MAX / Math.max(w, h));
  const c = canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  src.close?.();
  return c;
}

export function hasAlpha(c) {
  const s = canvas(48, 48), x = s.getContext('2d', { willReadFrequently: true });
  x.drawImage(c, 0, 0, 48, 48);
  const d = x.getImageData(0, 0, 48, 48).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 40) n++;
  return n > 48 * 48 * 0.06;
}

export const toBlob = (c, type = 'image/png', q) => new Promise((r) => c.toBlob(r, type, q));

/** 透明部分を無地の紙に載せる(ボールや箱に貼るとき用) */
export function flatten(c, bg) {
  const o = canvas(c.width, c.height), x = o.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0);
  return o;
}

/** アクリルキーホルダー風に白フチをつける */
export function acrylic(c) {
  const k = 560 / Math.max(c.width, c.height), w = Math.round(c.width * k), h = Math.round(c.height * k), pad = 34, R = 20;
  const src = canvas(w, h), sx = src.getContext('2d');
  if (!hasAlpha(c)) { sx.beginPath(); sx.roundRect(0, 0, w, h, 36); sx.clip(); }
  sx.drawImage(c, 0, 0, w, h);
  const sil = canvas(w, h), lx = sil.getContext('2d');
  lx.drawImage(src, 0, 0); lx.globalCompositeOperation = 'source-in'; lx.fillStyle = '#fff'; lx.fillRect(0, 0, w, h);
  const o = canvas(w + pad * 2, h + pad * 2), x = o.getContext('2d');
  for (let r = R; r > 0; r -= 7) for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    x.drawImage(sil, pad + Math.cos(a) * r, pad + Math.sin(a) * r);
  }
  x.drawImage(src, pad, pad);
  return o;
}

export function pattern(kind, a, b) {
  const c = canvas(256, 256), x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, 256, 256); x.fillStyle = x.strokeStyle = b;
  if (kind === 'stripe') for (let i = 0; i < 4; i++) x.fillRect(0, 20 + i * 64, 256, 26);
  if (kind === 'dot') for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(i * 42 + (j % 2) * 21, j * 42, 8, 0, 7); x.fill(); }
  if (kind === 'zig') {
    x.lineWidth = 12;
    for (const y of [80, 128, 176]) { x.beginPath(); for (let i = 0; i <= 12; i++) x.lineTo((i * 256) / 12, y + (i % 2 ? 14 : -14)); x.stroke(); }
  }
  return c;
}
