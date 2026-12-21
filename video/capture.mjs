/* ============================================================
   Atelier — reel renderer
   Drives the real studio in headless Chromium frame by frame and
   pipes the frames straight into ffmpeg (no intermediate files).

   node video/capture.mjs --out /tmp/reel.mp4            full 4K film
   node video/capture.mjs --stills 1.4,5.2,11 --w 810    stills + metrics
   ============================================================ */

import { chromium } from '/opt/freecode-tools/node_modules/playwright/index.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import { FPS, DUR, W, H, frameCount, shotAt } from './timeline.mjs';

const argv = process.argv.slice(2);
const arg = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : def;
};
const OUT = arg('out', '/tmp/atelier-reel.mp4');
const FROM = Number(arg('from', 0));
const TO = Number(arg('to', frameCount));
const CW = Number(arg('w', 2160));
const CH = Number(arg('h', 3840));
const STILLS = arg('stills', null);
/* the 3D plate is rasterised by SwiftShader, whose cost is linear in pixels;
   the page itself always renders at full CW×CH so overlay type stays 4K-crisp */
const PLATE = Number(arg('plate', 1440));
/* optional master upscale: capture at the fastest page size, encode at delivery size */
const OUT_W = Number(arg('out-w', 0));
const PAGE_URL = arg('url', 'http://127.0.0.1:3000/');
const CSS = fs.readFileSync(new URL('./reel.css', import.meta.url), 'utf8');

const OVERLAY = `
<div id="reel">
  <div id="rlScrimBottom"></div>
  <div id="rlScrimTop"></div>
  <div id="rlBrand"><i></i><b>ATELIER</b></div>
  <div id="rlBlock">
    <div id="rlRule"></div>
    <div id="rlKicker"></div>
    <div id="rlLines"></div>
    <div id="rlSub"></div>
  </div>
  <div id="rlEnd">
    <div class="mark">A</div>
    <div class="word">ATELIER</div>
    <div class="kicker">3D Interior Studio</div>
    <div class="rule"></div>
    <div class="tag">Design your world.</div>
    <div class="cta">Link in bio</div>
  </div>
</div>`;

const DPX = CW / W;                     /* device pixel ratio for the stage */
const CHK = Math.abs(CH / H - DPX) < 1e-3;

const browser = await chromium.launch({
  executablePath: '/usr/lib/chromium/chromium-headless-shell',
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({
  viewport: { width: W, height: H },
  deviceScaleFactor: DPX,
  hasTouch: true,
  isMobile: true,
});
page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));

await page.goto(PAGE_URL, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__atelier && window.__atelier.scene.children.length > 20, null, { timeout: 60000 });
await page.waitForTimeout(1200);

/* stage: full-resolution canvas, overlay + film typography, no app chrome */
await page.addStyleTag({ content: CSS });
await page.evaluate((html) => {
  document.body.classList.add('reel');
  document.body.insertAdjacentHTML('beforeend', html);
}, OVERLAY);
await page.evaluate(async () => {
  await document.fonts.ready;
  window.__reel.enable(true);
});
await page.evaluate((w) => window.__atelier.renderer.setPixelRatio(w / 405), PLATE);
await page.waitForTimeout(400);

const metrics = await page.evaluate(() => {
  const c = document.getElementById('scene');
  return { page: [innerWidth * devicePixelRatio, innerHeight * devicePixelRatio], plate: [c.width, c.height], dpr: devicePixelRatio, pieces: window.__atelier.scene.children.filter((o) => o.userData?.itemRef).length };
});
console.log('stage', JSON.stringify(metrics));
if (!CHK) console.log('note: height/width ratio differs from 9:16 — output is', CW + '×' + CH);

/* ---------- state application ---------- */
let lastLight = null, lastMood = null, lastMode = null, lastExposure = null, dissolving = false;

async function applyShot(shot, frame) {
  /* grand dissolve: freeze a plate of the current look, then fade it out over the new one */
  if (shot.dissolve !== null && shot.dissolve !== undefined && !dissolving) {
    await page.evaluate(() => { const r = document.getElementById('reel'); if (r) r.style.display = 'none'; });
    const plate = await page.screenshot({ type: 'jpeg', quality: 94, clip: { x: 0, y: 0, width: W, height: H } });
    await page.evaluate((b64) => {
      const r = document.getElementById('reel'); if (r) r.style.display = '';
      const img = document.createElement('img');
      img.id = 'rlDissolve';
      img.src = 'data:image/jpeg;base64,' + b64;
      img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:8000;pointer-events:none;';
      document.body.appendChild(img);
    }, plate.toString('base64'));
    dissolving = true;
  }
  if (shot.light !== lastLight || shot.mood !== lastMood) {
    await page.evaluate(({ l, m }) => window.__reel.light(l, m), { l: shot.light, m: shot.mood });
    lastLight = shot.light; lastMood = shot.mood;
    lastExposure = null;
  }
  if (shot.exposure !== lastExposure) {
    await page.evaluate((v) => window.__reel.exposure(v), shot.exposure);
    lastExposure = shot.exposure;
  }
  if (shot.mode !== lastMode) {
    await page.evaluate(({ mode }) => {
      const body = document.body;
      const q = (s) => document.querySelector(s);
      body.classList.toggle('reel-items', mode === 'items');
      if (mode === 'cinema') {
        body.classList.add('reel-cinema');
      } else if (mode === 'items') {
        body.classList.remove('reel-cinema');
        const b = q('#mobileNav button[data-tab="catalog"]');
        if (b) b.click();
      } else if (mode === 'walk') {
        body.classList.add('reel-cinema');
        const exit = q('#walkExitBtn');
        if (exit && getComputedStyle(exit).display !== 'none') exit.click();
        const b = q('[data-cam="walk"]');
        if (b) b.click();
      } else if (mode === 'share') {
        body.classList.add('reel-cinema');
        const exit = q('#walkExitBtn');
        if (exit && getComputedStyle(exit).display !== 'none') exit.click();
        const b = q('#btnShare');
        if (b) b.click();
      }
    }, { mode: shot.mode });
    lastMode = shot.mode;
  }

  if (shot.dissolve === null || shot.dissolve === undefined) {
    if (dissolving) { await page.evaluate(() => { const el = document.getElementById('rlDissolve'); if (el) el.remove(); }); dissolving = false; }
  } else {
    await page.evaluate((u) => { const el = document.getElementById('rlDissolve'); if (el) el.style.opacity = u; }, shot.dissolve);
  }

  await page.evaluate(({ s, frame, dt }) => {
    const r = window.__reel;
    r.shot(s.pos[0], s.pos[1], s.pos[2], s.target[0], s.target[1], s.target[2], s.fov);
    r.autoWalls();
    r.ceil();
    if (s.mode === 'items') {
      const cat = document.getElementById('catalog');
      if (cat) cat.scrollTop = s.scroll;
    }
    /* overlay */
    const o = s.overlay;
    const el = (id) => document.getElementById(id);
    el('rlScrimBottom').style.opacity = o.scrimBottom;
    el('rlScrimTop').style.opacity = o.scrimTop;
    el('rlBrand').style.opacity = o.brand;
    const blk = el('rlBlock');
    blk.className = o.block === 'top' ? 'rl-top' : '';
    blk.style.opacity = o.op;
    blk.style.transform = `translateY(${o.y.toFixed(2)}px)`;
    el('rlRule').style.transform = `scaleX(${o.rule})`;
    const kick = el('rlKicker');
    kick.textContent = o.kicker;
    kick.style.opacity = o.kickerOp;
    const wrap = el('rlLines');
    if (wrap.dataset.sig !== o.lines.map((l) => l.text).join('|')) {
      wrap.dataset.sig = o.lines.map((l) => l.text).join('|');
      wrap.innerHTML = o.lines.map((l) => `<span class="rl-line">${l.text}</span>`).join('');
    }
    [...wrap.children].forEach((node, i) => {
      const l = o.lines[i] || { op: 0, y: 0 };
      node.style.opacity = l.op;
      node.style.transform = `translateY(${l.y.toFixed(2)}px)`;
    });
    const sub = el('rlSub');
    sub.textContent = o.sub;
    sub.style.opacity = o.subOp;
    el('rlEnd').style.opacity = o.endOp;

    r.step(dt);
    r.render();
  }, { s: shot, frame, dt: 1 / FPS });
}

/* ---------- stills + metrics mode ---------- */
if (STILLS) {
  const times = STILLS.split(',').map(Number);
  fs.mkdirSync('/tmp/stills', { recursive: true });
  for (const t of times) {
    const shot = shotAt(t);
    await applyShot(shot, Math.round(t * FPS));
    await page.waitForTimeout(120);
    const name = `/tmp/stills/t${t.toFixed(1)}.jpg`;
    await page.screenshot({ path: name, type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: W, height: H } });
    const m = await page.evaluate((shot) => {
      const a = window.__atelier, cam = a.camera;
      const V = cam.position.constructor;
      const proj = ([x, y, z]) => {
        const v = new V(x, y, z).project(cam);
        return [Math.round((v.x * 0.5 + 0.5) * innerWidth), Math.round((-v.y * 0.5 + 0.5) * innerHeight)];
      };
      const cfg = a.roomCfg;
      const pts = [];
      for (const x of [-cfg.w / 2, cfg.w / 2]) for (const y of [0, cfg.h]) for (const z of [-cfg.d / 2, cfg.d / 2]) pts.push([x, y, z]);
      const s = pts.map(proj), xs = s.map((p) => p[0]), ys = s.map((p) => p[1]);
      const c = document.getElementById('scene');
      const t2 = document.createElement('canvas'); t2.width = 135; t2.height = 240;
      const ctx = t2.getContext('2d'); ctx.drawImage(c, 0, 0, 135, 240);
      const d = ctx.getImageData(0, 0, 135, 240).data;
      const band = (y0, y1) => {
        let sum = 0, n = 0, blown = 0, dark = 0, sq = 0;
        for (let y = y0; y < y1; y++) for (let x = 0; x < 135; x++) {
          const i = (y * 135 + x) * 4; const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
          sum += l; sq += l * l; n++; if (l > 246) blown++; if (l < 12) dark++;
        }
        const mean = sum / n;
        return { mean: +mean.toFixed(1), sd: +Math.sqrt(Math.max(0, sq / n - mean * mean)).toFixed(1),
                 blown: +(blown / n * 100).toFixed(1), dark: +(dark / n * 100).toFixed(1) };
      };
      const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return null; const r = el.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(r.left), Math.round(r.right)]; };
      return {
        ui: { block: rect('#rlBlock'), catalog: rect('#catalog'), nav: rect('#mobileNav'), cam: rect('#camerabar'), card: rect('#shareModal .share-card'), joy: rect('#joyBase'), walkExit: rect('#walkExitBtn'), brand: rect('#rlBrand'), topbar: rect('#topbar') },
        roomBox: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
        chandelier: proj([0, 2.5, 0]),
        sofa: proj([0, 0.5, 1.75]),
        piano: proj([-3.55, 1.0, -1.3]),
        fireplace: proj([0, 1.1, -2.9]),
        window: proj([-4.49, 1.5, 0]),
        frameBack: proj([0.9, 2.1, -3.2]),
        lum: { top: band(0, 80), mid: band(80, 160), bottom: band(160, 240) },
        ceilVisible: (() => { let v = null; a.roomGroup?.traverse((o) => { if (o.userData?.isCeiling && v === null) v = o.visible; }); return v; })(),
        wallsVisible: a.roomGroup ? (() => { const m = {}; a.roomGroup.traverse((o) => { if (o.userData?.isWall && o.userData.wallSide) m[o.userData.wallSide] = o.visible; }); return m; })() : null,
      };
    }, shot);
    console.log('t=' + t.toFixed(1), shot.beat, JSON.stringify(m));
  }
  await browser.close();
  process.exit(0);
}

/* ---------- encode ---------- */
const ffArgs = [
  '-y', '-loglevel', 'error',
  '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', '-',
  '-vf', [
    ...(OUT_W ? [`scale=${OUT_W}:${Math.round(OUT_W * CH / CW)}:flags=lanczos+accurate_rnd+full_chroma_int`] : []),
    'eq=contrast=1.035:saturation=1.06:gamma=1.005',
    'vignette=angle=PI/4.4',
    'noise=alls=4:allf=t+u',
    'fade=t=in:st=0:d=0.55',
    'fade=t=out:st=29.25:d=0.75',
    'format=yuv420p',
  ].join(','),
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19',
  '-profile:v', 'high', '-level', '5.1', '-x264-params', 'keyint=48:min-keyint=24:scenecut=0',
  '-r', String(FPS), '-movflags', '+faststart',
  OUT,
];
const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'inherit'] });
const ffDone = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));

const started = Date.now();
let written = 0;
for (let f = FROM; f < TO; f++) {
  const t = f / FPS;
  const shot = shotAt(t);
  await applyShot(shot, f);
  const buf = await page.screenshot({ type: 'jpeg', quality: 94, clip: { x: 0, y: 0, width: W, height: H } });
  if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
  written++;
  if (written % 24 === 0 || f === TO - 1) {
    const el = (Date.now() - started) / 1000;
    const per = el / written;
    const left = (TO - FROM - written) * per;
    console.log(`frame ${f} / ${TO - 1}  ·  ${per.toFixed(2)}s/frame  ·  eta ${(left / 60).toFixed(1)} min`);
  }
}
ff.stdin.end();
await ffDone;
await browser.close();
const size = fs.statSync(OUT).size / 1048576;
console.log(`wrote ${OUT} · ${size.toFixed(1)} MB · ${written} frames · ${((Date.now() - started) / 60000).toFixed(1)} min`);
