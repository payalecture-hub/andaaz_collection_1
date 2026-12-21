/* framing check straight from the timeline — no browser needed */
import { shotAt } from './timeline.mjs';
const CUSTOM = process.argv.slice(2).filter((a) => a.startsWith('{')).map((a) => JSON.parse(a));
const W = 405, H = 720, ASPECT = W / H;
const P = {
  chandelier:[0,2.5,0], ceilCenter:[0,3.02,0], ceilFront:[0,3.02,2.9],
  fireplace:[0,1.15,-2.9], artBack:[0.9,2.15,-3.2],
  sofa:[0,0.8,1.9], coffee:[0,0.4,0.35], floorC:[0,0,0], floorFront:[0,0,2.4],
  piano:[-3.55,1.0,-1.3], pianoTop:[-3.55,1.5,-1.3],
  windowC:[-4.45,1.6,0], windowL:[-4.45,1.6,-1.7], windowR:[-4.45,1.6,1.7],
  sculpture:[3.92,1.2,2.25], arcLamp:[2.4,1.6,2.5], plant:[-4.0,1.0,2.5],
  ceilBL:[-4.5,3.0,-3.25], ceilFR:[4.5,3.0,3.25],
  frontR:[4.5,0,3.25], frontL:[-4.5,0,3.25], backR:[4.5,0,-3.25],
};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=(a)=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
function project(cam,target,fov,pt){
  const f=norm(sub(target,cam)); const up=[0,1,0];
  const r=norm(cross(f,up)); const u=cross(r,f);
  const d=sub(pt,cam); const z=dot(d,f);
  if(z<=0.05) return {behind:true};
  const ty=Math.tan(fov*Math.PI/360), tx=ty*ASPECT;
  const sx=(dot(d,r)/z/tx*0.5+0.5)*W, sy=(0.5-dot(d,u)/z/ty*0.5)*H;
  return {x:+sx.toFixed(0),y:+sy.toFixed(0),z:+z.toFixed(2),off:sx<4||sx>W-4||sy<4||sy>H-4};
}
for (const a of process.argv.slice(2).filter((x) => !x.startsWith('{'))) {
  const t=Number(a); const s=shotAt(t);
  const out=[];
  for(const [k,pt] of Object.entries(P)){ const q=project(s.pos,s.target,s.fov,pt);
    if(q.behind){out.push(k+':BEH');continue;} out.push(`${k}:${q.x},${q.y}${q.off?'*':''}`); }
  console.log(`\n== t=${t} ${s.beat} fov ${s.fov} · ${s.mode} · ${s.light} · cam ${s.pos.map(v=>+v.toFixed(2))} → ${s.target.map(v=>+v.toFixed(2))}`);
  console.log(out.join('  '));
}
for (const c of CUSTOM) {
  console.log(`\n== ${c.name} fov ${c.fov} · ${c.pos} → ${c.target}`);
  const out = [];
  for (const [k, pt] of Object.entries(P)) {
    const q = project(c.pos, c.target, c.fov, pt);
    if (q.behind) { out.push(k + ':BEH'); continue; }
    out.push(`${k}:${q.x},${q.y}${q.off ? '*' : ''}`);
  }
  console.log(out.join('  '));
}
