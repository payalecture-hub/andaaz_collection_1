// The look kit: sky, lights, materials, rounded shapes, vertex painting and instancing.
// Build new things with these helpers and they match the rest of the scene.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { config } from "./settings.js";

export const col = (value) => new THREE.Color(value);
// Lighter (positive) or darker (negative) version of a colour.
export const shade = (value, amount) => col(value).offsetHSL(0, 0, amount);

// Reads the active look from theme.css into the colours and numbers the 3D scene uses.
// The look is chosen by `look` (and `lookDark`) in game/level.js, or ?look=name in the address.
export function readPalette(level) {
  const root = document.documentElement;
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.look = new URLSearchParams(location.search).get("look") || (dark && level.lookDark) || level.look || "meadow";
  const css = getComputedStyle(root);
  const probe = document.body.appendChild(document.createElement("i"));
  const read = (name) => {
    probe.style.color = `var(--${name})`;
    return col(getComputedStyle(probe).color);
  };
  const nums = (name) => css.getPropertyValue(`--${name}`).trim().split(/\s+/).map(Number);
  const mix = (a, b, t) => a.clone().lerp(b, t);
  const white = col("#fff");
  const p = {};
  for (const name of ["sky", "haze", "sun", "ground", "earth", "stone", "wood", "leaf", "accent", "player", "danger"]) p[name] = read(name);
  probe.remove();

  const [height, turn] = nums("sun-at").map((deg) => (deg * Math.PI) / 180);
  const key = nums("light")[0];
  config.bevel = nums("bevel")[0];
  return {
    ...p,
    skyTop: p.sky, skyHorizon: p.haze, skyBottom: mix(p.sky, p.haze, 0.55),
    sunDir: [Math.sin(turn) * Math.cos(height), Math.sin(height), Math.cos(turn) * Math.cos(height)],
    keyLight: p.sun, fillSky: mix(p.haze, white, 0.3), fillGround: mix(p.ground, p.earth, 0.5), rimLight: mix(p.sky, white, 0.55),
    light: [key, key * 0.8, 0.7],
    fog: nums("fog"), stars: nums("stars")[0],
    rock: shade(p.stone, -0.13), trunk: shade(p.earth, -0.2), cloud: mix(p.haze, white, 0.7), belly: mix(p.player, white, 0.85),
  };
}

// Repeatable random numbers from 0 to 1, so scenery lands in the same place every load.
export function seeded(seed = 1) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// Soft matte surface: cheap to draw, takes light and shadow, no shine.
export const matte = (color = "#fff", options = {}) => new THREE.MeshLambertMaterial({ color, ...options });
// Same, with visible low-poly facets. Good for rocks and tree tops.
export const facet = (color = "#fff", options = {}) => matte(color, { flatShading: true, ...options });
// Unlit and bright, for things that glow.
export const glow = (color, options = {}) => new THREE.MeshBasicMaterial({ color, ...options });

export function roundedBox(w, h, d, radius = config.bevel) {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w * 0.45, h * 0.45, d * 0.45));
}

// Colours every vertex with pick(position, normal), which returns a THREE.Color.
export function paint(geometry, pick) {
  const { position, normal } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    pick(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i)).toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// One draw call for many copies. items: [{ at: [x, y, z], scale: n or [x, y, z], turn: [x, y, z], color }]
const dummy = new THREE.Object3D();
export function instances(geometry, material, items, shadows = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(items.length, 1));
  mesh.count = items.length;
  items.forEach((item, i) => {
    const s = item.scale ?? 1;
    dummy.position.set(...item.at);
    dummy.rotation.set(...(item.turn ?? [0, 0, 0]));
    dummy.scale.set(...(typeof s === "number" ? [s, s, s] : s));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, col(item.color ?? "#fff"));
  });
  mesh.castShadow = mesh.receiveShadow = shadows;
  return mesh;
}

// A soft white dot texture, shared by halos and the blob shadow.
let dot;
export function softDot() {
  if (dot) return dot;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d");
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.35, "rgba(255,255,255,0.5)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return (dot = new THREE.CanvasTexture(canvas));
}

// Gradient sky dome with a sun disc and glow, plus matching fog. Call update(camera) every frame.
export function createSky(scene, palette) {
  const sunDir = new THREE.Vector3(...palette.sunDir).normalize();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: col(palette.skyTop) },
      horizon: { value: col(palette.skyHorizon) },
      bottom: { value: col(palette.skyBottom) },
      sun: { value: col(palette.sun) },
      sunDir: { value: sunDir },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 top, horizon, bottom, sun, sunDir;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        vec3 sky = dir.y > 0.0
          ? mix(horizon, top, pow(dir.y, 0.45))
          : mix(horizon, bottom, pow(-dir.y, 0.6));
        float facing = max(dot(dir, sunDir), 0.0);
        sky += sun * (pow(facing, 5.0) * 0.16 + pow(facing, 60.0) * 0.3);
        sky = mix(sky, sun * 1.6, smoothstep(0.9968, 0.9976, facing));
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  scene.add(dome);
  scene.fog = new THREE.Fog(palette.skyHorizon, ...palette.fog);
  if (palette.stars) {
    const rand = seeded(11), points = [];
    for (let i = 0; i < palette.stars; i++) {
      const a = rand() * Math.PI * 2, y = rand() * 0.9 + 0.05, flat = Math.sqrt(1 - y * y);
      points.push(Math.cos(a) * flat * 280, y * 280, Math.sin(a) * flat * 280);
    }
    const stars = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    dome.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: "#fff", size: 2, sizeAttenuation: false, fog: false })));
    dome.children[0].frustumCulled = false;
  }
  return { update: (camera) => dome.position.copy(camera.position) };
}

// Three-point lighting: warm key (the sun, with soft shadows), sky fill and a cool rim from behind.
// Call update(focus) every frame so the shadow area follows the player.
export function createLights(scene, palette) {
  const [keyPower, fillPower, rimPower] = palette.light;
  const sunDir = new THREE.Vector3(...palette.sunDir).normalize();
  const fill = new THREE.HemisphereLight(palette.fillSky, palette.fillGround, fillPower);
  const key = new THREE.DirectionalLight(palette.keyLight, keyPower);
  const rim = new THREE.DirectionalLight(palette.rimLight, rimPower);
  rim.position.set(-sunDir.x, 0.35, -sunDir.z);

  const range = config.shadowRange;
  key.castShadow = true;
  key.shadow.mapSize.set(config.shadowMapSize, config.shadowMapSize);
  Object.assign(key.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 1, far: 120 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.04;
  key.shadow.radius = 2.5;
  scene.add(fill, key, key.target, rim);

  function update(focus) {
    // Whole-unit steps keep shadow edges from shimmering as the player moves.
    key.target.position.set(Math.round(focus.x), Math.round(focus.y), Math.round(focus.z));
    key.position.copy(key.target.position).addScaledVector(sunDir, 60);
  }
  update(new THREE.Vector3());
  return { key, update };
}
