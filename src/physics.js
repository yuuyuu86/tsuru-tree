import RAPIER from '@dimforge/rapier3d-compat';

export { RAPIER };
export const STEP = 1 / 120;

const G = { GROUND: 1, TREE: 2, TIP: 4, HUNG: 8, LOOSE: 16, SNOW: 32, WALL: 64 };
const pack = (member, filter) => ((member << 16) | filter) >>> 0;
export const GROUPS = {
  ground: pack(G.GROUND, 0xffff),
  tree: pack(G.TREE, G.HUNG | G.LOOSE | G.SNOW),
  tip: pack(G.TIP, G.LOOSE | G.SNOW),
  hung: pack(G.HUNG, G.GROUND | G.TREE | G.HUNG | G.LOOSE | G.SNOW),
  loose: pack(G.LOOSE, 0xffff),
  snow: pack(G.SNOW, 0xffff & ~G.WALL & ~G.SNOW),
  lump: pack(G.SNOW, G.GROUND | G.HUNG | G.LOOSE), // 枝から落ちる雪。枝はすり抜けて、飾りや箱や床に当たる
  wall: pack(G.WALL, G.LOOSE),
  cat: pack(G.TIP, G.LOOSE | G.SNOW),
  treeRay: pack(0xffff, G.TREE),
};

export async function createWorld() {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = STEP;
  world.numSolverIterations = 6;

  const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(20, 0.5, 20).setTranslation(0, -0.5, 0)
      .setFriction(0.8).setRestitution(0.35).setCollisionGroups(GROUPS.ground), fixed);
  // 転がった飾りが画面の外へ行かないようにする見えない囲い
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(1.4, 6, 0.2)
        .setTranslation(Math.sin(a) * 3.8, 5, Math.cos(a) * 3.8)
        .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
        .setRestitution(0.4).setCollisionGroups(GROUPS.wall), fixed);
  }
  return world;
}
