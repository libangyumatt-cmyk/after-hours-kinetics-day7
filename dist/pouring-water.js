import * as T from './vendor/three.module.min.js';

// A single pouring vessel can be in motion. Cut each horizontal ring of
// its interior by the same world-level water plane, then join the rings.
export function pouringWater(material,model){
  const slices=32,sides=28;
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array((slices+3)*sides*3),3);
  geometry.setAttribute('position',positions);
  const indices=[];
  for(let row=0;row<slices+2;row++){
    for(let i=0;i<sides;i++){
      const a=row*sides+i,b=row*sides+(i+1)%sides;
      indices.push(a,a+sides,b,b,a+sides,b+sides);
    }
  }
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,material.clone());
  mesh.material.side=T.DoubleSide;
  mesh.frustumCulled=false;mesh.renderOrder=2;
  function show(group,spec,ml){
    if(mesh.parent!==group)group.add(mesh);
    mesh.visible=true;
    const {height,shape,r,capacity}=spec;
    const bottom=spec.profile?.[0].y??.034;
    const sin=Math.max(1e-8,Math.sin(group.rotation.z)),cos=Math.cos(group.rotation.z);
    const rings=[];
    let volume=0;
    for(let i=0;i<=slices;i++){
      const y=bottom+(height-bottom)*i/slices;
      const radius=model.radiusAt(spec,y);
      rings.push({y,radius});
      volume+=Math.PI*radius*radius;
    }
    // Circular segment area is monotone in the plane height.
    const angle=(level,{y,radius})=>Math.acos(T.MathUtils.clamp((y*cos-level)/(radius*sin),-1,1));
    const desired=volume*ml/(spec.profile?spec.nominal*spec.profile.at(-1).total/spec.profile.at(-3).total:capacity);
    let low=-height-r,high=height+r;
    for(let step=0;step<14;step++){
      const level=(low+high)/2;
      let filled=0;
      for(const ring of rings){
        const arc=angle(level,ring);
        filled+=ring.radius**2*(arc-Math.sin(2*arc)/2);
      }
      if(filled<desired)low=level;
      else high=level;
    }
    for(let row=0;row<slices+3;row++){
      const ring=rings[T.MathUtils.clamp(row-1,0,slices)];
      const arc=angle(high,ring);
      for(let i=0;i<sides;i++){
        const a=arc*(2*i/(sides-1)-1);
        const cap=row===0||row===slices+2;
        const x=cap?-(1+Math.cos(arc))/2:-Math.cos(a);
        positions.setXYZ(row*sides+i,ring.radius*x,ring.y,cap?0:ring.radius*Math.sin(a));
      }
    }
    positions.needsUpdate=true;
  }
  return {mesh,show};
}
