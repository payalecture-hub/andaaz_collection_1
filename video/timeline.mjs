/* ============================================================
   Atelier — reel timeline
   Every value is a pure function of time, so any frame range can
   be rendered on its own and the result is always identical.
   ============================================================ */

export const FPS = 24;
export const DUR = 30;
export const W = 405;      /* CSS stage width  → 2160 px at DPR 16/3 */
export const H = 720;      /* CSS stage height → 3840 px              */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const lerp3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const ease = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const seg = (t, a, b) => clamp((t - a) / (b - a));

/* camera that matches the app's own orbit maths */
function orbit(theta, phi, dist, target) {
  const sp = Math.sin(phi), cp = Math.cos(phi);
  return [
    target[0] + dist * sp * Math.sin(theta),
    target[1] + dist * cp,
    target[2] + dist * sp * Math.cos(theta),
  ];
}

const ROOM = { w: 9, d: 6.5, h: 3.05 };

/* ---------- the eight beats ---------- */
export const BEATS = [
  { id: 'hook',   t0: 0.0,  t1: 3.2  },
  { id: 'salon',  t0: 3.2,  t1: 9.2  },
  { id: 'walls',  t0: 9.2,  t1: 13.8 },
  { id: 'light',  t0: 13.8, t1: 18.4 },
  { id: 'phone',  t0: 18.4, t1: 22.6 },
  { id: 'walk',   t0: 22.6, t1: 26.2 },
  { id: 'share',  t0: 26.2, t1: 27.9 },
  { id: 'end',    t0: 27.9, t1: 30.0 },
];

const COPY = {
  hook:  { kicker: '3D INTERIOR STUDIO', lines: ['A room,', "before it's real."], sub: '' },
  salon: { kicker: 'SIGNATURE ROOM',     lines: ['The Grand Salon'],
           sub: '9 × 6.5 m · marble, brass and emerald velvet — thirteen pieces, all yours to move.' },
  walls: { kicker: 'EVERY SURFACE',      lines: ['Walls. Windows.', 'Art.'],
           sub: 'Drag a window, resize a frame, repaint a wall. Nothing is fixed.' },
  light: { kicker: 'LIGHTING',           lines: ['Day becomes', 'dusk.'],
           sub: 'One tap changes the mood of the whole room.' },
  phone: { kicker: 'ON YOUR PHONE',      lines: ['A whole studio,', 'in your pocket.'],
           sub: 'Add furniture — or turn any photo into a 3D object.' },
  walk:  { kicker: 'WALKTHROUGH',        lines: ['Then step', 'inside.'],
           sub: 'Walk the room in 360°, at true scale.' },
  share: { kicker: 'SHARING',            lines: ['Share it', 'with a link.'],
           sub: 'A QR code opens this exact design — no app to install.' },
};

const beatAt = (t) => BEATS.find((b) => t >= b.t0 && t < b.t1) || BEATS[BEATS.length - 1];

/* ---------- overlay state ---------- */
function overlay(t) {
  const b = beatAt(t);
  const local = t - b.t0, span = b.t1 - b.t0;
  const out = {
    brand: 0, scrimBottom: 0, scrimTop: 0,
    block: 'none', op: 0, y: 0, rule: 0, kickerOp: 0, kicker: '',
    lines: [], sub: '', subOp: 0, endOp: 0,
  };

  if (b.id === 'end') {
    out.endOp = smooth(seg(t, 27.92, 28.28));
    out.brand = 0;
    return out;
  }

  /* brand tag rides the cinematic beats */
  if (b.id !== 'phone' && b.id !== 'walk') {
    out.brand = smooth(seg(t, 0.5, 1.2)) * (1 - smooth(seg(t, 27.4, 27.9)));
  }

  const c = COPY[b.id];
  out.block = (b.id === 'phone' || b.id === 'walk') ? 'top' : 'bottom';
  out.kicker = c.kicker;
  out.sub = c.sub;
  out.scrimBottom = (b.id === 'phone' || b.id === 'walk') ? 0.25 : 1;
  out.scrimTop = (b.id === 'phone' || b.id === 'walk') ? 0.95 : 0.5;
  out.scrimTopDeep = (b.id === 'phone');

  /* the whole block lives inside the beat, with a clean fade at both ends */
  const inOp = smooth(seg(t, b.t0 + 0.22, b.t0 + 0.62));
  const outOp = 1 - smooth(seg(t, b.t1 - 0.42, b.t1 - 0.10));
  const base = Math.min(inOp, outOp);
  out.op = base;
  out.y = (1 - smooth(seg(t, b.t0 + 0.22, b.t0 + 0.95))) * 18;
  out.rule = smooth(seg(t, b.t0 + 0.30, b.t0 + 0.80));
  out.kickerOp = smooth(seg(t, b.t0 + 0.32, b.t0 + 0.72));

  c.lines.forEach((text, i) => {
    const s = b.t0 + 0.34 + i * 0.12;
    const op = smooth(seg(t, s, s + 0.52));
    out.lines.push({ text, op, y: (1 - op) * 20 });
  });
  const subStart = b.t0 + 0.34 + c.lines.length * 0.12 + 0.06;
  out.subOp = smooth(seg(t, subStart, subStart + 0.55));

  /* nothing should linger past the beat */
  if (local > span) out.op = 0;
  return out;
}

/* ---------- camera + app state ---------- */
export function shotAt(t) {
  t = clamp(t, 0, DUR - 1e-6);
  const b = beatAt(t);
  let pos, target, fov = 46, light = 'day', mode = 'cinema', scroll = 0, exposure = null, dissolve = null, mood = null;

  if (b.id === 'hook') {
    const u = ease(seg(t, 0, 3.2));
    pos = lerp3([1.42, 1.40, 4.78], [1.06, 1.50, 4.22], u);
    target = lerp3([0, 1.56, -0.88], [0, 1.50, -0.76], u);
    fov = 52;
  } else if (b.id === 'salon') {
    const u = ease(seg(t, 3.2, 9.2));
    const ty = -0.42;
    pos = orbit(0.42 + 0.60 * u, 1.05 - 0.11 * u, 11.2 - 1.3 * u, [0, ty, 0]);
    target = [0, ty, 0];
    fov = 54;
  } else if (b.id === 'walls') {
    const u = ease(seg(t, 9.2, 13.8));
    pos = lerp3([1.72, 1.54, 2.15], [1.66, 1.50, 0.72], u);
    target = lerp3([-4.40, 1.56, 0.20], [-4.40, 1.52, -0.16], u);
    fov = 63;
  } else if (b.id === 'light') {
    /* slow low orbit; the camera freezes for half a second while day dissolves into dusk */
    const u = t < 15.4 ? ease(seg(t, 13.8, 15.4)) * 0.44
            : t < 15.9 ? 0.44
            : 0.44 + 0.56 * ease(seg(t, 15.9, 18.4));
    pos = orbit(0.52 + 0.40 * u, 1.14 - 0.06 * u, 9.9 - 0.5 * u, [0, -0.10, 0]);
    target = [0, -0.10, 0];
    fov = 54;
    light = t < 15.4 ? 'day' : 'dusk';
    mood = t < 15.4 ? null : 'dusk';
    if (t >= 15.4 && t < 15.9) dissolve = 1 - (t - 15.4) / 0.5;
  } else if (b.id === 'phone') {
    const u = ease(seg(t, 18.4, 22.6));
    const ty = 0.15;
    pos = orbit(0.60 + 0.14 * u, 1.00, 10.1, [0, ty, 0]);
    target = [0, ty, 0];
    fov = 54;
    mode = 'items';
    scroll = ease(seg(t, 19.5, 22.2)) * 1450;
  } else if (b.id === 'walk') {
    const u = ease(seg(t, 22.6, 26.2));
    pos = lerp3([2.60, 1.62, 2.60], [-1.30, 1.56, -1.20], u);
    pos[1] += Math.sin(t * 2.4) * 0.012;
    target = lerp3([1.30, 1.50, -2.90], [-4.20, 1.44, -1.30], u);
    fov = 74;
    light = 'dusk';
    mood = 'dusk';
    mode = 'walk';
  } else if (b.id === 'share') {
    const u = ease(seg(t, 26.2, 27.9));
    const ty = -0.20;
    pos = orbit(0.66 - 0.05 * u, 0.98, 9.7 - 0.3 * u, [0, ty, 0]);
    target = [0, ty, 0];
    fov = 52;
    mood = 'dusk';
    mode = 'share';
  } else {
    const ty = -0.20;
    pos = orbit(0.61, 0.98, 9.4, [0, ty, 0]);
    target = [0, ty, 0];
    fov = 52;
    mode = 'share';
  }

  return { t, beat: b.id, pos, target, fov, light, mode, scroll, exposure, dissolve, mood, overlay: overlay(t) };
}

export const frameCount = Math.round(FPS * DUR);

/* handy for probing a shot without a browser */
export const ROOM_BOX = {
  min: [-ROOM.w / 2, 0, -ROOM.d / 2],
  max: [ROOM.w / 2, ROOM.h, ROOM.d / 2],
};
