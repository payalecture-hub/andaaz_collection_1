import { config } from "./settings.js";

const KEYS = {
  KeyQ: "turnLeft", KeyE: "turnRight",
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
};

// input.move: x (right) and y (forward) from -1 to 1. input.yaw / input.pitch: camera orbit.
// input.takeJump() is true once per jump press; input.jumpHeld stays true while it is held.
// Q and E (or dragging) turn the view, except in the fixed top-down camera.
export function createInput(canvas) {
  const { mode, angle } = config.camera;
  const first = mode === "first", fixed = mode === "top";
  const startPitch = (angle * Math.PI) / 180;
  const input = {
    move: { x: 0, y: 0 }, yaw: 0, pitch: startPitch, jumpHeld: false,
    takeJump, onPause: () => {}, onMute: () => {}, onUnlock: () => {},
    resetView() { input.yaw = 0; input.pitch = startPitch; },
  };
  const look = (dx, dy) => {
    if (fixed) return;
    input.yaw -= dx * config.orbitSpeed;
    input.pitch = Math.max(first ? -1.2 : 0.05, Math.min(1.2, input.pitch + dy * config.orbitSpeed));
  };
  const down = new Set();
  let jumpQueued = false;
  let stick = { x: 0, y: 0 };

  function takeJump() {
    const j = jumpQueued;
    jumpQueued = false;
    return j;
  }
  function pressJump(held) {
    if (held && !input.jumpHeld) jumpQueued = true;
    input.jumpHeld = held;
  }

  addEventListener("keydown", (e) => {
    if (e.target.closest?.("button") && (e.code === "Space" || e.code === "Enter")) return; // let buttons work
    if (e.code === "Space") { pressJump(true); e.preventDefault(); }
    else if (e.repeat) return;
    else if (e.code === "Escape" || e.code === "KeyP") input.onPause();
    else if (e.code === "KeyM") input.onMute();
    else if (KEYS[e.code]) { down.add(KEYS[e.code]); e.preventDefault(); }
  });
  addEventListener("keyup", (e) => {
    if (e.code === "Space") pressJump(false);
    down.delete(KEYS[e.code]);
  });
  addEventListener("blur", () => { down.clear(); pressJump(false); });

  // Drag on the canvas to orbit the camera (mouse, pen or finger).
  let drag = null;
  // In first person a mouse click captures the pointer, so moving the mouse looks around.
  const locked = () => document.pointerLockElement === canvas;
  canvas.addEventListener("pointerdown", (e) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    if (first && e.pointerType === "mouse" && !locked()) canvas.requestPointerLock?.()?.catch?.(() => {});
  });
  canvas.addEventListener("pointermove", (e) => {
    if (locked()) return look(e.movementX, e.movementY);
    if (!drag || e.pointerId !== drag.id) return;
    look(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  document.addEventListener("pointerlockchange", () => { if (!locked()) input.onUnlock(); });
  const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // Touch controls: shown on devices whose main pointer is a finger, or as soon as a finger is used.
  const stickEl = document.getElementById("stick");
  const knob = document.getElementById("knob");
  const jumpBtn = document.getElementById("jump-btn");
  let stickId = null;

  const useTouch = () => document.documentElement.classList.add("touch");
  if (matchMedia("(pointer: coarse)").matches) useTouch();
  addEventListener("touchstart", useTouch, { once: true, passive: true });

  function moveStick(e) {
    const r = stickEl.getBoundingClientRect();
    const reach = r.width / 2 - knob.offsetWidth / 4;
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > reach) { dx = (dx / len) * reach; dy = (dy / len) * reach; }
    stick = { x: dx / reach, y: -dy / reach };
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  function resetStick() {
    stickId = null;
    stick = { x: 0, y: 0 };
    knob.style.transform = "";
  }
  stickEl.addEventListener("pointerdown", (e) => {
    stickId = e.pointerId;
    stickEl.setPointerCapture(e.pointerId);
    moveStick(e);
  });
  stickEl.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
  stickEl.addEventListener("pointerup", resetStick);
  stickEl.addEventListener("pointercancel", resetStick);
  jumpBtn.addEventListener("pointerdown", (e) => { jumpBtn.setPointerCapture(e.pointerId); pressJump(true); });
  jumpBtn.addEventListener("pointerup", () => pressJump(false));
  jumpBtn.addEventListener("pointercancel", () => pressJump(false));

  // Call once per frame to merge keyboard and stick into input.move.
  input.update = (dt = 0) => {
    if (!fixed) input.yaw += ((down.has("turnLeft") ? 1 : 0) - (down.has("turnRight") ? 1 : 0)) * config.turnKeys * dt;
    const kx = (down.has("right") ? 1 : 0) - (down.has("left") ? 1 : 0);
    const ky = (down.has("up") ? 1 : 0) - (down.has("down") ? 1 : 0);
    let x = kx + stick.x;
    let y = ky + stick.y;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    input.move.x = x;
    input.move.y = y;
  };
  return input;
}
