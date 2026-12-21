// The piece presets a level is made of, and the kit they are built with. Leave alone:
// the README lists every preset and option, and new piece types go in game/custom.js.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { config } from "../engine/settings.js";
import { col, shade, matte, glow, roundedBox, paint, softDot, seeded } from "../engine/look.js";

const FLOAT = 1.1; // pickups hover this far above their `at`

// Helpers for building pieces from coloured primitives. Also handed to game/custom.js.
export function createKit(palette) {
  const materials = {
    matte: matte("#fff", { vertexColors: true }),
    facet: matte("#fff", { vertexColors: true, flatShading: true }),
    glow: glow("#fff", { vertexColors: true, toneMapped: false }),
  };
  const matrix = new THREE.Matrix4(), turnQ = new THREE.Quaternion(), euler = new THREE.Euler();
  const three = (v) => new THREE.Vector3(...(typeof v === "number" ? [v, v, v] : v));
  const kit = {
    THREE, palette,
    rand: seeded(config.scenery.seed),
    // A palette name ("ground", "stone", "wood", "accent", "danger" ...) or any CSS colour.
    color: (name, fallback = "stone") => col(palette[name ?? fallback] ?? name),
    // One coloured shape. color is a name, a CSS colour, or pick(position, normal) returning a colour.
    part(geometry, color, at = [0, 0, 0], scale = 1, turn = [0, 0, 0]) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      g.deleteAttribute("uv");
      const flat = typeof color === "function" ? null : kit.color(color);
      paint(g, flat ? () => flat : color);
      return g.applyMatrix4(matrix.compose(three(at), turnQ.setFromEuler(euler.set(...turn)), three(scale)));
    },
    box: (w, h, d, color, at, turn) => kit.part(roundedBox(w, h, d), color, at, 1, turn),
    ball: (r, color, at, scale) => kit.part(new THREE.IcosahedronGeometry(r, 1), color, at, scale),
    cylinder: (r, h, color, at, turn) => kit.part(new THREE.CylinderGeometry(r, r, h, 12), color, at, 1, turn),
    cone: (r, h, color, at, turn) => kit.part(new THREE.ConeGeometry(r, h, 8), color, at, 1, turn),
    // Joins parts into one mesh. kind: "matte" (smooth), "facet" (low-poly) or "glow" (unlit, bright).
    mesh(parts, kind = "matte") {
      const mesh = new THREE.Mesh(mergeGeometries([].concat(parts)), materials[kind]);
      mesh.castShadow = mesh.receiveShadow = kind !== "glow";
      return mesh;
    },
    group: (...children) => new THREE.Group().add(...children),
    halo(color, size) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: softDot(), color: kit.color(color), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      sprite.scale.setScalar(size);
      return sprite;
    },
    // Collision boxes relative to `at`: under() hangs below it (things you stand on), on() stands on it.
    under: (w, h, d) => ({ min: [-w / 2, -h, -d / 2], max: [w / 2, 0, d / 2] }),
    on: (w, h, d) => ({ min: [-w / 2, 0, -d / 2], max: [w / 2, h, d / 2] }),
  };
  return kit;
}

// Slightly darker squares on a platform top.
function checker(w, d, edge, size) {
  const pos = [];
  const x1 = w / 2 - edge, z1 = d / 2 - edge;
  for (let i = Math.floor(-x1 / size); i * size < x1; i++) {
    for (let j = Math.floor(-z1 / size); j * size < z1; j++) {
      if ((i + j) & 1) continue;
      const ax = Math.max(i * size, -x1), bx = Math.min((i + 1) * size, x1);
      const az = Math.max(j * size, -z1), bz = Math.min((j + 1) * size, z1);
      pos.push(ax, 0.012, az, ax, 0.012, bz, bx, 0.012, bz, ax, 0.012, az, bx, 0.012, bz, bx, 0.012, az);
    }
  }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// A plain solid block. dir -1: `at` is the top face (stand on it). dir 1: `at` is the base (it stands there).
function slab(d, kit, dir, fallback, size) {
  const [w, h, dp] = d.size ?? size;
  const top = kit.color(d.color, fallback), dark = shade(top, -0.16), mix = new THREE.Color();
  const pick = (p, n) => (n.y > 0.5 ? mix.copy(top).offsetHSL(0, 0, 0.04) : mix.copy(top).lerp(dark, 0.5 - p.y / h));
  const mesh = kit.mesh(kit.part(roundedBox(w, h, dp, config.bevel * 0.6), pick, [0, (dir * h) / 2, 0]));
  return { mesh, solid: dir < 0 ? kit.under(w, h, dp) : kit.on(w, h, dp) };
}

// Unlit shading by direction, so glowing shapes still read as 3D.
const lit = (c) => { const mix = new THREE.Color(); return (p, n) => mix.copy(c).offsetHSL(0, 0, n.y * 0.1 + n.x * 0.05); };

const PICKUPS = {
  orb: (kit, c) => [kit.ball(0.3, lit(c)), kit.part(new THREE.TorusGeometry(0.5, 0.04, 6, 28), shade(c, 0.12), [0, 0, 0], 1, [1.1, 0, 0])],
  coin: (kit, c) => [
    kit.part(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 20), lit(c), [0, 0, 0], 1, [Math.PI / 2, 0, 0]),
    kit.part(new THREE.CylinderGeometry(0.27, 0.27, 0.13, 20), shade(c, -0.1), [0, 0, 0], 1, [Math.PI / 2, 0, 0]),
  ],
  gem: (kit, c) => [kit.part(new THREE.OctahedronGeometry(0.36, 0), lit(c), [0, 0, 0], [1, 1.35, 1])],
  star(kit, c) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.2 : 0.46, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    return [kit.part(new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false }), lit(c), [0, 0, -0.07])];
  },
};

// Scenery built from a few primitives. s is the piece's `scale`.
const DECOR = {
  tree: (kit) => ({ tall: 2.9, wide: 0.5, parts: [
    kit.part(new THREE.CylinderGeometry(0.17, 0.27, 1.4, 6), "trunk", [0, 0.7, 0]),
    kit.ball(1, "leaf", [0, 2.15, 0]), kit.ball(0.66, shade(kit.color("leaf"), -0.03), [0.62, 1.6, 0.2]), kit.ball(0.6, shade(kit.color("leaf"), -0.06), [-0.5, 1.5, -0.35]),
  ] }),
  pine: (kit) => ({ tall: 3.2, wide: 0.5, parts: [
    kit.part(new THREE.CylinderGeometry(0.15, 0.2, 0.8, 6), "trunk", [0, 0.4, 0]),
    kit.cone(1.05, 1.5, "leaf", [0, 1.4, 0]), kit.cone(0.8, 1.3, shade(kit.color("leaf"), 0.03), [0, 2.2, 0]), kit.cone(0.52, 1.1, shade(kit.color("leaf"), 0.06), [0, 2.95, 0]),
  ] }),
  rock: (kit) => ({ tall: 0.62, wide: 0.84, parts: [kit.part(new THREE.DodecahedronGeometry(0.6, 0), "rock", [0, 0.26, 0], [1, 0.72, 1])] }),
  bush: (kit) => ({ parts: [kit.ball(0.5, "leaf", [0, 0.35, 0]), kit.ball(0.36, shade(kit.color("leaf"), 0.04), [0.42, 0.26, 0.1]), kit.ball(0.32, shade(kit.color("leaf"), -0.04), [-0.36, 0.22, -0.16])] }),
  cactus: (kit) => ({ tall: 2.1, wide: 0.6, parts: [
    kit.cylinder(0.28, 2, "leaf", [0, 1, 0]), kit.ball(0.28, "leaf", [0, 2, 0]),
    kit.cylinder(0.16, 0.8, shade(kit.color("leaf"), -0.04), [0.5, 1.3, 0]), kit.cylinder(0.16, 0.5, shade(kit.color("leaf"), -0.04), [0.36, 0.95, 0], [0, 0, Math.PI / 2]),
    kit.cylinder(0.16, 0.6, shade(kit.color("leaf"), 0.03), [-0.48, 0.95, 0]), kit.cylinder(0.16, 0.5, shade(kit.color("leaf"), 0.03), [-0.34, 0.7, 0], [0, 0, Math.PI / 2]),
  ] }),
  crystal: (kit, d) => ({ tall: 1.3, wide: 0.6, glow: true, parts: [
    kit.part(new THREE.OctahedronGeometry(0.4, 0), lit(kit.color(d.color, "accent")), [0, 0.75, 0], [1, 2, 1]),
    kit.part(new THREE.OctahedronGeometry(0.26, 0), lit(shade(kit.color(d.color, "accent"), 0.1)), [0.4, 0.4, 0.1], [1, 1.7, 1], [0, 0, -0.4]),
    kit.part(new THREE.OctahedronGeometry(0.22, 0), lit(shade(kit.color(d.color, "accent"), -0.08)), [-0.34, 0.32, -0.12], [1, 1.6, 1], [0, 0, 0.45]),
  ] }),
  lamp: (kit, d) => ({ tall: 2.4, wide: 0.3, parts: [kit.cylinder(0.07, 2.2, "trunk", [0, 1.1, 0]), kit.cylinder(0.2, 0.12, "trunk", [0, 0.06, 0])], light: [0, 2.3, 0], color: d.color }),
};

function decor(kind) {
  return (d, kit) => {
    const s = d.scale ?? 1, made = DECOR[kind](kit, d);
    const mesh = kit.group(kit.mesh(made.parts, made.glow ? "glow" : "facet"));
    if (made.light) {
      const bulb = kit.mesh(kit.ball(0.24, made.color ?? "accent"), "glow");
      bulb.position.set(...made.light);
      mesh.add(bulb, kit.halo(made.color ?? "accent", 2.2));
      mesh.children[2].position.copy(bulb.position);
    }
    mesh.scale.setScalar(s);
    if (d.turn === undefined) mesh.rotation.y = kit.rand() * 7;
    return { mesh, solid: made.tall && kit.on(made.wide * s, made.tall * s, made.wide * s) };
  };
}

// Every preset is build(piece, kit) and returns { mesh, solid, touch, onTouch, onLand, update, reset, deadly }.
export const PIECES = {
  // A rounded coloured cap on a body that narrows and darkens downwards. `at` is the top face.
  platform(d, kit) {
    const [w, h, dp] = d.size ?? [4, 1.4, 4];
    const tile = d.tile, bevel = tile ? 0.05 : config.bevel;
    const top = kit.color(d.color, "ground"), side = shade(top, -0.08), mix = new THREE.Color();
    const capH = Math.min(config.capHeight, h);
    const parts = [kit.part(roundedBox(w, capH, dp, bevel), (p, n) => (n.y > 0.5 ? top : side), [0, -capH / 2, 0])];
    if (h > capH) {
      const overlap = 0.15, bodyH = h - capH + overlap, inset = tile ? 0 : 0.24;
      const light = kit.color(d.body, "earth"), dark = shade(light, -0.16);
      const body = roundedBox(w - inset, bodyH, dp - inset, bevel);
      const at = body.attributes.position;
      for (let i = 0; i < at.count && !tile; i++) {
        const squeeze = 1 - config.taper * (0.5 - at.getY(i) / bodyH);
        at.setXYZ(i, at.getX(i) * squeeze, at.getY(i), at.getZ(i) * squeeze);
      }
      parts.push(kit.part(body, (p) => mix.copy(light).lerp(dark, 0.5 - p.y / bodyH), [0, -capH + overlap - bodyH / 2, 0]));
    }
    const squares = checker(w, dp, Math.min(bevel, w * 0.45, dp * 0.45), config.tile);
    if (squares) parts.push(kit.part(squares, shade(top, -0.035)));
    return { mesh: kit.mesh(parts), solid: kit.under(w, h, dp), grassy: (d.color ?? "ground") === "ground" };
  },
  block: (d, kit) => slab(d, kit, -1, "stone", [2, 2, 2]),
  wall: (d, kit) => slab(d, kit, 1, "stone", [6, 2.5, 1]),
  moving: (d, kit) => slab(d, kit, -1, "wood", [3, 0.6, 3]),

  // A slope you can walk up. Its top runs from `at` height up by `rise` towards `dir`.
  ramp(d, kit) {
    const [w, h, dp] = d.size ?? [3, 1, 6];
    const rise = d.rise ?? 2, dir = d.dir ?? "z-";
    const axis = dir[0], sign = dir[1] === "-" ? -1 : 1, length = axis === "x" ? w : dp;
    const box = new THREE.BoxGeometry(w, h, dp).translate(0, -h / 2, 0);
    const at = box.attributes.position;
    for (let i = 0; i < at.count; i++) {
      if (at.getY(i) > -0.01) at.setY(i, rise * (0.5 + (sign * (axis === "x" ? at.getX(i) : at.getZ(i))) / length));
    }
    const flat = box.toNonIndexed();
    flat.computeVertexNormals();
    const top = kit.color(d.color, "stone"), side = shade(top, -0.14);
    return {
      mesh: kit.mesh(kit.part(flat, (p, n) => (n.y > 0.5 ? top : side))),
      solid: { min: [-w / 2, -h, -dp / 2], max: [w / 2, rise, dp / 2], slope: { axis, sign, length, rise } },
    };
  },

  // A glowing slab that sends the player back to the last checkpoint.
  lava(d, kit) {
    const [w, h, dp] = d.size ?? [4, 0.4, 4];
    const c = kit.color(d.color, "danger");
    const material = matte(c, { emissive: c, emissiveIntensity: 0.7 });
    const mesh = new THREE.Mesh(roundedBox(w, h, dp, 0.06).translate(0, -h / 2, 0), material);
    return { mesh, solid: kit.under(w, h, dp), deadly: true, update: (piece, time) => { material.emissiveIntensity = 0.6 + Math.sin(time * 3) * 0.25; } };
  },

  // A springy pad that launches the player upwards.
  bounce(d, kit) {
    const [w, h, dp] = d.size ?? [2.4, 0.5, 2.4];
    const base = kit.mesh(kit.box(w, h * 0.6, dp, "stone", [0, -h * 0.7, 0]));
    const pad = kit.mesh(kit.box(w * 0.86, h * 0.4, dp * 0.86, d.color ?? "accent", [0, h * 0.2, 0]));
    pad.position.y = -h * 0.4;
    let pop = 0;
    return {
      mesh: kit.group(base, pad), solid: kit.under(w, h, dp),
      onLand(game) { game.player.velocity.y = d.power ?? 17; pop = 1; game.sound("bounce"); },
      update(piece, time, dt) { pop = Math.max(pop - dt * 4, 0); pad.scale.y = 1 + Math.sin(pop * Math.PI) * 1.2; },
    };
  },

  // A flag that becomes the respawn point once touched.
  checkpoint(d, kit) {
    const off = kit.color("stone"), on = kit.color(d.color, "accent");
    const material = matte(off, { emissive: on, emissiveIntensity: 0 });
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.6, 0.06).translate(0.5, 0, 0), material);
    flag.position.set(0.05, 2, 0);
    flag.castShadow = true;
    const light = (piece, lit) => { piece.lit = lit; material.color.copy(lit ? on : off); material.emissiveIntensity = lit ? 0.5 : 0; };
    return {
      mesh: kit.group(kit.mesh([kit.cylinder(0.75, 0.14, "stone", [0, 0.07, 0]), kit.cylinder(0.07, 2.35, "wood", [0, 1.17, 0])]), flag),
      touch: kit.on(2.2, 2.6, 2.2),
      onTouch(game, piece) { if (!piece.lit) { light(piece, true); game.checkpoint(piece); } },
      update(piece, time) { flag.rotation.y = Math.sin(time * 3 + piece.home.x) * 0.3; },
      reset: (piece) => light(piece, false),
    };
  },

  // The finish gate: two posts and a chequered banner. Touching it ends the run.
  finish(d, kit) {
    const parts = [kit.cylinder(0.11, 3.3, "wood", [-1.6, 1.65, 0]), kit.cylinder(0.11, 3.3, "wood", [1.6, 1.65, 0]), kit.box(3.4, 0.05, 0.5, "#ffffff", [0, 0.03, 0])];
    for (let i = 0; i < 16; i++) {
      const x = (i >> 1) - 3.5, row = i & 1;
      parts.push(kit.part(new THREE.BoxGeometry(0.4, 0.4, 0.1), (i >> 1) + row & 1 ? "#1c2230" : "#ffffff", [x * 0.4, 2.7 + row * 0.4, 0]));
    }
    return {
      mesh: kit.group(kit.mesh(parts), kit.mesh([kit.ball(0.2, "accent", [-1.6, 3.4, 0]), kit.ball(0.2, "accent", [1.6, 3.4, 0])], "glow")),
      touch: kit.on(3, 3, 1.6),
      onTouch: (game) => game.finish(),
    };
  },

  // A collectible. shape: "orb" | "coin" | "gem" | "star". Floats above `at`.
  pickup(d, kit) {
    const c = kit.color(d.color, "accent");
    const body = kit.mesh((PICKUPS[d.shape] ?? PICKUPS.orb)(kit, c), "glow");
    const halo = kit.halo(c, 2), mesh = kit.group(body, halo);
    let pop = 0;
    return {
      mesh, value: d.value ?? 1, pickup: true,
      touch: { min: [-0.7, FLOAT - 1.1, -0.7], max: [0.7, FLOAT + 0.7, 0.7] },
      onTouch(game, piece) { if (!piece.taken) { piece.taken = true; pop = 1; game.collect(piece); } },
      update(piece, time, dt) {
        const t = time * 2 + piece.home.x + piece.home.z;
        if (piece.taken) pop = Math.max(pop - dt * 7, 0); // quick shrink while the sparkles take over
        mesh.visible = !piece.taken || pop > 0;
        mesh.scale.setScalar(piece.taken ? pop * 1.4 : 1);
        mesh.position.y = FLOAT + Math.sin(t) * 0.14;
        body.rotation.y = t * 1.2;
        halo.scale.setScalar(1.9 + Math.sin(t * 2.2) * 0.3);
      },
      reset(piece) { piece.taken = false; },
    };
  },

  // A spiky ball that costs a life. Give it `move` to make a patrolling enemy.
  hazard(d, kit) {
    const r = (d.scale ?? 1) * 0.5;
    const parts = [kit.part(new THREE.IcosahedronGeometry(r, 0), d.color ?? "danger")];
    for (const turn of [[0, 0, 0], [Math.PI, 0, 0], [Math.PI / 2, 0, 0], [-Math.PI / 2, 0, 0], [0, 0, Math.PI / 2], [0, 0, -Math.PI / 2]]) {
      parts.push(kit.part(new THREE.ConeGeometry(r * 0.3, r * 0.7, 5).translate(0, r * 1.1, 0), "#2a2f3d", [0, 0, 0], 1, turn));
    }
    const ball = kit.mesh(parts, "facet");
    ball.position.y = r * 1.5;
    return {
      mesh: kit.group(ball), deadly: true, touch: { min: [-r, 0.1, -r], max: [r, r * 2.6, r] },
      update(piece, time) { ball.rotation.set(time * 1.3, time * 2, 0); },
    };
  },

  // A bar that sweeps round a post and knocks the player away (or costs a life with deadly: true).
  spinner(d, kit) {
    const length = d.length ?? 6, speed = d.speed ?? 1.6, y = d.height ?? 0.55, thick = 0.5;
    const hub = kit.mesh(kit.cylinder(0.45, y + 0.45, "stone", [0, (y + 0.45) / 2, 0]));
    const arm = kit.mesh([kit.box(length, 0.45, thick, d.color ?? "danger", [0, y, 0]), kit.box(0.5, 0.5, thick + 0.06, "#ffffff", [length / 2 - 0.5, y, 0]), kit.box(0.5, 0.5, thick + 0.06, "#ffffff", [0.5 - length / 2, y, 0])]);
    return {
      mesh: kit.group(hub, arm), solid: kit.on(0.7, y + 0.4, 0.7),
      update(piece, time, dt, game) {
        const angle = arm.rotation.y = time * speed + (d.phase ?? 0);
        const p = game.player.position, o = piece.group.position;
        if (!game.playing || p.y > o.y + y + 0.25 || p.y + config.playerHeight < o.y + y - 0.25) return;
        const dx = p.x - o.x, dz = p.z - o.z, cos = Math.cos(angle), sin = Math.sin(angle);
        const along = dx * cos - dz * sin, across = dx * sin + dz * cos;
        if (Math.abs(along) > length / 2 + config.playerRadius || Math.abs(across) > thick / 2 + config.playerRadius) return;
        if (d.deadly) return game.die();
        if (game.player.stun > 0) return;
        const reach = Math.hypot(dx, dz) || 1, push = (Math.abs(speed) * reach + 7) * Math.sign(speed) / reach;
        game.player.velocity.set(dz * push, 6.5, -dx * push);
        game.player.stun = 0.35;
        game.sound("hit");
      },
    };
  },

  ...Object.fromEntries(Object.keys(DECOR).map((kind) => [kind, decor(kind)])),
};
