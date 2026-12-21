import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, preserveDrawingBuffer:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
/* darkened studio backdrop: the room reads like a lit architectural model */
let PLATFORM_ALPHA=null;
function platformAlpha(){
  if(PLATFORM_ALPHA) return PLATFORM_ALPHA;
  const c=document.createElement('canvas'); c.width=c.height=512;
  const x=c.getContext('2d');
  x.fillStyle='#000'; x.fillRect(0,0,512,512);
  const g=x.createRadialGradient(256,256,30,256,256,254);
  g.addColorStop(0,'#fff'); g.addColorStop(.42,'#d8d8d8'); g.addColorStop(.72,'#5a5a5a'); g.addColorStop(1,'#000');
  x.fillStyle=g; x.beginPath(); x.arc(256,256,254,0,7); x.fill();
  PLATFORM_ALPHA=new THREE.CanvasTexture(c);
  return PLATFORM_ALPHA;
}
function backdropTexture(top,bottom){
  const c=document.createElement('canvas'); c.width=8; c.height=512;
  const x=c.getContext('2d'); const g=x.createLinearGradient(0,0,0,512);
  g.addColorStop(0,top); g.addColorStop(.55,bottom); g.addColorStop(1,'#050506');
  x.fillStyle=g; x.fillRect(0,0,8,512);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
const BACKDROPS={
  day:  backdropTexture('#20242a','#0d0f12'),
  dusk: backdropTexture('#2e1e18','#100b09'),
  night:backdropTexture('#0d1018','#05070b'),
};
scene.background = BACKDROPS.day;
scene.fog = new THREE.Fog(0x0e1013, 26, 62);

const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 200);

/* ---------- lights ---------- */
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-12; sun.shadow.camera.right=12; sun.shadow.camera.top=12; sun.shadow.camera.bottom=-12;
sun.shadow.camera.far=40; sun.shadow.bias=-0.0004;
sun.position.set(6,9,4); scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight(0xdfeaff, 0.5); fill.position.set(-6,5,-4); scene.add(fill);

/* A soft studio reflection map: gives marble, brass and lacquer real depth. */
(function studioEnvironment(){
  const c=document.createElement('canvas'); c.width=1024; c.height=512;
  const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,0,512);
  g.addColorStop(0,'#fdf9f2'); g.addColorStop(.42,'#ece3d6');
  g.addColorStop(.58,'#b9ae9e'); g.addColorStop(1,'#3a342d');
  x.fillStyle=g; x.fillRect(0,0,1024,512);
  x.fillStyle='rgba(255,251,238,.95)'; x.fillRect(140,74,260,180);
  x.fillStyle='rgba(255,244,218,.55)'; x.fillRect(660,96,190,150);
  x.fillStyle='rgba(255,255,255,.18)'; x.fillRect(0,236,1024,36);
  const tex=new THREE.CanvasTexture(c);
  tex.mapping=THREE.EquirectangularReflectionMapping; tex.colorSpace=THREE.SRGBColorSpace;
  const pmrem=new THREE.PMREMGenerator(renderer);
  const rt=pmrem.fromEquirectangular(tex);
  tex.dispose(); pmrem.dispose();
  scene.environment=rt.texture;
  scene.environmentIntensity=0.55;
})();

/* ---------- helpers ---------- */
const M = (c, rough=0.85, metal=0) => new THREE.MeshStandardMaterial({ color:c, roughness:rough, metalness:metal });
function rbox(w,h,d,r,mat,x=0,y=0,z=0){
  const m = new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,r), mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; return m;
}
function box(w,h,d,mat,x=0,y=0,z=0){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; return m;
}
function cyl(rt,rb,h,mat,x=0,y=0,z=0,seg=20){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; return m;
}
function sph(r,mat,x=0,y=0,z=0){
  const m = new THREE.Mesh(new THREE.SphereGeometry(r,18,14), mat);
  m.position.set(x,y,z); m.castShadow=true; return m;
}
const WOOD = 0x9a6b44, WOOD_DARK = 0x6b4429, METAL = 0x3a3a3c;

/* ---------- furniture builders (origin at floor centre) ---------- */
function buildSofa(){
  const g=new THREE.Group(); const fab=M(0xb7c3b8,0.95); const fab2=M(0xa3b29f,0.95); const wood=M(WOOD_DARK,0.6);
  g.add(rbox(2.3,0.45,0.95,0.09,fab,0,0.38,0));                       // base
  g.add(rbox(2.3,0.65,0.22,0.09,fab,0,0.78,-0.38));                     // back
  g.add(rbox(0.28,0.62,0.95,0.10,fab,-1.02,0.62,0));                   // arms
  g.add(rbox(0.28,0.62,0.95,0.10,fab, 1.02,0.62,0));
  g.add(rbox(0.92,0.16,0.72,0.07,fab2,-0.47,0.66,0.06));               // seats
  g.add(rbox(0.92,0.16,0.72,0.07,fab2, 0.47,0.66,0.06));
  g.add(rbox(0.88,0.42,0.15,0.06,fab2,-0.47,0.88,-0.24));              // back cushions
  g.add(rbox(0.88,0.42,0.15,0.06,fab2, 0.47,0.88,-0.24));
  const pil=M(0xe0a458,0.95); g.add(rbox(0.38,0.38,0.12,0.08,pil,-0.72,0.82,-0.14));
  const pil2=M(0x7d8fa3,0.95); const p2=rbox(0.38,0.38,0.12,0.08,pil2,0.74,0.82,-0.14); p2.rotation.z=0.35; g.add(p2);
  [[-1.05,-0.38],[1.05,-0.38],[-1.05,0.38],[1.05,0.38]].forEach(([x,z])=>g.add(cyl(0.03,0.025,0.16,wood,x,0.08,z)));
  g.userData.recolor = fab;
  return g;
}
function buildArmchair(){
  const g=new THREE.Group(); const fab=M(0xd9a566,0.95); const fab2=M(0xc98f4e,0.95); const wood=M(WOOD_DARK,0.6);
  g.add(rbox(0.95,0.42,0.88,0.09,fab,0,0.38,0));
  g.add(rbox(0.95,0.7,0.2,0.09,fab,0,0.8,-0.36));
  g.add(rbox(0.22,0.55,0.88,0.09,fab,-0.42,0.6,0)); g.add(rbox(0.22,0.55,0.88,0.09,fab,0.42,0.6,0));
  g.add(rbox(0.62,0.15,0.6,0.07,fab2,0,0.64,0.04));
  [[-0.4,-0.34],[0.4,-0.34],[-0.4,0.34],[0.4,0.34]].forEach(([x,z])=>g.add(cyl(0.028,0.022,0.17,wood,x,0.085,z)));
  g.userData.recolor=fab; return g;
}
function buildCoffeeTable(){
  const g=new THREE.Group(); const top=M(0x8a5a36,0.45); const leg=M(METAL,0.4,0.7);
  g.add(rbox(1.15,0.06,0.6,0.02,top,0,0.42,0));
  g.add(rbox(0.9,0.03,0.45,0.01,M(0x754c2c,0.5),0,0.16,0));
  [[-0.5,-0.24],[0.5,-0.24],[-0.5,0.24],[0.5,0.24]].forEach(([x,z])=>g.add(box(0.045,0.4,0.045,leg,x,0.2,z)));
  const book=rbox(0.32,0.04,0.24,0.01,M(0xb4532a,0.8),-0.25,0.47,0.05); book.rotation.y=0.4; g.add(book);
  g.add(cyl(0.045,0.035,0.09,M(0xf3ead8,0.5),0.28,0.5,-0.08));
  g.userData.recolor=top; return g;
}
function buildDiningTable(){
  const g=new THREE.Group(); const wood=M(0xa4713f,0.5); const dark=M(0x7d552f,0.55);
  g.add(rbox(1.9,0.07,1.0,0.02,wood,0,0.75,0));
  [[-0.82,-0.42],[0.82,-0.42],[-0.82,0.42],[0.82,0.42]].forEach(([x,z])=>g.add(box(0.09,0.72,0.09,dark,x,0.36,z)));
  g.add(cyl(0.16,0.2,0.03,M(0xf5f0e6,0.4),-0.45,0.8,0)); g.add(cyl(0.16,0.2,0.03,M(0xf5f0e6,0.4),0.45,0.8,0));
  g.userData.recolor=wood; return g;
}
function buildChair(){
  const g=new THREE.Group(); const fab=M(0x5b6b7a,0.9); const wood=M(WOOD,0.55);
  g.add(rbox(0.48,0.07,0.46,0.03,fab,0,0.48,0));
  const back=rbox(0.46,0.55,0.06,0.03,fab,0,0.82,-0.22); back.rotation.x=-0.12; g.add(back);
  [[-0.2,-0.19],[0.2,-0.19],[-0.2,0.19],[0.2,0.19]].forEach(([x,z])=>g.add(cyl(0.022,0.018,0.46,wood,x,0.23,z)));
  g.userData.recolor=fab; return g;
}
function buildBed(){
  const g=new THREE.Group(); const frame=M(0x8a5a36,0.55); const sheet=M(0xf1e9da,0.95); const blank=M(0x9db4a6,0.95);
  g.add(rbox(1.7,0.28,2.15,0.04,frame,0,0.24,0));
  g.add(rbox(1.7,0.95,0.12,0.04,frame,0,0.62,-1.05));
  g.add(rbox(1.56,0.22,1.95,0.08,sheet,0,0.48,0.02));
  g.add(rbox(1.6,0.1,1.25,0.05,blank,0,0.6,0.42));
  g.add(rbox(0.62,0.14,0.4,0.06,M(0xffffff,0.95),-0.42,0.62,-0.8));
  g.add(rbox(0.62,0.14,0.4,0.06,M(0xffffff,0.95), 0.42,0.62,-0.8));
  g.userData.recolor=blank; return g;
}
function buildDesk(){
  const g=new THREE.Group(); const top=M(0xc8a06a,0.5); const leg=M(0x2f2f33,0.5,0.3);
  g.add(rbox(1.5,0.05,0.68,0.015,top,0,0.74,0));
  g.add(box(0.06,0.72,0.6,leg,-0.68,0.36,0)); g.add(box(0.06,0.72,0.6,leg,0.68,0.36,0));
  const scr=rbox(0.56,0.36,0.03,0.01,M(0x11151c,0.3,0.4),-0.1,1.08,-0.18); scr.rotation.x=-0.07; g.add(scr);
  const glow=box(0.52,0.32,0.005,new THREE.MeshStandardMaterial({color:0x9fd8ff,emissive:0x4a90c4,emissiveIntensity:0.9}),-0.1,1.08,-0.162); glow.rotation.x=-0.07; g.add(glow);
  g.add(box(0.05,0.28,0.05,leg,-0.1,0.9,-0.2));
  g.add(rbox(0.42,0.02,0.15,0.008,M(0x22242a,0.6),-0.1,0.78,0.08));
  g.add(cyl(0.04,0.04,0.11,M(0xb4532a,0.7),0.45,0.82,0.1));
  g.userData.recolor=top; return g;
}
function buildBookshelf(){
  const g=new THREE.Group(); const wood=M(0x7d552f,0.6);
  g.add(box(0.06,1.9,0.32,wood,-0.57,0.95,0)); g.add(box(0.06,1.9,0.32,wood,0.57,0.95,0));
  g.add(box(1.2,0.06,0.32,wood,0,1.9,0)); g.add(box(1.2,0.06,0.32,wood,0,0.05,0));
  const bookCols=[0xb4532a,0x5b7a99,0x7a9e7e,0xd9a441,0x8a5a7a,0x445566,0xc2603e,0x6b8e6b];
  for(let s=0;s<4;s++){
    const y=0.32+s*0.46; g.add(box(1.08,0.04,0.3,wood,0,y-0.16,0));
    let x=-0.48;
    while(x<0.42){
      const w=0.045+Math.random()*0.035, h=0.26+Math.random()*0.12;
      const b=box(w,h,0.2,M(bookCols[(Math.random()*bookCols.length)|0],0.85),x+w/2,y-0.14+h/2,0);
      if(Math.random()<0.12){ b.rotation.z=0.22; } g.add(b); x+=w+0.012;
      if(Math.random()<0.1) x+=0.14;
    }
  }
  g.userData.recolor=wood; return g;
}
function buildTVUnit(){
  const g=new THREE.Group(); const cab=M(0x4a3a2a,0.55); const dark=M(0x0c0e12,0.25,0.3);
  g.add(rbox(1.9,0.45,0.42,0.02,cab,0,0.32,0));
  g.add(box(0.9,0.02,0.02,M(0xd9a441,0.6),0,0.42,0.215));
  [[-0.85,-0.15],[0.85,-0.15],[-0.85,0.15],[0.85,0.15]].forEach(([x,z])=>g.add(box(0.05,0.12,0.05,METAL_M(),x,0.06,z)));
  function METAL_M(){return M(0x333336,0.4,0.6);}
  const tv=rbox(1.55,0.88,0.05,0.01,dark,0,1.12,-0.05); g.add(tv);
  const scr=box(1.47,0.8,0.01,new THREE.MeshStandardMaterial({color:0x2a4a6a,emissive:0x1d4e6b,emissiveIntensity:0.55,roughness:0.3}),0,1.12,-0.02); g.add(scr);
  g.add(box(0.5,0.05,0.2,M(METAL,0.4,0.6),0,0.58,-0.05));
  g.userData.recolor=cab; return g;
}
function buildFloorLamp(){
  const g=new THREE.Group(); const metal=M(0x2e2e30,0.35,0.7);
  g.add(cyl(0.16,0.18,0.03,metal,0,0.015,0));
  g.add(cyl(0.018,0.018,1.5,metal,0,0.78,0));
  const shadeMat=new THREE.MeshStandardMaterial({color:0xf5e6c8,emissive:0xffca7a,emissiveIntensity:0.25,roughness:0.9,side:THREE.DoubleSide});
  const shade=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.21,0.28,24,1,true),shadeMat);
  shade.position.set(0,1.55,0); shade.castShadow=true; g.add(shade);
  const light=new THREE.PointLight(0xffc98a,0,6,1.6); light.position.set(0,1.5,0); g.add(light);
  g.userData.recolor=metal; g.userData.shadeMat=shadeMat; g.userData.light=light; return g;
}
function buildPlant(){
  const g=new THREE.Group(); const pot=M(0xb4532a,0.8); const leaf=M(0x4a7a45,0.9); const leaf2=M(0x5d9455,0.9);
  g.add(cyl(0.2,0.15,0.34,pot,0,0.17,0));
  g.add(cyl(0.025,0.035,0.6,M(0x6b4429,0.8),0,0.6,0));
  for(let i=0;i<9;i++){
    const a=i/9*Math.PI*2, tilt=0.5+ (i%3)*0.18;
    const l=new THREE.Mesh(new THREE.SphereGeometry(0.22,10,8), i%2?leaf:leaf2);
    l.scale.set(0.35,1.15,0.6);
    l.position.set(Math.cos(a)*0.22, 1.05+ (i%3)*0.1, Math.sin(a)*0.22);
    l.rotation.set(Math.sin(a)*tilt,0,-Math.cos(a)*tilt); l.castShadow=true; g.add(l);
  }
  g.userData.recolor=pot; return g;
}
function buildRug(){
  const g=new THREE.Group(); const mat=M(0xcbb79a,1);
  const r=rbox(2.4,0.025,1.7,0.01,mat,0,0.013,0); r.castShadow=false; g.add(r);
  const inner=rbox(2.0,0.028,1.32,0.01,M(0xa98a68,1),0,0.015,0); inner.castShadow=false; g.add(inner);
  g.userData.recolor=mat; return g;
}
function buildWardrobe(){
  const g=new THREE.Group(); const wood=M(0xb08a5e,0.55); const wood2=M(0x9a744a,0.55);
  g.add(rbox(1.6,2.1,0.6,0.02,wood,0,1.07,0));
  g.add(box(0.025,1.95,0.015,wood2,0,1.07,0.305));
  g.add(cyl(0.015,0.015,0.28,METAL2(),-0.08,1.05,0.33)); g.add(cyl(0.015,0.015,0.28,METAL2(),0.08,1.05,0.33));
  function METAL2(){return M(0xc9a24d,0.3,0.9);}
  g.userData.recolor=wood; return g;
}
function buildSideTable(){
  const g=new THREE.Group(); const top=M(0x8a5a36,0.45); const leg=M(METAL,0.4,0.7);
  g.add(cyl(0.26,0.26,0.04,top,0,0.56,0));
  g.add(cyl(0.025,0.025,0.52,leg,0,0.28,0));
  g.add(cyl(0.16,0.18,0.025,leg,0,0.013,0));
  g.userData.recolor=top; return g;
}
function buildStool(){
  const g=new THREE.Group(); const fab=M(0xc2603e,0.95); const wood=M(WOOD,0.55);
  g.add(cyl(0.21,0.21,0.09,fab,0,0.46,0));
  [[-0.14,-0.14],[0.14,-0.14],[-0.14,0.14],[0.14,0.14]].forEach(([x,z])=>g.add(cyl(0.02,0.016,0.43,wood,x,0.21,z)));
  g.userData.recolor=fab; return g;
}
function buildFireplace(){
  const g=new THREE.Group(); const stone=M(0x9c948a,0.95); const dark=M(0x1c1917,0.9);
  g.add(rbox(1.5,1.15,0.42,0.03,stone,0,0.58,0));
  g.add(box(0.85,0.62,0.1,dark,0,0.42,0.18));
  g.add(rbox(1.66,0.07,0.52,0.02,M(0x7d552f,0.5),0,1.19,0));
  const flameMat=new THREE.MeshStandardMaterial({color:0xff9a3c,emissive:0xff7a1a,emissiveIntensity:2.2});
  for(let i=0;i<5;i++){
    const f=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.3+Math.random()*0.15,8),flameMat);
    f.position.set(-0.25+i*0.12,0.3,0.2); f.userData.flame=true; g.add(f);
  }
  g.add(box(0.7,0.12,0.18,M(0x4a2f18,0.9),0,0.16,0.2));
  const light=new THREE.PointLight(0xff9a4d,0.7,5,1.8); light.position.set(0,0.5,0.5); g.add(light);
  g.userData.recolor=stone; g.userData.light=light; return g;
}
function buildKitchen(){
  const g=new THREE.Group(); const cab=M(0x5b7263,0.6); const top=M(0xe8e2d4,0.35);
  g.add(rbox(2.2,0.86,0.62,0.02,cab,0,0.45,0));
  g.add(rbox(2.32,0.05,0.7,0.015,top,0,0.91,0));
  g.add(box(2.2,0.5,0.03,M(0xd8cfbc,0.7),0,1.2,-0.3));
  [-0.8,-0.27,0.27,0.8].forEach(x=>g.add(box(0.44,0.68,0.015,M(0x4c6355,0.6),x,0.45,0.32)));
  g.add(box(0.55,0.02,0.4,M(0x9aa0a6,0.3,0.8),-0.55,0.945,0));
  g.add(cyl(0.09,0.09,0.02,M(0x22242a,0.4),0.6,0.95,-0.12)); g.add(cyl(0.07,0.07,0.02,M(0x22242a,0.4),0.82,0.95,0.05));
  g.userData.recolor=cab; return g;
}
function buildBench(){
  const g=new THREE.Group(); const fab=M(0x8a9a7b,0.95); const wood=M(WOOD_DARK,0.6);
  g.add(rbox(1.4,0.16,0.42,0.06,fab,0,0.44,0));
  g.add(rbox(1.3,0.08,0.36,0.03,wood,0,0.32,0));
  [[-0.6,-0.15],[0.6,-0.15],[-0.6,0.15],[0.6,0.15]].forEach(([x,z])=>g.add(box(0.05,0.32,0.05,wood,x,0.16,z)));
  g.userData.recolor=fab; return g;
}

/* ---------- signature luxury pieces ---------- */
const BRASS = 0xc8a96a;
function buildPiano(){
  const g=new THREE.Group();
  const gloss=new THREE.MeshStandardMaterial({color:0x0c0c0d, roughness:0.16, metalness:0.32, envMapIntensity:1.1});
  const brass=M(BRASS,0.24,0.92);
  const ivory=M(0xf6f1e6,0.5);
  const shape=new THREE.Shape();
  shape.moveTo(-0.78,-1.02);
  shape.lineTo(0.78,-1.02);
  shape.bezierCurveTo(0.81,-0.42,0.78,0.3,0.52,0.7);
  shape.bezierCurveTo(0.3,1.01,-0.02,1.06,-0.26,0.9);
  shape.bezierCurveTo(-0.54,0.7,-0.71,0.28,-0.78,-0.16);
  shape.lineTo(-0.78,-1.02);
  const bodyGeo=new THREE.ExtrudeGeometry(shape,{depth:0.22,bevelEnabled:true,bevelSize:0.022,bevelThickness:0.022,bevelSegments:3,curveSegments:26});
  bodyGeo.rotateX(-Math.PI/2);
  const body=new THREE.Mesh(bodyGeo,gloss);
  body.position.y=0.94; body.castShadow=true; body.receiveShadow=true; g.add(body);
  // keyboard: ivory bed, black sharps, brass cheek blocks
  g.add(box(1.34,0.055,0.24,ivory,0,0.99,1.06));
  for(let i=0;i<19;i++){
    const white=box(0.056,0.012,0.21,M(0xfffdf7,0.42),-0.62+i*0.069,1.022,1.06);
    g.add(white);
    if(![2,6,9,13,16].includes(i%19) && i<17){
      g.add(box(0.03,0.022,0.13,M(0x141414,0.3),-0.586+i*0.069,1.036,1.01));
    }
  }
  g.add(box(0.1,0.07,0.25,brass,-0.74,0.995,1.06));
  g.add(box(0.1,0.07,0.25,brass, 0.74,0.995,1.06));
  // raised lid, hinged on the straight left edge
  const lidGeo=new THREE.ExtrudeGeometry(shape,{depth:0.028,bevelEnabled:true,bevelSize:0.012,bevelThickness:0.012,bevelSegments:2,curveSegments:26});
  lidGeo.rotateX(-Math.PI/2);
  const lid=new THREE.Mesh(lidGeo,gloss);
  const lidPivot=new THREE.Group(); lidPivot.position.set(-0.78,1.18,0);
  lid.position.x=0.78; lidPivot.add(lid); lidPivot.rotation.z=0.34; g.add(lidPivot);
  const prop=cyl(0.012,0.012,0.52,brass,0.3,1.3,-0.36); prop.rotation.z=-0.38; g.add(prop);
  // music desk + fallboard
  const desk=box(0.96,0.3,0.02,gloss,0,1.24,0.34); desk.rotation.x=-0.18; g.add(desk);
  g.add(box(1.32,0.06,0.05,gloss,0,1.14,0.9));
  // three legs, brass castors, pedal lyre
  [[-0.56,0.62],[0.56,0.62],[0,-0.62]].forEach(([x,z])=>{
    g.add(cyl(0.045,0.06,0.86,gloss,x,0.47,z));
    g.add(cyl(0.055,0.045,0.08,brass,x,0.08,z));
  });
  g.add(cyl(0.02,0.02,0.34,brass,0,0.28,0.86));
  g.add(box(0.26,0.035,0.12,brass,0,0.2,1.0));
  g.userData.recolor=gloss; return g;
}
function buildSculpture(){
  const g=new THREE.Group();
  const plinth=M(0x1f2024,0.32,0.2);
  g.add(rbox(0.5,0.86,0.5,0.025,plinth,0,0.43,0));
  g.add(box(0.53,0.018,0.53,M(BRASS,0.26,0.92),0,0.87,0));
  const marble=new THREE.MeshStandardMaterial({color:0xf2eee4, roughness:0.2, metalness:0.04, envMapIntensity:0.8});
  const profile=[[0.02,0],[0.16,0.05],[0.23,0.17],[0.18,0.3],[0.09,0.4],[0.14,0.52],[0.2,0.63],[0.13,0.75],[0.05,0.82],[0.018,0.85]]
    .map(p=>new THREE.Vector2(p[0],p[1]));
  const form=new THREE.Mesh(new THREE.LatheGeometry(profile,52), marble);
  form.position.y=0.88; form.castShadow=true; form.receiveShadow=true; g.add(form);
  const halo=new THREE.Mesh(new THREE.TorusGeometry(0.19,0.014,12,48), M(BRASS,0.24,0.92));
  halo.position.y=1.62; halo.rotation.x=0.5; halo.rotation.y=0.4; g.add(halo);
  g.userData.recolor=marble; return g;
}
function buildArcLamp(){
  const g=new THREE.Group();
  const brass=M(BRASS,0.22,0.95);
  const stone=M(0xe6e0d4,0.3);
  g.add(cyl(0.24,0.28,0.05,stone,0,0.025,0));
  g.add(cyl(0.05,0.06,0.12,brass,0,0.1,0));
  const curve=new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0,0.14,0), new THREE.Vector3(0.12,2.15,0), new THREE.Vector3(0.9,2.0,0));
  const arm=new THREE.Mesh(new THREE.TubeGeometry(curve,36,0.021,10,false),brass);
  arm.castShadow=true; g.add(arm);
  const shadeMat=new THREE.MeshStandardMaterial({color:0xfff2d6,emissive:0xffc476,emissiveIntensity:0.75,roughness:0.45,side:THREE.DoubleSide});
  const shade=new THREE.Mesh(new THREE.SphereGeometry(0.17,26,14,0,Math.PI*2,0,Math.PI*0.62), shadeMat);
  shade.position.set(0.9,1.94,0); shade.rotation.x=Math.PI; shade.castShadow=true; g.add(shade);
  const bulb=box(0.09,0.01,0.09,M(0xfff6e6,0.4),0.9,1.87,0); g.add(bulb);
  const light=new THREE.PointLight(0xffc98a,0,7,1.6); light.position.set(0.9,1.86,0); g.add(light);
  g.userData.recolor=brass; g.userData.shadeMat=shadeMat; g.userData.light=light;
  return g;
}

const CATALOG = [
  { type:'sofa',        icon:'🛋️', name:'Sofa',          price:1299, build:buildSofa,        w:2.3, d:0.95 },
  { type:'piano',       icon:'🎹', name:'Grand piano',   price:18500,build:buildPiano,       w:1.7, d:2.15 },
  { type:'armchair',    icon:'🪑', name:'Armchair',      price:549,  build:buildArmchair,    w:0.95,d:0.88 },
  { type:'coffeeTable', icon:'⬜', name:'Coffee table',  price:349,  build:buildCoffeeTable, w:1.15,d:0.6  },
  { type:'diningTable', icon:'🍽️', name:'Dining table', price:899,  build:buildDiningTable, w:1.9, d:1.0  },
  { type:'chair',       icon:'💺', name:'Chair',         price:149,  build:buildChair,       w:0.48,d:0.46 },
  { type:'bed',         icon:'🛏️', name:'Bed',           price:1099, build:buildBed,         w:1.7, d:2.15 },
  { type:'desk',        icon:'🖥️', name:'Desk + screen', price:479,  build:buildDesk,        w:1.5, d:0.68 },
  { type:'bookshelf',   icon:'📚', name:'Bookshelf',     price:399,  build:buildBookshelf,   w:1.2, d:0.32 },
  { type:'tvUnit',      icon:'📺', name:'TV unit',       price:1199, build:buildTVUnit,      w:1.9, d:0.42 },
  { type:'floorLamp',   icon:'💡', name:'Floor lamp',    price:189,  build:buildFloorLamp,   w:0.42,d:0.42 },
  { type:'arcLamp',     icon:'🛋',  name:'Brass arc lamp',price:890, build:buildArcLamp,     w:0.6, d:0.6  },
  { type:'sculpture',   icon:'🏺', name:'Marble sculpture',price:3200,build:buildSculpture, w:0.55,d:0.55 },
  { type:'plant',       icon:'🪴', name:'Plant',         price:79,   build:buildPlant,       w:0.5, d:0.5  },
  { type:'rug',         icon:'🧶', name:'Rug',           price:229,  build:buildRug,         w:2.4, d:1.7  },
  { type:'wardrobe',    icon:'🚪', name:'Wardrobe',      price:899,  build:buildWardrobe,    w:1.6, d:0.6  },
  { type:'sideTable',   icon:'☕', name:'Side table',    price:129,  build:buildSideTable,   w:0.52,d:0.52 },
  { type:'stool',       icon:'○',  name:'Stool',         price:89,   build:buildStool,       w:0.42,d:0.42 },
  { type:'fireplace',   icon:'🔥', name:'Fireplace',     price:1499, build:buildFireplace,   w:1.5, d:0.42 },
  { type:'kitchen',     icon:'🍳', name:'Kitchen counter',price:1799,build:buildKitchen,     w:2.2, d:0.62 },
  { type:'bench',       icon:'🪑', name:'Bench',         price:329,  build:buildBench,       w:1.4, d:0.42 },
];
const byType = t => CATALOG.find(c=>c.type===t);

/* ---------- room ---------- */
const ROOMS = { studio:{w:6,d:4.5}, living:{w:8,d:6}, loft:{w:10,d:7.5} };
let room = { ...ROOMS.living };
let wallMat, floorMat, roomGroup, windowGlowMat;

function floorTexture(kind){
  const c=document.createElement('canvas'); c.width=c.height=512; const x=c.getContext('2d');
  if(kind==='oak'||kind==='walnut'||kind==='herringbone'){
    const base = kind==='walnut' ? '#6b4429' : '#b0824f';
    x.fillStyle=base; x.fillRect(0,0,512,512);
    if(kind==='herringbone'){
      x.save();
      for(let r=0;r<8;r++) for(let col=0;col<8;col++){
        x.save(); x.translate(col*64+32, r*64+32); x.rotate((r+col)%2? Math.PI/4 : -Math.PI/4);
        x.fillStyle = (r+col)%2? '#a87c4c':'#bb8c5c'; x.fillRect(-42,-13,84,26);
        x.strokeStyle='rgba(60,35,15,.45)'; x.strokeRect(-42,-13,84,26); x.restore();
      } x.restore();
    } else {
      const rows=6, rh=512/rows;
      for(let r=0;r<rows;r++){
        x.fillStyle = r%2? shade(base,-12): shade(base,10); x.fillRect(0,r*rh,512,rh);
        x.strokeStyle='rgba(50,30,10,.55)'; x.lineWidth=3; x.strokeRect(-2,r*rh,516,rh);
        x.strokeStyle='rgba(70,45,20,.28)'; x.lineWidth=1;
        for(let i=0;i<7;i++){ x.beginPath(); const yy=r*rh+Math.random()*rh; x.moveTo(0,yy); x.bezierCurveTo(150,yy+4,340,yy-4,512,yy+2); x.stroke(); }
        const joint=(r%2? 170:360)+ (r*37)%120; x.strokeStyle='rgba(50,30,10,.6)'; x.lineWidth=3; x.beginPath(); x.moveTo(joint,r*rh); x.lineTo(joint,r*rh+rh); x.stroke();
      }
    }
  } else if(kind==='marble'){
    x.fillStyle='#e9e6df'; x.fillRect(0,0,512,512);
    for(let i=0;i<26;i++){ x.strokeStyle=`rgba(120,125,135,${0.12+Math.random()*0.25})`; x.lineWidth=0.8+Math.random()*2; x.beginPath();
      let px=Math.random()*512, py=Math.random()*512; x.moveTo(px,py);
      for(let s=0;s<5;s++){ px+=(Math.random()-0.3)*170; py+=(Math.random()-0.5)*170; x.lineTo(px,py);} x.stroke(); }
    x.strokeStyle='rgba(150,150,150,.5)'; x.lineWidth=2; x.strokeRect(0,0,512,512); x.beginPath(); x.moveTo(256,0); x.lineTo(256,512); x.moveTo(0,256); x.lineTo(512,256); x.stroke();
  } else {
    x.fillStyle='#a8a29a'; x.fillRect(0,0,512,512);
    for(let i=0;i<9000;i++){ x.fillStyle=`rgba(${Math.random()<.5?60:200},${Math.random()<.5?58:195},${Math.random()<.5?55:185},${Math.random()*0.12})`; x.fillRect(Math.random()*512,Math.random()*512,2,2); }
    x.strokeStyle='rgba(90,88,82,.55)'; x.lineWidth=3; x.strokeRect(0,0,512,512); x.beginPath(); x.moveTo(256,0); x.lineTo(256,512); x.moveTo(0,256); x.lineTo(512,256); x.stroke();
  }
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8;
  return t;
}
function shade(hex,amt){
  const n=parseInt(hex.slice(1),16); let r=(n>>16)+amt,g=((n>>8)&255)+amt,b=(n&255)+amt;
  r=Math.max(0,Math.min(255,r)); g=Math.max(0,Math.min(255,g)); b=Math.max(0,Math.min(255,b));
  return `rgb(${r},${g},${b})`;
}
let currentFloor='oak';
let roomCfg = {
  w:8, d:6, h:2.8,
  walls:{ back:'full', left:'full', front:'full', right:'full' },
  full:{ back:true, left:true, front:true, right:true },
  wallColors:{ back:0xe9e0d0, left:0xe9e0d0, front:0xe9e0d0, right:0xe9e0d0 },
  wallFinish:'plain', ceiling:false, skirting:true,
  ceilDesign:'off', ceilLight:'disc', fan:0, fanLight:false,
  frames:[ ],
  win:{ wall:'back', w:2.6, h:1.5, pos:0.5, style:'picture', top:2.35, sill:null, curtains:false, blinds:false },
  door:{ wall:'front', pos:0.72, open:false },
  showDims:true, showGrid:false, showPlan:true,
  autoHideWalls:true,
};
function wallMode(side){ return roomCfg.walls?.[side] || (roomCfg.full?.[side] ? 'full' : 'low'); }
function ensureWalls(){ if(!roomCfg.walls) roomCfg.walls={}; ['back','left','front','right'].forEach(s=>{ if(!roomCfg.walls[s]) roomCfg.walls[s]=roomCfg.full?.[s]?'full':'low'; }); }
function syncFullFromWalls(){ ['back','left','front','right'].forEach(s=>{ roomCfg.full[s] = wallMode(s)==='full'; }); }
syncFullFromWalls(); ensureWalls(); syncFullFromWalls();
let doorPivot=null, ceilLightMat=null, dimGroup=null;
function fmtM(v){ return (+v).toFixed(1).replace(/\.0$/,'')+' m'; }

function wallTexture(kind, hex){
  const c=document.createElement('canvas'); c.width=c.height=512; const x=c.getContext('2d');
  const base='#'+hex.toString(16).padStart(6,'0');
  x.fillStyle=base; x.fillRect(0,0,512,512);
  if(kind==='stripes'){
    x.fillStyle=shade(base,-24);
    for(let i=0;i<512;i+=64) x.fillRect(i,0,28,512);
    x.fillStyle='rgba(255,255,255,.10)';
    for(let i=28;i<512;i+=64) x.fillRect(i,0,6,512);
  } else if(kind==='panel'){
    x.strokeStyle=shade(base,-38); x.lineWidth=6;
    for(let px=22;px<512;px+=160) for(let py=30;py<512;py+=190) x.strokeRect(px,py,120,150);
    x.strokeStyle=shade(base,18); x.lineWidth=2;
    for(let px=30;px<512;px+=160) for(let py=38;py<512;py+=190) x.strokeRect(px,py,104,134);
    x.fillStyle=shade(base,-14); x.fillRect(0,452,512,60);
  } else if(kind==='brick'){
    const bh=32,bw=96;
    for(let r=0;r<512/bh;r++){
      const off=(r%2)*bw/2;
      for(let cx=-1;cx<7;cx++){
        x.fillStyle=shade(base, ((r*7+cx*13)%5-2)*9 );
        x.fillRect(cx*bw+off+3, r*bh+3, bw-6, bh-6);
      }
    }
    x.fillStyle='rgba(70,55,45,.35)';
    for(let r=0;r<=512/bh;r++) x.fillRect(0,r*bh-2,512,4);
  } else {
    for(let i=0;i<2500;i++){ x.fillStyle=`rgba(90,75,55,${Math.random()*0.05})`; x.fillRect(Math.random()*512,Math.random()*512,3,3); }
  }
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8;
  return t;
}
function wallMatFor(side, len){
  const hex = roomCfg.wallColors[side] ?? state.wallColor;
  const tex = wallTexture(roomCfg.wallFinish, hex);
  tex.repeat.set(Math.max(1,len/3), Math.max(1,roomCfg.h/3));
  return new THREE.MeshStandardMaterial({ map:tex, roughness:0.95 });
}
function textSprite(text){
  const c=document.createElement('canvas'); c.width=256; c.height=80; const x=c.getContext('2d');
  x.fillStyle='rgba(28,25,23,.88)';
  x.beginPath(); x.roundRect(18,12,220,56,16); x.fill();
  x.fillStyle='#fff'; x.font='bold 34px system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle';
  x.fillText(text,128,42);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t, transparent:true, depthTest:false}));
  s.scale.set(1.15,0.36,1); s.renderOrder=99;
  return s;
}
function dimLine(group, a, b, label, labelPos){
  const mat=new THREE.LineBasicMaterial({color:0x7a2e12});
  const pts=[a,b];
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
  group.add(line);
  // end ticks
  const dir=new THREE.Vector3().subVectors(b,a); const len=dir.length(); dir.normalize();
  const up=Math.abs(dir.y)>0.9? new THREE.Vector3(0,0,1): new THREE.Vector3(0,1,0);
  const tick=new THREE.Vector3().crossVectors(dir,up).normalize().multiplyScalar(0.14);
  [a,b].forEach(p=>{
    const tl=new THREE.Line(new THREE.BufferGeometry().setFromPoints([p.clone().sub(tick), p.clone().add(tick)]), mat);
    group.add(tl);
  });
  const sp=textSprite(label); sp.position.copy(labelPos); group.add(sp);
}
function buildDims(){
  if(dimGroup) scene.remove(dimGroup);
  dimGroup=new THREE.Group(); scene.add(dimGroup);
  const {w,d,h}=roomCfg;
  const y=0.03, off=0.7;
  dimLine(dimGroup, new THREE.Vector3(-w/2,y,d/2+off), new THREE.Vector3(w/2,y,d/2+off), fmtM(w), new THREE.Vector3(0,0.25,d/2+off));
  dimLine(dimGroup, new THREE.Vector3(w/2+off,y,-d/2), new THREE.Vector3(w/2+off,y,d/2), fmtM(d), new THREE.Vector3(w/2+off,0.25,0));
  dimLine(dimGroup, new THREE.Vector3(-w/2-off,0,-d/2), new THREE.Vector3(-w/2-off,h,-d/2), fmtM(h), new THREE.Vector3(-w/2-off,h/2,-d/2));
  // area label flat
  const area=textSprite(Math.round(w*d*10)/10+' m²');
  area.position.set(0, 0.35, -d/2+0.4); dimGroup.add(area);
  dimGroup.visible=roomCfg.showDims;
}

let windowGroup=null;
function buildWindow(wallGroup){
  const {w,d,h}=roomCfg; const win=roomCfg.win;
  windowGroup=null;
  if(win.wall==='off') return;
  windowGlowMat=new THREE.MeshStandardMaterial({color:0xbfe0f2,emissive:0x9fd0ee,emissiveIntensity:0.7,roughness:0.15});
  const frame=M(0xf5efe4,0.6), frameDark=M(0x8a5a36,0.55);
  const g=new THREE.Group(); g.userData.isWindow=true;
  const wallLen=(win.wall==='back'||win.wall==='front')? w:d;
  const W=Math.max(0.3,Math.min(win.w, wallLen-0.3));
  const Hh=Math.max(0.25,Math.min(win.h, h-0.15));
  const topY = (win.top!=null? win.top : h*0.84);
  const cy=THREE.MathUtils.clamp(topY-Hh/2, Hh/2+0.03, h-0.08-Hh/2);
  const place=()=>{
    if(win.wall==='back'){ g.position.set(-w/2+win.pos*w, cy, -d/2+0.03); g.rotation.y=0; }
    else if(win.wall==='front'){ g.position.set(-w/2+win.pos*w, cy, d/2-0.03); g.rotation.y=Math.PI; }
    else if(win.wall==='left'){ g.position.set(-w/2+0.03, cy, -d/2+win.pos*d); g.rotation.y=Math.PI/2; }
    else if(win.wall==='right'){ g.position.set(w/2-0.03, cy, -d/2+win.pos*d); g.rotation.y=-Math.PI/2; }
  };
  if(win.style==='bay'){
    const depth=0.45;
    g.add(box(W+0.2,Hh+0.16,0.08,frame,0,0,-depth));
    const glass=box(W,Hh,0.04,windowGlowMat,0,0,-depth+0.03); g.add(glass);
    const sideL=box(0.05,Hh,depth,M(0xf5efe4,0.6),-W/2,0,-depth/2); sideL.rotation.y=0.0; g.add(sideL);
    const sideR=box(0.05,Hh,depth,M(0xf5efe4,0.6), W/2,0,-depth/2); g.add(sideR);
    const roof=box(W+0.35,0.08,depth+0.25,frameDark,0,Hh/2+0.1,-depth/2); g.add(roof);
    const base=box(W+0.2,0.1,depth+0.1,frame,0,-Hh/2-0.08,-depth/2); g.add(base);
    g.add(box(0.05,Hh,0.05,frame,0,0,-depth+0.05));
  } else if(win.style==='double'){
    g.add(box(W+0.18,Hh+0.16,0.07,frame,0,0,0));
    g.add(box(W/2-0.06,Hh,0.04,windowGlowMat,-W/4,0,0.02));
    g.add(box(W/2-0.06,Hh,0.04,windowGlowMat, W/4,0,0.02));
    g.add(box(0.07,Hh,0.06,frame,0,0,0.03));
    g.add(box(W,0.05,0.05,frame,0,0,0.04));
  } else { // picture / floor-to-ceiling
    g.add(box(W+0.16,Hh+0.16,0.07,frame,0,0,0));
    g.add(box(W,Hh,0.04,windowGlowMat,0,0,0.02));
    g.add(box(0.05,Hh,0.05,frame,0,0,0.035));
    g.add(box(W,0.05,0.05,frame,0,0,0.035));
  }
  g.add(box(W+0.24,0.05,0.14,frame,0,-Hh/2-0.1,0.05)); // sill
  // curtains
  if(win.curtains){
    const cm=M(0x8a4a5a,0.95);
    const c1=box(0.22,Hh+0.35,0.06,cm,-W/2-0.12,0.05,0.1); g.add(c1);
    const c2=box(0.22,Hh+0.35,0.06,cm, W/2+0.12,0.05,0.1); g.add(c2);
    const rod=cyl(0.018,0.018,W+0.7,frameDark,0,Hh/2+0.26,0.1); rod.rotation.z=Math.PI/2; g.add(rod);
  }
  if(win.blinds){
    const bm=M(0xe8e2d4,0.8);
    for(let i=0;i<Math.max(4,Math.floor(Hh/0.14));i++){
      const sl=box(W-0.05,0.07,0.015,bm,0,Hh/2-0.12-i*0.135,0.07); sl.rotation.x=0.5; g.add(sl);
    }
  }
  // drag handles (corner grips) - visible affordance
  const gripMat=new THREE.MeshBasicMaterial({color:0xb4532a});
  [[-W/2-0.12,-Hh/2-0.12],[W/2+0.12,Hh/2+0.12]].forEach(([hx,hy])=>{
    const s=new THREE.Mesh(new THREE.SphereGeometry(0.09,12,10),gripMat);
    s.position.set(hx,hy,0.12); s.userData.isWindowHandle=true; g.add(s);
  });
  g.traverse(o=>{ o.userData.isWindow=true; });
  place();
  windowGroup=g;
  wallGroup.add(g);
}
function buildDoor(wallGroup){
  const {w,d,h}=roomCfg; const dr=roomCfg.door;
  doorPivot=null;
  if(dr.wall==='off') return;
  const DW=0.92, DH=Math.min(2.1,h-0.08);
  const frame=M(0xf5efe4,0.6);
  const g=new THREE.Group(); // positioned at hinge, along wall local +x
  const slabMat=M(0x8a5a36,0.55);
  g.add(box(0.08,DH+0.06,0.1,frame,0,DH/2,0));
  g.add(box(DW+0.08,0.08,0.1,frame,DW/2,DH+0.03,0));
  const pivot=new THREE.Group(); pivot.position.set(0.04,0,0); g.add(pivot);
  const slab=box(DW,DH,0.045,slabMat,DW/2,DH/2,0); pivot.add(slab);
  pivot.add(box(DW-0.3,DH*0.38,0.015,M(0x754c2c,0.6),DW/2,DH*0.68,0.03));
  pivot.add(box(DW-0.3,DH*0.3,0.015,M(0x754c2c,0.6),DW/2,DH*0.24,0.03));
  const handle=sph(0.035,M(0xc9a24d,0.3,0.9),DW-0.1,1.02,0.07); pivot.add(handle);
  pivot.rotation.y = dr.open? -1.85 : 0;
  doorPivot=pivot;
  const along = dr.pos; // 0..1 along wall from hinge start
  if(dr.wall==='front'){ const len=w; g.position.set(-len/2+along*len, 0, d/2-0.02); }
  else if(dr.wall==='back'){ const len=w; g.position.set(-len/2+along*len, 0, -d/2+0.08); g.rotation.y=Math.PI; }
  else if(dr.wall==='left'){ const len=d; g.position.set(-w/2+0.08, 0, -len/2+along*len); g.rotation.y=Math.PI/2; }
  else if(dr.wall==='right'){ const len=d; g.position.set(w/2-0.08, 0, -len/2+along*len); g.rotation.y=-Math.PI/2; }
  wallGroup.add(g);
}


/* ---------- wall frames (placeable art) ---------- */
let frameGroup=null, frameSeq=0, fanBlades=null, ceilGlowMats=[];
const frameMeshes=new Map();
const FRAME_SIZES={S:[0.5,0.65],M:[0.8,1.0],L:[1.15,1.45],XL:[1.6,2.0]};
const FRAME_COLORS={oak:0x8a5a36, walnut:0x4a3520, black:0x1c1917, white:0xf5efe4, gold:0xc9a45c};
function frameArtTexture(f){
  const c=document.createElement('canvas'); c.width=512; c.height=640; const x=c.getContext('2d');
  const palettes={
    abstract:['#e8d5b5','#b4532a','#2f3e46','#7d8fa3','#c98a8a'],
    landscape:['#bfd9e8','#7d9b76','#e8ddc8','#5b7a99','#d9a566'],
    portrait:['#e3c8b8','#8a5a36','#2e2a26','#c2603e','#f0d9a8'],
    minimal:['#f5efe4','#d8cfc0','#a9b8c4','#78716c','#e7dfd3'],
  };
  const pal=palettes[f.art||'abstract']||palettes.abstract;
  x.fillStyle=pal[0]; x.fillRect(0,0,512,640);
  if(f.art==='landscape'){
    x.fillStyle=pal[1]; x.beginPath(); x.moveTo(0,420);
    for(let i=0;i<=512;i+=32) x.lineTo(i, 380+Math.sin(i*0.02)*40);
    x.lineTo(512,640); x.lineTo(0,640); x.fill();
    x.fillStyle=pal[4]; x.beginPath(); x.arc(390,110,52,0,7); x.fill();
    x.fillStyle=pal[3]; x.fillRect(0,520,512,120);
  } else if(f.art==='portrait'){
    x.fillStyle=pal[1]; x.beginPath(); x.ellipse(256,300,120,160,0,0,7); x.fill();
    x.fillStyle=pal[0]; x.beginPath(); x.ellipse(256,250,74,96,0,0,7); x.fill();
    x.fillStyle=pal[2]; x.beginPath(); x.arc(228,240,7,0,7); x.arc(284,240,7,0,7); x.fill();
    x.strokeStyle=pal[3]; x.lineWidth=7; x.beginPath(); x.arc(256,285,26,0.3,2.4); x.stroke();
  } else if(f.art==='minimal'){
    x.fillStyle=pal[1]; x.fillRect(60,60,392,520);
    x.fillStyle=pal[2]; x.beginPath(); x.arc(256,260,110,0,7); x.fill();
    x.fillStyle=pal[3]; x.fillRect(120,470,272,10);
  } else { // abstract
    for(let i=0;i<7;i++){
      x.fillStyle=pal[i%pal.length]; x.globalAlpha=0.85;
      x.beginPath();
      const cx=60+Math.random()*390, cy=60+Math.random()*520, r=40+Math.random()*130;
      x.arc(cx,cy,r,0,7); x.fill();
    }
    x.globalAlpha=1; x.strokeStyle=pal[2]; x.lineWidth=10;
    x.beginPath(); x.moveTo(40,560); x.bezierCurveTo(180,300,320,560,472,220); x.stroke();
  }
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function makeFrameMesh(f){
  const [W,H]=FRAME_SIZES[f.size]||FRAME_SIZES.M;
  const g=new THREE.Group();
  const fc=FRAME_COLORS[f.color]||FRAME_COLORS.oak;
  const frameMat=M(fc, f.color==='gold'?0.35:0.55, f.color==='gold'?0.6:0);
  const bw=0.055, bd=0.045;
  g.add(box(W, bw, bd, frameMat, 0, H/2-bw/2, 0));
  g.add(box(W, bw, bd, frameMat, 0, -H/2+bw/2, 0));
  g.add(box(bw, H, bd, frameMat, -W/2+bw/2, 0, 0));
  g.add(box(bw, H, bd, frameMat, W/2-bw/2, 0, 0));
  // mat board + art
  g.add(box(W-bw*1.2, H-bw*1.2, 0.02, M(0xfdfbf5,0.95), 0,0,-0.012));
  let artMat;
  if(f.img){
    const tex=new THREE.TextureLoader(); tex.crossOrigin='anonymous';
    artMat=new THREE.MeshStandardMaterial({map:tex.load(f.img), roughness:0.8});
  } else {
    artMat=new THREE.MeshStandardMaterial({map:frameArtTexture(f), roughness:0.85});
  }
  const art=new THREE.Mesh(new THREE.PlaneGeometry(W-bw*2.2, H-bw*2.2), artMat);
  art.position.z=0.002; g.add(art);
  g.traverse(o=>{ o.userData.isFrame=true; o.userData.frameId=f.id; });
  return g;
}
function placeFrame(g, f){
  const {w,d,h}=roomCfg;
  const cy=THREE.MathUtils.clamp(f.y ?? 1.65, 0.45, h-0.25);
  if(f.wall==='back'){ g.position.set(-w/2+f.pos*w, cy, -d/2+0.045); g.rotation.y=0; }
  else if(f.wall==='front'){ g.position.set(-w/2+f.pos*w, cy, d/2-0.045); g.rotation.y=Math.PI; }
  else if(f.wall==='left'){ g.position.set(-w/2+0.045, cy, -d/2+f.pos*d); g.rotation.y=Math.PI/2; }
  else { g.position.set(w/2-0.045, cy, -d/2+f.pos*d); g.rotation.y=-Math.PI/2; }
}
function buildFrames(parent){
  frameGroup=null; frameMeshes.clear();
  if(!roomCfg.frames?.length) return;
  frameGroup=new THREE.Group();
  roomCfg.frames.forEach(f=>{
    if(wallMode(f.wall)!=='full') return; // can't hang on a hidden/low wall
    const g=makeFrameMesh(f); placeFrame(g,f); frameMeshes.set(f.id,g); frameGroup.add(g);
  });
  if(frameGroup.children.length) parent.add(frameGroup);
}
/* ---------- ceiling designs / lights / fan ---------- */
function buildCeiling(parent){
  ceilLightMat=null; ceilGlowMats=[]; fanBlades=null;
  const design=roomCfg.ceilDesign||'off';
  if(design==='off') { roomGroup.userData.ceilPt=null; return; }
  const {w,d}=roomCfg, H=roomCfg.h;
  parent=new THREE.Group(); parent.userData.isCeiling=true;
  roomGroup.add(parent);
  const ceilMat=M(0xf7f2e8,0.95);
  const slab=new THREE.Mesh(new THREE.BoxGeometry(w+0.24,0.1,d+0.24), ceilMat);
  slab.position.y=H+0.05; slab.receiveShadow=true; parent.add(slab);
  const under=slab; // underside is at H
  if(design==='tray'){
    const trim=M(0xe8e2d4,0.8);
    const inset=0.55, y=H-0.02;
    parent.add(box(w-2*0.3,0.06,0.12,trim,0,y,-d/2+0.3+inset));
    parent.add(box(w-2*0.3,0.06,0.12,trim,0,y, d/2-0.3-inset));
    parent.add(box(0.12,0.06,d-2*0.3,trim,-w/2+0.3+inset,y,0));
    parent.add(box(0.12,0.06,d-2*0.3,trim, w/2-0.3-inset,y,0));
    const inner=new THREE.Mesh(new THREE.BoxGeometry(w-2*inset-0.6,0.04,d-2*inset-0.6), M(0xefe8da,0.95));
    inner.position.y=H+0.09; parent.add(inner);
    // LED strip glow in the tray
    const strip=new THREE.MeshStandardMaterial({color:0xffe9c4,emissive:0xffc978,emissiveIntensity:0.9,roughness:0.5});
    ceilGlowMats.push(strip);
    parent.add(box(w-0.7,0.02,0.03,strip,0,H-0.06,-d/2+0.62));
    parent.add(box(w-0.7,0.02,0.03,strip,0,H-0.06, d/2-0.62));
    parent.add(box(0.03,0.02,d-0.7,strip,-w/2+0.62,H-0.06,0));
    parent.add(box(0.03,0.02,d-0.7,strip, w/2-0.62,H-0.06,0));
  } else if(design==='coffered'){
    const beam=M(0xf1ead9,0.8);
    const cols=Math.max(2,Math.round(w/1.6)), rows=Math.max(2,Math.round(d/1.6));
    for(let i=0;i<=cols;i++){ const x=-w/2 + i*(w/cols); parent.add(box(0.14,0.09,d,beam,x,H-0.045,0)); }
    for(let j=0;j<=rows;j++){ const z=-d/2 + j*(d/rows); parent.add(box(w,0.09,0.14,beam,0,H-0.045,z)); }
  } else if(design==='beamed'){
    const beam=M(0x6b4429,0.75);
    const n=Math.max(2,Math.round(w/1.5));
    for(let i=0;i<n;i++){ const z=-d/2 + (i+0.5)*(d/n); parent.add(box(w,0.16,0.18,beam,0,H-0.08,z)); }
  } else if(design==='cove'){
    const strip=new THREE.MeshStandardMaterial({color:0xffe9c4,emissive:0xffbe6b,emissiveIntensity:1.4,roughness:0.4});
    ceilGlowMats.push(strip);
    const m=0.28;
    parent.add(box(w-2*m,0.03,0.05,strip,0,H-0.015,-d/2+m));
    parent.add(box(w-2*m,0.03,0.05,strip,0,H-0.015, d/2-m));
    parent.add(box(0.05,0.03,d-2*m,strip,-w/2+m,H-0.015,0));
    parent.add(box(0.05,0.03,d-2*m,strip, w/2-m,H-0.015,0));
  }
  buildCeilLight(parent);
  if(roomCfg.fan>0) buildFan(parent);
}
function glowMat(color=0xfff1d6){
  const m=new THREE.MeshStandardMaterial({color,emissive:0xffca7a,emissiveIntensity:0.25,roughness:0.55});
  ceilGlowMats.push(m); return m;
}
function buildCeilLight(parent){
  const {w,d}=roomCfg, H=roomCfg.h;
  const style=roomCfg.ceilLight||'disc';
  if(style==='none'){ ceilLightMat=null; return; }
  const gm=glowMat();
  if(style==='disc'){
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.38,0.05,24), gm);
    disc.position.set(0,H-0.03,0); parent.add(disc); ceilLightMat=gm;
  } else if(style==='dome'){
    const dome=new THREE.Mesh(new THREE.SphereGeometry(0.34,24,12,0,Math.PI*2,0,Math.PI/2), gm);
    dome.rotation.x=Math.PI; dome.position.set(0,H+0.02,0); parent.add(dome); ceilLightMat=gm;
    parent.add(cyl(0.1,0.14,0.06,M(0x8a5a36,0.5,0.3),0,H+0.03,0));
  } else if(style==='pendant'){
    parent.add(cyl(0.012,0.012,0.55,M(0x2e2a26,0.6),0,H-0.28,0));
    const shadeMesh=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.26,0.24,26,1,true), M(0xb4532a,0.45,0.2));
    shadeMesh.position.set(0,H-0.62,0); shadeMesh.material.side=THREE.DoubleSide; parent.add(shadeMesh);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.055,16,12), gm);
    bulb.position.set(0,H-0.68,0); parent.add(bulb); ceilLightMat=gm;
  } else if(style==='chandelier'){
    const brass=M(0xc9a45c,0.35,0.7);
    parent.add(cyl(0.015,0.015,0.5,M(0x2e2a26,0.6),0,H-0.25,0));
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.022,10,40), brass);
    ring.rotation.x=Math.PI/2; ring.position.set(0,H-0.52,0); parent.add(ring);
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2, x=Math.cos(a)*0.42, z=Math.sin(a)*0.42;
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.045,14,10), gm);
      bulb.position.set(x,H-0.44,z); parent.add(bulb);
      parent.add(cyl(0.012,0.012,0.08,brass,x,H-0.5,z));
    }
    const orb=new THREE.Mesh(new THREE.SphereGeometry(0.09,18,12), gm);
    orb.position.set(0,H-0.62,0); parent.add(orb);
    ceilLightMat=gm;
  } else if(style==='spots'){
    const can=M(0x2e2a26,0.5,0.3);
    const xs=[-w/4,0,w/4], zs=[-d/4,d/4];
    xs.forEach(x=>zs.forEach(z=>{
      parent.add(cyl(0.055,0.065,0.07,can,x,H-0.035,z));
      const lens=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.045,0.02,16), gm);
      lens.position.set(x,H-0.07,z); parent.add(lens);
    }));
    ceilLightMat=gm;
  }
  const pt=new THREE.PointLight(0xffe2b0,2,0,1.2);
  pt.position.set(0,H-0.55,0); pt.name='ceilLight'; parent.add(pt);
  roomGroup.userData.ceilPt=pt;
}
function buildFan(parent){
  const H=roomCfg.h;
  const metal=M(0x3a3633,0.45,0.5), bladeMat=M(0x8a5a36,0.6);
  const root=new THREE.Group(); root.position.set(0,H,0);
  root.add(cyl(0.05,0.07,0.18,metal,0,-0.09,0));
  const spinner=new THREE.Group(); spinner.position.y=-0.22; root.add(spinner);
  spinner.add(cyl(0.09,0.11,0.1,metal,0,0,0));
  for(let i=0;i<5;i++){
    const holder=new THREE.Group(); holder.rotation.y=i/5*Math.PI*2;
    const arm=box(0.3,0.02,0.05,metal,0.24,0,0); holder.add(arm);
    const bl=box(0.55,0.015,0.16,bladeMat,0.62,0,0); bl.rotation.x=0.12; holder.add(bl);
    spinner.add(holder);
  }
  if(roomCfg.fanLight){
    const gm=glowMat(); ceilLightMat=ceilLightMat||gm;
    const dome=new THREE.Mesh(new THREE.SphereGeometry(0.11,18,10,0,Math.PI*2,0,Math.PI/2), gm);
    dome.rotation.x=Math.PI; dome.position.set(0,-0.06,0); spinner.add(dome);
  }
  fanBlades=spinner;
  parent.add(root);
}

function buildRoom(){
  room={ w:roomCfg.w, d:roomCfg.d };
  if(roomGroup) scene.remove(roomGroup);
  roomGroup=new THREE.Group(); scene.add(roomGroup);
  const {w,d}=roomCfg, H=roomCfg.h;
  const tex=floorTexture(currentFloor); tex.repeat.set(w/2, d/2);
  floorMat=new THREE.MeshStandardMaterial({map:tex, roughness: currentFloor==='marble'?0.25:0.7});
  const floor=new THREE.Mesh(new THREE.BoxGeometry(w,0.1,d), floorMat);
  floor.position.y=-0.05; floor.receiveShadow=true; floor.name='floor'; roomGroup.add(floor);
  const apron=new THREE.Mesh(new THREE.CircleGeometry(Math.max(w,d)+80,48), M(0x24262a,1));
  apron.name='stage';
  apron.rotation.x=-Math.PI/2; apron.position.y=-0.11; apron.receiveShadow=true; roomGroup.add(apron);

  const wallGroup=new THREE.Group();
  const T=0.12;
  function fullWall(side){
    let mesh;
    if(side==='back'){ mesh=new THREE.Mesh(new THREE.BoxGeometry(w,H,T), wallMatFor('back',w)); mesh.position.set(0,H/2,-d/2-T/2); }
    else if(side==='front'){ mesh=new THREE.Mesh(new THREE.BoxGeometry(w,H,T), wallMatFor('front',w)); mesh.position.set(0,H/2,d/2+T/2); }
    else if(side==='left'){ mesh=new THREE.Mesh(new THREE.BoxGeometry(T,H,d), wallMatFor('left',d)); mesh.position.set(-w/2-T/2,H/2,0); }
    else { mesh=new THREE.Mesh(new THREE.BoxGeometry(T,H,d), wallMatFor('right',d)); mesh.position.set(w/2+T/2,H/2,0); }
    mesh.receiveShadow=true; mesh.castShadow=true; mesh.userData.wallSide=side; mesh.userData.isWall=true; wallGroup.add(mesh);
  }
  function parapet(side){
    let mesh; const ph=0.55;
    const mat=wallMatFor(side, side==='back'||side==='front'? w:d);
    if(side==='back'){ mesh=new THREE.Mesh(new THREE.BoxGeometry(w,ph,0.1),mat); mesh.position.set(0,ph/2,-d/2-0.05); }
    else if(side==='front'){ mesh=new THREE.Mesh(new THREE.BoxGeometry(w,ph,0.1),mat); mesh.position.set(0,ph/2,d/2+0.05); }
    else if(side==='left'){ mesh=new THREE.Mesh(new THREE.BoxGeometry(0.1,ph,d),mat); mesh.position.set(-w/2-0.05,ph/2,0); }
    else { mesh=new THREE.Mesh(new THREE.BoxGeometry(0.1,ph,d),mat); mesh.position.set(w/2+0.05,ph/2,0); }
    mesh.castShadow=true; mesh.receiveShadow=true; mesh.userData.wallSide=side; mesh.userData.isWall=true; wallGroup.add(mesh);
    const cap=M(0xf5efe4,0.6);
    let cm;
    if(side==='back'||side==='front') cm=box(w+0.06,0.045,0.16,cap,0,ph+0.02, mesh.position.z);
    else cm=box(0.16,0.045,d+0.06,cap, mesh.position.x, ph+0.02, 0);
    wallGroup.add(cm);
  }
  syncFullFromWalls();
  ['back','left','front','right'].forEach(s=>{
    const mode=wallMode(s);
    if(mode==='full') fullWall(s);
    else if(mode==='low') parapet(s);
    // 'hide' -> no wall at all (opening)
  });

  if(roomCfg.skirting){
    const skirt=M(0xf5efe4,0.7);
    if(wallMode('back')==='full') wallGroup.add(box(w,0.1,0.03,skirt,0,0.05,-d/2+0.015));
    if(wallMode('left')==='full') wallGroup.add(box(0.03,0.1,d,skirt,-w/2+0.015,0.05,0));
    if(wallMode('front')==='full') wallGroup.add(box(w,0.1,0.03,skirt,0,0.05,d/2-0.015));
    if(wallMode('right')==='full') wallGroup.add(box(0.03,0.1,d,skirt,w/2-0.015,0.05,0));
  }
  // ceiling (design + light + fan)
  buildCeiling(wallGroup);
  buildWindow(wallGroup);
  buildDoor(wallGroup);
  buildFrames(wallGroup);
  roomGroup.add(wallGroup);
  buildDims(); buildGridOverlay();
  applyLighting();
  drawPlan();
}
function buildGridOverlay(){
  if(window._gridGroup) scene.remove(window._gridGroup);
  const g=new THREE.Group();
  const {w,d}=roomCfg;
  const pts=[];
  for(let x=-w/2;x<=w/2+0.001;x+=0.5) pts.push(new THREE.Vector3(x,0.012,-d/2), new THREE.Vector3(x,0.012,d/2));
  for(let z=-d/2;z<=d/2+0.001;z+=0.5) pts.push(new THREE.Vector3(-w/2,0.012,z), new THREE.Vector3(w/2,0.012,z));
  const lines=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({color:0xffffff, transparent:true, opacity:0.35}));
  g.add(lines); g.visible=roomCfg.showGrid; g.name='gridOverlay';
  scene.add(g); window._gridGroup=g;
}

/* ---------- state & items ---------- */
const state = { wallColor:0xe9e0d0, light:'day', cam:'orbit', snap:true };
let items=[]; // {id,type,group}
let selected=null, uid=1;

function toast(msg){
  const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show');
  clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove('show'),2200);
}
function clampToRoom(obj, def){
  const {w,d}=room;
  const rad=Math.max(def.w,def.d)/2*0.85;
  obj.position.x=THREE.MathUtils.clamp(obj.position.x,-w/2+Math.min(rad,w/2-0.2), w/2-Math.min(rad,w/2-0.2));
  obj.position.z=THREE.MathUtils.clamp(obj.position.z,-d/2+Math.min(rad,d/2-0.2), d/2-Math.min(rad,d/2-0.2));
}
function addItem(type, x=0, z=0, rot=0, color=null, selectIt=true){
  const def=byType(type); if(!def) return null;
  const group=def.build();
  if(color!==null && group.userData.recolor) group.userData.recolor.color.set(color);
  group.position.set(x,0,z); group.rotation.y=rot;
  group.traverse(o=>{ o.userData.itemRoot=group; });
  group.userData.item={ id:uid++, type };
  scene.add(group);
  const item={ id:group.userData.item.id, type, group, def, lightOn: (type==='floorLamp'||type==='arcLamp')? true:false };
  group.userData.itemRef=item;
  items.push(item);
  if(type==='floorLamp'||type==='arcLamp') updateLamp(item);
  if(type==='fireplace') group.userData.light.intensity = state.light==='night'?1.4:0.7;
  clampToRoom(group,def);
  refreshCount(); saveSoon();
  if(selectIt) select(item);
  return item;
}
function removeItem(item){
  scene.remove(item.group);
  items=items.filter(i=>i!==item);
  if(selected===item) select(null);
  refreshCount(); saveSoon();
}
function refreshCount(){
  document.getElementById('itemCount').textContent = items.length+' pieces';
  const total=items.reduce((s,i)=>s+i.def.price,0);
  document.getElementById('totalPrice').textContent='$'+Math.round(total).toLocaleString();
  if(typeof drawPlan==='function' && document.getElementById('planCanvas')){ /* redraw debounced below */ }
}
const outline=new THREE.BoxHelper(new THREE.Object3D(),0xb4532a);
outline.visible=false; scene.add(outline);
function highlight(){
  if(selected){ outline.setFromObject(selected.group); outline.visible=true; }
  else outline.visible=false;
}

/* ---------- lighting modes ---------- */
function applyLighting(){
  const mode=state.light;
  const stage=document.querySelector('canvas') && roomGroup && roomGroup.getObjectByName('stage');
  if(mode==='day'){
    scene.background=BACKDROPS.day; scene.fog.color.set(0x0e1013); scene.fog.near=26; scene.fog.far=62;
    if(stage) stage.material.color.set(0x14161b);
    hemi.intensity=0.95; sun.intensity=2.3; sun.color.set(0xfff2dd); fill.intensity=0.5;
    sun.position.set(room.w*0.7,9,room.d*0.6); renderer.toneMappingExposure=1.05;
    if(windowGlowMat){ windowGlowMat.color.set(0xbfe0f2); windowGlowMat.emissive.set(0x9fd0ee); windowGlowMat.emissiveIntensity=0.7; }
  } else if(mode==='dusk'){
    scene.background=BACKDROPS.dusk; scene.fog.color.set(0x140d0a); scene.fog.near=24; scene.fog.far=58;
    if(stage) stage.material.color.set(0x1b1411);
    hemi.intensity=0.5; sun.intensity=1.5; sun.color.set(0xffb066); fill.intensity=0.25;
    sun.position.set(room.w*0.9,3.2,room.d*0.4); renderer.toneMappingExposure=1.0;
    if(windowGlowMat){ windowGlowMat.color.set(0xffc08a); windowGlowMat.emissive.set(0xff9a4d); windowGlowMat.emissiveIntensity=1.1; }
  } else {
    scene.background=BACKDROPS.night; scene.fog.color.set(0x070910); scene.fog.near=22; scene.fog.far=54;
    if(stage) stage.material.color.set(0x0c0e13);
    hemi.intensity=0.18; sun.intensity=0.25; sun.color.set(0xaac4ee); fill.intensity=0.08;
    sun.position.set(-room.w*0.5,9,-room.d*0.5); renderer.toneMappingExposure=0.9;
    if(windowGlowMat){ windowGlowMat.color.set(0x2a3a55); windowGlowMat.emissive.set(0x35507a); windowGlowMat.emissiveIntensity=0.5; }
  }
  items.forEach(i=>{ if(i.type==='floorLamp'||i.type==='arcLamp') updateLamp(i); if(i.type==='fireplace') i.group.userData.light.intensity = mode==='night'?1.5:0.65; });
  if(roomGroup && roomGroup.userData.ceilPt){
    roomGroup.userData.ceilPt.intensity = mode==='night'? 26 : mode==='dusk'? 10 : 2;
    ceilGlowMats.forEach(m=>{ m.emissiveIntensity = mode==='night'?1.9:0.45; });
    if(ceilLightMat) ceilLightMat.emissiveIntensity = mode==='night'?1.9:0.45;
  }
  document.querySelectorAll('#lightChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.light===mode));
}
function updateLamp(item){
  const g=item.group;
  const on=item.lightOn!==false;
  const base = state.light==='night'? 14 : state.light==='dusk'? 7 : 2.5;
  g.userData.light.intensity = on? base : 0;
  g.userData.shadeMat.emissiveIntensity = on? (state.light==='night'?1.6:0.7) : 0.02;
}

/* ---------- camera controls: orbit / plan / walk ---------- */
const orbit={ theta:0.75, phi:1.05, dist:11, target:new THREE.Vector3(0,0.6,0) };
function resetCam(){ orbit.theta=0.75; orbit.phi=1.05; orbit.dist=Math.max(room.w,room.d)*(innerWidth<innerHeight?1.7:1.45); orbit.target.set(0,0.6,0); }
resetCam();
const walk={ yaw:Math.PI*0.75, pitch:0, pos:new THREE.Vector3(2.5,1.6,2.6), keys:{} };
function applyCam(){
  if(state.cam==='walk'){
    camera.position.copy(walk.pos);
    camera.rotation.order='YXZ';
    camera.rotation.set(walk.pitch, walk.yaw, 0); // yaw is unbounded => true 360°
  } else if(state.cam==='top'){
    camera.position.set(orbit.target.x, Math.max(room.w,room.d)*1.7, orbit.target.z+0.001);
    camera.up.set(0,0,-1); camera.lookAt(orbit.target.x,0,orbit.target.z); camera.up.set(0,1,0);
  } else {
    const sp=Math.sin(orbit.phi), cp=Math.cos(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.dist*sp*Math.sin(orbit.theta),
      orbit.target.y + orbit.dist*cp,
      orbit.target.z + orbit.dist*sp*Math.cos(orbit.theta));
    camera.lookAt(orbit.target);
  }
}
function setCam(mode){
  state.cam=mode;
  document.querySelectorAll('#camSeg button').forEach(b=>b.classList.toggle('on',b.dataset.cam===mode));
  document.getElementById('walkHelp').classList.toggle('hidden', mode!=='walk');
  if(mode==='walk'){
    walk.pos.set(room.w/2-1.1, 1.6, room.d/2-1.1);
    walk.yaw=Math.PI*0.78; walk.pitch=-0.05;
    document.getElementById('walkPad')?.classList.remove('hidden');
    if(innerWidth<820) toast('Walk: left stick to move · drag screen to look 360°');
    else toast('Walk-through: WASD/arrows to move · drag or ←→↑↓ to look around 360°');
  } else {
    document.getElementById('walkPad')?.classList.add('hidden');
    // leaving walk: hand the orbit target to a sensible spot ahead
  }
}


/* ---------- auto-hide near walls (dolly view) ---------- */
function setWallVisibility(vis){
  if(!roomGroup) return;
  roomGroup.traverse(o=>{ if(o.userData.isWall){ o.visible=vis; } });
}
function updateAutoHideWalls(){
  if(state.cam==='walk' || !roomCfg.autoHideWalls){ setWallVisibility(true); return; }
  if(!roomGroup) return;
  // hide a full wall if camera is beyond it (between camera and room centre)
  const cp=camera.position, {w,d}=roomCfg;
  const visible={
    back:  !(cp.z < -d/2),   // camera behind back wall
    front: !(cp.z >  d/2),
    left:  !(cp.x < -w/2),
    right: !(cp.x >  w/2),
  };
  roomGroup.traverse(o=>{
    if(o.userData.isWall && o.userData.wallSide){
      o.visible = visible[o.userData.wallSide];
    }
  });
}
/* ---------- window dragging in 3D ---------- */
let winDrag=null;
function pickWindow(ev){
  if(!windowGroup) return null;
  ndc.set((ev.clientX/innerWidth)*2-1, -(ev.clientY/innerHeight)*2+1);
  ray.setFromCamera(ndc,camera);
  const hits=ray.intersectObject(windowGroup,true);
  if(!hits.length) return null;
  return hits[0];
}
function windowWallPoint(ev){
  // project pointer onto the window's wall plane
  const win=roomCfg.win; const {w,d,h}=roomCfg;
  let plane;
  if(win.wall==='back') plane=new THREE.Plane(new THREE.Vector3(0,0,1), d/2);
  else if(win.wall==='front') plane=new THREE.Plane(new THREE.Vector3(0,0,1), -d/2);
  else if(win.wall==='left') plane=new THREE.Plane(new THREE.Vector3(1,0,0), w/2);
  else if(win.wall==='right') plane=new THREE.Plane(new THREE.Vector3(1,0,0), -w/2);
  else return null;
  ndc.set((ev.clientX/innerWidth)*2-1, -(ev.clientY/innerHeight)*2+1);
  ray.setFromCamera(ndc,camera);
  const p=new THREE.Vector3();
  return ray.ray.intersectPlane(plane,p)? p:null;
}

/* ---------- pointer: orbit, drag pieces, walk look ---------- */
const ray=new THREE.Raycaster(), ndc=new THREE.Vector2(), floorPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
let drag=null; // {item, offset}
let orbiting=false, lastX=0, lastY=0, downX=0, downY=0, moved=false;
const pointers=new Map(); let pinchDist=0;

function pick(ev){
  ndc.set((ev.clientX/innerWidth)*2-1, -(ev.clientY/innerHeight)*2+1);
  ray.setFromCamera(ndc,camera);
  const roots=items.map(i=>i.group);
  const hits=ray.intersectObjects(roots,true);
  if(hits.length){
    let o=hits[0].object;
    while(o && !o.userData.itemRef) o=o.parent;
    if(o) return o.userData.itemRef;
  }
  return null;
}
function floorPoint(ev){
  ndc.set((ev.clientX/innerWidth)*2-1, -(ev.clientY/innerHeight)*2+1);
  ray.setFromCamera(ndc,camera);
  const p=new THREE.Vector3();
  return ray.ray.intersectPlane(floorPlane,p)? p : null;
}
canvas.addEventListener('pointerdown', ev=>{
  try{ canvas.setPointerCapture(ev.pointerId); }catch(_){ }
  pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(pointers.size===2){
    const pts=[...pointers.values()];
    pinchDist=Math.hypot(pts[0].x-pts[1].x, pts[0].y-pts[1].y);
    drag=null; return;
  }
  lastX=downX=ev.clientX; lastY=downY=ev.clientY; moved=false;
  if(state.cam!=='walk'){
    const frHit=pickFrame(ev);
    if(frHit){
      const fid=frHit.object.userData.frameId;
      const f=(roomCfg.frames||[]).find(x=>x.id===fid);
      if(f){
        winDrag={ frame:f, startX:ev.clientX, startY:ev.clientY, startPos:f.pos, startTop:f.y };
        canvas.classList.add('dragging');
        toast('Drag to slide the frame · drag up/down to change height');
        return;
      }
    }
    const winHit=pickWindow(ev);
    if(winHit){
      const isHandle=!!winHit.object.userData.isWindowHandle;
      winDrag={ handle:isHandle, startX:ev.clientX, startY:ev.clientY,
        startPos:roomCfg.win.pos, startTop:roomCfg.win.top, startW:roomCfg.win.w, startH:roomCfg.win.h };
      canvas.classList.add('dragging');
      toast(isHandle? 'Drag to resize the window' : 'Drag to slide the window along the wall');
      return;
    }
    const item=pick(ev);
    if(item){
      select(item);
      const p=floorPoint(ev);
      if(p) drag={ item, dx:item.group.position.x-p.x, dz:item.group.position.z-p.z };
      canvas.classList.add('dragging');
      return;
    }
  }
  orbiting=true;
});
canvas.addEventListener('pointermove', ev=>{
  if(pointers.has(ev.pointerId)) pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(pointers.size===2){
    const pts=[...pointers.values()];
    const d=Math.hypot(pts[0].x-pts[1].x, pts[0].y-pts[1].y);
    if(pinchDist>0 && state.cam==='orbit') orbit.dist=THREE.MathUtils.clamp(orbit.dist*pinchDist/d,4,30);
    pinchDist=d; return;
  }
  const dx=ev.clientX-lastX, dy=ev.clientY-lastY;
  if(Math.abs(ev.clientX-downX)+Math.abs(ev.clientY-downY)>5) moved=true;
  if(winDrag && winDrag.frame){
    const f=winDrag.frame; const {w,d,h}=roomCfg;
    const p=wallPlanePoint(ev, f.wall);
    if(p){
      if(f.wall==='back'||f.wall==='front') f.pos=THREE.MathUtils.clamp((p.x+w/2)/w,0.04,0.96);
      else f.pos=THREE.MathUtils.clamp((p.z+d/2)/d,0.04,0.96);
      f.y=THREE.MathUtils.clamp(p.y,0.5,h-0.3);
    }
    buildRoom();
    return;
  }
  if(winDrag){
    const win=roomCfg.win; const {w,d,h}=roomCfg;
    const wallLen=(win.wall==='back'||win.wall==='front')? w:d;
    if(winDrag.handle){
      const dw=(dx)*wallLen/innerWidth*2.2, dh=(-dy)*h/innerHeight*2.2;
      win.w=THREE.MathUtils.clamp(winDrag.startW+dw,0.6,Math.min(10,wallLen-0.3));
      win.h=THREE.MathUtils.clamp(winDrag.startH+dh,0.4,Math.min(3.2,h-0.15));
      syncWindowInputs();
    } else {
      const p=windowWallPoint(ev);
      if(p){
        let along;
        if(win.wall==='back'||win.wall==='front') along=(p.x+w/2)/w;
        else along=(p.z+d/2)/d;
        win.pos=THREE.MathUtils.clamp(along,0.03,0.97);
        win.top=THREE.MathUtils.clamp(p.y+win.h/2, win.h+0.05, h-0.05);
        syncWindowInputs();
      }
    }
    buildRoom();
    return;
  }
  if(drag){
    const p=floorPoint(ev);
    if(p){
      let nx=p.x+drag.dx, nz=p.z+drag.dz;
      if(state.snap){ nx=Math.round(nx*4)/4; nz=Math.round(nz*4)/4; }
      drag.item.group.position.x=nx; drag.item.group.position.z=nz;
      clampToRoom(drag.item.group, drag.item.def);
      highlight();
    }
  } else if(orbiting || state.cam==='walk'){
    if(state.cam==='walk'){
      walk.yaw-=dx*0.005; walk.pitch=THREE.MathUtils.clamp(walk.pitch-dy*0.005,-1.35,1.35); walk.yaw=((walk.yaw%(Math.PI*2))+Math.PI*3)%(Math.PI*2)-Math.PI;
    } else if(state.cam==='orbit'){
      orbit.theta-=dx*0.006; orbit.phi=THREE.MathUtils.clamp(orbit.phi-dy*0.006,0.15,1.45);
    } else if(state.cam==='top'){
      orbit.target.x=THREE.MathUtils.clamp(orbit.target.x-dx*0.02,-room.w/2,room.w/2);
      orbit.target.z=THREE.MathUtils.clamp(orbit.target.z+dy*0.02,-room.d/2,room.d/2);
    }
  }
  lastX=ev.clientX; lastY=ev.clientY;
  if(!drag && !orbiting && state.cam!=='walk'){
    canvas.classList.toggle('over-piece', !!pick(ev));
  }
});
function endPointer(ev){
  pointers.delete(ev.pointerId);
  if(winDrag){ winDrag=null; saveSoon(); drawPlan(); }
  if(drag){ drag=null; saveSoon(); drawPlan(); }
  if(orbiting && !moved && state.cam!=='walk') select(null);
  orbiting=false; canvas.classList.remove('dragging');
}
canvas.addEventListener('dblclick', ()=>{ if(selected){ const p=document.getElementById('inspector'); p.classList.toggle('collapsed'); } });
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', ev=>{
  ev.preventDefault();
  if(state.cam==='orbit') orbit.dist=THREE.MathUtils.clamp(orbit.dist+ev.deltaY*0.01,4,32);
},{passive:false});
addEventListener('keydown', ev=>{
  if(ev.target.tagName==='INPUT'||ev.target.tagName==='SELECT') return;
  walk.keys[ev.key.toLowerCase()]=true;
  if(state.cam==='walk'){ walk.keys['arrow'+ev.key.toLowerCase()]=true; }
  if(selected){
    if(ev.key==='r'||ev.key==='R') rotateItem(selected, Math.PI/12);
    if((ev.ctrlKey||ev.metaKey) && ev.key.toLowerCase()==='d'){ ev.preventDefault(); document.getElementById('dupBtn')?.click(); }
    if(ev.key.startsWith('Arrow')){
      ev.preventDefault();
      const st=ev.shiftKey?0.05:0.25;
      if(ev.key==='ArrowUp') selected.group.position.z-=st;
      if(ev.key==='ArrowDown') selected.group.position.z+=st;
      if(ev.key==='ArrowLeft') selected.group.position.x-=st;
      if(ev.key==='ArrowRight') selected.group.position.x+=st;
      clampToRoom(selected.group,selected.def); highlight(); drawPlan(); saveSoon();
    }
    if(ev.key==='Delete'||ev.key==='Backspace'){ removeItem(selected); toast('Piece removed'); }
    if(ev.key==='Escape') select(null);
  }
  if(ev.key==='q'||ev.key==='Q'){ if(state.cam==='orbit') orbit.theta+=0.12; }
  if(ev.key==='e'||ev.key==='E'){ if(state.cam==='orbit') orbit.theta-=0.12; }
});
addEventListener('keyup', ev=>{ walk.keys[ev.key.toLowerCase()]=false; walk.keys['arrow'+ev.key.toLowerCase()]=false; });

const joyVec={x:0,y:0};
let lookKeysHeld={};
function updateWalk(dt){
  if(state.cam!=='walk') return;
  // keyboard / held look (← → ↑ ↓) for full 360
  const lk=0.0016* (dt*1000);
  if(walk.keys['arrowleft']||lookKeysHeld.left) walk.yaw+=lk*2.2;
  if(walk.keys['arrowright']||lookKeysHeld.right) walk.yaw-=lk*2.2;
  // note: arrow keys are also movement below only when used as move keys in legacy mode;
  // to keep both, arrows cycle look while WASD moves — see move keys.
  if(walk.keys['arrowup']||lookKeysHeld.up) walk.pitch=THREE.MathUtils.clamp(walk.pitch+lk*1.6,-1.35,1.35);
  if(walk.keys['arrowdown']||lookKeysHeld.down) walk.pitch=THREE.MathUtils.clamp(walk.pitch-lk*1.6,-1.35,1.35);
  const sp=(walk.keys['shift']?7:3.2)*dt;
  const fwd=new THREE.Vector3(-Math.sin(walk.yaw),0,-Math.cos(walk.yaw));
  const right=new THREE.Vector3(Math.cos(walk.yaw),0,-Math.sin(walk.yaw));
  const mv=new THREE.Vector3();
  if(walk.keys['w']) mv.add(fwd);
  if(walk.keys['s']) mv.sub(fwd);
  if(walk.keys['d']) mv.add(right);
  if(walk.keys['a']) mv.sub(right);
  if(joyVec.y) mv.addScaledVector(fwd, -joyVec.y);
  if(joyVec.x) mv.addScaledVector(right, joyVec.x);
  if(mv.lengthSq()>0){
    mv.normalize().multiplyScalar(sp);
    walk.pos.add(mv);
    walk.pos.x=THREE.MathUtils.clamp(walk.pos.x,-room.w/2+0.3,room.w/2-0.3);
    walk.pos.z=THREE.MathUtils.clamp(walk.pos.z,-room.d/2+0.3,room.d/2-0.3);
  }
}


/* ---------- walk: touch joystick ---------- */
function bindWalkPad(){
  const base=document.getElementById('joyBase'), knob=document.getElementById('joyKnob');
  if(!base||!knob) return;
  let joyId=null, cx=0, cy=0;
  const R=42;
  const setKnob=(dx,dy)=>{ knob.style.transform=`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; };
  base.addEventListener('pointerdown', e=>{
    joyId=e.pointerId; try{ base.setPointerCapture(e.pointerId); }catch(_){}
    const r=base.getBoundingClientRect(); cx=r.left+r.width/2; cy=r.top+r.height/2;
    moveJoy(e);
  });
  const moveJoy=e=>{
    if(e.pointerId!==joyId) return;
    let dx=e.clientX-cx, dy=e.clientY-cy;
    const len=Math.hypot(dx,dy);
    if(len>R){ dx=dx/len*R; dy=dy/len*R; }
    setKnob(dx,dy);
    joyVec.x=dx/R; joyVec.y=dy/R;
  };
  base.addEventListener('pointermove', moveJoy);
  const endJoy=e=>{
    if(e.pointerId!==joyId) return;
    joyId=null; joyVec.x=joyVec.y=0; setKnob(0,0);
  };
  base.addEventListener('pointerup', endJoy);
  base.addEventListener('pointercancel', endJoy);
  document.getElementById('walkExitBtn').onclick=()=>setCam('orbit');
}

/* ---------- selection / inspector ---------- */
const FABRIC_COLORS=[0xb7c3b8,0xd9a566,0x7d8fa3,0xc98a8a,0x8a9a7b,0xe8ddc8,0x5b6b7a,0xb4532a,0x3f4a3a,0xe0a458,0x9a744a,0x2f3e46];
function rotateItem(item, amt){
  item.group.rotation.y+=amt;
  clampToRoom(item.group,item.def); highlight(); syncInspector(); saveSoon();
}
function select(item){
  selected=item; highlight();
  const panel=document.getElementById('inspector');
  const bar=document.getElementById('selBar');
  if(!item){ panel.classList.add('hidden'); if(bar) bar.classList.add('hidden'); return; }
  panel.classList.remove('hidden');
  document.getElementById('inspName').textContent=item.def.icon+' '+item.def.name;
  // On small screens the full editor would cover the room: start collapsed,
  // and offer the quick bar so the piece can be moved/rotated immediately.
  if(innerWidth<820) panel.classList.add('collapsed'); else panel.classList.remove('collapsed');
  if(bar){
    bar.classList.remove('hidden');
    document.getElementById('selName').textContent=item.def.icon+' '+item.def.name;
  }
  syncInspector();
}
function bindSelBar(){
  const bar=document.getElementById('selBar'); if(!bar) return;
  const dup=()=>{
    const item=selected; if(!item) return;
    const n=addItem(item.type, item.group.position.x+0.6, item.group.position.z+0.6, item.group.rotation.y,
      item.group.userData.recolor? item.group.userData.recolor.color.getHex():null);
    if(n){ n.isCustom=item.isCustom; n.customThumb=item.customThumb||null; if(item.type==='floorLamp'||item.type==='arcLamp'){ n.lightOn=item.lightOn; updateLamp(n);} }
    select(n); toast(item.def.name+' duplicated');
  };
  document.getElementById('selRotL').onclick=()=>{ if(selected) rotateItem(selected,-Math.PI/4); };
  document.getElementById('selRotR').onclick=()=>{ if(selected) rotateItem(selected, Math.PI/4); };
  document.getElementById('selDup').onclick=dup;
  document.getElementById('selDel').onclick=()=>{ if(selected){ const n=selected.def.name; const it=selected; select(null); removeItem(it); toast(n+' removed'); } };
  document.getElementById('selMore').onclick=()=>{
    const p=document.getElementById('inspector');
    p.classList.toggle('collapsed');
    if(!p.classList.contains('collapsed')) p.scrollTop=0;
  };
}
function syncInspector(){
  if(!selected) return;
  const item=selected, def=item.def;
  const curColor=item.group.userData.recolor? '#'+item.group.userData.recolor.color.getHexString() : null;
  const isLamp=item.type==='floorLamp'||item.type==='arcLamp';
  document.getElementById('inspBody').innerHTML=`
    <div class="insp-price">${item.isCustom?'✨ Custom item':'$'+def.price.toLocaleString()} <small>· ${def.w} × ${def.d} m</small></div>
    ${curColor?`<label class="lbl">Fabric / finish colour</label>
    <div class="swatches" id="inspSwatches">${FABRIC_COLORS.map(c=>`<button class="sw ${('#'+c.toString(16).padStart(6,'0'))===curColor?'on':''}" data-c="${c}" style="background:#${c.toString(16).padStart(6,'0')}" aria-label="colour"></button>`).join('')}</div>`:''}
    <label class="lbl">Rotation <span id="rotVal">${Math.round(((THREE.MathUtils.radToDeg(item.group.rotation.y)%360)+360)%360)}°</span></label>
    <input type="range" id="rotRange" min="0" max="360" step="5" value="${Math.round(((THREE.MathUtils.radToDeg(item.group.rotation.y)%360)+360)%360)}">
    <div class="row">
      <button id="rotL">↺ 45°</button><button id="rotR">↻ 45°</button>
    </div>
    <label class="lbl">Size (scale) <span class="val" id="scaleVal">${Math.round(item.group.scale.x*100)}%</span></label>
    <input type="range" id="scaleRange" min="50" max="200" step="5" value="${Math.round(item.group.scale.x*100)}">
    <div class="numrow" style="margin-top:8px">
      <label class="lbl" style="margin:0">X</label><input type="number" id="posX" step="0.1" value="${item.group.position.x.toFixed(2)}">
      <label class="lbl" style="margin:0">Z</label><input type="number" id="posZ" step="0.1" value="${item.group.position.z.toFixed(2)}">
      <button id="posGo" class="mini-btn">Move</button>
    </div>
    <div class="row"><button id="snapWall">🧲 Snap to nearest wall</button></div>
    ${isLamp?`<div class="row"><button id="lampToggle">${item.lightOn?'💡 Turn lamp off':'💡 Turn lamp on'}</button></div>`:''}
    <div class="row">
      <button id="dupBtn">⧉ Duplicate</button>
      <button id="delBtn" class="danger">🗑 Delete</button>
    </div>
    <p class="size-txt">Position: x ${item.group.position.x.toFixed(2)} m · z ${item.group.position.z.toFixed(2)} m</p>
    <p class="kbd-hint">Drag on the floor to move · <kbd>R</kbd> rotate · <kbd>Del</kbd> delete · <kbd>Esc</kbd> deselect</p>`;
  document.querySelectorAll('#inspSwatches .sw').forEach(b=>b.addEventListener('click',()=>{
    item.group.userData.recolor.color.set(parseInt(b.dataset.c));
    document.querySelectorAll('#inspSwatches .sw').forEach(x=>x.classList.toggle('on',x===b));
    saveSoon();
  }));
  const range=document.getElementById('rotRange');
  range.addEventListener('input',()=>{
    item.group.rotation.y=THREE.MathUtils.degToRad(+range.value);
    document.getElementById('rotVal').textContent=range.value+'°'; highlight(); saveSoon();
  });
  document.getElementById('rotL').onclick=()=>rotateItem(item,-Math.PI/4);
  document.getElementById('rotR').onclick=()=>rotateItem(item,Math.PI/4);
  document.getElementById('delBtn').onclick=()=>{ removeItem(item); toast(def.name+' removed'); };
  document.getElementById('dupBtn').onclick=()=>{
    const n=addItem(item.type, item.group.position.x+0.6, item.group.position.z+0.6, item.group.rotation.y,
      item.group.userData.recolor? item.group.userData.recolor.color.getHex():null);
    if((item.type==='floorLamp'||item.type==='arcLamp')&&n){ n.lightOn=item.lightOn; updateLamp(n); }
    toast(def.name+' duplicated');
  };
  const sr=document.getElementById('scaleRange');
  if(sr) sr.addEventListener('input',()=>{
    item.group.scale.setScalar(+sr.value/100);
    document.getElementById('scaleVal').textContent=sr.value+'%';
    clampToRoom(item.group,item.def); highlight(); refreshCount(); saveSoon();
  });
  const goPos=()=>{
    const px=parseFloat(document.getElementById('posX').value), pz=parseFloat(document.getElementById('posZ').value);
    if(!isNaN(px)) item.group.position.x=px;
    if(!isNaN(pz)) item.group.position.z=pz;
    clampToRoom(item.group,item.def); highlight(); drawPlan(); saveSoon(); syncInspector();
  };
  document.getElementById('posGo').onclick=goPos;
  document.getElementById('snapWall').onclick=()=>{
    const {w,d}=roomCfg; const p=item.group.position;
    const dists={back:Math.abs(p.z-(-d/2)), front:Math.abs(p.z-d/2), left:Math.abs(p.x-(-w/2)), right:Math.abs(p.x-w/2)};
    const side=Object.entries(dists).sort((a,b)=>a[1]-b[1])[0][0];
    const pad=Math.max(item.def.w,item.def.d)*item.group.scale.x/2+0.06;
    if(side==='back'){ p.z=-d/2+pad; item.group.rotation.y=Math.PI; }
    if(side==='front'){ p.z=d/2-pad; item.group.rotation.y=0; }
    if(side==='left'){ p.x=-w/2+pad; item.group.rotation.y=Math.PI/2; }
    if(side==='right'){ p.x=w/2-pad; item.group.rotation.y=-Math.PI/2; }
    clampToRoom(item.group,item.def); highlight(); saveSoon(); syncInspector(); toast('Snapped to '+side+' wall');
  };
  const lt=document.getElementById('lampToggle');
  if(lt) lt.onclick=()=>{ item.lightOn=!item.lightOn; updateLamp(item); syncInspector(); saveSoon(); };
}
document.getElementById('inspClose').onclick=()=>select(null);

/* ---------- catalog UI ---------- */
const grid=document.getElementById('catalogGrid');
CATALOG.forEach(c=>{
  const b=document.createElement('button');
  b.className='cat-item';
  b.innerHTML=`<span class="ic">${c.icon}</span><b>${c.name}</b><small>$${c.price.toLocaleString()} · ${c.w}×${c.d}m</small>`;
  b.onclick=()=>{
    const spot=findSpot(c);
    addItem(c.type, spot.x, spot.z, c.type==='sofa'||c.type==='tvUnit'||c.type==='bed'||c.type==='bookshelf'||c.type==='wardrobe'||c.type==='fireplace'||c.type==='kitchen' ? Math.PI : 0);
    toast(c.name+' added — drag to move it');
    if(innerWidth<820){ setMobileTab('view'); }
  };
  grid.appendChild(b);
});
function findSpot(def){
  // try a few candidate spots, keep 0.7m away from existing pieces
  const cand=[[0,0],[1.5,1],[-1.5,1],[2,-1],[-2,-0.5],[0,1.8],[1,-1.8],[-1,-1.8]];
  for(const [x,z] of cand){
    if(items.every(i=>Math.hypot(i.group.position.x-x,i.group.position.z-z)>0.85)) return {x,z};
  }
  return {x:(Math.random()-0.5)*2, z:(Math.random()-0.5)*2};
}
/* wall swatches */
let paintTarget='all';
const wallBox=document.getElementById('wallSwatches');
[0xe9e0d0,0xf3efe6,0xd8cfc0,0xb9c4b2,0xa9b8c4,0xe3c8b8,0xc2603e,0x8a9a8a,0x5b7a99,0x4a5560,0x2e2a26,0xf0d9a8].forEach(c=>{
  const b=document.createElement('button');
  b.className='sw'; b.style.background='#'+c.toString(16).padStart(6,'0');
  b.setAttribute('aria-label','wall colour');
  b.onclick=()=>{
    if(paintTarget==='all'){ ['back','left','front','right'].forEach(s=>roomCfg.wallColors[s]=c); }
    else roomCfg.wallColors[paintTarget]=c;
    state.wallColor=c;
    document.querySelectorAll('#wallSwatches .sw').forEach(x=>x.classList.toggle('on',x===b));
    buildRoom(); saveSoon();
    toast(paintTarget==='all'?'All walls painted':'Wall painted: '+paintTarget);
  };
  wallBox.appendChild(b);
});
function syncWallSwatch(){
  const cur = paintTarget==='all'? roomCfg.wallColors.back : roomCfg.wallColors[paintTarget];
  document.querySelectorAll('#wallSwatches .sw').forEach(x=>{
    const hex=parseInt(x.style.background.slice(1),16)||0;
    x.classList.toggle('on', hex===(cur&0xffffff));
  });
}
document.querySelectorAll('#paintTarget .chip').forEach(ch=>ch.onclick=()=>{
  paintTarget=ch.dataset.pt;
  document.querySelectorAll('#paintTarget .chip').forEach(x=>x.classList.toggle('on',x===ch));
  syncWallSwatch();
});
document.querySelectorAll('#wallFinish .chip').forEach(ch=>ch.onclick=()=>{
  roomCfg.wallFinish=ch.dataset.wf;
  document.querySelectorAll('#wallFinish .chip').forEach(x=>x.classList.toggle('on',x===ch));
  buildRoom(); saveSoon();
});
document.querySelectorAll('#floorChips .chip').forEach(ch=>ch.onclick=()=>{
  currentFloor=ch.dataset.floor;
  document.querySelectorAll('#floorChips .chip').forEach(x=>x.classList.toggle('on',x===ch));
  buildRoom(); saveSoon(); toast('Floor changed to '+ch.textContent);
});
document.querySelectorAll('#lightChips .chip').forEach(ch=>ch.onclick=()=>{
  state.light=ch.dataset.light; applyLighting(); saveSoon();
});
document.querySelectorAll('#camSeg button').forEach(b=>b.onclick=()=>setCam(b.dataset.cam));
document.getElementById('btnResetCam').onclick=()=>{ resetCam(); toast('Camera reset'); };
document.getElementById('btnSnap').onclick=e=>{
  state.snap=!state.snap; e.currentTarget.classList.toggle('on',state.snap);
  toast(state.snap?'Snapping on (25 cm grid)':'Snapping off');
};
document.getElementById('btnClear').onclick=()=>{
  if(!items.length){ toast('Room is already empty'); return; }
  [...items].forEach(removeItem); select(null); toast('Room cleared');
};
document.getElementById('roomSize').onchange=e=>{
  const v=e.target.value;
  if(ROOMS[v]){ roomCfg.w=ROOMS[v].w; roomCfg.d=ROOMS[v].d; syncRoomInputs(); }
  buildRoom(); resetCam();
  items.forEach(i=>clampToRoom(i.group,i.def));
  highlight(); drawPlan(); saveSoon(); toast('Room: '+fmtM(roomCfg.w)+' × '+fmtM(roomCfg.d));
};
function syncRoomInputs(){
  const set=(r,n,v,lab)=>{ const R=document.getElementById(r),N=document.getElementById(n); if(R)R.value=v; if(N)N.value=v; if(lab){const L=document.getElementById(lab); if(L)L.textContent=fmtM(v);} };
  set('rW','nW',roomCfg.w,'vW'); set('rD','nD',roomCfg.d,'vD'); set('rH','nH',roomCfg.h,'vH');
  document.getElementById('roomDimsTxt').textContent=fmtM(roomCfg.w)+' × '+fmtM(roomCfg.d)+' × '+fmtM(roomCfg.h);
  document.getElementById('planDims').textContent=fmtM(roomCfg.w)+' × '+fmtM(roomCfg.d);
  room={w:roomCfg.w,d:roomCfg.d};
}
function roomChanged(announce){
  buildRoom(); syncRoomInputs();
  items.forEach(i=>clampToRoom(i.group,i.def));
  highlight(); drawPlan(); saveSoon();
  if(announce) toast('Room '+fmtM(roomCfg.w)+' × '+fmtM(roomCfg.d)+' × '+fmtM(roomCfg.h));
}
[['rW','nW','w','vW'],['rD','nD','d','vD'],['rH','nH','h','vH']].forEach(([r,n,key,lab])=>{
  const R=document.getElementById(r), N=document.getElementById(n);
  R.addEventListener('input',()=>{ roomCfg[key]=+R.value; N.value=R.value; document.getElementById(lab).textContent=fmtM(+R.value); buildRoom(); syncRoomInputs(); drawPlan(); });
  R.addEventListener('change',()=>{ items.forEach(i=>clampToRoom(i.group,i.def)); highlight(); saveSoon(); });
  N.addEventListener('change',()=>{ let v=+N.value; if(isNaN(v))return; v=THREE.MathUtils.clamp(v, key==='h'?2.2:3, key==='h'?4.5:20); roomCfg[key]=v; roomChanged(false); document.getElementById('roomSize').value='custom'; });
});
const WALL_LABEL={back:'Back wall',left:'Left wall',front:'Front wall',right:'Right wall'};
const WALL_MODE_TXT={full:'Full height',low:'Low parapet',hide:'Hidden'};
function renderWallToggles(){
  const box=document.getElementById('wallToggles'); if(!box) return;
  box.innerHTML='';
  ['back','left','front','right'].forEach(s=>{
    const mode=wallMode(s);
    const b=document.createElement('button');
    b.className='wall-btn mode-'+mode;
    b.innerHTML=`${WALL_LABEL[s]}<small>${WALL_MODE_TXT[mode]} · tap to cycle</small>`;
    b.onclick=()=>{
      const order=['full','low','hide'];
      roomCfg.walls[s]=order[(order.indexOf(mode)+1)%3];
      syncFullFromWalls(); renderWallToggles(); buildRoom(); saveSoon();
      toast(WALL_LABEL[s]+': '+WALL_MODE_TXT[roomCfg.walls[s]]);
    };
    box.appendChild(b);
  });
}
renderWallToggles();
document.getElementById('wallsAllShow').onclick=()=>{ ['back','left','front','right'].forEach(s=>roomCfg.walls[s]='full'); syncFullFromWalls(); renderWallToggles(); buildRoom(); saveSoon(); toast('All 4 walls shown'); };
document.getElementById('wallsOpenView').onclick=()=>{ roomCfg.walls.front='hide'; roomCfg.walls.right='hide'; roomCfg.full.front=false; roomCfg.full.right=false; syncFullFromWalls(); renderWallToggles(); buildRoom(); saveSoon(); toast('Dollhouse view: front + right hidden'); };
document.getElementById('wallsHideFront').onclick=()=>{ document.getElementById('wallsOpenView').click(); };
document.getElementById('tglAutoHide').onclick=e=>{
  roomCfg.autoHideWalls=!roomCfg.autoHideWalls;
  e.currentTarget.textContent='Auto-hide near walls: '+(roomCfg.autoHideWalls?'on':'off');
  e.currentTarget.classList.toggle('on',roomCfg.autoHideWalls);
  if(!roomCfg.autoHideWalls) setWallVisibility(true);
  saveSoon();
};
/* ceiling toggle replaced by design chips (syncCeilUI) */
document.getElementById('tglSkirt').onclick=e=>{
  roomCfg.skirting=!roomCfg.skirting;
  e.currentTarget.textContent='Skirting: '+(roomCfg.skirting?'on':'off');
  e.currentTarget.classList.toggle('on',roomCfg.skirting);
  buildRoom(); saveSoon();
};
document.querySelectorAll('#winChips .chip').forEach(ch=>ch.onclick=()=>{
  roomCfg.win.wall=ch.dataset.w; document.querySelectorAll('#winChips .chip').forEach(x=>x.classList.toggle('on',x===ch));
  buildRoom(); saveSoon();
});
function syncWindowInputs(){
  const win=roomCfg.win;
  const set=(id,lab,v,fmt)=>{ const e=document.getElementById(id),l=document.getElementById(lab); if(e)e.value=v; if(l)l.textContent=fmt(+v); };
  set('rWinW','vWinW',win.w,v=>fmtM(v));
  set('rWinH','vWinH',win.h,v=>fmtM(v));
  set('rWinP','vWinP',Math.round(win.pos*100),v=>Math.round(v)+'%');
  set('rWinY','vWinY',win.top??2.35,v=>fmtM(v));
  document.querySelectorAll('#winStyleChips .chip').forEach(ch=>ch.classList.toggle('on',ch.dataset.ws===(win.style||'picture')));
  const cb=document.getElementById('winCurtains'), bb=document.getElementById('winBlinds');
  if(cb){ cb.textContent='Curtains: '+(win.curtains?'on':'off'); cb.classList.toggle('on',!!win.curtains); }
  if(bb){ bb.textContent='Blinds: '+(win.blinds?'on':'off'); bb.classList.toggle('on',!!win.blinds); }
}
[['rWinW','w','vWinW',v=>fmtM(v)],['rWinH','h','vWinH',v=>fmtM(v)],['rWinP','pos','vWinP',v=>Math.round(v)+'%'],['rWinY','top','vWinY',v=>fmtM(v)]].forEach(([id,key,lab,fmt])=>{
  const el=document.getElementById(id); if(!el) return;
  el.addEventListener('input',()=>{
    const v=+el.value; document.getElementById(lab).textContent=fmt(v);
    if(key==='pos') roomCfg.win.pos=v/100; else roomCfg.win[key]=v;
    buildRoom();
  });
  el.addEventListener('change',()=>saveSoon());
});
document.querySelectorAll('#winStyleChips .chip').forEach(ch=>ch.onclick=()=>{
  roomCfg.win.style=ch.dataset.ws;
  if(ch.dataset.ws==='floor'){ roomCfg.win.h=Math.min(3.0,roomCfg.h-0.2); roomCfg.win.top=roomCfg.h-0.1; }
  if(ch.dataset.ws==='bay'){ roomCfg.win.w=Math.max(roomCfg.win.w,2.2); }
  syncWindowInputs(); buildRoom(); saveSoon();
  toast('Window style: '+ch.textContent.trim());
});
document.getElementById('winCurtains').onclick=e=>{ roomCfg.win.curtains=!roomCfg.win.curtains; syncWindowInputs(); buildRoom(); saveSoon(); };
document.getElementById('winBlinds').onclick=e=>{ roomCfg.win.blinds=!roomCfg.win.blinds; syncWindowInputs(); buildRoom(); saveSoon(); };
document.querySelectorAll('#doorChips .chip').forEach(ch=>ch.onclick=()=>{
  roomCfg.door.wall=ch.dataset.dr; document.querySelectorAll('#doorChips .chip').forEach(x=>x.classList.toggle('on',x===ch));
  buildRoom(); saveSoon(); drawPlan();
});
document.getElementById('doorOpenBtn').onclick=e=>{
  roomCfg.door.open=!roomCfg.door.open;
  e.currentTarget.textContent='Door: '+(roomCfg.door.open?'open':'closed');
  if(doorPivot) doorPivot.userData.targetY = roomCfg.door.open? -1.85:0;
  saveSoon();
};
document.getElementById('btnRoom').onclick=()=>{
  const c=document.getElementById('catalog');
  c.scrollTop=0;
  document.getElementById('roomCfg').scrollIntoView({behavior:'smooth',block:'start'});
  toast('Room builder — set exact size, walls, window & door');
};
document.getElementById('btnDims').onclick=e=>{
  roomCfg.showDims=!roomCfg.showDims;
  e.currentTarget.classList.toggle('on',roomCfg.showDims);
  if(dimGroup) dimGroup.visible=roomCfg.showDims;
  saveSoon();
};
document.getElementById('btnGrid').onclick=e=>{
  roomCfg.showGrid=!roomCfg.showGrid;
  e.currentTarget.classList.toggle('on',roomCfg.showGrid);
  buildGridOverlay(); saveSoon();
};
document.getElementById('btnPlan2d').onclick=e=>{
  roomCfg.showPlan=!roomCfg.showPlan;
  e.currentTarget.classList.toggle('on',roomCfg.showPlan);
  document.getElementById('plan2d').classList.toggle('hidden',!roomCfg.showPlan);
  if(roomCfg.showPlan) drawPlan();
  saveSoon();
};
/* save slots + export/import */
const SLOTKEY='atelier3d-slots-v1';
function getSlots(){ try{return JSON.parse(localStorage.getItem(SLOTKEY)||'{}')}catch(e){return{}} }
function renderSlots(){
  const slots=getSlots(); const box=document.getElementById('slotList');
  const names=Object.keys(slots);
  box.innerHTML = names.length? '' : '<p class="hint" style="margin-top:6px">No saved designs yet.</p>';
  names.forEach(name=>{
    const d=document.createElement('div'); d.className='slot';
    d.innerHTML=`<span>💾 <b></b></span><span><button class="load">Load</button> <button class="del">Delete</button></span>`;
    d.querySelector('b').textContent=name;
    d.querySelector('.load').onclick=()=>{ applyDesignData(slots[name]); toast('Loaded “'+name+'”'); };
    d.querySelector('.del').onclick=()=>{ const s=getSlots(); delete s[name]; localStorage.setItem(SLOTKEY,JSON.stringify(s)); renderSlots(); };
    box.appendChild(d);
  });
}
function cleanRoomCfg(){
  const c=JSON.parse(JSON.stringify(roomCfg, (k,v)=> (k==='_mesh'||k==='_frameMesh')? undefined : (v && v.isObject3D ? undefined : v)));
  c.frames=(c.frames||[]).map(f=>({ id:f.id, wall:f.wall, pos:f.pos, y:f.y, size:f.size, color:f.color, art:f.art, img:f.img||null }));
  return c;
}
function currentDesignData(){
  return {
    version:2, roomCfg:cleanRoomCfg(), currentFloor, light:state.light,
    items:items.map(i=>({type:i.type,x:i.group.position.x,z:i.group.position.z,rot:i.group.rotation.y,scale:i.group.scale.x,
      color:i.group.userData.recolor?i.group.userData.recolor.color.getHex():null, lightOn:i.lightOn, customThumb:i.customThumb||null, customName:i.def?.name||null}))
  };
}
function applyDesignData(data){
  if(!data) return;
  if(data.roomCfg && data.roomCfg.ceiling && !data.roomCfg.ceilDesign) data.roomCfg.ceilDesign='plain';
  if(data.roomCfg && data.roomCfg.frames) data.roomCfg.frames=data.roomCfg.frames.map(f=>({ id:f.id||('fr'+Math.random().toString(36).slice(2)), wall:f.wall||'back', pos:f.pos??0.5, y:f.y??1.65, size:f.size||'M', color:f.color||'oak', art:f.art||'abstract', img:f.img||null }));
  if(data.roomCfg) roomCfg={...roomCfg, ...data.roomCfg, full:{...roomCfg.full,...(data.roomCfg.full||{})}, wallColors:{...roomCfg.wallColors,...(data.roomCfg.wallColors||{})}, win:{...roomCfg.win,...(data.roomCfg.win||{})}, door:{...roomCfg.door,...(data.roomCfg.door||{})}, walls:{...(roomCfg.walls||{}),...((data.roomCfg.walls)||{})}, frames:(data.roomCfg.frames||roomCfg.frames||[])}; if(roomCfg.walls) syncFullFromWalls();
  if(data.currentFloor) currentFloor=data.currentFloor;
  if(data.floor) currentFloor=data.floor;
  if(data.light) state.light=data.light;
  if(data.roomSize&&ROOMS[data.roomSize]&&!data.roomCfg){ roomCfg.w=ROOMS[data.roomSize].w; roomCfg.d=ROOMS[data.roomSize].d; }
  if(data.wallColor!==undefined){ ['back','left','front','right'].forEach(s=>roomCfg.wallColors[s]=data.wallColor); }
  // clear furniture
  [...items].forEach(i=>scene.remove(i.group)); items=[]; select(null);
  buildRoom(); syncRoomInputs(); syncAllRoomChips();
  (data.items||[]).forEach(it=>{
    if(it.customThumb){
      const def=makeCustomDef(it.customName||'My item', it.customThumb);
      def.w=it.scale? 1.4:1.4;
      const ci=addItem(def.type,it.x,it.z,it.rot,null,false);
      if(ci){ ci.isCustom=true; ci.customThumb=it.customThumb; ci.def.name=it.customName||'My item'; if(it.scale) ci.group.scale.setScalar(THREE.MathUtils.clamp(it.scale,0.5,2)); }
      return;
    }
    const item=addItem(it.type,it.x,it.z,it.rot,it.color,false);
    if(item){ if(it.scale) { item.group.scale.setScalar(THREE.MathUtils.clamp(it.scale,0.5,2)); } if(it.type==='floorLamp'||it.type==='arcLamp'){ item.lightOn=it.lightOn!==false; updateLamp(item);} }
  });
  applyLighting(); refreshCount(); saveSoon(); drawPlan();
}

/* ---------- ceiling / fan / frames UI ---------- */
function syncCeilUI(){
  const design=roomCfg.ceilDesign||'off';
  roomCfg.ceiling = design!=='off';
  document.querySelectorAll('#ceilChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.ceil===design));
  document.querySelectorAll('#ceilLightChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.cl===(roomCfg.ceilLight||'disc')));
  document.querySelectorAll('#fanChips .chip').forEach(c=>c.classList.toggle('on',+c.dataset.fan===(roomCfg.fan||0)));
  const vf=document.getElementById('vFan');
  if(vf) vf.textContent=['off','low','medium','high'][roomCfg.fan||0];
  const fl=document.getElementById('tglFanLight');
  if(fl){ fl.textContent='Fan light: '+(roomCfg.fanLight?'on':'off'); fl.classList.toggle('on',!!roomCfg.fanLight); }
}
document.querySelectorAll('#ceilChips .chip').forEach(ch=>ch.onclick=()=>{
  roomCfg.ceilDesign=ch.dataset.ceil;
  if(ch.dataset.ceil!=='off' && !roomCfg.ceilLight) roomCfg.ceilLight='disc';
  syncCeilUI(); buildRoom(); saveSoon(); toast('Ceiling: '+ch.textContent.trim());
});
document.querySelectorAll('#ceilLightChips .chip').forEach(ch=>ch.onclick=()=>{
  roomCfg.ceilLight=ch.dataset.cl;
  if(roomCfg.ceilDesign==='off') roomCfg.ceilDesign='plain'; // light needs a ceiling
  syncCeilUI(); buildRoom(); saveSoon(); toast('Ceiling light: '+ch.textContent.trim());
});
document.querySelectorAll('#fanChips .chip').forEach(ch=>ch.onclick=()=>{
  roomCfg.fan=+ch.dataset.fan;
  if(roomCfg.fan>0 && roomCfg.ceilDesign==='off') roomCfg.ceilDesign='plain';
  syncCeilUI(); buildRoom(); saveSoon();
  toast(['Fan off','Fan low 🌀','Fan medium 🌀','Fan high 🌀'][roomCfg.fan]);
});
const _peek=document.getElementById('btnPeekCeiling');
if(_peek) _peek.onclick=()=>{
  setCam('walk');
  walk.pos.set(0,1.62,roomCfg.d/2-1.1);
  walk.yaw=0; walk.pitch=0.62;
  toast('Looking up at your ceiling ✨');
};
document.getElementById('tglFanLight').onclick=e=>{
  roomCfg.fanLight=!roomCfg.fanLight;
  if(roomCfg.fanLight && roomCfg.fan===0) roomCfg.fan=1;
  if(roomCfg.ceilDesign==='off') roomCfg.ceilDesign='plain';
  syncCeilUI(); buildRoom(); saveSoon();
};
// legacy ceiling toggle id removed from markup; keep handler guarded
const _tglCeil=document.getElementById('tglCeiling'); if(_tglCeil) _tglCeil.onclick=()=>{};

function frameName(f){ return `🖼️ ${f.size} on ${f.wall} wall`; }
function renderFrameList(){
  const box=document.getElementById('frameList'); if(!box) return;
  const list=roomCfg.frames||[];
  box.innerHTML = list.length? '' : '<p class="hint" style="margin-top:6px">No frames yet — add one above.</p>';
  list.forEach((f,idx)=>{
    const row=document.createElement('div'); row.className='frame-row';
    row.innerHTML=`
      <select class="fr-wall" title="Wall">
        ${['back','left','front','right'].map(s=>`<option value="${s}" ${f.wall===s?'selected':''}>${s[0].toUpperCase()+s.slice(1)}</option>`).join('')}
      </select>
      <select class="fr-size" title="Size">
        ${Object.keys(FRAME_SIZES).map(s=>`<option value="${s}" ${f.size===s?'selected':''}>${s}</option>`).join('')}
      </select>
      <select class="fr-color" title="Frame colour">
        ${Object.keys(FRAME_COLORS).map(s=>`<option value="${s}" ${f.color===s?'selected':''}>${s}</option>`).join('')}
      </select>
      <select class="fr-art" title="Art">
        ${['abstract','landscape','portrait','minimal'].map(s=>`<option value="${s}" ${f.art===s?'selected':''}>${f.img?'🖼️ mine':s}</option>`).join('')}
      </select>
      <button class="fr-del" title="Remove frame">✕</button>`;
    const upd=()=>{ buildRoom(); renderFrameList(); saveSoon(); };
    row.querySelector('.fr-wall').onchange=e=>{ f.wall=e.target.value; upd(); };
    row.querySelector('.fr-size').onchange=e=>{ f.size=e.target.value; upd(); };
    row.querySelector('.fr-color').onchange=e=>{ f.color=e.target.value; upd(); };
    row.querySelector('.fr-art').onchange=e=>{ f.art=e.target.value; f.img=null; upd(); };
    row.querySelector('.fr-del').onclick=()=>{ roomCfg.frames.splice(idx,1); upd(); toast('Frame removed'); };
    box.appendChild(row);
  });
}
function addFrame(partial={}){
  roomCfg.frames=roomCfg.frames||[];
  const f={ id:'fr'+(++frameSeq)+'-'+Date.now(), wall:partial.wall||'back', pos:0.5, y:1.65,
            size:partial.size||'M', color:partial.color||'oak', art:partial.art||'abstract', img:partial.img||null };
  roomCfg.frames.push(f);
  buildRoom(); renderFrameList(); saveSoon();
  toast('Frame added — drag it on the wall 🖼️');
  return f;
}
document.getElementById('btnAddFrame').onclick=()=>{
  // put it on a wall that is actually full, preferring back/left
  const order=['back','left','right','front'];
  const wall=order.find(s=>wallMode(s)==='full')||'back';
  addFrame({wall});
};
document.getElementById('framePhoto').addEventListener('change', e=>{
  const file=e.target.files[0]; if(!file) return;
  document.getElementById('framePhotoName').textContent='· '+file.name.slice(0,16);
  const rd=new FileReader();
  rd.onload=()=>{
    const img=new Image();
    img.onload=()=>{
      const max=512, sc=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement('canvas'); c.width=Math.round(img.width*sc); c.height=Math.round(img.height*sc);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      const order=['back','left','right','front'];
      addFrame({ wall:order.find(s=>wallMode(s)==='full')||'back', img:c.toDataURL('image/jpeg',0.85) });
    };
    img.src=rd.result;
  };
  rd.readAsDataURL(file); e.target.value='';
});
document.getElementById('btnFrameUrl').onclick=()=>{
  const url=document.getElementById('frameUrl').value.trim(); if(!url) return;
  const order=['back','left','right','front'];
  addFrame({ wall:order.find(s=>wallMode(s)==='full')||'back', img:url });
  document.getElementById('frameUrl').value='';
};
async function frameWebSearch(q){
  const el=document.getElementById('frameResults');
  el.innerHTML='<p class="hint" style="grid-column:1/-1">Searching…</p>';
  try{
    const res=await fetch('https://api.openverse.org/v1/images/?q='+encodeURIComponent(q)+'&page_size=12&license_type=all');
    if(!res.ok) throw new Error('search failed');
    const data=await res.json();
    const rows=(data.results||[]).filter(r=>r.url);
    if(!rows.length){ el.innerHTML='<p class="hint" style="grid-column:1/-1">No art found — try another search.</p>'; return; }
    el.innerHTML='';
    rows.slice(0,9).forEach(r=>{
      const fig=document.createElement('figure');
      fig.innerHTML='<img loading="lazy" alt=""><figcaption></figcaption>';
      fig.querySelector('img').src=r.thumbnail||r.url;
      fig.querySelector('img').onerror=function(){ this.src=r.url; };
      fig.querySelector('figcaption').textContent=(r.title||q).slice(0,24);
      fig.title='Hang this picture in a frame';
      fig.onclick=()=>{
        const order=['back','left','right','front'];
        addFrame({ wall:order.find(s=>wallMode(s)==='full')||'back', img:r.url });
        el.innerHTML='';
      };
      el.appendChild(fig);
    });
  }catch(err){
    el.innerHTML='<p class="hint" style="grid-column:1/-1">Web search unavailable right now — upload a photo or paste a URL instead.</p>';
  }
}
document.getElementById('btnFrameSearch').onclick=()=>{
  const q=document.getElementById('frameSearch').value.trim();
  if(q) frameWebSearch(q); else toast('Type what art you want, e.g. “sunset painting”');
};
document.getElementById('frameSearch').addEventListener('keydown',e=>{ if(e.key==='Enter') document.getElementById('btnFrameSearch').click(); });

/* drag a frame along its wall (same wall-plane math as the window) */
function pickFrame(ev){
  if(!frameGroup) return null;
  ndc.set((ev.clientX/innerWidth)*2-1, -(ev.clientY/innerHeight)*2+1);
  ray.setFromCamera(ndc,camera);
  const hits=ray.intersectObject(frameGroup,true);
  return hits.length? hits[0] : null;
}
function wallPlanePoint(ev, wall){
  const {w,d}=roomCfg;
  let plane;
  if(wall==='back') plane=new THREE.Plane(new THREE.Vector3(0,0,1), d/2);
  else if(wall==='front') plane=new THREE.Plane(new THREE.Vector3(0,0,1), -d/2);
  else if(wall==='left') plane=new THREE.Plane(new THREE.Vector3(1,0,0), w/2);
  else plane=new THREE.Plane(new THREE.Vector3(1,0,0), -w/2);
  ndc.set((ev.clientX/innerWidth)*2-1, -(ev.clientY/innerHeight)*2+1);
  ray.setFromCamera(ndc,camera);
  const p=new THREE.Vector3();
  return ray.ray.intersectPlane(plane,p)? p : null;
}

function syncAllRoomChips(){
  if(typeof renderWallToggles==='function') renderWallToggles();
  if(typeof syncCeilUI==='function') syncCeilUI();
  if(typeof renderFrameList==='function') renderFrameList();
  if(typeof syncWindowInputs==='function') syncWindowInputs();
  { const ah=document.getElementById('tglAutoHide'); if(ah){ ah.textContent='Auto-hide near walls: '+(roomCfg.autoHideWalls?'on':'off'); ah.classList.toggle('on',!!roomCfg.autoHideWalls);} }
  document.querySelectorAll('#wallFinish .chip').forEach(ch=>ch.classList.toggle('on',ch.dataset.wf===roomCfg.wallFinish));
  document.querySelectorAll('#winChips .chip').forEach(ch=>ch.classList.toggle('on',ch.dataset.w===roomCfg.win.wall));
  document.querySelectorAll('#doorChips .chip').forEach(ch=>ch.classList.toggle('on',ch.dataset.dr===roomCfg.door.wall));
  document.querySelectorAll('#floorChips .chip').forEach(ch=>ch.classList.toggle('on',ch.dataset.floor===currentFloor));
  { const tc=document.getElementById('tglCeiling'); if(tc){ tc.textContent='Ceiling: '+(roomCfg.ceiling?'on':'off'); tc.classList.toggle('on',roomCfg.ceiling); } }
  document.getElementById('tglSkirt').textContent='Skirting: '+(roomCfg.skirting?'on':'off');
  document.getElementById('tglSkirt').classList.toggle('on',roomCfg.skirting);
  document.getElementById('doorOpenBtn').textContent='Door: '+(roomCfg.door.open?'open':'closed');
  document.getElementById('btnDims').classList.toggle('on',roomCfg.showDims);
  document.getElementById('btnGrid').classList.toggle('on',roomCfg.showGrid);
  document.getElementById('btnPlan2d').classList.toggle('on',roomCfg.showPlan);
  document.getElementById('plan2d').classList.toggle('hidden',!roomCfg.showPlan);
  const rw=document.getElementById('rWinW'), rh=document.getElementById('rWinH'), rp=document.getElementById('rWinP');
  if(rw)rw.value=roomCfg.win.w; if(rh)rh.value=roomCfg.win.h; if(rp)rp.value=Math.round(roomCfg.win.pos*100);
  syncWallSwatch();
}
document.getElementById('btnSaveSlot').onclick=()=>{
  const inp=document.getElementById('slotName'); const name=inp.value.trim()||('Design '+(Object.keys(getSlots()).length+1));
  const s=getSlots(); s[name]=currentDesignData(); localStorage.setItem(SLOTKEY,JSON.stringify(s));
  inp.value=''; renderSlots(); toast('Saved “'+name+'”');
};
document.getElementById('btnExport').onclick=()=>{
  const blob=new Blob([JSON.stringify(currentDesignData(),null,2)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='my-home-design.json'; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000); toast('Design exported ⬇');
};
document.getElementById('importFile').addEventListener('change',e=>{
  const f=e.target.files[0]; if(!f) return;
  f.text().then(t=>{ try{ applyDesignData(JSON.parse(t)); toast('Design imported ✓'); }catch(err){ toast('Could not read that file'); } });
  e.target.value='';
});



/* ---------- custom items: photo / URL / web search -> 3D ---------- */
let customItems=[]; // {name, thumb(dataURL or url), w,h}
let customSeq=0;
const CUSTOM_KEY='atelier3d-custom-v1';
function loadCustomList(){ try{ customItems=JSON.parse(localStorage.getItem(CUSTOM_KEY)||'[]'); }catch(e){ customItems=[]; } }
function saveCustomList(){ try{ localStorage.setItem(CUSTOM_KEY,JSON.stringify(customItems.slice(-24))); }catch(e){} }
function renderMyItems(){
  const box=document.getElementById('myItems'); if(!box) return;
  document.getElementById('myCount').textContent=customItems.length+'';
  box.innerHTML = customItems.length? '' : '<p class="hint">Nothing custom yet — upload a photo above.</p>';
  customItems.forEach((ci,idx)=>{
    const d=document.createElement('div'); d.className='my-item';
    d.innerHTML=`<img alt=""><button class="delx" title="Remove">✕</button><button class="add">＋ Add to room</button>`;
    d.querySelector('img').src=ci.thumb;
    d.querySelector('.add').onclick=()=>addCustomItem(ci);
    d.querySelector('.delx').onclick=()=>{ customItems.splice(idx,1); saveCustomList(); renderMyItems(); };
    box.appendChild(d);
  });
}
function makeCustomDef(name, thumb){
  customSeq++;
  const type='custom'+customSeq;
  const def={ type, icon:'🖼️', name, price:0, w:1, d:0.45,
    build(){
      const g=new THREE.Group();
      const H=parseFloat(document.getElementById('customH')?.value||'1.2')||1.2;
      const Wd=H*1.4;
      // textured front panel + simple 3D block body so it reads as a real object from any angle
      const tex=new THREE.TextureLoader(); tex.crossOrigin='anonymous';
      const mat=new THREE.MeshStandardMaterial({map:tex.load(thumb), roughness:0.85, transparent:false});
      const block=rbox(Wd,H,0.35,0.03,M(0xd8cfc0,0.9),0,H/2,0);
      g.add(block);
      const front=new THREE.Mesh(new THREE.PlaneGeometry(Wd-0.06,H-0.06), mat);
      front.position.set(0,H/2,0.185); front.castShadow=true; g.add(front);
      const backp=new THREE.Mesh(new THREE.PlaneGeometry(Wd-0.06,H-0.06), mat);
      backp.position.set(0,H/2,-0.185); backp.rotation.y=Math.PI; g.add(backp);
      // plinth/feet so it stands like furniture
      g.add(box(Wd+0.08,0.07,0.45,M(0x6b4429,0.6),0,0.035,0));
      g.userData.recolor=null;
      g.userData.customW=Wd; g.userData.customH=H;
      return g;
    }};
  CATALOG.push(def);
  return def;
}
function addCustomItem(ci){
  const def=makeCustomDef(ci.name, ci.thumb);
  const spot=findSpot(def);
  const item=addItem(def.type, spot.x, spot.z, 0, null, true);
  if(item){ item.def.name=ci.name; item.isCustom=true; item.customThumb=ci.thumb; toast('“'+ci.name+'” added as a 3D object — drag & rotate it'); }
  if(innerWidth<820) setMobileTab('view');
  return item;
}
function registerCustom(name, thumb){
  const ci={name:name||'My item', thumb};
  customItems.push(ci); saveCustomList(); renderMyItems();
  return ci;
}
document.getElementById('photoInput').addEventListener('change', e=>{
  const f=e.target.files[0]; if(!f) return;
  document.getElementById('photoName').textContent='· '+f.name.slice(0,18);
  const rd=new FileReader();
  rd.onload=()=>{
    // downscale so it saves in browser storage
    const img=new Image();
    img.onload=()=>{
      const max=512, sc=Math.min(1,max/Math.max(img.width,img.height));
      const c=document.createElement('canvas'); c.width=Math.round(img.width*sc); c.height=Math.round(img.height*sc);
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      const thumb=c.toDataURL('image/jpeg',0.82);
      const ci=registerCustom(f.name.replace(/\.[^.]+$/,'').slice(0,24)||'My photo', thumb);
      addCustomItem(ci);
    };
    img.src=rd.result;
  };
  rd.readAsDataURL(f);
  e.target.value='';
});
function addFromUrl(url, label){
  url=(url||'').trim(); if(!url) return;
  toast('Creating 3D object from image…');
  const ci=registerCustom(label||'Web item', url);
  addCustomItem(ci);
}
document.getElementById('btnImgUrl').onclick=()=>addFromUrl(document.getElementById('imgUrl').value);
document.getElementById('imgUrl').addEventListener('keydown',e=>{ if(e.key==='Enter') document.getElementById('btnImgUrl').click(); });

/* web image search (Openverse - free, no key, CORS-enabled) with graceful fallback */
async function webImageSearch(q){
  const resultsEl=document.getElementById('webResults');
  resultsEl.innerHTML='<p class="hint" style="grid-column:1/-1">Searching the web…</p>';
  const url='https://api.openverse.org/v1/images/?q='+encodeURIComponent(q)+'&page_size=12&license_type=all&filter_dead=false';
  try{
    const res=await fetch(url);
    if(!res.ok) throw new Error('search failed');
    const data=await res.json();
    const rows=(data.results||[]).filter(r=>r.url);
    if(!rows.length){ resultsEl.innerHTML='<p class="hint" style="grid-column:1/-1">No images found — try a different search, or upload a photo.</p>'; return; }
    resultsEl.innerHTML='';
    rows.slice(0,9).forEach(r=>{
      const fig=document.createElement('figure');
      fig.innerHTML=`<img loading="lazy" alt=""><figcaption></figcaption>`;
      fig.querySelector('img').src=r.thumbnail||r.url;
      fig.querySelector('figcaption').textContent=(r.title||q).slice(0,26);
      fig.title='Add this to your room as a 3D object';
      fig.onclick=()=>{ addFromUrl(r.url, (r.title||q).slice(0,24)); resultsEl.innerHTML=''; };
      // preview on error fallback
      fig.querySelector('img').onerror=function(){ this.src=r.url; };
      resultsEl.appendChild(fig);
    });
    toast('Tap a photo to add it as a 3D object');
  }catch(err){
    resultsEl.innerHTML='<p class="hint" style="grid-column:1/-1">Web search is unavailable right now (connection/CORS). You can still paste an image URL or upload a photo above.</p>';
  }
}
document.getElementById('btnWebSearch').onclick=()=>{
  const q=document.getElementById('webSearch').value.trim();
  if(q) webImageSearch(q); else toast('Type what you are looking for, e.g. “leather sofa”');
};
document.getElementById('webSearch').addEventListener('keydown',e=>{ if(e.key==='Enter') document.getElementById('btnWebSearch').click(); });

loadCustomList(); renderMyItems();


/* ---------- the signature room: a complete, curated luxury interior ---------- */
function loadGrandSalon(intro=false){
  [...items].forEach(i=>scene.remove(i.group)); items=[]; select(null);
  Object.assign(roomCfg, {
    w:9, d:6.5, h:3.05,
    walls:{ back:'full', left:'full', front:'full', right:'full' },
    full:{ back:true, left:true, front:true, right:true },
    wallColors:{ back:0x2b3a33, left:0xe9e1d3, front:0xe9e1d3, right:0xe9e1d3 },
    wallFinish:'panel', ceiling:true, skirting:true,
    ceilDesign:'tray', ceilLight:'chandelier', fan:0, fanLight:false,
    autoHideWalls:true, showDims:false, showGrid:false, showPlan:true,
  });
  roomCfg.win={ wall:'left', w:3.4, h:1.95, pos:0.5, style:'picture', top:2.62, sill:null, curtains:true, blinds:false };
  roomCfg.door={ wall:'front', pos:0.865, open:false };
  roomCfg.frames=[
    { id:'grand-art-1', wall:'back', pos:0.5,  y:2.12, size:'L', color:'gold',  art:'landscape' },
    { id:'grand-art-2', wall:'right',pos:0.33, y:1.8,  size:'M', color:'black', art:'abstract' },
  ];
  currentFloor='marble'; state.light='day';
  syncFullFromWalls();
  buildRoom(); syncRoomInputs(); syncAllRoomChips();

  const put=(t,x,z,rot=0,c=null,s=0)=>{ const it=addItem(t,x,z,rot,c,false); if(it&&s) it.group.scale.setScalar(s); return it; };
  put('rug',        0,    0.3,  0,            0xc9b79b, 1.42);
  put('sofa',       0,    1.75, Math.PI,      0x2f4a3f);
  put('coffeeTable',0,    0.35, 0,            0x7a5a3a);
  put('armchair',  -2.1, -0.55, Math.PI+0.3,  0x8a5a36);
  put('armchair',   2.1, -0.55, Math.PI-0.3,  0x8a5a36);
  put('fireplace',  0,   -2.98, 0,            0x8f877c);
  put('piano',     -3.55,-1.3,  Math.PI/2);
  put('bookshelf',  3.25,-3.02, 0,            0x6b4429);
  put('sideTable', -1.8,  1.72, 0,            0xc9a45c);
  put('sideTable',  1.8,  1.72, 0,            0xc9a45c);
  put('sculpture',  3.92, 2.25);
  put('arcLamp',    2.4,  2.5,  Math.PI);
  put('plant',     -4.0,  2.5,  0,            0x2f3a33);

  const rs=document.getElementById('roomSize'); if(rs) rs.value='custom';
  const pre=document.getElementById('preset'); if(pre) pre.value='';
  orbit.theta=0.62; orbit.phi=innerWidth<innerHeight?1.18:1.08;
  orbit.dist=Math.max(roomCfg.w,roomCfg.d)*(innerWidth<innerHeight?2.16:1.36);
  orbit.target.set(0,0.9,0);
  applyLighting(); refreshCount(); drawPlan(); saveSoon();
  if(!intro) toast('The Grand Salon loaded — every piece is yours to change');
  return true;
}

/* ---------- presets ---------- */
function loadPreset(name){
  if(name==='grand'){ loadGrandSalon(false); return; }
  [...items].forEach(i=>scene.remove(i.group)); items=[]; select(null);
  const P=(t,x,z,rot=0,c=null)=>addItem(t,x,z,rot,c,false);
  const w=room.w,d=room.d;
  if(name==='modern'){
    P('rug',0,0.3); P('sofa',0,1.3,Math.PI,0x8a9a7b); P('coffeeTable',0,0.3);
    P('tvUnit',0,-d/2+0.45,Math.PI); P('armchair',-2.2,0.3,Math.PI/3,0xd9a566);
    P('floorLamp',2.3,-1.4); P('plant',-w/2+0.7,-d/2+0.7); P('bookshelf',-w/2+0.35,0.8,Math.PI/2);
    P('sideTable',1.8,1.3);
  } else if(name==='cozy'){
    P('fireplace',0,-d/2+0.5,0); P('rug',0,0.6,0,0xc98a8a);
    P('armchair',-1.1,0.2,Math.PI*0.78,0xc98a8a); P('armchair',1.1,0.2,-Math.PI*0.78,0xd9a566);
    P('sideTable',0,0.9); P('floorLamp',1.9,-0.6); P('bookshelf',-w/2+0.35,0.6,Math.PI/2);
    P('plant',w/2-0.7,-d/2+0.7); P('sofa',0,2.2,Math.PI,0xb7c3b8);
  } else if(name==='bedroom'){
    P('bed',0,-d/2+1.5,Math.PI,0x9db4a6); P('wardrobe',-w/2+0.6,-1,Math.PI/2);
    P('sideTable',-1.5,-d/2+1.1); P('sideTable',1.5,-d/2+1.1);
    P('rug',0,0.6); P('armchair',w/2-1.2,0.8,-Math.PI/2.4,0xe0a458);
    P('desk',-w/2+1.1,1.6,Math.PI/2); P('chair',-w/2+1.6,1.6,-Math.PI/2);
    P('plant',w/2-0.7,-d/2+0.7);
  } else if(name==='scandi'){
    P('rug',0,0.2,0,0xe8ddc8); P('sofa',0,1.2,Math.PI,0xe8ddc8);
    P('coffeeTable',0,0.2); P('diningTable',-1.8,-1.6);
    for(let i=0;i<4;i++) P('chair',-2.6+(i%2)*1.6,-1.6+(i<2?-0.85:0.85), i<2?0:Math.PI);
    P('plant',w/2-0.7,-d/2+0.7); P('bench',1.9,1.2,Math.PI/2); P('floorLamp',2.2,-1.2);
  } else if(name==='luxury'){
    P('rug',0,0.3,0,0x2f3e46); P('sofa',0,1.4,Math.PI,0x5b6b7a);
    P('sofa',0,-1.3,0,0x5b6b7a); P('coffeeTable',0,0.05);
    P('armchair',-2.6,0,Math.PI/2,0xd9a566); P('armchair',2.6,0,-Math.PI/2,0xd9a566);
    P('fireplace',0,-d/2+0.5,0); P('floorLamp',-3.2,-1.8); P('floorLamp',3.2,-1.8);
    P('plant',-w/2+0.7,d/2-0.8); P('bookshelf',-w/2+0.35,1.8,Math.PI/2);
  } else if(name==='office'){
    P('desk',-1.2,-d/2+1.1,0); P('chair',-1.2,-d/2+1.9,Math.PI);
    P('bookshelf',-w/2+0.35,-0.5,Math.PI/2); P('bookshelf',-w/2+0.35,1.2,Math.PI/2);
    P('sofa',1.8,0.6,Math.PI,0x7d8fa3); P('coffeeTable',1.8,1.7); P('plant',w/2-0.7,-d/2+0.7);
    P('floorLamp',2.9,0.4); P('rug',0.4,0.9);
  }
  refreshCount(); saveSoon(); select(null);
  toast('Styled room loaded — make it yours');
}
document.getElementById('preset').onchange=e=>{
  if(e.target.value){ loadPreset(e.target.value); e.target.value=''; }
};
const featSalon=document.getElementById('featuredSalon');
if(featSalon) featSalon.onclick=()=>{
  loadGrandSalon(false);
  if(innerWidth<820) setMobileTab('view');
};

/* ---------- save / load / snapshot ---------- */
const KEY='atelier3d-design-v1';
let saveTimer=null;
function saveSoon(){ clearTimeout(saveTimer); saveTimer=setTimeout(saveNow,400); }
function saveNow(){ try{ localStorage.setItem(KEY,JSON.stringify(currentDesignData())); }catch(e){} }
document.getElementById('btnSave').onclick=()=>{ saveNow(); toast('Design saved ✓'); };
document.getElementById('btnPhoto').onclick=()=>{
  renderer.render(scene,camera);
  const a=document.createElement('a');
  a.href=canvas.toDataURL('image/png'); a.download='my-3d-room.png'; a.click();
  toast('Snapshot saved 📸');
};
function loadSaved(){
  // 1) Shared link wins: ?d= / #d= carries the whole design (base64url JSON)
  const shared = decodeSharedFromURL();
  if(shared){
    try{ applyDesignData(shared); toast('Shared design loaded 🔗'); return true; }
    catch(e){ console.warn('shared link failed', e); }
  }
  try{
    const raw=localStorage.getItem(KEY); if(!raw) return false;
    applyDesignData(JSON.parse(raw));
    return true;
  }catch(e){ return false; }
}
function decodeSharedFromURL(){
  try{
    const params=new URLSearchParams(location.search);
    const raw = params.get('d') || (location.hash.startsWith('#d=')? location.hash.slice(3):'')
             || (location.hash.startsWith('#share=')? location.hash.slice(7):'');
    if(!raw) return null;
    const b64 = raw.replace(/-/g,'+').replace(/_/g,'/');
    const bytes = Uint8Array.from(atob(b64), c=>c.charCodeAt(0));
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text);
  }catch(e){ return null; }
}
function encodeDesignForShare(){
  const json = JSON.stringify(currentDesignData());
  const bytes = new TextEncoder().encode(json);
  let bin=''; bytes.forEach(b=>bin+=String.fromCharCode(b));
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function buildShareURL(){
  const enc = encodeDesignForShare();
  // hash keeps it tidy and works on any static host; query also accepted on load
  return location.href.split('#')[0].split('?')[0] + '#d=' + enc;
}


/* ---------- 2D floor plan (live) ---------- */
let planHits=[];
function drawPlan(){
  const cv=document.getElementById('planCanvas'); if(!cv) return;
  const ctx=cv.getContext('2d'); const W=cv.width,H=cv.height;
  ctx.clearRect(0,0,W,H); ctx.fillStyle='#fdfbf7'; ctx.fillRect(0,0,W,H);
  const {w,d}=roomCfg;
  const pad=18, sx=(W-pad*2)/w, sy=(H-pad*2)/d, s=Math.min(sx,sy);
  const ox=(W-w*s)/2, oy=(H-d*s)/2;
  const X=x=>ox+(x+w/2)*s, Y=z=>oy+(z+d/2)*s;
  // grid 1m
  ctx.strokeStyle='#eee5d5'; ctx.lineWidth=1; ctx.beginPath();
  for(let gx=-w/2;gx<=w/2;gx+=1){ ctx.moveTo(X(gx),oy); ctx.lineTo(X(gx),oy+d*s); }
  for(let gz=-d/2;gz<=d/2;gz+=1){ ctx.moveTo(ox,Y(gz)); ctx.lineTo(ox+w*s,Y(gz)); }
  ctx.stroke();
  // walls
  ctx.strokeStyle='#292524'; ctx.lineWidth=5; ctx.beginPath();
  if(roomCfg.full.back){ ctx.moveTo(ox,oy); ctx.lineTo(ox+w*s,oy); }
  if(roomCfg.full.left){ ctx.moveTo(ox,oy); ctx.lineTo(ox,oy+d*s); }
  if(roomCfg.full.front){ ctx.moveTo(ox,oy+d*s); ctx.lineTo(ox+w*s,oy+d*s); }
  if(roomCfg.full.right){ ctx.moveTo(ox+w*s,oy); ctx.lineTo(ox+w*s,oy+d*s); }
  ctx.stroke();
  ctx.strokeStyle='#cbb79a'; ctx.lineWidth=2; ctx.beginPath();
  ctx.setLineDash([4,4]);
  if(wallMode('back')==='low'){ ctx.moveTo(ox,oy); ctx.lineTo(ox+w*s,oy); }
  if(wallMode('left')==='low'){ ctx.moveTo(ox,oy); ctx.lineTo(ox,oy+d*s); }
  if(wallMode('front')==='low'){ ctx.moveTo(ox,oy+d*s); ctx.lineTo(ox+w*s,oy+d*s); }
  if(wallMode('right')==='low'){ ctx.moveTo(ox+w*s,oy); ctx.lineTo(ox+w*s,oy+d*s); }
  ctx.stroke(); ctx.setLineDash([]);
  // hidden walls: gap marker
  ctx.strokeStyle='#c9a45c'; ctx.lineWidth=3; ctx.setLineDash([2,4]);
  if(wallMode('back')==='hide'){ ctx.beginPath(); ctx.moveTo(ox,oy); ctx.lineTo(ox+w*s,oy); ctx.stroke(); }
  if(wallMode('front')==='hide'){ ctx.beginPath(); ctx.moveTo(ox,oy+d*s); ctx.lineTo(ox+w*s,oy+d*s); ctx.stroke(); }
  if(wallMode('left')==='hide'){ ctx.beginPath(); ctx.moveTo(ox,oy); ctx.lineTo(ox,oy+d*s); ctx.stroke(); }
  if(wallMode('right')==='hide'){ ctx.beginPath(); ctx.moveTo(ox+w*s,oy); ctx.lineTo(ox+w*s,oy+d*s); ctx.stroke(); }
  ctx.setLineDash([]);
  // window (blue line on wall)
  if(roomCfg.win.wall!=='off'){
    ctx.strokeStyle='#62a8d8'; ctx.lineWidth=4; ctx.beginPath();
    const span = (roomCfg.win.wall==='back'||roomCfg.win.wall==='front')? w:d;
    const len=Math.min(roomCfg.win.w,span)*s, c=roomCfg.win.pos*span*s;
    if(roomCfg.win.wall==='back'){ ctx.moveTo(ox+c-len/2,oy); ctx.lineTo(ox+c+len/2,oy); }
    if(roomCfg.win.wall==='front'){ ctx.moveTo(ox+c-len/2,oy+d*s); ctx.lineTo(ox+c+len/2,oy+d*s); }
    if(roomCfg.win.wall==='left'){ ctx.moveTo(ox,oy+c-len/2); ctx.lineTo(ox,oy+c+len/2); }
    if(roomCfg.win.wall==='right'){ ctx.moveTo(ox+w*s,oy+c-len/2); ctx.lineTo(ox+w*s,oy+c+len/2); }
    ctx.stroke();
  }
  // door swing
  if(roomCfg.door.wall!=='off'){
    ctx.strokeStyle='#b4532a'; ctx.lineWidth=3;
    const span=(roomCfg.door.wall==='back'||roomCfg.door.wall==='front')? w:d;
    const along=roomCfg.door.pos, dl=0.92*s;
    let hx,hy;
    if(roomCfg.door.wall==='front'){ hx=ox+along*span*s; hy=oy+d*s; }
    else if(roomCfg.door.wall==='back'){ hx=ox+along*span*s; hy=oy; }
    else if(roomCfg.door.wall==='left'){ hx=ox; hy=oy+along*span*s; }
    else { hx=ox+w*s; hy=oy+along*span*s; }
    ctx.beginPath(); ctx.arc(hx,hy,dl,0,Math.PI*2); ctx.strokeStyle='rgba(180,83,42,.35)'; ctx.stroke();
    ctx.strokeStyle='#b4532a'; ctx.beginPath(); ctx.moveTo(hx,hy);
    const a=roomCfg.door.wall==='front'? -0.9 : roomCfg.door.wall==='back'? 0.9 : roomCfg.door.wall==='left'? 0.9 : -0.9;
    ctx.lineTo(hx+Math.cos(a)*dl, hy+Math.sin(a)*dl); ctx.stroke();
    ctx.fillStyle='#b4532a'; ctx.beginPath(); ctx.arc(hx,hy,3,0,7); ctx.fill();
  }
  // items
  planHits=[];
  const palette=['#b4532a','#5b7a99','#7a9e7e','#d9a441','#8a5a7a','#445566','#c98a8a','#6b8e6b'];
  items.forEach((item,idx)=>{
    const sc=item.group.scale.x;
    const pw=item.def.w*sc*s, pd=item.def.d*sc*s;
    const cx=X(item.group.position.x), cy=Y(item.group.position.z);
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(-item.group.rotation.y);
    ctx.fillStyle= selected===item? '#b4532a' : palette[item.id%palette.length];
    ctx.globalAlpha= item.type==='rug'? 0.45:0.92;
    ctx.beginPath(); ctx.roundRect(-pw/2,-pd/2,Math.max(pw,4),Math.max(pd,4),3); ctx.fill();
    ctx.globalAlpha=1;
    ctx.fillStyle='#fff'; ctx.font='10px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
    if(pw>26&&pd>14) ctx.fillText(item.def.icon,0,0);
    ctx.restore();
    planHits.push({item,x:cx,y:cy,w:pw,h:pd});
  });
  ctx.fillStyle='#78716c'; ctx.font='11px system-ui'; ctx.textAlign='left';
  ctx.fillText(fmtM(w)+' × '+fmtM(d), 6, H-6);
  cv._map={ox,oy,s,w:roomCfg.w,d:roomCfg.d};
}
document.getElementById('planCanvas').addEventListener('click',e=>{
  const cv=e.currentTarget; const r=cv.getBoundingClientRect();
  const px=(e.clientX-r.left)*cv.width/r.width, py=(e.clientY-r.top)*cv.height/r.height;
  for(let i=planHits.length-1;i>=0;i--){
    const h=planHits[i];
    if(Math.abs(px-h.x)<=h.w/2+2 && Math.abs(py-h.y)<=h.h/2+2){ select(h.item); drawPlan(); return; }
  }
  select(null); drawPlan();
});



/* ---------- share design: link (QR) + snapshot + file ---------- */
function makeQRCode(text, el){
  el.innerHTML='';
  const size=210;
  // compact QR encoder (byte mode, EC level M) — self-contained, no CDN
  try{
    const qr=qrcode(0,'L'); qr.addData(text,'Byte'); qr.make();
    el.innerHTML=qr.createImgTag(size, 8);
    const img=el.querySelector('img');
    if(img){ img.alt='QR code for this design link'; return true; }
  }catch(e){ /* fall through */ }
  // fallback: draw with the tiny renderer
  try{
    const qr=qrcode(0,'L'); qr.addData(text,'Byte'); qr.make();
    const n=qr.getModuleCount();
    const cell=4; const c=document.createElement('canvas'); c.width=c.height=n*cell;
    const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height); x.fillStyle='#1c1917';
    for(let r=0;r<n;r++) for(let col=0;col<n;col++) if(qr.isDark(r,col)) x.fillRect(col*cell,r*cell,cell,cell);
    el.appendChild(c); return true;
  }catch(e){ return false; }
}
async function copyText(t){
  try{ await navigator.clipboard.writeText(t); return true; }
  catch(e){
    const ta=document.createElement('textarea'); ta.value=t; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    let ok=false; try{ ok=document.execCommand('copy'); }catch(_){}
    ta.remove(); return ok;
  }
}
async function openShare(){
  saveNow();
  const url=buildShareURL();
  document.getElementById('shareLink').value=url;
  const qrEl=document.getElementById('shareQR');
  const ok=makeQRCode(url, qrEl);
  if(!ok) qrEl.innerHTML='<p class="hint">QR unavailable — copy the link below instead.</p>';
  document.getElementById('shareModal').classList.remove('hidden');
}
function bindShare(){
  const btn=document.getElementById('btnShare');
  if(btn) btn.onclick=openShare;
  document.getElementById('shareClose').onclick=()=>document.getElementById('shareModal').classList.add('hidden');
  document.getElementById('shareModal').addEventListener('click', e=>{
    if(e.target.id==='shareModal') e.currentTarget.classList.add('hidden');
  });
  document.getElementById('btnCopyLink').onclick=async()=>{
    const v=document.getElementById('shareLink').value;
    const ok=await copyText(v);
    toast(ok? 'Link copied 🔗 paste it anywhere' : 'Copy failed — long-press the link to copy');
  };
  document.getElementById('shareNative').onclick=async()=>{
    const url=document.getElementById('shareLink').value;
    if(navigator.share){
      try{ await navigator.share({title:'My 3D room design', text:'Open my interior design in 3D', url}); }
      catch(e){ /* dismissed */ }
    } else {
      const ok=await copyText(url); toast(ok? 'Link copied 🔗' : 'Your browser has no share sheet — use Copy');
    }
  };
  document.getElementById('shareSnapshot').onclick=()=>{
    renderer.render(scene,camera);
    const a=document.createElement('a'); a.href=canvas.toDataURL('image/png'); a.download='my-3d-room.png'; a.click();
    toast('Snapshot saved 📸');
  };
  document.getElementById('shareExport').onclick=()=>{
    const blob=new Blob([JSON.stringify(currentDesignData(),null,2)],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='my-home-design.json'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000); toast('Design file downloaded ⬇');
  };
}


/* ---------- mobile action sheet ---------- */
function bindActionsSheet(){
  const sheet=document.getElementById('actionsSheet');
  const more=document.getElementById('btnMore');
  if(!sheet||!more) return;
  const open=()=>{
    const rs=document.getElementById('roomSize');
    const pre=document.getElementById('preset');
    const srs=document.getElementById('sheetRoomSize');
    const spre=document.getElementById('sheetPreset');
    if(rs&&srs) srs.value=rs.value;
    if(pre&&spre) spre.value='';
    sheet.classList.remove('hidden');
  };
  const close=()=>sheet.classList.add('hidden');
  more.onclick=open;
  document.getElementById('sheetClose').onclick=close;
  sheet.addEventListener('click',e=>{ if(e.target.id==='actionsSheet') close(); });
  const tap=id=>document.getElementById(id).click();
  document.getElementById('sheetRoom').onclick=()=>{ close(); tap('btnRoom'); };
  document.getElementById('sheetSave').onclick=()=>{ close(); tap('btnSave'); };
  document.getElementById('sheetSnap').onclick=()=>{ close(); tap('btnPhoto'); };
  document.getElementById('sheetShare').onclick=()=>{ close(); document.getElementById('btnShare').click(); };
  document.getElementById('sheetExport').onclick=()=>{ close(); tap('btnExport'); };
  const srs=document.getElementById('sheetRoomSize');
  srs.onchange=()=>{
    const rs=document.getElementById('roomSize');
    rs.value=srs.value;
    rs.dispatchEvent(new Event('change',{bubbles:true}));
    close();
  };
  const spre=document.getElementById('sheetPreset');
  spre.onchange=()=>{
    const pre=document.getElementById('preset');
    pre.value=spre.value;
    pre.dispatchEvent(new Event('change',{bubbles:true}));
    close();
  };
  document.getElementById('sheetImport').addEventListener('change',e=>{
    const f=e.target.files[0]; if(!f) return;
    f.text().then(t=>{ try{ applyDesignData(JSON.parse(t)); toast('Design imported ✓'); close(); }catch(err){ toast('Could not read that file'); } });
    e.target.value='';
  });
}
bindActionsSheet();

/* ---------- ceiling: hide from above so you can always see in ---------- */
function updateCeilingVisibility(){
  if(!roomGroup) return;
  const above = camera.position.y > roomCfg.h - 0.12 && state.cam!=='walk';
  roomGroup.traverse(o=>{
    if(o.userData.isCeiling) o.visible = !above;
  });
}
/* ---------- mobile tabs ---------- */
function setMobileTab(tab){
  const bar=document.getElementById('camerabar');
  if(bar && bar.classList.contains('tools-open')){
    bar.classList.remove('tools-open'); document.body.classList.remove('tools-open');
    const bt=document.getElementById('btnTools'); if(bt){ bt.classList.remove('on','done'); }
  }
  document.querySelectorAll('#mobileNav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  const cat=document.getElementById('catalog');
  if(innerWidth>=820){ cat.classList.remove('mobile-hidden'); return; }
  if(tab==='view'){
    cat.classList.add('mobile-hidden');
    document.getElementById('plan2d').classList.add('show');
  } else if(tab==='select'){
    cat.classList.add('mobile-hidden');
    toast('Tap any piece in the room to select it');
  } else {
    cat.classList.remove('mobile-hidden');
    document.getElementById('plan2d').classList.remove('show');
    const target = tab==='room'? document.getElementById('roomCfg') : document.getElementById('catalogGrid');
    if(target) target.scrollIntoView({behavior:'smooth', block:'start'});
    cat.scrollTop = tab==='room'? cat.scrollHeight*0.35 : 0;
    if(tab==='room'){ const rc=document.getElementById('roomCfg'); if(rc) cat.scrollTop=Math.max(0, rc.offsetTop-10); }
  }
}
document.querySelectorAll('#mobileNav button').forEach(b=>b.onclick=()=>setMobileTab(b.dataset.tab));
document.querySelectorAll('#camerabar .seg.tools button').forEach(b=>b.addEventListener('click',()=>{
  if(innerWidth<820 && b.id!=='btnPlan2d'){
    document.getElementById('camerabar').classList.remove('tools-open');
    document.getElementById('btnTools')?.classList.remove('on');
    document.body.classList.remove('tools-open');
  }
}));
if(innerWidth<820){
  // start on the 3D view with catalog tucked away, tap Items to open
  document.getElementById('catalog').classList.add('mobile-hidden');
  document.querySelectorAll('#mobileNav button').forEach(b=>b.classList.toggle('on',b.dataset.tab==='view'));
}
addEventListener('resize',()=>{ if(innerWidth>=820) document.getElementById('catalog').classList.remove('mobile-hidden'); });
bindSelBar(); bindWalkPad(); bindShare();
const btnTools=document.getElementById('btnTools');
if(btnTools) btnTools.onclick=()=>{
  const bar=document.getElementById('camerabar');
  const open=!bar.classList.contains('tools-open');
  bar.classList.toggle('tools-open',open);
  btnTools.classList.toggle('on',open);
  document.body.classList.toggle('tools-open',open && innerWidth<820);
  btnTools.classList.toggle('done',open); btnTools.setAttribute('aria-label',open?'Close tools':'Open tools');
};


/* ---------- resize & loop ---------- */
function resize(){
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  // portrait screens get a wider lens so the whole room stays in frame
  camera.fov = camera.aspect<0.8 ? 70 : camera.aspect<1.15 ? 62 : 52;
  camera.updateProjectionMatrix();
  if(innerWidth<innerHeight && orbit && orbit.dist<Math.max(room.w,room.d)*1.6){
    orbit.dist=Math.max(room.w,room.d)*2.16;
  }
}
addEventListener('resize',resize); resize();

buildRoom();
if(!loadSaved()){
  loadGrandSalon(true);
  toast('Welcome to The Grand Salon ✨ Everything here is editable');
} else {
  applyLighting();
}
ensureWalls(); syncFullFromWalls(); syncRoomInputs(); syncAllRoomChips(); renderSlots(); refreshCount(); drawPlan(); if(typeof syncWindowInputs==='function') syncWindowInputs();

let reelMode=false, reelT=0, shadowDirty=false;
const clock=new THREE.Clock();
const flames=[];
items.forEach(()=>{});
function animate(){
  requestAnimationFrame(animate);
  if(reelMode) return;              /* film mode renders on demand, frame by frame */
  const dt=Math.min(clock.getDelta(),0.05), t=clock.elapsedTime;
  updateWalk(dt);
  // flicker fireplace flames
  scene.traverse(o=>{
    if(o.userData.flame){
      o.scale.y=1+Math.sin(t*11+o.position.x*9)*0.22;
      o.rotation.z=Math.sin(t*7+o.position.x*13)*0.12;
    }
  });
  if(fanBlades){
    const speeds=[0,2.2,5,9];
    fanBlades.rotation.y += (speeds[roomCfg.fan||0]||0)*dt;
  }
  if(doorPivot){
    const target = roomCfg.door.open? -1.85:0;
    doorPivot.rotation.y += (target-doorPivot.rotation.y)*Math.min(1,dt*6);
  }
  if(!reelMode) applyCam();
  if(!reelMode) updateAutoHideWalls();
  updateCeilingVisibility();
  if(selected) highlight();
  renderer.render(scene,camera);
}
animate();
/* debug handle (safe, read-only) for automated checks */
window.__atelier={ get scene(){return scene;}, get camera(){return camera;}, get roomCfg(){return roomCfg;}, get roomGroup(){return roomGroup;}, get state(){return state;}, get renderer(){return renderer;} };

/* ---------- film mode: deterministic camera + full-resolution frames ---------- */
window.__reel={
  enable(on=true){
    reelMode=!!on;
    if(on){ renderer.setPixelRatio(Math.min(devicePixelRatio,6)); resize();
      renderer.shadowMap.autoUpdate=false; shadowDirty=true; renderer.render(scene,camera); }
    else { renderer.setPixelRatio(Math.min(devicePixelRatio,2)); resize(); }
  },
  /* fully explicit camera: position, look-at target, focal length */
  shot(px,py,pz, tx,ty,tz, fov){
    camera.position.set(px,py,pz);
    camera.up.set(0,1,0);
    camera.lookAt(tx,ty,tz);
    if(fov && Math.abs(camera.fov-fov)>0.001){ camera.fov=fov; camera.updateProjectionMatrix(); }
  },
  fov(f){ camera.fov=f; camera.updateProjectionMatrix(); },
  render(){
    if(selected) highlight();
    if(shadowDirty){ renderer.shadowMap.needsUpdate=true; shadowDirty=false; }
    renderer.render(scene,camera);
  },
  ceil(){
    const before=[]; roomGroup.traverse(o=>{ if(o.userData.isCeiling) before.push(o.visible); });
    updateCeilingVisibility();
    const after=[]; roomGroup.traverse(o=>{ if(o.userData.isCeiling) after.push(o.visible); });
    if(before.join()!==after.join()) shadowDirty=true;
  },
  autoWalls(){
    const before=[]; roomGroup.traverse(o=>{ if(o.userData.isWall) before.push(o.visible); });
    updateAutoHideWalls();
    const after=[]; roomGroup.traverse(o=>{ if(o.userData.isWall) after.push(o.visible); });
    if(before.join()!==after.join()) shadowDirty=true;
  },
  tab(name){ setMobileTab(name); },
  /* advance the organic motion (fan blades, flames) without the render loop */
  step(dt){
    scene.traverse(o=>{
      if(o.userData.flame){
        o.scale.y=1+Math.sin(reelT*11+o.position.x*9)*0.22;
        o.rotation.z=Math.sin(reelT*7+o.position.x*13)*0.12;
      }
    });
    if(fanBlades){ const speeds=[0,2.2,5,9]; fanBlades.rotation.y += (speeds[roomCfg.fan||0]||0)*dt; }
    reelT += dt;
  },
  walls(v){ setWallVisibility(v); shadowDirty=true; },
  fan(level){ roomCfg.fan=level; },
  light(mode, mood){ state.light=mode; applyLighting(); applyFilmMood(mood||null); shadowDirty=true; },
  exposure(v){ renderer.toneMappingExposure = (v==null? (state.light==='night'?1.15:state.light==='dusk'?1.0:1.05) : v); },
  ready(){ return !!roomGroup; }
};

/* Film-only grade: richer evening than the app's daylight/dusk toggle, used by the reel.
   It runs after applyLighting() and only while a film mood is requested. */
function applyFilmMood(m){
  if(!m) return;
  if(m==='dusk'){
    hemi.intensity=0.30; hemi.color.set(0xbfd0e8);
    sun.intensity=0.98; sun.color.set(0xff9a52);
    fill.intensity=0.12;
    renderer.toneMappingExposure=0.96;
    scene.background=BACKDROPS.dusk; scene.fog.color.set(0x120b09); scene.fog.near=24; scene.fog.far=58;
    const stage=roomGroup && roomGroup.getObjectByName('stage');
    if(stage) stage.material.color.set(0x181110);
    if(windowGlowMat){ windowGlowMat.color.set(0xffbb80); windowGlowMat.emissive.set(0xff8b3d); windowGlowMat.emissiveIntensity=2.1; }
    items.forEach(i=>{
      if(i.type==='floorLamp'||i.type==='arcLamp'){
        i.group.userData.light.intensity = i.lightOn===false?0:9;
        i.group.userData.shadeMat.emissiveIntensity = i.lightOn===false?0.02:1.15;
      }
      if(i.type==='fireplace') i.group.userData.light.intensity=1.1;
    });
    if(roomGroup && roomGroup.userData.ceilPt){
      roomGroup.userData.ceilPt.intensity=16;
      ceilGlowMats.forEach(x=>{ x.emissiveIntensity=1.15; });
      if(ceilLightMat) ceilLightMat.emissiveIntensity=1.15;
    }
  } else if(m==='night'){
    hemi.intensity=0.12; sun.intensity=0.16; fill.intensity=0.05;
    renderer.toneMappingExposure=0.86;
    if(windowGlowMat){ windowGlowMat.color.set(0x2c3f5e); windowGlowMat.emissive.set(0x2f4a70); windowGlowMat.emissiveIntensity=0.7; }
    items.forEach(i=>{
      if(i.type==='floorLamp'||i.type==='arcLamp'){ i.group.userData.light.intensity=14; i.group.userData.shadeMat.emissiveIntensity=1.7; }
      if(i.type==='fireplace') i.group.userData.light.intensity=1.6;
    });
    if(roomGroup && roomGroup.userData.ceilPt){
      roomGroup.userData.ceilPt.intensity=26;
      ceilGlowMats.forEach(x=>{ x.emissiveIntensity=1.9; });
      if(ceilLightMat) ceilLightMat.emissiveIntensity=1.9;
    }
  }
}
