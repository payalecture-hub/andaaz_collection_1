// Wires the engine to the level and runs the rules (collect, checkpoints, lives, timer, win, fail).
// Leave alone: the level and every setting are in game/level.js, extra rules in game/custom.js.
import * as THREE from "three";
import { createRenderer } from "./engine/renderer.js";
import { createInput } from "./engine/input.js";
import { createLoop } from "./engine/loop.js";
import { createAudio } from "./engine/audio.js";
import { createParticles } from "./engine/particles.js";
import { createSky, createLights, readPalette, shade } from "./engine/look.js";
import { config } from "./engine/settings.js";
import { createWorld } from "./game/world.js";
import { createPlayer } from "./game/player.js";
import { updateCamera } from "./game/camera.js";
import { createHud, formatTime } from "./game/hud.js";
import level from "./game/level.js";
import * as custom from "./game/custom.js";

if (document.readyState !== "complete") await new Promise((done) => addEventListener("load", done)); // theme.css is needed first

const canvas = document.getElementById("scene");
const palette = readPalette(level);
const pickupShape = level.pieces?.find((d) => d.type === "pickup")?.shape ?? level.map?.legend?.o?.shape ?? "orb";
const actions = {}; // filled in below once the game exists
const hud = createHud(level, actions, { shape: pickupShape, jump: config.player.jump > 0, fixedView: config.camera.mode === "top" });
const gfx = createRenderer(canvas);
const slug = (level.title ?? "game").toLowerCase().replace(/[^a-z0-9]+/g, "-");
document.querySelector("link[rel=icon]").href =
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="#${palette.accent.getHexString()}"/></svg>`)}`;

if (!gfx) {
  hud.fail();
} else {
  const { renderer, scene, camera } = gfx;
  const input = createInput(canvas);
  const audio = createAudio(slug);
  const sky = createSky(scene, palette);
  const lights = createLights(scene, palette);
  const world = createWorld(scene, palette, level, custom);
  const particles = createParticles(scene);
  const player = createPlayer(scene, palette);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sparkle = [palette.accent, shade(palette.accent, 0.2), "#ffffff"];
  const text = hud.text;

  const pickups = world.pieces.filter((p) => p.pickup);
  const checkpoints = world.count("checkpoint");
  const goal = level.goal ?? (world.count("finish") ? "finish" : "collect"); // "finish" | "collect" | "both" | "survive"
  const timeLimit = level.timeLimit ?? 0;

  let state = "start"; // "start" | "playing" | "paused" | "won" | "lost"
  let time = 0; // animation clock
  let spawn = world.start; // [x, y, z], or the checkpoint piece last touched

  const chest = (lift = config.playerHeight / 2) => player.position.clone().setY(player.position.y + lift);
  const dust = (count, speed) => particles.burst(chest(0.08), {
    count, speed, color: palette.cloud, up: 1.2, size: 0.13, life: 0.45, gravity: 1.5, drag: 4, spread: 0.25,
  });
  const place = () => player.reset(spawn.group ? spawn.group.position.toArray() : spawn);
  const stats = () => [
    pickups.length && `${game.collected} / ${pickups.length} ${text.pickups.toLowerCase()}`,
    game.deaths && `${game.deaths} ${text.deaths.toLowerCase()}`,
  ].filter(Boolean).join(" · ");

  // Everything a piece or game/custom.js can read and do. The README lists it.
  const game = {
    THREE, level, config, scene, camera, world, player, input, kit: world.kit, pieces: world.pieces,
    score: 0, collected: 0, deaths: 0, lives: 0, time: 0, reached: 0,
    get state() { return state; },
    get playing() { return state === "playing"; },
    say: (message) => hud.say(message),
    sound: (name, detail) => audio.play(name, detail),
    burst: (at, color = sparkle, count = 16) => particles.burst(at, { count, color, speed: 4.5, up: 3.5, size: 0.13, life: 0.6 }),
    // Sends the player back to the last checkpoint, and costs a life when the level has lives.
    die() {
      if (state !== "playing") return;
      game.deaths++;
      custom.onDie?.(game);
      if (config.player.lives && --game.lives <= 0) return game.lose();
      audio.play("fall");
      place();
      dust(10, 3);
    },
    collect(piece) {
      game.collected++;
      game.score += piece.value ?? 1;
      audio.play("pickup", game.collected - 1);
      game.burst(piece.group.position.clone().setY(piece.group.position.y + 1.1));
      custom.onPickup?.(game, piece);
      if (goal === "collect" && game.collected === pickups.length) game.win();
    },
    checkpoint(piece) {
      spawn = piece;
      game.reached++;
      audio.play("checkpoint");
      hud.say(text.checkpoint);
      game.burst(chest(1.4));
      custom.onCheckpoint?.(game, piece);
    },
    // Called by the finish gate.
    finish() {
      if (goal === "both" && game.collected < pickups.length) return hud.say(text.needAll);
      if (goal === "finish" || goal === "both") game.win();
    },
    win() {
      if (state !== "playing") return;
      state = "won";
      player.velocity.set(0, 0, 0);
      audio.play("win");
      particles.burst(chest(), { count: 40, color: sparkle, speed: 6, up: 7, size: 0.16, life: 1.1, gravity: 9, drag: 1 });
      let best = game.time;
      try {
        best = Math.min(best, Number(localStorage.getItem(`${slug}-best`)) || Infinity);
        localStorage.setItem(`${slug}-best`, best);
      } catch { /* storage blocked: no best time */ }
      custom.onWin?.(game);
      hud.show("win", { result: formatTime(game.time), stats: [stats(), `${text.best} ${formatTime(best)}`].filter(Boolean).join(" · ") });
    },
    lose(title = text.lose) {
      if (state !== "playing") return;
      state = "lost";
      audio.play("lose");
      hud.show("lose", { title, stats: stats() });
    },
    restart,
  };

  // Feedback for what the player does: sound plus particles.
  player.onJump = () => { audio.play("jump"); dust(5, 2); };
  player.onLand = (speed) => { audio.play("land", Math.min(speed / 14, 1)); dust(Math.min(4 + Math.floor(speed / 2), 12), 3.2); };

  function showHud() {
    const left = timeLimit ? Math.max(timeLimit - game.time, 0) : game.time;
    hud.set({
      pickups: `${game.collected} / ${pickups.length}`, timer: formatTime(left), deaths: game.deaths, lives: game.lives,
      checkpoints: `${game.reached} / ${checkpoints}`, score: game.score,
    });
  }
  function play() { state = "playing"; hud.show(null); audio.play("click"); }
  function pause() {
    if (state !== "playing") return;
    state = "paused";
    document.exitPointerLock?.();
    hud.show("pause");
  }
  function restart() {
    Object.assign(game, { score: 0, collected: 0, deaths: 0, time: 0, reached: 0, lives: config.player.lives });
    spawn = world.start;
    input.resetView();
    world.reset();
    place();
    showHud();
    updateCamera(camera, player, input.yaw, input.pitch, 0, world.solids, true);
    play();
    custom.onStart?.(game);
  }
  function mute() { hud.setMuted(audio.toggle()); audio.play("click"); }
  Object.assign(actions, { start: restart, resume: play, restart, pause, mute });
  input.onPause = () => (state === "playing" ? pause() : state === "paused" && play());
  input.onMute = mute;
  input.onUnlock = pause;
  document.addEventListener("visibilitychange", () => document.hidden && pause());

  function tick(dt) {
    if (state !== "paused") {
      time += dt;
      world.update(time, dt, game);
      particles.update(dt);
    }
    if (state === "playing") {
      game.time += dt;
      input.update(dt);
      player.update(dt, input, input.yaw, world.solids);
      player.ground?.piece?.onLand?.(game, player.ground.piece);
      world.touch(player, game);
      if (player.position.y < world.fallLimit) game.die();
      custom.onUpdate?.(game, dt);
      if (timeLimit && game.time >= timeLimit) goal === "survive" ? game.win() : game.lose(text.timeUp);
      showHud();
    } else if (state !== "paused") {
      if (state === "start" && !calm && config.camera.mode === "follow") input.yaw += dt * config.attractSpin; // slow orbit behind the title
      player.animate(dt, world.solids);
    }
    updateCamera(camera, player, input.yaw, input.pitch, dt, world.solids);
    sky.update(camera);
    lights.update(player.position);
    renderer.render(scene, camera);
  }

  place();
  showHud();
  hud.setMuted(audio.muted);
  hud.show("start");
  updateCamera(camera, player, input.yaw, input.pitch, 0, world.solids, true);
  custom.setup?.(game);
  createLoop(tick).start();

  window.game = game; // handy in the console: game.config.player.jump = 14
}
