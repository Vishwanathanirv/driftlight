import * as THREE from "three";

/**
 * Waystones: three glowing rings in every world. Fly through one and it becomes your checkpoint:
 * if a hit ends the flight, you start again from there. Their places are fixed by the world.
 */
export const WAYS_PER_WORLD = 3;
export const WAY_R = 44;

/** Where waystone k of a world stands, around that world's lantern. */
export function wayPos(cx: number, cz: number, world: number, k: number): { x: number; z: number } {
  const a = world * 1.7 + k * ((Math.PI * 2) / WAYS_PER_WORLD) + 0.6;
  const r = 760 + k * 340;
  return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
}

export interface Waystone {
  world: number;
  k: number;
  x: number;
  y: number;
  z: number;
  taken: boolean;
  mesh: THREE.Group;
  ring: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

export function makeWaystone(world: number, k: number, x: number, y: number, z: number, color: THREE.Color): Waystone {
  const mesh = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(15, 1.5, 8, 28), mat);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(4, 0), new THREE.MeshBasicMaterial({ color: 0xfff1c8, toneMapped: false }));
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 260, 6, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  beam.position.y = 120;
  mesh.add(ring, core, beam);
  mesh.position.set(x, y, z);
  mesh.visible = false;
  return { world, k, x, y, z, taken: false, mesh, ring, mat };
}
