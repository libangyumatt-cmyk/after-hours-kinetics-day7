import * as T from './vendor/three.module.min.js';

const {clamp}=T.MathUtils;

// A damped free surface. The integration step is bounded even after losing
// focus. Only the slope changes, never the experiment's measured volume.
export function sway(){
  let time,x,z,vx=0,vz=0,sx=0,sz=0,dx=0,dz=0;
  return (position,now,reset=false)=>{
    const dt=(now-time)/1000;
    if(reset||time===undefined||dt>.15||Math.hypot(position.x-x,position.z-z)>.6){
      vx=vz=sx=sz=dx=dz=0;
    }else if(dt>0){
      const u=clamp((position.x-x)/dt,-2,2),v=clamp((position.z-z)/dt,-2,2);
      dx+=1.22*(u-vx);dz+=1.22*(v-vz);vx=u;vz=v;
      const n=Math.ceil(dt*120),h=dt/n;
      for(let i=0;i<n;i++){
        dx-=(188*sx+11*dx)*h;dz-=(188*sz+11*dz)*h;
        sx=clamp(sx+dx*h,-.092,.092);sz=clamp(sz+dz*h,-.092,.092);
      }
      if(Math.abs(sx)+Math.abs(sz)+.04*(Math.abs(dx)+Math.abs(dz))<.001)sx=sz=dx=dz=0;
    }
    x=position.x;z=position.z;time=now;
    return {sx,sz,active:!!(sx||sz||vx||vz)};
  };
}

// Revolve a measured inside profile. For each section, the horizontal free
// surface clips a circular segment. A separate triangle strip joins its two
// ends, so a full inversion, either tilt direction and a narrow neck all work.
export function freeSurface(material,model){
  const sides=28,stride=sides+3,rows=96;
  const geometry=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(rows*stride*3),3);
  xyz.setUsage(T.DynamicDrawUsage);geometry.setAttribute('position',xyz);
  const indices=[];
  for(let row=0;row<rows-1;row++){
    const a=row*stride;
    for(let i=a;i<a+sides;i++)indices.push(i,i+1,i+stride,i+1,i+1+stride,i+stride);
    const j=a+sides+1;
    indices.push(j,j+stride,j+1,j+1,j+stride,j+stride+1);
  }
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,material.clone());
  mesh.material.side=T.DoubleSide;
  mesh.name='Moving liquid surface';mesh.raycast=()=>{};
  mesh.renderOrder=2;mesh.visible=false;
  let oldSpec,oldML,oldX,oldY,oldZ,base,knots,sections,full;
  function setup(spec){
    const {profile,height}=spec;
    base=profile?.[0].y??.034;
    // Bound the entire cavity once. The first fill can be much shallower
    // than a later transfer, including a full inversion.
    geometry.boundingSphere=new T.Sphere(new T.Vector3(0,height/2,0),Math.hypot(height/2,spec.r));
    knots=profile?.map(p=>p.y)??[base,height];
    full=profile?profile.at(-3).total*Math.PI/spec.nominal:
      Math.PI*model.radiusAt(spec,base)**2*(height-base-.016)/spec.capacity;
    sections=[];
    for(let j=1;j<knots.length;j++){
      const y0=knots[j-1],dy=knots[j]-y0,n=Math.ceil(dy/(height-base)*96);
      for(let i=0;i<n;i++){
        const y=y0+dy*(i+.5)/n,r=model.radiusAt(spec,y);
        sections.push({y,r,weight:r*r*dy/n});
      }
    }
  }
  function show(group,spec,ml,sx=0,sz=0){
    if(mesh.parent!==group)group.add(mesh);
    mesh.visible=ml>0;
    if(!mesh.visible)return;
    const a=group.rotation.z,sin=Math.sin(a),cos=Math.cos(a);
    const nx=sin+sx*cos,ny=cos-sx*sin,nz=sz,hyp=Math.hypot(nx,nz);
    if(spec===oldSpec&&ml===oldML&&nx===oldX&&ny===oldY&&nz===oldZ)return;
    if(spec!==oldSpec)setup(spec);
    oldSpec=spec;oldML=ml;oldX=nx;oldY=ny;oldZ=nz;
    const ux=hyp?nx/hyp:1,uz=hyp?nz/hyp:0;
    let count=0;
    function ring(y,r,arc=Math.PI,cap=false){
      const k=stride*count++,cx=-(1+Math.cos(arc))*.5*r;
      for(let i=0;i<=sides;i++){
        const phi=arc*(2*i/sides-1),x=cap?cx:-r*Math.cos(phi),z=cap?0:r*Math.sin(phi);

        xyz.setXYZ(k+i,ux*x-uz*z,y,uz*x+ux*z);
      }

      xyz.copyAt(k+sides+1,xyz,k);xyz.copyAt(k+sides+2,xyz,k+sides);
    }
    const H=spec.height,at=y=>model.radiusAt(spec,y)*.994;
    // With a small slope and a straight bore, shear just the free surface.
    // This preserves its circular contact line as the last slosh decays and
    // avoids repeated section integration during ordinary hand motion.
    const height=model.levelAt(spec,ml);
    const tiltDepth=ny>0?at(height)*hyp/ny:Infinity;
    const roundTop=!spec.profile&&ny>0&&tiltDepth<.85*Math.min(height-base,H-height-.004);
    if(hyp<.0001&&ny<0){
      // A stoppered inverted flask contains exactly the original charge.
      // Its *air* volume is the upright empty space above the liquid.
      const max=spec.profile?spec.profile.at(-1).total*Math.PI/full:
        spec.capacity*(H-base)/(H-base-.016);
      const y=model.levelAt(spec,Math.max(0,max-ml));
      ring(y,0);ring(y,at(y));
      for(const k of knots)if(k>y)ring(k,at(k));
      ring(H,0);
    }else if(hyp<.0001||roundTop){
      const level=height,gap=H-level-tiltDepth,depth=level-base-tiltDepth;
      const lip=Math.min(.0036,gap*.65,depth*.3);
      ring(base,0);
      for(const y of knots)if(y<level+lip)ring(y,at(y));
      const r=at(level+lip),topStart=count*stride;
      ring(level+lip,r);ring(level+lip*.1,r*.94);
      ring(level,r*.76);ring(level,0);
      if(roundTop&&hyp>0){
        for(let i=topStart;i<count*stride;i++)
          xyz.setY(i,xyz.getY(i)-(nx*xyz.getX(i)+nz*xyz.getZ(i))/ny);
      }
    }else{
      let low=-H-spec.r,high=H+spec.r;
      const cut=(y,r,l)=>Math.acos(clamp((y*ny-l)/(r*Math.max(.0000001,hyp)),-1,1));
      const target=ml*full;
      for(let step=0;step<17;step++){
        const mid=(low+high)/2;
        let volume=0;
        for(const {r,y,weight} of sections){
          const arc=cut(y,r,mid);volume+=weight*(arc-.5*Math.sin(2*arc));
        }
        if(volume<target)low=mid;else high=mid;
      }
      // During inversion the rim is below the liquid; clamping to rim
      // height would make the entire bulb appear to drain through the plug.
      const level=hyp<.12&&ny>0&&model.levelAt(spec,ml)>base+spec.r*hyp?
        model.levelAt(spec,ml)*ny:high;
      // Insert exact tangent rows plus subdivisions inside the partial
      // bands. Tiny tilt angles must not turn into a staircase.
      const cuts=[...knots];
      for(let j=1;j<knots.length;j++){
        const l=knots[j-1],u=knots[j];
        for(const sign of [-1,1]){
          const p=l*ny+sign*at(l)*hyp-level,q=u*ny+sign*at(u)*hyp-level;
          if(p*q<0)cuts.push(l+(u-l)*p/(p-q));
        }
      }
      cuts.sort((a,b)=>a-b);
      // Allocate rows by angular coverage instead of section thickness.
      // A band only a fraction of a millimetre high can still span 180°.
      const add=(y,cap=false)=>ring(y,at(y),cut(y,at(y),level),cap);
      add(base,true);
      for(let j=1;j<cuts.length;j++){
        const l=cuts[j-1],u=cuts[j],mid=(l+u)/2;
        const partial=Math.abs(mid*ny-level)<at(mid)*hyp;
        const angle=Math.abs(cut(l,at(l),level)-cut(u,at(u),level));
        const n=partial?2+Math.ceil((u-l)/(H-base)*8+angle/Math.PI*sides*.45):1;
        for(let i=0;i<n;i++){
          const t=i/n;
          add(l+(u-l)*(angle>1?.5-.5*Math.cos(Math.PI*t):t));
        }
      }
      add(H);add(H,true);
    }
    // Unlit liquid needs only the active rows. No offscreen passes.
    xyz.needsUpdate=true;
    geometry.setDrawRange(0,(count-1)*(sides+1)*6);
  }
  return {mesh,show};
}

// A quasi-static spill table. At each angle, integrate the circular
// segments below the LOW rim, then invert once per rendered sample. The
// existing experiment still decides how much can move and how long it takes.
const spillTables=new WeakMap();
export function spillAngle(spec,ml,G){
  let table=spillTables.get(spec);
  if(!table){
    const bottom=spec.profile?.[0].y??.034,H=spec.height,lip=G.radiusAt(spec,H);
    const unit=spec.profile?spec.profile.at(-3).total*Math.PI/spec.nominal:
      Math.PI*lip*lip*(H-bottom-.016)/spec.capacity;
    const sections=64,dy=(H-bottom)/sections;
    table=new Float64Array(97);
    const radii=Array.from({length:sections},(_,j)=>G.radiusAt(spec,bottom+(j+.5)*dy));
    for(let i=0;i<table.length;i++){
      const cot=i?1/Math.tan(Math.PI*i/96):1e7;
      let volume=0;
      for(let j=0;j<sections;j++){
        const r=radii[j],q=clamp(((sections-j-.5)*dy*cot-lip)/r,-1,1);
        volume+=r*r*(Math.acos(-q)+q*Math.sqrt(1-q*q));
      }
      table[i]=volume*dy/unit;
    }
    spillTables.set(spec,table);
  }
  let low=0,high=96;
  while(high-low>1){
    const mid=(high+low)>>1;
    if(table[mid]>ml)low=mid;else high=mid;
  }
  const span=table[low]-table[high];
  const fraction=span?clamp((table[low]-ml)/span,0,1):0;
  return (low+fraction)*Math.PI/96;
}
