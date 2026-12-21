// THE GAME. Everything a new game changes is in this file: words, look, rules, player, camera
// and the level itself. The README lists every piece type and option.
export default {
  title: "Sky Hop",
  tagline: "A tiny obstacle course",
  intro: "Ride the lift, dodge the spinner, hop the lava and bounce up to the finish gate.",
  text: { win: "You made it!", winKicker: "Course clear", pickups: "Orbs" }, // more keys: README

  look: "meadow", // meadow | dusk | frost | candy | neon | canyon  (public/theme.css)
  lookDark: "dusk", // used instead when the device is in dark mode; delete to always use `look`

  goal: "finish", // "finish" reach the gate | "collect" get every pickup | "both" | "survive" until timeLimit
  timeLimit: 0, // seconds; 0 = no limit (the timer counts up)
  hud: ["pickups", "timer", "deaths", "checkpoints"], // also: "lives", "score"

  player: { speed: 7, jump: 10.5, doubleJump: false, lives: 0, hat: "sprout", start: [0, 0, 3] },
  camera: { mode: "follow", distance: 8.5 }, // mode: "follow" | "top" | "first"
  scenery: { clouds: 16, islands: 14, grass: true },

  // Things you stand on: `at` is the centre of the TOP face, size is [wide, tall, deep].
  // Things that stand on something (pickup, checkpoint, finish, wall, tree ...): `at` is the spot they stand on.
  // x is right, y is up, the course runs towards -z. Any piece can take move, time, color, deadly, hidden.
  pieces: [
    { type: "platform", at: [0, 0, 0], size: [12, 3.2, 12] },
    { type: "tree", at: [-4.4, 0, 3.6], scale: 1.2 },
    { type: "tree", at: [4.6, 0, -2.4], scale: 0.9 },
    { type: "rock", at: [4.4, 0, 4.2] },
    { type: "bush", at: [-4.2, 0, -3.8] },
    { type: "block", at: [-3, 1.1, -1], size: [2.2, 1.1, 2.2], color: "wood" },
    { type: "pickup", at: [-3, 1.1, -1] },
    { type: "pickup", at: [0, 0, -3], count: 2, step: [0, 1, -7] },

    { type: "platform", at: [0, 1, -10], size: [5, 1.6, 5] },
    { type: "moving", at: [0, 1.2, -14.5], size: [3, 0.6, 3], move: [0, 0, -6.5], time: 2.6 },
    { type: "pickup", at: [0, 1.6, -17.5] },

    { type: "platform", at: [0, 1.5, -27], size: [9, 2.2, 8] },
    { type: "checkpoint", at: [-3, 1.5, -24.5] },
    { type: "spinner", at: [0, 1.5, -27.5], length: 7, speed: 1.5 },
    { type: "pine", at: [3.6, 1.5, -24.4] },
    { type: "pickup", at: [2.6, 1.5, -27.5] },

    { type: "ramp", at: [0, 1.5, -34], size: [3.4, 1, 6], rise: 2.5, dir: "z-" },
    { type: "platform", at: [0, 4, -40.5], size: [7, 1.8, 7], color: "stone", body: "stone" },
    { type: "lava", at: [0, 4.06, -40.5], size: [7, 0.4, 1.8] },
    { type: "pickup", at: [0, 5, -40.5] },
    { type: "checkpoint", at: [2.6, 4, -43] },

    { type: "bounce", at: [0, 4, -46.2], power: 17 },
    { type: "pickup", at: [0, 7.6, -47.5] },
    { type: "platform", at: [0, 8, -53], size: [8, 2.4, 7] },
    { type: "crystal", at: [-3, 8, -55] },
    { type: "finish", at: [0, 8, -53.5] },
  ],
};
