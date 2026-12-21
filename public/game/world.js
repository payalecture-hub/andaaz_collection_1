// Turns the data in game/level.js into the 3D level: builds every piece, moves the moving ones
// and keeps their collision boxes up to date. Leave alone: levels are edited in game/level.js.
import * as THREE from "three";
import { config } from "../engine/settings.js";
import { createKit, PIECES } from "./pieces.js";
import { createScenery } from "./scenery.js";

// What the letters in a level `map` stand for. A level can add its own with map.legend.
const LEGEND = {
  "#": { type: "wall" }, "~": { type: "lava" }, S: "start", F: { type: "finish" }, C: { type: "checkpoint" },
  o: { type: "pickup" }, "^": { type: "bounce" }, T: { type: "tree" }, X: { type: "hazard" },
};

// Adds the pieces a text map describes to list. Returns the start position, if the map has an S.
function expandMap(map, list) {
  const { rows, cell = 2, at = [0, 0, 0], wallHeight = 2.2, depth = 1.4 } = map;
  const legend = { ...LEGEND, ...map.legend };
  const cols = Math.max(...rows.map((row) => row.length));
  const spot = (c, r) => [at[0] + (c - (cols - 1) / 2) * cell, at[1], at[2] + (r - (rows.length - 1) / 2) * cell];
  const kind = (ch) => legend[ch]?.type;
  // Joins neighbouring cells that pass the test into as few rectangles as possible.
  const rects = (test, make) => {
    const grid = rows.map((row) => [...row.padEnd(cols)].map(test));
    grid.forEach((line, r) => line.forEach((filled, c) => {
      if (!filled) return;
      let w = 1, h = 1;
      while (line[c + w]) w++;
      while (grid[r + h]?.slice(c, c + w).every(Boolean) && !grid[r + h][c - 1] && !grid[r + h][c + w]) h++;
      for (let y = r; y < r + h; y++) grid[y].fill(false, c, c + w);
      make(spot(c + (w - 1) / 2, r + (h - 1) / 2), w * cell, h * cell);
    }));
  };
  rects((ch) => ch !== " " && kind(ch) !== "lava", (mid, w, d) => list.push({ type: "platform", tile: true, color: map.floor, body: map.body, at: mid, size: [w, depth, d] }));
  rects((ch) => kind(ch) === "wall", (mid, w, d) => list.push({ color: map.wall, ...legend["#"], at: mid, size: [w, wallHeight, d] }));
  rects((ch) => kind(ch) === "lava", (mid, w, d) => list.push({ ...legend["~"], at: [mid[0], mid[1] - 0.1, mid[2]], size: [w, depth - 0.1, d] }));
  let start;
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    const entry = legend[ch];
    if (entry === "start") start = spot(c, r);
    else if (entry && entry.type !== "wall" && entry.type !== "lava") list.push({ ...entry, at: spot(c, r) });
  }));
  return start;
}

export function createWorld(scene, palette, level, custom = {}) {
  const kit = createKit(palette);
  const builders = { ...PIECES, ...custom.pieces };
  const list = [];
  for (const d of level.pieces ?? []) {
    // count + step repeats a piece in a row.
    for (let i = 0; i < (d.count ?? 1); i++) list.push(i ? { ...d, at: d.at.map((v, k) => v + (d.step?.[k] ?? 0) * i) } : d);
  }
  const start = (level.map && expandMap(level.map, list)) || config.player.start;

  const pieces = [];
  const worldBox = (local, piece) => local && {
    local, piece, min: new THREE.Vector3(), max: new THREE.Vector3(),
    // Sloped tops (ramps) report their height under a point.
    top: local.slope && ((x, z) => {
      const { axis, sign, length, rise } = local.slope, o = piece.group.position;
      const t = 0.5 + (sign * ((axis === "x" ? x - o.x : z - o.z))) / length;
      return o.y + rise * Math.min(Math.max(t, 0), 1);
    }),
  };
  const place = (box, at) => { if (box) { box.min.fromArray(box.local.min).add(at); box.max.fromArray(box.local.max).add(at); } };
  const grow = (b, by) => ({ min: b.min.map((v, i) => v - (i === 1 ? 0 : by)), max: b.max.map((v) => v + by) });
  const quarterTurn = (b) => b && { ...b, min: [b.min[2], b.min[1], b.min[0]], max: [b.max[2], b.max[1], b.max[0]] };

  for (const d of list) {
    const build = builders[d.type];
    if (!build) { console.warn(`level.js: unknown piece type "${d.type}"`); continue; }
    const made = build(d, kit);
    const group = new THREE.Group().add(made.mesh);
    group.position.set(...d.at);
    group.visible = !d.hidden;
    const piece = { ...made, data: d, type: d.type, group, home: group.position.clone(), delta: new THREE.Vector3() };
    if (d.turn) {
      made.mesh.rotation.y = (d.turn * Math.PI) / 180;
      if (Math.abs(Math.sin(made.mesh.rotation.y)) > 0.7) { piece.solid = quarterTurn(piece.solid); piece.touch = quarterTurn(piece.touch); }
    }
    if (d.solid === false) piece.solid = null;
    if (d.deadly ?? made.deadly) {
      piece.touch ??= piece.solid && grow(piece.solid, 0.12);
      piece.onTouch = (game) => game.die();
    }
    piece.move = d.move ?? (d.type === "moving" ? [4, 0, 0] : null);
    piece.box = worldBox(piece.solid, piece);
    piece.area = worldBox(piece.touch, piece);
    piece.remove = () => { group.visible = false; piece.box = piece.area = null; refresh(); };
    place(piece.box, group.position);
    place(piece.area, group.position);
    scene.add(group);
    pieces.push(piece);
  }

  let solids = [], touchables = [];
  function refresh() {
    solids = pieces.map((p) => p.box).filter(Boolean);
    touchables = pieces.filter((p) => p.area && p.onTouch);
  }
  refresh();

  const size = new THREE.Box3();
  for (const b of solids) size.expandByPoint(b.min).expandByPoint(b.max);
  if (size.isEmpty()) size.set(new THREE.Vector3(-5, -1, -5), new THREE.Vector3(5, 0, 5));
  const scenery = createScenery(scene, palette, pieces, size, kit.rand);
  const prev = new THREE.Vector3();

  // time: seconds of animation clock. game: the object described in the README (may be missing on the title screen).
  function update(time, dt, game) {
    scenery.update(time);
    for (const piece of pieces) {
      if (piece.move) {
        const there = 0.5 - 0.5 * Math.cos((Math.PI * (time + (piece.data.phase ?? 0))) / (piece.data.time ?? 2.5));
        const at = piece.group.position;
        prev.copy(at);
        at.fromArray(piece.move).multiplyScalar(there).add(piece.home);
        piece.delta.subVectors(at, prev);
        place(piece.box, at);
        place(piece.area, at);
      }
      piece.update?.(piece, time, dt, game);
    }
  }
  function reset() {
    for (const piece of pieces) piece.reset?.(piece);
  }
  // Calls onTouch for every piece whose touch area the player's body overlaps.
  function touch(player, game) {
    const p = player.position, r = config.playerRadius, h = config.playerHeight;
    for (const piece of touchables) {
      const a = piece.area;
      if (p.x + r > a.min.x && p.x - r < a.max.x && p.y + h > a.min.y && p.y < a.max.y && p.z + r > a.min.z && p.z - r < a.max.z) piece.onTouch(game, piece);
    }
  }

  update(0, 0, { player: { position: new THREE.Vector3(), velocity: new THREE.Vector3() }, playing: false });
  return {
    kit, pieces, start, size, update, reset, touch,
    get solids() { return solids; },
    fallLimit: size.min.y - config.fallBelow,
    count: (type) => pieces.filter((p) => p.type === type).length,
  };
}
