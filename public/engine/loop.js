// Calls tick(dt) every frame with dt in seconds (capped). Stops while the tab is hidden.
export function createLoop(tick) {
  let last = 0;
  let id = 0;

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    tick(dt);
    id = requestAnimationFrame(frame);
  }
  function start() {
    if (id) return;
    last = performance.now();
    id = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(id);
    id = 0;
  }

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  return { start, stop };
}
