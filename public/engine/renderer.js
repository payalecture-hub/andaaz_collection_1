import * as THREE from "three";
import { config } from "./settings.js";

// Returns { renderer, scene, camera }, or null when WebGL is unavailable.
export function createRenderer(canvas) {
  let renderer;
  try {
    if (!document.createElement("canvas").getContext("webgl2")) return null;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    return null;
  }
  // Colours are authored in sRGB; tone mapping keeps bright areas soft instead of clipping.
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = config.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, 0.25, 500);

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, config.maxPixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? Math.max(config.fovPortrait, config.camera.fov) : config.camera.fov;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  return { renderer, scene, camera };
}
