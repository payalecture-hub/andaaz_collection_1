import * as THREE from "three";
import { config } from "../engine/settings.js";
import { matte, glow, shade, softDot } from "../engine/look.js";

const { clamp } = THREE.MathUtils;

// What the character wears on its head: `player.hat` in game/level.js.
const HATS = {
  none: () => {},
  // A little two-leaf sprout that trails behind when running.
  sprout(part, palette) {
    const green = matte(palette.leaf);
    part(new THREE.CylinderGeometry(0.022, 0.03, 0.22, 5), green, 0, 0.1, 0);
    [-1, 1].forEach((s) => {
      const leaf = part(new THREE.SphereGeometry(0.13, 10, 6), green, s * 0.12, 0.23, 0);
      leaf.scale.set(1, 0.28, 0.6);
      leaf.rotation.z = s * 0.45;
    });
  },
  antenna(part, palette) {
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 5), matte("#232b3a"), 0, 0.13, 0);
    part(new THREE.SphereGeometry(0.07, 10, 8), glow(palette.accent), 0, 0.31, 0);
  },
  ears(part, palette) {
    [-1, 1].forEach((s) => { part(new THREE.ConeGeometry(0.11, 0.24, 4), matte(shade(palette.player, -0.1)), s * 0.2, 0.04, 0).rotation.z = -s * 0.3; });
  },
  crown(part, palette) {
    part(new THREE.CylinderGeometry(0.2, 0.17, 0.12, 10, 1, true), matte(palette.accent, { side: THREE.DoubleSide }), 0, 0.03, 0);
    for (let i = 0; i < 5; i++) part(new THREE.ConeGeometry(0.05, 0.12, 4), matte(palette.accent), Math.cos(i * 1.257) * 0.18, 0.14, Math.sin(i * 1.257) * 0.18);
  },
  cap(part, palette) {
    part(new THREE.SphereGeometry(0.33, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), matte(palette.accent), 0, -0.12, 0);
    part(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12), matte(palette.accent), 0, -0.1, -0.3);
  },
};

// Builds the character from primitives. Front is -z, feet are at y = 0.
function buildCharacter(palette) {
  const { playerRadius: r, playerHeight: h } = config;
  const mesh = new THREE.Group(), lean = new THREE.Group(), squash = new THREE.Group();
  const skin = matte(palette.player), ink = matte("#232b3a"), limb = matte(shade(palette.player, -0.1));
  const part = (geometry, material, x, y, z, parent = squash) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const lift = 0.12; // the body sits this far above the ground, on its feet
  const br = r * 0.95;
  part(new THREE.CapsuleGeometry(br, h - lift - br * 2, 6, 18), skin, 0, (h + lift) / 2, 0);
  part(new THREE.SphereGeometry(br * 0.72, 16, 12), matte(palette.belly), 0, h * 0.4, -br * 0.6).scale.set(1, 1.05, 0.5);

  const eyeGeo = new THREE.SphereGeometry(0.075, 12, 10);
  const eyes = [-0.15, 0.15].map((x) => {
    const eye = part(eyeGeo, ink, x, h * 0.68, -br * 0.9);
    part(new THREE.SphereGeometry(0.026, 8, 6), glow("#fff"), 0.02, 0.03, -0.06, eye).castShadow = false;
    return eye;
  });
  const arms = [-1, 1].map((s) => part(new THREE.SphereGeometry(0.1, 10, 8), limb, s * (br + 0.04), h * 0.44, 0));

  const sprout = new THREE.Group();
  sprout.position.y = h - 0.03;
  (HATS[config.player.hat] ?? HATS.none)((geometry, material, x, y, z) => part(geometry, material, x, y, z, sprout), palette);
  squash.add(sprout);

  const footGeo = new THREE.SphereGeometry(0.15, 12, 8);
  const feet = [-1, 1].map((s) => {
    const foot = part(footGeo, limb, s * 0.19, 0.09, -0.03, lean);
    foot.scale.set(1, 0.62, 1.35);
    return foot;
  });
  lean.add(squash);
  mesh.add(lean);
  return { mesh, squash, lean, feet, arms, eyes, sprout };
}

// The player: movement, jumping, collisions and all the animation that sells it. Leave alone:
// speed, jump, double jump, lives, hat and colour are set under `player` in game/level.js.
// position is at the feet. Set onJump / onLand to react with sound and particles.
export function createPlayer(scene, palette) {
  const { playerRadius: r, playerHeight: h } = config;
  const settings = config.player;
  if (settings.color) palette = { ...palette, player: settings.color };
  const { mesh, squash, lean, feet, arms, eyes, sprout } = buildCharacter(palette);
  const armY = arms[0].position.y;
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(r * 1.5, 20).rotateX(-Math.PI / 2),
    glow("#0a1020", { map: softDot(), transparent: true, depthWrite: false }),
  );
  mesh.visible = config.camera.mode !== "first";
  scene.add(mesh, blob);

  const player = {
    position: new THREE.Vector3(), velocity: new THREE.Vector3(), onGround: false, mesh,
    ground: null, // the solid stood on: ground.piece is the level piece
    stun: 0, // seconds without steering, after being knocked
    onJump: () => {}, onLand: () => {},
    reset, update, animate,
  };
  const p = player.position, v = player.velocity;
  let coyote = 0, buffer = 0, rising = false, airJumps = 0; // jump helpers
  let spring = 0, springVel = 0, stride = 0, clock = 0; // animation state

  // Puts the player at [x, y, z], standing still.
  function reset(at) {
    p.set(at[0], at[1] + 0.02, at[2]);
    v.set(0, 0, 0);
    coyote = buffer = player.stun = 0;
    player.ground = null;
    mesh.rotation.y = 0;
    mesh.position.copy(p);
  }

  const topOf = (b) => (b.top ? b.top(p.x, p.z) : b.max.y);
  // The tiny margin keeps a body that is exactly touching a side from counting as inside it.
  const near = 1e-4;
  const above = (b) => p.x + r > b.min.x + near && p.x - r < b.max.x - near && p.z + r > b.min.z + near && p.z - r < b.max.z - near;
  const overlaps = (b) => above(b) && p.y + h > b.min.y + near && p.y < topOf(b) - near;
  function land(b) {
    p.y = topOf(b);
    player.onGround = true;
    player.ground = b;
  }

  // Move along one axis, then push back out of any solid we ended up inside.
  function moveAxis(axis, amount, solids) {
    if (!amount) return;
    p[axis] += amount;
    for (const b of solids) {
      if (!overlaps(b)) continue;
      if (axis === "y") {
        if (amount > 0) p.y = b.min.y - h;
        else land(b);
        v.y = 0;
      } else if (topOf(b) - p.y <= config.stepHeight && v.y <= 0.01) {
        land(b); // low ledges and slopes are walked up
      } else {
        p[axis] = amount > 0 ? b.min[axis] - r : b.max[axis] + r;
        v[axis] = 0;
      }
    }
  }

  // A moving piece may have slid into the player: push out along the shallowest side.
  function pushOut(solids) {
    for (const b of solids) {
      if (!b.piece?.move || !overlaps(b)) continue;
      const up = topOf(b) - p.y, down = p.y + h - b.min.y;
      const left = p.x + r - b.min.x, right = b.max.x - (p.x - r), back = p.z + r - b.min.z, front = b.max.z - (p.z - r);
      const least = Math.min(up, down, left, right, back, front);
      if (up <= Math.max(least, 0.5)) land(b);
      else if (least === down) p.y = b.min.y - h;
      else if (least === left) p.x = b.min.x - r;
      else if (least === right) p.x = b.max.x + r;
      else if (least === back) p.z = b.min.z - r;
      else p.z = b.max.z + r;
    }
  }

  // Walking down a slope or a small step keeps the feet on the ground instead of hopping.
  function stayGrounded(solids) {
    let best = null, height = -Infinity;
    for (const b of solids) {
      const top = topOf(b);
      if (above(b) && top <= p.y + 0.001 && top >= p.y - config.stepHeight && top > height) { best = b; height = top; }
    }
    if (best) { land(best); v.y = 0; }
  }

  // input: from engine/input.js; yaw: camera yaw, so "forward" means away from the camera.
  function update(dt, input, yaw, solids) {
    const m = input.move;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    if (player.ground?.piece?.move) p.add(player.ground.piece.delta); // ride moving platforms
    pushOut(solids);

    // Ease towards the wanted speed instead of snapping, with less control in the air.
    player.stun = Math.max(player.stun - dt, 0);
    const steer = player.stun > 0 ? 0 : 1;
    const dx = (-sin * m.y + cos * m.x) * settings.speed * steer - v.x;
    const dz = (-cos * m.y - sin * m.x) * settings.speed * steer - v.z;
    const gap = Math.hypot(dx, dz);
    const step = Math.min(gap, (player.stun > 0 ? 6 : player.onGround ? config.groundAccel : config.airAccel) * dt);
    if (gap > 0) { v.x += (dx / gap) * step; v.z += (dz / gap) * step; }

    // Coyote time and jump buffering: a press slightly too late or too early still jumps.
    // doubleJump gives extra jumps in the air.
    if (player.onGround) airJumps = Number(settings.doubleJump);
    coyote = player.onGround ? config.coyoteTime : coyote - dt;
    buffer = input.takeJump() ? config.jumpBuffer : buffer - dt;
    if (buffer > 0 && settings.jump > 0 && (coyote > 0 || airJumps > 0)) {
      if (coyote <= 0) airJumps--;
      v.y = settings.jump;
      buffer = coyote = 0;
      rising = true;
      springVel = config.jumpStretch;
      player.onGround = false;
      player.onJump();
    }
    if (rising && (!input.jumpHeld || v.y <= 0)) { // let go early for a short hop
      if (v.y > 0) v.y *= config.jumpCut;
      rising = false;
    }
    v.y = Math.max(v.y - config.gravity * (v.y < 0 ? config.fallGravity : 1) * dt, -config.maxFall);

    // Small sub-steps so a fast fall never passes through a thin platform.
    const wasOnGround = player.onGround, fallSpeed = -v.y;
    player.onGround = false;
    player.ground = null;
    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) * dt) / 0.2));
    for (let i = 0; i < steps; i++) {
      moveAxis("x", (v.x * dt) / steps, solids);
      moveAxis("z", (v.z * dt) / steps, solids);
      moveAxis("y", (v.y * dt) / steps, solids);
    }
    if (!player.onGround && wasOnGround && v.y <= 0) stayGrounded(solids);
    if (player.onGround && !wasOnGround && fallSpeed > 3) {
      springVel = -Math.min(fallSpeed, 20) * config.landSquash;
      player.onLand(fallSpeed);
    }
    animate(dt, solids);
  }

  // Everything visual: facing, lean, squash and stretch, running feet, blink and the blob shadow.
  function animate(dt, solids) {
    const speed = Math.hypot(v.x, v.z);
    const run = player.onGround ? Math.min(speed / settings.speed, 1) : 0;
    const ease = 1 - Math.exp(-10 * dt);
    clock += dt;

    let turning = 0;
    if (speed > 0.6) {
      const want = Math.atan2(-v.x, -v.z);
      turning = THREE.MathUtils.euclideanModulo(want - mesh.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      mesh.rotation.y += turning * (1 - Math.exp(-config.turnSpeed * dt));
    }
    lean.rotation.x += (-Math.min(speed / settings.speed, 1.5) * config.lean - lean.rotation.x) * ease;
    lean.rotation.z += (clamp(turning, -1, 1) * config.lean * 1.4 - lean.rotation.z) * ease;

    // A damped spring drives squash and stretch; volume is kept by widening as it flattens.
    springVel += (-config.springStiffness * spring - config.springDamping * springVel) * dt;
    spring += springVel * dt;
    const air = player.onGround ? 0 : Math.min(Math.abs(v.y) * config.airStretch, 0.22);
    const tall = clamp(1 + spring + air, 0.6, 1.45);
    squash.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));

    stride += speed * dt * config.stepRate * (player.onGround ? 1 : 0.3);
    feet.forEach((foot, i) => {
      const a = stride + i * Math.PI;
      foot.position.y = 0.09 + (player.onGround ? Math.max(0, Math.sin(a)) * 0.17 * run : 0.1);
      foot.position.z = -0.03 - Math.cos(a) * 0.17 * run;
    });
    arms.forEach((arm, i) => {
      arm.position.z = Math.cos(stride + i * Math.PI) * 0.15 * run;
      arm.position.y += (armY + (player.onGround ? 0 : 0.16) - arm.position.y) * ease;
    });
    squash.position.y = Math.abs(Math.sin(stride)) * 0.05 * run + Math.sin(clock * 2.4) * 0.012;
    sprout.rotation.x = clamp(run * 0.5 - springVel * 0.05, -0.7, 0.9);
    eyes.forEach((eye) => eye.scale.set(1, clock % 3.6 < 0.12 ? 0.15 : 1.3, 1));
    mesh.position.copy(p);

    // Blob shadow on whatever is directly below: it shows where a jump will land.
    let ground = -Infinity;
    for (const b of solids) {
      const top = topOf(b);
      const under = p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && top <= p.y + 0.1;
      if (under && top > ground) ground = top;
    }
    const size = Math.max(0.3, 1 - (p.y - ground) * 0.1);
    blob.visible = ground > -Infinity;
    blob.position.set(p.x, ground + 0.04, p.z);
    blob.scale.setScalar(size);
    blob.material.opacity = config.blobOpacity * size;
  }

  return player;
}
