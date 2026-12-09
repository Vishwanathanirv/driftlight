import * as THREE from "three";
import { PLACE_COUNT } from "./places";

type Mat = THREE.Material;

function mesh(g: THREE.BufferGeometry, m: Mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}

function tri(a: number[], b: number[], c: number[], m: Mat): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c]), 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}

export interface Forms {
  group: THREE.Group;
  pose: THREE.Group;
  scarf: THREE.Mesh;
  wingMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  current: number;
  set(i: number): void;
  /** `step` is the time snapped to the place's own frame rate, so a stop-motion world flaps on twos. */
  animate(dt: number, time: number, step: number, speed01: number, boost: number, roll: number): void;
}

const outBack = (x: number): number => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);

/** One craft per world: the silhouette changes as you cross over, with a small pop as it re-forms. */
export function buildForms(accent: THREE.Color): Forms {
  const group = new THREE.Group();
  const pose = new THREE.Group();
  group.add(pose);
  const hull = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.6, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.8, flatShading: true });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb8893a, roughness: 0.35, metalness: 0.6, flatShading: true });
  const wingMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.5, emissive: accent, emissiveIntensity: 0.35, side: THREE.DoubleSide, flatShading: true });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.9, flatShading: true });
  const glass = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.62, emissive: accent, emissiveIntensity: 0.5, side: THREE.DoubleSide, flatShading: true });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2f8a55, roughness: 0.7, flatShading: true, side: THREE.DoubleSide });

  const forms: THREE.Group[] = [];
  const anims: ((t: number, s: number, sp: number, b: number, roll: number) => void)[] = [];
  const riderAt: [number, number, number, number][] = []; // x y z lean
  const add = (anim: (t: number, s: number, sp: number, b: number, roll: number) => void, rider: [number, number, number, number]): THREE.Group => {
    const g = new THREE.Group();
    forms.push(g);
    anims.push(anim);
    riderAt.push(rider);
    pose.add(g);
    return g;
  };

  // 0 Paper: a folded crane whose wings flap on twos.
  {
    const wings: THREE.Object3D[] = [];
    const g = add(
      (_t, s, sp) => {
        const a = Math.sin(s * (6 + sp * 5)) * (0.45 + sp * 0.3);
        wings[0].rotation.z = a;
        wings[1].rotation.z = -a;
      },
      [0, 0.8, 0.1, 1.0],
    );
    g.add(mesh(new THREE.ConeGeometry(0.5, 3.2, 4), hull, 0, 0.1, 0.2, Math.PI / 2));
    g.add(mesh(new THREE.ConeGeometry(0.22, 1.5, 3), hull, 0, 0.5, 1.9, 1.0));
    g.add(mesh(new THREE.ConeGeometry(0.2, 1.6, 3), hull, 0, 0.35, -1.9, -Math.PI / 2 + 0.5));
    for (const side of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(0, 0.35, 0);
      w.add(tri([0, 0, 1.4], [side * 4.4, 0.2, -0.4], [0, 0, -1.6], wingMat));
      w.add(tri([side * 4.4, 0.2, -0.4], [side * 2.2, 0.1, -1.8], [0, 0, -1.6], hull));
      g.add(w);
      wings.push(w);
    }
  }

  // 1 Marsh: a leaf skiff with a lantern bulb and trailing roots.
  {
    const roots: THREE.Object3D[] = [];
    let bulb: THREE.Mesh;
    const g = add(
      (t, s) => {
        roots.forEach((r, i) => (r.rotation.x = Math.sin(s * 2.4 + i) * 0.25));
        (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.3 + Math.sin(t * 3) * 0.5;
      },
      [0, 0.75, -0.4, 0.5],
    );
    g.add(mesh(new THREE.SphereGeometry(1, 8, 5).scale(1.7, 0.28, 3.1), leaf, 0, 0.1, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 5), dark, 0, 1.4, 1.2));
    bulb = mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshStandardMaterial({ color: 0xcfffe0, emissive: accent, emissiveIntensity: 1.5 }), 0, 2.8, 1.2);
    g.add(bulb);
    g.add(tri([0, 0.4, -0.4], [0, 3.2, -0.4], [0, 0.4, -2.2], wingMat));
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Group();
      r.position.set((i - 2) * 0.55, -0.1, -1.2 + (i % 2) * 1.2);
      r.add(mesh(new THREE.ConeGeometry(0.1, 2.2, 4), dark, 0, -1.1, 0, Math.PI));
      g.add(r);
      roots.push(r);
    }
  }

  // 2 Glass: a shard kite with orbiting rings.
  {
    const rings: THREE.Object3D[] = [];
    const g = add(
      (t, _s, sp) => {
        rings.forEach((r, i) => {
          r.rotation.x = t * (1.4 + i * 0.6 + sp);
          r.rotation.y = t * (0.9 - i * 0.4);
        });
      },
      [0, 1.15, 0, 1.0],
    );
    g.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(0.7, 0.7, 2.4), hull, 0, 0.1, 0));
    g.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(4.6, 0.12, 2.4), glass, 0, 0.3, -0.2));
    g.add(mesh(new THREE.OctahedronGeometry(1, 0).scale(0.3, 1.5, 0.9), glass, 0, 1.0, -1.5));
    for (let i = 0; i < 2; i++) {
      const r = mesh(new THREE.TorusGeometry(1.5 + i * 0.7, 0.045, 5, 24), trimMat);
      r.position.set(0, 0.3, 0);
      g.add(r);
      rings.push(r);
    }
  }

  // 3 Salt: a quill, long and light, with an ink drop swinging under the tip.
  {
    let ink: THREE.Mesh;
    const vanes: THREE.Object3D[] = [];
    const g = add(
      (_t, s) => {
        ink.position.y = -0.55 + Math.sin(s * 3) * 0.12;
        vanes.forEach((v, i) => (v.rotation.z = Math.sin(s * 2 + i) * 0.08 * (i % 2 ? 1 : -1)));
      },
      [0, 0.7, 0.2, 1.1],
    );
    g.add(mesh(new THREE.ConeGeometry(0.16, 6.4, 5), hull, 0, 0.1, -0.1, Math.PI / 2));
    g.add(mesh(new THREE.ConeGeometry(0.12, 1.4, 5), dark, 0, 0.1, 3.4, Math.PI / 2));
    for (const side of [-1, 1]) {
      const v = new THREE.Group();
      v.add(tri([0, 0.1, 2.2], [side * 2.4, 0.3, -1.0], [0, 0.1, -0.6], hull));
      v.add(tri([0, 0.1, -0.6], [side * 2.4, 0.3, -1.0], [side * 1.6, 0.2, -3.0], wingMat));
      v.add(tri([0, 0.1, -0.6], [side * 1.6, 0.2, -3.0], [0, 0.1, -3.2], hull));
      g.add(v);
      vanes.push(v);
    }
    ink = mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshStandardMaterial({ color: 0x0a0a12, roughness: 0.2, emissive: accent, emissiveIntensity: 0.4 }), 0, -0.55, 3.0);
    g.add(ink);
  }

  // 4 Clock: a brass ornithopter, four wings, a spinning gear and a prop.
  {
    const wings: THREE.Object3D[] = [];
    let prop: THREE.Object3D;
    let gear: THREE.Object3D;
    const g = add(
      (t, s, sp) => {
        const a = Math.sin(s * (10 + sp * 6)) * 0.6;
        wings.forEach((w, i) => (w.rotation.z = (i % 2 ? -1 : 1) * a));
        prop.rotation.z = s * 30;
        gear.rotation.z = -t * 2 - s;
      },
      [0, 0.8, -0.1, 0.8],
    );
    g.add(mesh(new THREE.CapsuleGeometry(0.5, 2.6, 4, 8), brass, 0, 0.1, 0, Math.PI / 2));
    prop = new THREE.Group();
    prop.position.set(0, 0.1, 2.4);
    prop.add(mesh(new THREE.BoxGeometry(2.0, 0.12, 0.05), dark));
    prop.add(mesh(new THREE.BoxGeometry(0.12, 2.0, 0.05), dark));
    g.add(prop);
    gear = new THREE.Group();
    gear.position.set(0, 0.2, -0.9);
    const disc = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 12), wingMat, 0, 0, 0, Math.PI / 2);
    gear.add(disc);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      gear.add(mesh(new THREE.BoxGeometry(0.22, 0.28, 0.12), brass, Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0));
    }
    g.add(gear);
    for (const [side, z] of [[-1, 0.6], [1, 0.6], [-1, -0.9], [1, -0.9]] as [number, number][]) {
      const w = new THREE.Group();
      w.position.set(side * 0.5, 0.35, z);
      w.add(mesh(new THREE.BoxGeometry(3.0, 0.07, 1.1), wingMat, side * 1.5, 0, 0));
      g.add(w);
      wings.push(w);
    }
  }

  // 5 Neon: a hoverboard with underglow, a stance made for turning.
  {
    const glows: THREE.Mesh[] = [];
    const g = add(
      (t, _s, sp, b, roll) => {
        glows.forEach((o, i) => ((o.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.3 * Math.sin(t * 6 + i * 2) + b * 0.3));
        g.rotation.y = roll * -0.25;
        g.position.y = Math.sin(t * 5) * 0.06 * (1 + sp);
      },
      [0, 0.55, 0.1, 0.1],
    );
    g.add(mesh(new THREE.BoxGeometry(1.3, 0.18, 4.6), dark, 0, 0, 0));
    for (const x of [-0.65, 0.65]) g.add(mesh(new THREE.BoxGeometry(0.08, 0.1, 4.6), trimMat, x, 0.1, 0));
    g.add(mesh(new THREE.BoxGeometry(1.5, 0.2, 0.5), wingMat, 0, 0.05, 2.4));
    g.add(mesh(new THREE.BoxGeometry(1.5, 0.2, 0.5), wingMat, 0, 0.05, -2.4));
    for (const z of [-1.4, 1.4]) {
      const o = mesh(new THREE.CircleGeometry(1.0, 16), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, -0.25, z, -Math.PI / 2);
      g.add(o);
      glows.push(o);
    }
  }

  // 6 Orbit: a long-range shuttle with solar panels and a steady engine glow.
  {
    const flames: THREE.Mesh[] = [];
    const panels: THREE.Object3D[] = [];
    const g = add(
      (t, _s, sp, b) => {
        flames.forEach((f, i) => f.scale.set(1, 0.8 + 0.7 * (sp + b) + Math.sin(t * 34 + i * 2) * 0.1, 1));
        panels.forEach((p, i) => (p.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05));
      },
      [0, 0.66, 0.1, 0.9],
    );
    g.add(mesh(new THREE.CapsuleGeometry(0.55, 2.7, 4, 10), hull, 0, 0.1, 0, Math.PI / 2));
    g.add(mesh(new THREE.ConeGeometry(0.5, 1.5, 10), dark, 0, 0.1, 2.6, Math.PI / 2));
    g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.18, 12), wingMat, 0, 0.1, -0.3, Math.PI / 2));
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.06, 0.9), glass, 0, 0.62, 1.1));
    for (const side of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(side * 0.62, 0.1, -0.2);
      p.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5), dark, side * 0.8, 0, 0, 0, 0, Math.PI / 2));
      p.add(mesh(new THREE.BoxGeometry(2.6, 0.05, 1.5), wingMat, side * 2.4, 0, 0));
      p.add(mesh(new THREE.BoxGeometry(2.6, 0.06, 0.05), trimMat, side * 2.4, 0.02, 0));
      g.add(p);
      panels.push(p);
      const f = mesh(new THREE.ConeGeometry(0.26, 1.8, 7), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), side * 0.3, 0.1, -3.2, -Math.PI / 2);
      g.add(f);
      flames.push(f);
    }
  }

  // 7 Ember: a dragon. Wings beat, the tail follows a beat behind, the rider sits on its back.
  {
    const hide = new THREE.MeshStandardMaterial({ color: 0x3b1511, roughness: 0.55, flatShading: true });
    const belly = new THREE.MeshStandardMaterial({ color: 0xc2662a, roughness: 0.6, flatShading: true });
    const fire = new THREE.MeshStandardMaterial({ color: 0xffb36a, emissive: accent, emissiveIntensity: 1.2, flatShading: true });
    const wings: THREE.Object3D[] = [];
    const tail: THREE.Object3D[] = [];
    let head: THREE.Object3D;
    const g = add(
      (t, _s, sp, b, roll) => {
        const a = Math.sin(t * (3.6 + sp * 2.6)) * (0.6 + sp * 0.2 - b * 0.3);
        wings[0].rotation.z = a;
        wings[1].rotation.z = -a;
        tail.forEach((seg, i) => (seg.rotation.y = Math.sin(t * 2.2 - i * 0.8) * 0.26 - roll * 0.12));
        head.rotation.x = Math.sin(t * 1.3) * 0.06 - b * 0.12;
        fire.emissiveIntensity = 0.9 + Math.sin(t * 3) * 0.3 + b * 1.4;
      },
      [0, 1.0, 0.4, 0.9],
    );
    g.add(mesh(new THREE.CapsuleGeometry(0.72, 3.0, 4, 8), hide, 0, 0.1, 0, Math.PI / 2));
    g.add(mesh(new THREE.CapsuleGeometry(0.5, 2.4, 4, 8), belly, 0, -0.32, 0.1, Math.PI / 2));
    g.add(mesh(new THREE.SphereGeometry(0.42, 8, 6), fire, 0, 0.12, 1.4));
    // Neck and head.
    g.add(mesh(new THREE.ConeGeometry(0.46, 2.0, 6), hide, 0, 0.7, 2.7, Math.PI / 2 - 0.5));
    head = new THREE.Group();
    head.position.set(0, 1.25, 3.7);
    head.add(mesh(new THREE.ConeGeometry(0.46, 1.5, 6), hide, 0, 0, 0.5, Math.PI / 2));
    head.add(mesh(new THREE.BoxGeometry(0.5, 0.12, 0.7), belly, 0, -0.22, 0.3));
    for (const side of [-1, 1]) {
      head.add(mesh(new THREE.ConeGeometry(0.1, 0.8, 4), brass, side * 0.26, 0.38, -0.25, -0.9));
      head.add(mesh(new THREE.SphereGeometry(0.09, 6, 5), fire, side * 0.24, 0.16, 0.2));
    }
    g.add(head);
    // Wings: a membrane stretched on three finger bones.
    for (const side of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(side * 0.55, 0.62, 0.4);
      w.add(tri([0, 0, 1.2], [side * 5.8, 0.5, 0.4], [0, 0, -1.7], wingMat));
      w.add(tri([side * 5.8, 0.5, 0.4], [side * 3.6, 0.2, -2.8], [0, 0, -1.7], hide));
      w.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, 6, 5), hide, side * 2.9, 0.25, 0.4, 0, 0, Math.PI / 2));
      w.add(mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.4, 5), hide, side * 2.3, 0.1, -1.0, 0, 0.35 * side, Math.PI / 2));
      g.add(w);
      wings.push(w);
    }
    // Tail: five segments, each carrying the next, so the sway travels.
    let parent: THREE.Object3D = g;
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? 0.1 : 0, i === 0 ? -2.4 : -1.5);
      seg.add(mesh(new THREE.ConeGeometry(0.46 - i * 0.07, 1.9, 6, 1).translate(0, 0.95, 0), hide, 0, 0, 0, -Math.PI / 2));
      if (i % 2 === 0) seg.add(mesh(new THREE.ConeGeometry(0.12, 0.5, 4), brass, 0, 0.4 - i * 0.05, -0.3));
      parent.add(seg);
      tail.push(seg);
      parent = seg;
    }
    (parent as THREE.Group).add(tri([0, 0, -1.9], [0.8, 0, -2.9], [-0.8, 0, -2.9], wingMat));
  }

  // 8 Still: a lantern orb and two slow halos.
  {
    const halos: THREE.Object3D[] = [];
    const g = add(
      (t) => {
        halos.forEach((h, i) => {
          h.rotation.x = t * (0.5 + i * 0.3);
          h.rotation.z = t * (0.3 - i * 0.2);
        });
      },
      [0, 1.3, 0, 0.7],
    );
    g.add(mesh(new THREE.IcosahedronGeometry(0.9, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: accent, emissiveIntensity: 1.2, flatShading: true })));
    for (let i = 0; i < 2; i++) {
      const h = mesh(new THREE.TorusGeometry(1.7 + i * 0.8, 0.05, 5, 36), trimMat);
      g.add(h);
      halos.push(h);
    }
  }

  // 9 Ink: a calligraphy gull. Two swept brush-strokes for wings, a vermilion seal on the tail.
  {
    const wings: THREE.Object3D[] = [];
    const ink = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 0.9, flatShading: true, side: THREE.DoubleSide });
    const g = add(
      (_t, s, sp) => {
        const a = Math.sin(s * (2 + sp * 3)) * (0.3 + sp * 0.2);
        wings.forEach((w, i) => (w.rotation.z = (i === 0 ? 1 : -1) * a));
      },
      [0, 0.75, 0, 0.9],
    );
    g.add(mesh(new THREE.ConeGeometry(0.4, 3, 5), ink, 0, 0.1, 0.1, Math.PI / 2));
    g.add(mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), wingMat, 0, 0.32, -1.6));
    for (const side of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(0, 0.3, 0);
      w.add(tri([0, 0, 1.2], [side * 5.2, 0.1, -1.6], [0, 0, -1.2], ink));
      w.add(tri([side * 2.6, 0.05, -0.2], [side * 5.2, 0.1, -1.6], [side * 3.6, 0.05, -2.6], ink));
      g.add(w);
      wings.push(w);
    }
  }

  // 10 Aurora: a light sled. A crystal hull and ribbon wings that ripple like the sky.
  {
    const ribbons: THREE.Object3D[] = [];
    const sheet = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, flatShading: true });
    const g = add(
      (t, s, sp) => {
        ribbons.forEach((r, i) => {
          r.rotation.z = Math.sin(t * (1.4 + sp) + i * 0.9) * 0.22 * (i % 2 ? 1 : -1);
          r.rotation.y = Math.sin(t * 0.8 + i) * 0.08;
        });
        void s;
      },
      [0, 0.7, 0.1, 0.8],
    );
    g.add(mesh(new THREE.OctahedronGeometry(0.7, 0).scale(0.8, 0.45, 2.4), new THREE.MeshStandardMaterial({ color: 0xeafcff, emissive: accent, emissiveIntensity: 0.5, flatShading: true })));
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? 1 : -1;
      const r = new THREE.Group();
      r.position.set(0, 0.2, 0.9 - i * 0.55);
      r.add(tri([0, 0, 0.8], [side * (3.6 - i * 0.4), 0.1, -0.2], [0, 0, -0.9], sheet));
      g.add(r);
      ribbons.push(r);
    }
  }

  // The rider: shared, moved to each craft's seat.
  const rider = new THREE.Group();
  const jacket = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.7, flatShading: true });
  rider.add(mesh(new THREE.CapsuleGeometry(0.28, 0.7, 3, 6), jacket, 0, 0, 0, 1.1));
  rider.add(mesh(new THREE.IcosahedronGeometry(0.28, 0), hull, 0, 0.28, 0.45));
  rider.add(mesh(new THREE.BoxGeometry(0.5, 0.1, 0.12), trimMat, 0, 0.32, 0.68));
  pose.add(rider);

  // The scarf: a ribbon strip whose points trail the rider.
  const N = 12;
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  sg.setIndex(idx);
  const scarf = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, toneMapped: false }));
  scarf.frustumCulled = false;

  let pop = 1;
  /** The Ink Gardens and the Aurora Reach each have their own craft (9 and 10); the Still Point keeps form 8. */
  const srcOf = (k: number): number => (k === PLACE_COUNT - 1 ? 8 : k === 8 ? 9 : k === 9 ? 10 : k === 10 ? 2 : k === 11 ? 6 : k);
  const api: Forms = {
    group,
    pose,
    scarf,
    wingMat,
    trimMat,
    current: -1,
    set(i: number) {
      const k = Math.max(0, Math.min(PLACE_COUNT - 1, i));
      if (k === api.current) return;
      api.current = k;
      const src = srcOf(k);
      forms.forEach((f, n) => (f.visible = n === src));
      const [x, y, z, lean] = riderAt[src];
      rider.position.set(x, y, z);
      rider.rotation.x = lean - 1.0;
      pop = 0;
    },
    animate(dt, time, step, speed01, boost, roll) {
      const k = api.current;
      if (k < 0) return;
      anims[srcOf(k)](time, step, speed01, boost, roll);
      pop = Math.min(1, pop + dt / 0.7);
      pose.scale.setScalar(Math.max(0.05, outBack(pop)));
    },
  };
  api.set(0);
  return api;
}
