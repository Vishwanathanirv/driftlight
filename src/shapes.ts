import * as THREE from "three";
import { PLACES } from "./places";

const std = (color: number | THREE.Color, o: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...o });
const glow = (c: number | string): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  return o;
};

/** The character each place's Keeper takes: built from a handful of flat shapes. */
export function buildKeeper(i: number): THREE.Group {
  const g = new THREE.Group();
  const acc = new THREE.Color(PLACES[i].accent);
  switch (i) {
    case 0: {
      // A paper crane the size of a house.
      const paper = std(0xfaf5e8, { side: THREE.DoubleSide });
      const body = mesh(new THREE.OctahedronGeometry(1, 0).scale(1.3, 0.7, 2.6), paper);
      const wl = mesh(new THREE.ConeGeometry(1.5, 5.5, 3).rotateZ(Math.PI / 2).rotateX(0.2).scale(1, 0.12, 1), std(0xe8dfc8, { side: THREE.DoubleSide }), -3.4, 0.6, 0);
      const wr = wl.clone();
      wr.position.x = 3.4;
      wr.scale.x = -1;
      const neck = mesh(new THREE.ConeGeometry(0.4, 3.4, 3).rotateX(-0.6), paper, 0, 1.6, 2.6);
      const dot = mesh(new THREE.IcosahedronGeometry(0.28, 0), std(0xe2553d), 0, 3.2, 3.8);
      g.add(body, wl, wr, neck, dot);
      g.userData.flap = [wl, wr];
      break;
    }
    case 1: {
      const core = mesh(new THREE.IcosahedronGeometry(2.2, 1), glow(0xbfffe6));
      const halo = mesh(new THREE.IcosahedronGeometry(3.6, 1), new THREE.MeshBasicMaterial({ color: acc, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
      g.add(core, halo);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const t = mesh(new THREE.ConeGeometry(0.22, 3.4, 4), glow(0x9dffd8), Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0);
        t.rotation.z = a - Math.PI / 2;
        g.add(t);
      }
      break;
    }
    case 2: {
      const prism = mesh(new THREE.OctahedronGeometry(3.2, 0).scale(0.8, 1.5, 0.8), std(0xe6dcff, { emissive: acc, emissiveIntensity: 0.5, transparent: true, opacity: 0.85, roughness: 0.1, metalness: 0.4 }));
      const ring = mesh(new THREE.TorusGeometry(4.6, 0.12, 6, 32), glow(0xffd0f4));
      ring.rotation.x = 1.2;
      g.add(prism, ring);
      g.userData.spin = [ring];
      break;
    }
    case 3: {
      const robe = mesh(new THREE.CylinderGeometry(0.8, 2.2, 5, 6), std(0xcdbd98));
      const head = mesh(new THREE.IcosahedronGeometry(1.1, 0), std(0xf4ecd8), 0, 3.4, 0);
      const book = mesh(new THREE.BoxGeometry(2.2, 0.4, 1.6), std(0x8a3a2a), 0, 3.6 + 1.6, 0);
      const book2 = mesh(new THREE.BoxGeometry(2, 0.35, 1.5), std(0x2a4a6a), 0, 4.2 + 1.6, 0);
      const lamp = mesh(new THREE.IcosahedronGeometry(0.5, 0), glow(0xffd27a), 2.2, 3.8, 0);
      g.add(robe, head, book, book2, lamp);
      break;
    }
    case 4: {
      const body = mesh(new THREE.BoxGeometry(3, 3.4, 2.4), std(0xb98a48, { metalness: 0.6, roughness: 0.4 }));
      const head = mesh(new THREE.SphereGeometry(1.4, 8, 6), std(0xd0a860, { metalness: 0.6, roughness: 0.35 }), 0, 3, 0);
      const eye = mesh(new THREE.IcosahedronGeometry(0.34, 0), glow(0xffcf5a), 0, 3.1, 1.3);
      const cog = mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.3, 10), std(0x8a6a38, { metalness: 0.6 }), 0, 0, 1.35);
      cog.rotation.x = Math.PI / 2;
      g.add(body, head, eye, cog);
      g.userData.spin = [cog];
      break;
    }
    case 5: {
      const fish = new THREE.MeshBasicMaterial({ color: 0x35f0ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
      const body = mesh(new THREE.SphereGeometry(2, 10, 6).scale(1, 0.7, 2.4), fish);
      const tail = mesh(new THREE.ConeGeometry(1.6, 3, 4).rotateX(-Math.PI / 2).scale(1, 0.2, 1), fish, 0, 0, -5);
      const fin = mesh(new THREE.ConeGeometry(0.9, 2.2, 3).scale(0.2, 1, 1), new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 1.6, -0.4);
      g.add(body, tail, fin);
      g.userData.wag = [tail];
      break;
    }
    default: {
      for (let k = 0; k < 3; k++) {
        const r = mesh(new THREE.TorusGeometry(2.4 + k * 1.3, 0.1, 6, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 - k * 0.15 }));
        r.rotation.set(k * 0.9, k * 0.5, 0);
        g.add(r);
      }
      g.add(mesh(new THREE.IcosahedronGeometry(1.1, 1), glow(0xffffff)));
      g.userData.spin = g.children.slice(0, 3);
    }
  }
  g.scale.setScalar(3.2);
  return g;
}

/** A landmark: one of a few large silhouettes in the place's own colours, so each find looks like it belongs. */
export function buildLandmark(i: number, k: number): THREE.Group {
  const g = new THREE.Group();
  const p = PLACES[i];
  const base = new THREE.Color(p.ground[1]).lerp(new THREE.Color(p.ground[0]), 0.3);
  const dark = new THREE.Color(p.ground[2]);
  const acc = new THREE.Color(p.accent);
  const body = std(base, { emissive: acc, emissiveIntensity: 0.06 });
  const shade = std(dark);
  const lit = new THREE.MeshBasicMaterial({ color: acc, toneMapped: false });
  const kind = (k + i * 2) % 6;
  switch (kind) {
    case 0: {
      // An arch.
      g.add(mesh(new THREE.BoxGeometry(5, 34, 5), body, -14, 17, 0), mesh(new THREE.BoxGeometry(5, 34, 5), body, 14, 17, 0), mesh(new THREE.BoxGeometry(37, 6, 6), shade, 0, 36, 0), mesh(new THREE.IcosahedronGeometry(2.2, 0), lit, 0, 30, 0));
      break;
    }
    case 1: {
      // A stack of discs: a spire.
      for (let n = 0; n < 7; n++) g.add(mesh(new THREE.CylinderGeometry(15 - n * 1.8, 17 - n * 1.8, 5.5, 8), n % 2 ? shade : body, 0, 3 + n * 5.5, 0));
      g.add(mesh(new THREE.OctahedronGeometry(3.6, 0), lit, 0, 46, 0));
      break;
    }
    case 2: {
      // A standing ring around a lit seed.
      const ring = mesh(new THREE.TorusGeometry(20, 1.6, 8, 36), body, 0, 26, 0);
      g.add(ring, mesh(new THREE.IcosahedronGeometry(3.4, 1), lit, 0, 26, 0), mesh(new THREE.CylinderGeometry(3, 5, 10, 6), shade, 0, 5, 0));
      g.userData.spin = [ring];
      break;
    }
    case 3: {
      // Leaning slabs.
      for (let n = 0; n < 5; n++) {
        const s = mesh(new THREE.BoxGeometry(7, 26 + n * 6, 3), n % 2 ? shade : body, (n - 2) * 8, (26 + n * 6) / 2, n * 1.2);
        s.rotation.z = (n - 2) * 0.12;
        g.add(s);
      }
      g.add(mesh(new THREE.IcosahedronGeometry(2.2, 0), lit, 0, 50, 3));
      break;
    }
    case 4: {
      // A dome on legs.
      for (let n = 0; n < 4; n++) {
        const a = (n / 4) * Math.PI * 2 + 0.7;
        g.add(mesh(new THREE.CylinderGeometry(1.4, 2, 24, 5), shade, Math.cos(a) * 12, 12, Math.sin(a) * 12));
      }
      g.add(mesh(new THREE.SphereGeometry(15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), body, 0, 24, 0), mesh(new THREE.IcosahedronGeometry(2.6, 0), lit, 0, 42, 0));
      break;
    }
    default: {
      // A tall obelisk with a floating crown.
      g.add(mesh(new THREE.CylinderGeometry(2.2, 6, 52, 4), body, 0, 26, 0));
      const crown = mesh(new THREE.OctahedronGeometry(5, 0), lit, 0, 64, 0);
      g.add(crown);
      g.userData.spin = [crown];
    }
  }
  g.scale.setScalar(1.5);
  g.rotation.y = (i * 7 + k * 13) % 6;
  return g;
}

export { glow, std };
