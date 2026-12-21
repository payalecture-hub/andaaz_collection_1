// Engine defaults. Leave alone: game/level.js sets player, camera and scenery, and can override
// any single number below through its `tune` block, for example tune: { gravity: 20 }.
import level from "../game/level.js";

const mode = level.camera?.mode ?? "follow";

export const config = {
  // Look
  exposure: 1.0, // overall brightness after tone mapping
  capHeight: 0.5, // thickness of the coloured top layer of a platform
  taper: 0.14, // how much a platform narrows towards its underside
  tile: 2, // size of the soft checker squares on top of platforms
  tuftDensity: 0.3, // grass tufts per square unit of ground-coloured platform

  // Performance
  maxPixelRatio: 1.75,
  shadowMapSize: 1024,
  shadowRange: 22, // shadows are drawn this far around the player
  particleLimit: 140,

  // Player body and movement
  playerRadius: 0.42,
  playerHeight: 1.15,
  groundAccel: 70, // how quickly full speed is reached
  airAccel: 28, // steering strength in the air
  gravity: 28,
  fallGravity: 1.5, // extra gravity while falling, for snappy jumps
  maxFall: 30,
  jumpCut: 0.45, // upward speed kept when jump is released early (short hops)
  coyoteTime: 0.12, // seconds you can still jump after leaving an edge
  jumpBuffer: 0.14, // seconds a jump press is remembered before landing
  stepHeight: 0.4, // ledges and slopes up to this high are walked up, not bumped into
  fallBelow: 12, // falling this far under the lowest piece counts as a fall

  // Character animation
  turnSpeed: 14,
  lean: 0.22, // forward tilt at full speed, in radians
  springStiffness: 230, // squash-and-stretch bounce
  springDamping: 15,
  jumpStretch: 4.5,
  landSquash: 0.42,
  airStretch: 0.012,
  stepRate: 1.7,
  blobOpacity: 0.42,

  // Camera
  fovPortrait: 72, // wider view on tall phone screens
  cameraSmoothing: 14, // how tightly the camera follows sideways
  cameraSmoothingY: 5, // softer vertically so jumps stay calm
  cameraMargin: 0.4, // gap kept between the camera and a platform
  orbitSpeed: 0.005, // radians per dragged pixel
  turnKeys: 1.9, // radians per second for Q and E
  attractSpin: 0.1, // slow orbit on the title screen

  volume: 0.5,
  ...level.tune,

  player: { speed: 7, jump: 10.5, doubleJump: false, lives: 0, hat: "sprout", start: [0, 0, 0], ...level.player },
  camera: {
    mode, // "follow" | "top" | "first"
    distance: mode === "top" ? 17 : 8.5,
    angle: mode === "top" ? 68 : mode === "first" ? 3 : 20, // degrees above the horizon
    height: 1.3, // look-at point above the player's feet
    fov: 58,
    ...level.camera,
  },
  scenery: { clouds: 16, islands: 14, grass: true, seed: 7, ...level.scenery },
};
