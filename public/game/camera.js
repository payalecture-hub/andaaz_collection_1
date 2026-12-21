import * as THREE from "three";
import { config } from "../engine/settings.js";

// The three camera modes. Leave alone: choose one with camera.mode in game/level.js.
const target = new THREE.Vector3();
const dir = new THREE.Vector3();
let distance = config.camera.distance;

// How far along a ray (from origin, along dir) a box is first hit, or Infinity. Boxes are grown by pad.
function rayBox(origin, dir, box, pad) {
  let near = 0, far = Infinity;
  for (const axis of ["x", "y", "z"]) {
    const a = (box.min[axis] - pad - origin[axis]) / dir[axis];
    const b = (box.max[axis] + pad - origin[axis]) / dir[axis];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near > 0 && near <= far ? near : Infinity;
}

// "follow": smooth third-person orbit that slides in when a platform blocks the view.
// "top": the same from high above with a fixed heading. "first": through the player's eyes.
// yaw and pitch come from the input.
export function updateCamera(camera, player, yaw, pitch, dt, boxes = [], snap = false) {
  const { mode, height } = config.camera;
  const ease = (rate) => (snap ? 1 : 1 - Math.exp(-rate * dt));
  const p = player.position;
  dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  if (mode === "first") {
    camera.position.set(p.x, p.y + config.playerHeight * 0.92, p.z);
    camera.lookAt(target.copy(camera.position).sub(dir));
    return;
  }
  target.x += (p.x - target.x) * ease(config.cameraSmoothing);
  target.z += (p.z - target.z) * ease(config.cameraSmoothing);
  target.y += (p.y + height - target.y) * ease(config.cameraSmoothingY);

  let free = config.camera.distance;
  if (mode === "follow") for (const b of boxes) free = Math.min(free, rayBox(target, dir, b, config.cameraMargin));
  free = Math.max(free, 1.2);
  distance += (free - distance) * ease(free < distance ? 30 : 3);

  camera.position.copy(target).addScaledVector(dir, distance);
  camera.lookAt(target);
}
