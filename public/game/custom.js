// YOUR EXTENSION FILE. Add a new piece type or a special rule here when the presets in
// game/level.js are not enough. Nothing else needs to change. The README lists `kit` and `game`.

// New piece types. Use one in level.js like any preset: { type: "portal", at: [0, 0, 4], to: [0, 6, -20] }
// build(piece, kit) returns { mesh, solid, touch, onTouch, onLand, update, reset }; all but mesh are optional.
export const pieces = {
  // Example: a glowing ring that teleports the player to `to`.
  portal(piece, kit) {
    const ring = kit.mesh(kit.part(new kit.THREE.TorusGeometry(0.9, 0.12, 8, 24), piece.color ?? "accent", [0, 1.1, 0]), "glow");
    return {
      mesh: kit.group(ring, kit.mesh(kit.cylinder(1, 0.1, "stone", [0, 0.05, 0]))),
      touch: kit.on(1.2, 2.2, 1.2), // the box that triggers onTouch: width, height, depth, standing on `at`
      // solid: kit.on(1, 2, 1) would make it something the player bumps into
      onTouch(game) {
        game.player.reset(piece.to);
        game.sound("checkpoint");
        game.burst(game.player.position);
      },
      update(self, time) { ring.rotation.y = time * 2; },
    };
  },
};

// Optional rules. Uncomment and edit; each one is called by the game at the right moment.
// export function onStart(game) { game.say("Go!"); }
// export function onUpdate(game, dt) { if (game.time > 30) game.config.player.speed = 9; }
// export function onPickup(game, piece) { if (game.collected === 5) game.say("Halfway there"); }
// export function onCheckpoint(game, piece) {}
// export function onDie(game) {}
// export function onWin(game) {}
