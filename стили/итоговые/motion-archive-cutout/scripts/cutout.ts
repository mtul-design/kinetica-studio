// Pure timeline helpers. Units are seconds, degrees and composition pixels.
// Copy beside a Remotion scene. Use local frame inside Sequence.
export type Lens = {t:number; x:number; y:number; zoom:number; roll:number};
export const shot: Lens[] = [
  {t:0,    x:-72, y:48,  zoom:1.04, roll:-3},
  {t:0.54, x:0,   y:0,   zoom:1.24, roll:0},
  {t:1.26, x:0,   y:0,   zoom:1.24, roll:0},
  {t:1.64, x:506, y:-96, zoom:1.10, roll:2},
  {t:1.84, x:480, y:-90, zoom:1.12, roll:0},
  {t:2.55, x:480, y:-90, zoom:1.12, roll:0},
  {t:3,    x:480, y:-90, zoom:1.65, roll:0},
];

export function lensAt(seconds:number, keys:readonly Lens[]=shot) {
  if (!keys.length || !Number.isFinite(seconds)) throw Error('Invalid timeline');
  const i=keys.findIndex(k=>k.t>=seconds);
  if (i<=0) return keys[i===0 ? 0 : keys.length-1];
  const a=keys[i-1], b=keys[i];
  const u=(seconds-a.t)/(b.t-a.t), ease=u*u*(3-2*u);
  const mix=(v:number,w:number)=>v+(w-v)*ease;
  return {t:seconds,x:mix(a.x,b.x),y:mix(a.y,b.y),
    zoom:mix(a.zoom,b.zoom),roll:mix(a.roll,b.roll)};
}

// Parent origin at viewport centre. Child positions are relative to that centre.
export function plane(cam:Lens, depth:number, shortEdge=1080) {
  const scale=1+(cam.zoom-1)*depth;
  const k=-depth*shortEdge/1080;
  return 'rotate('+cam.roll+'deg) scale('+scale+') translate('+
    cam.x*k+'px,'+cam.y*k+'px)';
}
export function pose(frame:number,fps:number,hz=10,start=0) {
  if (!(fps>0 && hz>0)) throw Error('Invalid rate');
  return Math.floor((frame/fps-start)*hz+1e-8);
}

// Apply to a nested wrapper with transform-origin at the pin.
export function slap(n:number) {
  const poses=['translate(-12%,18%) rotate(-12deg) scale(.92)',
    'translate(2%,-3%) rotate(5deg) scale(1.045)',
    'translate(-1%,1%) rotate(-2deg) scale(.99)','none'];
  return {opacity:n<0?0:1,transform:poses[Math.min(3,Math.max(0,n))]};
}
