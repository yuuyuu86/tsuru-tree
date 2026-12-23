// 猫の骨格(cm、+Z が前)。メッシュ生成(tools/build-cat.mjs)と描画で共用する
// 背骨は 骨盤→背中5→胸郭→頸椎2→頭。前足は鎖骨でつながらず、肩甲骨が胸の横を滑る
const BACK = [[21.1, -8.6], [21.6, -6.1], [21.85, -3.6], [21.9, -1.1], [21.75, 1.4]];
export const SPINE = ['hips', ...BACK.map((_, i) => `back${i}`), 'chest'];
export const TAIL = 16;
export const BONES = [
  ['hips', null, [0, 20.5, -11]], ...BACK.map(([y, z], i) => [`back${i}`, SPINE[i], [0, y, z]]), ['chest', `back${BACK.length - 1}`, [0, 21.5, 4]],
  ['neck', 'chest', [0, 23, 10.8]], ['neck2', 'neck', [0, 25.9, 13.7]], ['head', 'neck2', [0, 28.8, 16.6]],
  ...[['L', 1], ['R', -1]].flatMap(([s, k]) => [
    [`scap${s}`, 'chest', [2.5 * k, 24, 6.4]], [`arm${s}`, `scap${s}`, [3.3 * k, 18, 9.6]], [`fore${s}`, `arm${s}`, [3.7 * k, 12.4, 6.9]], [`hand${s}`, `fore${s}`, [3.4 * k, 4.4, 8.3]], [`fing${s}`, `hand${s}`, [3.4 * k, 1.5, 9.7]],
    [`thigh${s}`, 'hips', [3.2 * k, 19, -11.5]], [`shin${s}`, `thigh${s}`, [4.3 * k, 12.6, -7.2]], [`foot${s}`, `shin${s}`, [3.7 * k, 6.8, -14.4]], [`toe${s}`, `foot${s}`, [3.7 * k, 1.9, -12.2]],
  ]),
  ...Array.from({ length: TAIL }, (_, i) => [`tail${i}`, i ? `tail${i - 1}` : 'hips', [0, 22.2 - i * 0.12, -15.3 - i * 1.78]]),
];
export const EYE = { x: 1.92, y: 30.9, z: 21.2, r: 1.3 };
