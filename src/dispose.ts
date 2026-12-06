import * as THREE from "three";

/** Free the GPU memory of everything under an object. */
export function disposeTree(o: THREE.Object3D, keep?: ReadonlySet<THREE.BufferGeometry>): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry && !keep?.has(m.geometry)) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) for (const x of mat) x.dispose();
    else mat?.dispose();
  });
}
