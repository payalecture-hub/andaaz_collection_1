import * as THREE from "three";
import { config } from "./settings.js";
import { col, glow } from "./look.js";

// A pool of bright low-poly specks drawn in one call. burst() makes dust, sparkles and pops.
export function createParticles(scene) {
  const limit = config.particleLimit;
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), glow("#fff"), limit);
  mesh.frustumCulled = false;
  const pool = Array.from({ length: limit }, () => ({
    life: 0, span: 1, size: 0, gravity: 0, drag: 0, p: new THREE.Vector3(), v: new THREE.Vector3(),
  }));
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let next = 0;
  for (let i = 0; i < limit; i++) mesh.setColorAt(i, tint);
  scene.add(mesh);

  // at: THREE.Vector3. options: count, color (or list of colours), speed, up, spread, size, life, gravity, drag
  function burst(at, options = {}) {
    const { count = 10, color = "#fff", speed = 3, up = 1, spread = 0.2, size = 0.12, life = 0.5, gravity = 6, drag = 2 } = options;
    const colors = [].concat(color);
    for (let n = 0; n < count; n++) {
      const i = next;
      const s = pool[i];
      next = (next + 1) % limit;
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.5 + Math.random() * 0.5);
      s.p.set(at.x + Math.cos(angle) * spread, at.y, at.z + Math.sin(angle) * spread);
      s.v.set(Math.cos(angle) * push, up * (0.4 + Math.random() * 0.6), Math.sin(angle) * push);
      s.life = s.span = life * (0.6 + Math.random() * 0.4);
      s.size = size * (0.6 + Math.random() * 0.6);
      s.gravity = gravity;
      s.drag = drag;
      mesh.setColorAt(i, tint.set(col(colors[n % colors.length])));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    pool.forEach((s, i) => {
      if (s.life > 0) {
        s.life -= dt;
        s.v.multiplyScalar(Math.max(0, 1 - s.drag * dt));
        s.v.y -= s.gravity * dt;
        s.p.addScaledVector(s.v, dt);
      }
      const t = Math.max(s.life / s.span, 0);
      dummy.position.copy(s.p);
      dummy.scale.setScalar(s.size * Math.sin(Math.min(t * 1.4, 1) * Math.PI * 0.5) * (t > 0 ? 1 : 0));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { burst, update };
}
