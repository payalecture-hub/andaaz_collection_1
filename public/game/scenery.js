import * as THREE from "three";
import { config } from "../engine/settings.js";
import { shade, matte, facet, instances } from "../engine/look.js";

// Background scenery, placed automatically: grass tufts and flowers on ground-coloured platforms,
// drifting clouds and far-off islands. Amounts come from `scenery` in game/level.js. Leave alone.
export function createScenery(scene, palette, pieces, size, rand) {
  const between = (a, b) => a + rand() * (b - a);
  const spin = () => [0, rand() * 7, 0];
  const { clouds: cloudCount, islands, grass } = config.scenery;
  const blobs = [], rocks = [], tufts = [], puffs = [];
  const centre = size.getCenter(new THREE.Vector3());
  const reach = Math.hypot(size.max.x - size.min.x, size.max.z - size.min.z) / 2;

  for (const piece of pieces) {
    if (!grass || !piece.grassy || piece.move) continue;
    const [w, , d] = piece.data.size ?? [4, 1, 4], [x, y, z] = piece.data.at;
    const count = Math.min(Math.floor(w * d * config.tuftDensity), 90);
    for (let i = 0; i < count; i++) {
      const at = [x + between(-0.5, 0.5) * (w - 1), y, z + between(-0.5, 0.5) * (d - 1)];
      if (i % 7 === 0) {
        blobs.push({ at: [at[0], at[1] + 0.07, at[2]], scale: [0.09, 0.06, 0.09], color: i % 2 ? palette.belly : palette.accent });
      } else {
        const s = between(0.5, 1.1);
        tufts.push({ at: [at[0], at[1] + 0.13 * s, at[2]], scale: s, turn: spin(), color: shade(palette.ground, between(-0.09, -0.02)) });
      }
    }
  }

  // Far-off floating islands, outside the play area, for a sense of depth.
  for (let i = 0; i < islands; i++) {
    const angle = rand() * 7, far = reach + between(22, 70), s = between(1.6, 4.5);
    const at = [centre.x + Math.cos(angle) * far, centre.y + between(-14, 7), centre.z + Math.sin(angle) * far];
    rocks.push({ at, scale: [s, s * 1.25, s], turn: spin(), color: shade(palette.earth, -0.05) });
    blobs.push({ at: [at[0], at[1] + s * 0.6, at[2]], scale: [s, s * 0.3, s], color: shade(palette.ground, -0.04) });
  }

  // Clouds: a few squashed puffs each, on a slowly turning ring.
  for (let i = 0; i < cloudCount; i++) {
    const angle = rand() * 7, far = reach + between(20, 75), y = between(0, 24), big = between(2.2, 4.5);
    for (let n = 0, count = 3 + Math.floor(rand() * 3); n < count; n++) {
      const along = (n - (count - 1) / 2) * big * 0.75;
      const scale = big * between(0.7, 1) * (1 - Math.abs(along) / (big * 3));
      puffs.push({
        at: [Math.cos(angle) * far - Math.sin(angle) * along, y + between(-0.2, 0.3) * big, Math.sin(angle) * far + Math.cos(angle) * along],
        scale: [scale, scale * 0.6, scale],
      });
    }
  }

  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const clouds = instances(blobGeo, matte(palette.cloud, { emissive: palette.cloud, emissiveIntensity: 0.35 }), puffs, false);
  clouds.position.set(centre.x, centre.y, centre.z);
  const tuftMesh = instances(new THREE.ConeGeometry(0.09, 0.26, 4), facet(), tufts, false);
  tuftMesh.receiveShadow = true;
  scene.add(instances(blobGeo, facet(), blobs), instances(new THREE.DodecahedronGeometry(0.6, 0), facet(), rocks), tuftMesh, clouds);
  return { update: (time) => { clouds.rotation.y = time * 0.006; } };
}
