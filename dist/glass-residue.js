import * as T from './vendor/three.module.min.js';

// A single seamless, translucent surface shared by all used vessels.
// The bottom fifth wraps over the floor of the glass. Angular offsets
// vary with the vessel, never with the clock or the number of uses.
let map;
function mineralFilm(){
  const canvas=document.createElement('canvas');
  const w=canvas.width=512,h=canvas.height=256,c=canvas.getContext('2d');
  const haze=c.createLinearGradient(0,0,0,h);
  for(const [at,a] of [[0,0],[.18,.04],[.56,.24],[.78,.32],[.84,.20],[1,.09]])
    haze.addColorStop(at,'rgba(237,225,205,'+a+')');
  c.fillStyle=haze;c.fillRect(0,0,w,h);
  // Fixed grain pattern with soft mineral streaks and uneven clusters.
  let seed=341;
  const noise=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<86;i++){
    const x=noise()*w,y=65+noise()*155;
    const rx=7+noise()*48,ry=18+noise()*61;
    for(const dx of [-w,0,w]){
      c.save();c.translate(x+dx,y);c.scale(rx,ry);
      const g=c.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(252,242,216,.16)');g.addColorStop(1,'rgba(245,235,217,0)');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
  }
  for(let i=0;i<39;i++){
    const x=noise()*w,y=i<14?206+noise()*40:104+noise()*96;
    for(let j=0;j<7;j++){
      const u=x+noise()*29-14,v=y+noise()*18-9;
      const r=.31+noise()**3*1.75;
      for(const dx of [-w,0,w]){
        c.fillStyle='rgba(88,72,72,.58)';
        c.beginPath();c.ellipse(u+dx,v+.73,r*1.26,r*.87,0,0,2*Math.PI);c.fill();
        c.fillStyle='#fff2d5';
        c.beginPath();c.ellipse(u+dx,v,r,r*.72,0,0,2*Math.PI);c.fill();
      }
    }
  }
  c.clearRect(0,0,w,2);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;
  return tex;
}

function lining(piece,spec){
  const y=spec.profile?.[0].y??.034;
  const base=Glassware.radiusAt(spec,y);
  // Keep the floor UVs radial all the way to the heel. A single fan
  // stretches a tiny speck into a spoke when seen through the liquid.
  const points=Array.from({length:12},(_,i)=>new T.Vector2(base*i/12,y+.0007));
  // Follow the same inner section as the actual meniscus and flask bulb.
  if(spec.profile){
    for(const p of spec.profile)points.push(new T.Vector2(p.radius,p.y+.0002));
  }else{
    points.push(new T.Vector2(base,y+.0007));
    points.push(new T.Vector2(base,spec.height-.008));
  }
  const geo=new T.LatheGeometry(points,48);
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+spec.x);
  map??=mineralFilm();
  const mat=new T.MeshBasicMaterial({map,transparent:true,side:T.DoubleSide,depthWrite:false});
  mat.forceSinglePass=true;
  const film=new T.Mesh(geo,mat);
  film.renderOrder=1;film.raycast=()=>{};
  piece.group.add(film);
  return film;
}

export function showResidue(piece,spec,vessel,ml,grams,wash,flow=1){
  const peak=vessel.residue;
  if(peak==null){
    if(piece.film)piece.film.visible=false;
    if(spec.shape==='beaker'&&piece.water)piece.water.renderOrder=0;
    return;
  }
  const film=piece.film??=lining(piece,spec);
  const {uv,position}=film.geometry.attributes;
  if(film.userData.peak!==peak){
    const floor=spec.profile?.[0].y??.034;
    const wet=Glassware.levelAt(spec,peak),base=Glassware.radiusAt(spec,floor);
    const height=Math.min(spec.height-floor,Math.max(spec.height*.48,wet-floor+.07));
    for(let i=0;i<uv.count;i++){
      const radius=Math.hypot(position.getX(i),position.getZ(i));
      const h=position.getY(i)-floor;
      uv.setY(i,h<.001?.2*radius/base:.2+.8*h/height);
    }
    uv.needsUpdate=true;
    film.userData.peak=peak;
  }
  // The liquid draws over the film, and the graduations over both.
  if(spec.shape==='beaker'&&piece.water)piece.water.renderOrder=2;
  // The state commits before the pour. Fade the old coating in sync
  // with the stream rather than flashing clean at the start of the lift.
  const remaining=vessel.residueLeft??1;
  if(flow===1)film.userData.strength=remaining;
  const strength=T.MathUtils.lerp(film.userData.strength??remaining,remaining,flow);
  const fade=strength*(1-T.MathUtils.smoothstep(wash,.245,.82));
  film.visible=fade>0;
  film.material.opacity=fade*(ml>0?.13:grams>0?.49:.94);
}
