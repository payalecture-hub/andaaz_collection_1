// The DOM overlay: HUD chips, touch controls and the title, pause, win and fail screens. Leave alone:
// every word and field comes from game/level.js (title, tagline, intro, hud, text) and theme.css.
const $ = (id) => document.getElementById(id);
const SCREENS = ["start", "pause", "win", "lose"];

// Default wording. Override any of these with `text: { ... }` in game/level.js.
export const TEXT = {
  play: "Play", resume: "Resume", restart: "Restart", again: "Play again", retry: "Try again",
  pauseKicker: "Taking a breather", pause: "Paused",
  winKicker: "Course clear", win: "You made it!",
  loseKicker: "So close", lose: "Out of lives", timeUp: "Time is up",
  checkpoint: "Checkpoint!", needAll: "Collect everything first", best: "Best",
  pickups: "Collected", deaths: "Falls", lives: "Lives", checkpoints: "Checkpoints", score: "Score", timer: "Time",
  move: "Move", jump: "Jump", look: "Look", turn: "Turn", pauseKeys: "Pause, mute",
  stick: "Left stick", button: "Right button", drag: "Drag",
};

const stroke = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const solid = (d) => `<svg class="solid" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = {
  orb: solid("M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z"),
  coin: solid("M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zm0 4.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 0 1 0-9z"),
  gem: solid("M12 2l8 8-8 12L4 10z"),
  star: solid("M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2l-6.1 3.4 1.4-6.8L2.2 9.1l6.9-.8z"),
  flag: stroke("M6 21V4m0 1h12l-3 4 3 4H6"),
  timer: stroke("M12 8v5l3 2M12 4a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM9 1.5h6"),
  deaths: stroke("M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3zM9.5 11.5h.01M14.5 11.5h.01M12 19v-2"),
  lives: solid("M12 20.5s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9.5c0 6-8 11-8 11z"),
  score: stroke("M12 3l2.6 5.6 6 .7-4.4 4.1 1.2 6L12 16.4 6.6 19.4l1.2-6L3.4 9.3l6-.7z"),
  mute: `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="horn" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="waves" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="cross" d="m15.5 9.5 5 5m0-5-5 5"/></svg>`,
  pause: stroke("M8.5 6v12M15.5 6v12"),
  up: stroke("M12 19V6m-6 6 6-6 6 6"),
};

export const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

// handlers: { start, resume, restart, pause, mute } are called from buttons.
// options: { shape (pickup shape, also the emblem), jump (false hides jump controls), fixedView }
export function createHud(level, handlers, options = {}) {
  const text = { ...TEXT, ...level.text };
  const fields = level.hud ?? ["pickups", "timer"];
  const shape = ICONS[level.emblem ?? options.shape] ? level.emblem ?? options.shape : "flag";
  const icon = (field) => (field === "pickups" ? ICONS[options.shape] ?? ICONS.orb : field === "checkpoints" ? ICONS.flag : ICONS[field]);
  const root = document.documentElement;
  const keys = (list) => list.map((k) => `<kbd>${k}</kbd>`).join("");
  const how = (cls, keyList, label) => `<div class="${cls}"><dt>${keys(keyList)}</dt><dd>${label}</dd></div>`;
  const panel = (name, body) => `<section id="screen-${name}" class="panel" hidden>${body}</section>`;
  const emblem = `<div class="emblem">${ICONS[shape]}</div>`;
  const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

  document.title = level.title ?? "Game";
  root.classList.toggle("no-jump", options.jump === false);
  $("ui").innerHTML = `
    <div id="hud" hidden>
      <div class="chips">${fields.map((f) => `<div class="chip" data-field="${f}" aria-label="${esc(text[f])}">${icon(f) ?? ""}<b>0</b></div>`).join("")}</div>
      <div class="hud-buttons">
        <button class="icon" id="mute-btn" data-action="mute" type="button" aria-pressed="false">${ICONS.mute}</button>
        <button class="icon" data-action="pause" type="button" aria-label="${esc(text.pause)}">${ICONS.pause}</button>
      </div>
    </div>
    <div id="toast" role="status" hidden></div>
    <div id="touch" aria-hidden="true">
      <div id="stick"><div id="knob"></div></div>
      <button id="jump-btn" type="button" tabindex="-1">${ICONS.up}</button>
    </div>
    <main id="screens" data-screen="start">
      ${panel("start", `${emblem}
        <p class="eyebrow">${esc(level.tagline)}</p>
        <h1>${esc(level.title)}</h1>
        <p class="lead">${esc(level.intro)}</p>
        <button class="primary" data-action="start" type="button">${esc(text.play)}</button>
        <dl class="controls">
          ${how("for-keys", ["W", "A", "S", "D"], text.move)}${how("for-keys jump", ["Space"], text.jump)}
          ${how("for-touch", [text.stick], text.move)}${how("for-touch jump", [text.button], text.jump)}
          ${options.fixedView ? "" : how("", [text.drag], text.look) + how("for-keys", ["Q", "E"], text.turn)}
          ${how("for-keys", ["P", "M"], text.pauseKeys)}
        </dl>`)}
      ${panel("pause", `<p class="eyebrow">${esc(text.pauseKicker)}</p><h2>${esc(text.pause)}</h2>
        <div class="actions"><button class="primary" data-action="resume" type="button">${esc(text.resume)}</button>
        <button data-action="restart" type="button">${esc(text.restart)}</button></div>`)}
      ${panel("win", `${emblem}<p class="eyebrow">${esc(text.winKicker)}</p><h2>${esc(text.win)}</h2>
        <p class="result"></p><p class="stats"></p>
        <div class="actions"><button class="primary" data-action="restart" type="button">${esc(text.again)}</button></div>`)}
      ${panel("lose", `<p class="eyebrow">${esc(text.loseKicker)}</p><h2></h2><p class="stats"></p>
        <div class="actions"><button class="primary" data-action="restart" type="button">${esc(text.retry)}</button></div>`)}
    </main>`;

  document.querySelectorAll("[data-action]").forEach((b) =>
    b.addEventListener("click", () => { handlers[b.dataset.action](); b.blur(); }));
  const chips = Object.fromEntries(fields.map((f) => [f, document.querySelector(`[data-field="${f}"] b`)]));
  let toastTimer;

  return {
    text, fields,
    // values: { pickups: "3 / 8", timer: "0:12.3", deaths: 2, ... } for the fields the level shows.
    set(values) {
      for (const f of fields) {
        const value = String(values[f] ?? "");
        if (chips[f].textContent !== value) chips[f].textContent = value;
      }
    },
    setMuted(muted) {
      $("mute-btn").setAttribute("aria-pressed", String(muted));
      $("mute-btn").setAttribute("aria-label", muted ? "Turn sound on" : "Turn sound off");
    },
    // A short message that fades by itself.
    say(message) {
      const toast = $("toast");
      toast.textContent = message;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toast.hidden = true; }, 1800);
    },
    // name: "start" | "pause" | "win" | "lose" | null (hide all and show only the HUD)
    // detail: { title, result, stats } fills the win and fail screens.
    show(name, detail = {}) {
      for (const s of SCREENS) $(`screen-${s}`).hidden = s !== name;
      $("screens").hidden = !name;
      $("screens").dataset.screen = name || "";
      $("hud").hidden = name === "start" || name === "win" || name === "lose";
      root.classList.toggle("playing", !name);
      const screen = name && $(`screen-${name}`);
      if (name === "lose") screen.querySelector("h2").textContent = detail.title;
      if (name === "win") screen.querySelector(".result").textContent = detail.result ?? "";
      if (name === "win" || name === "lose") screen.querySelector(".stats").textContent = detail.stats ?? "";
      screen?.querySelector(".primary").focus({ preventScroll: true });
    },
    fail() {
      document.body.classList.add("no-3d");
    },
  };
}
