// 画像を使わない飾りの色と柄。番号は保存データとシェアリンクで使うので、並べ替えず末尾に足す
import { canvas, pattern } from './images.js';

export const STYLES = [
  { name: 'パール', color: '#f3efe6', metalness: 0.1 }, { name: '金', color: '#d9a94a', metalness: 0.95 },
  { name: '水色', color: '#9fc4dc', metalness: 0.45 }, { name: 'ももいろ', color: '#e98a83', metalness: 0.4 },
  { name: 'しましま', pattern: ['stripe', '#f3efe6', '#c22a2f'] }, { name: '水玉', pattern: ['dot', '#27477f', '#f3efe6'] }, { name: 'ギザギザ', pattern: ['zig', '#d8473f', '#f3efe6'] },
  { name: '赤', color: '#b3202a', metalness: 0.5 }, { name: '紺', color: '#27477f', metalness: 0.5 }, { name: '藤色', color: '#b9a2d8', metalness: 0.4 },
];
export const SHAPE_IDS = ['ball', 'photo', 'medal', 'box', 'star', 'cutout'];
export const SIZE_IDS = ['s', 'm', 'l'];
export const BALL_R = { s: 0.1, m: 0.145, l: 0.2 };
export const sizeOf = (spec) => spec.size ?? (spec.r < 0.12 ? 's' : spec.r < 0.17 ? 'm' : 'l');

export function base(style) {
  const s = STYLES[style] ?? STYLES[0];
  if (s.pattern) return pattern(...s.pattern);
  const c = canvas(256, 256), x = c.getContext('2d'); x.fillStyle = s.color; x.fillRect(0, 0, 256, 256); return c;
}

/** 形に合わせた絵柄。チェキには木の絵、アクキーはハート */
export function decorCanvas(style, shape) {
  const b = base(style);
  if (shape === 'photo') {
    const x = b.getContext('2d'), light = [0, 2, 9].includes(style);
    x.fillStyle = light ? '#1f5636' : '#f3efe6'; x.strokeStyle = x.fillStyle;
    if (STYLES[style]?.pattern) { x.save(); x.fillStyle = STYLES[style].pattern[1]; x.beginPath(); x.arc(128, 128, 92, 0, 7); x.fill(); x.restore(); if (style === 4) x.fillStyle = '#1f5636'; }
    x.beginPath(); x.moveTo(128, 52); x.lineTo(168, 112); x.lineTo(148, 112); x.lineTo(182, 168); x.lineTo(74, 168); x.lineTo(108, 112); x.lineTo(88, 112); x.closePath(); x.fill(); x.fillRect(118, 168, 20, 26);
    return b;
  }
  if (shape !== 'cutout') return b;
  const c = canvas(256, 240), x = c.getContext('2d');
  x.beginPath(); x.moveTo(128, 226); x.bezierCurveTo(-30, 122, 14, 8, 84, 14); x.bezierCurveTo(112, 17, 124, 38, 128, 54); x.bezierCurveTo(132, 38, 144, 17, 172, 14); x.bezierCurveTo(242, 8, 286, 122, 128, 226); x.clip();
  x.drawImage(b, 0, -8); return c;
}
/** 番号と形から、画像なしの飾りの仕様を作る */
export const plainSpec = (shape, size, style) => (shape === 'ball' || shape === 'plain' ? { shape: 'plain', r: BALL_R[size], style, own: 1 } : { shape, size, style, own: 1 });
