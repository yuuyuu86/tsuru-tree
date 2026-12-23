// サンタとトナカイの骨格(cm、+Z が前)。tools/build-santa.mjs と santa.js で共用する
const both = (f) => [1, -1].flatMap((k) => f(k > 0 ? 'L' : 'R', k));
export const DEER = [
  ['hips', null, [0, 101, -50]], ['loin', 'hips', [0, 103, -20]], ['chest', 'loin', [0, 100, 12]],
  ['neck', 'chest', [0, 105, 36]], ['neck2', 'neck', [0, 122, 55]], ['head', 'neck2', [0, 138, 68]], ['tail', 'hips', [0, 107, -76]],
  ...both((s, k) => [
    [`ear${s}`, 'head', [6.5 * k, 143, 67]],
    [`arm${s}`, 'chest', [11 * k, 97, 23]], [`fore${s}`, `arm${s}`, [11 * k, 76, 18]], [`cann${s}`, `fore${s}`, [10 * k, 47, 22]], [`hoof${s}`, `cann${s}`, [10 * k, 15, 21]],
    [`thigh${s}`, 'hips', [11 * k, 99, -52]], [`shin${s}`, `thigh${s}`, [12 * k, 74, -38]], [`hock${s}`, `shin${s}`, [10 * k, 48, -66]], [`toe${s}`, `hock${s}`, [10 * k, 15, -61]],
  ]),
];
export const SANTA = [
  ['pelvis', null, [0, 66, -8]], ['belly', 'pelvis', [0, 82, -6]], ['chest', 'belly', [0, 102, -6]], ['head', 'chest', [0, 128, -1]],
  ['hat1', 'head', [0, 155, -1]], ['hat2', 'hat1', [0, 165, -9]], ['hat3', 'hat2', [0, 165, -20]],
  ...both((s, k) => [[`arm${s}`, 'chest', [22 * k, 117, -5]], [`fore${s}`, `arm${s}`, [31 * k, 97, 10]], [`hand${s}`, `fore${s}`, [16 * k, 96, 37]], [`leg${s}`, 'pelvis', [13 * k, 66, 0]]]),
];
