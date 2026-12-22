import * as T from './vendor/three.module.min.js';

// Simulate a clear centre, grazing reflections and fixture strips in the
// existing forward pass. No screen-copy, transmission buffer or depth pass.
export function glassFinish(stock=false){
  const mat=new T.MeshStandardMaterial({
    color:stock?0xb6cacc:0xd9ecfe,metalness:.025,roughness:.17,transparent:true,
    opacity:stock?.24:.14,depthWrite:false,side:T.DoubleSide
  });
  mat.name=stock?'Stock glass · High':'Service glass · High';
  mat.forceSinglePass=true;
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float grazing=1.0-clamp(abs(dot(eye,normal)),0.,1.);
      float rim=grazing*grazing;
      vec3 reflected=reflect(-eye,normal)*mat3(viewMatrix);
      float vertical=abs(reflected.x+.35*reflected.z);
      float ribbon=(1.-smoothstep(.027,.110,vertical))*
                   smoothstep(-.52,.12,reflected.y)*(1.-smoothstep(.6,.94,reflected.y));
      float edgeLight=rim*.54+ribbon*.47;
      outgoingLight=mix(outgoingLight,vec3(.65,.83,.97),edgeLight);
      diffuseColor.a=min(.76,diffuseColor.a+.37*rim+.22*ribbon);
      #include <opaque_fragment>
    `);
  };
  return mat;
}

// The calibrated centre and bottom stay at +/-.5. Only the narrow bead
// against a straight beaker wall rises. Glassware.levelAt still sets scale.
export function beakerFill(radius){
  const rows=[[0,-.5,.72],[.95,-.5,.76],[1,-.484,.87],[1,.482,1],[1,.517,1.36],
    [.975,.51,1.28],[.945,.503,.83],[.89,.5,1.08],[.64,.5,1.15],[0,.5,1.11]];
  const g=new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(radius*r,y)),32);
  const color=[];
  for(let i=0;i<g.attributes.position.count;i++){
    const t=rows[i%rows.length][2];color.push(t,t,t);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  return g;
}

// Bake one off-centre arc for all stationary filled glass. Keep the centre
// subdued so a table mark or a paper label remains readable.
function glint(h){
  const map=h.tex(128,128,(c,w,H)=>{
    const pixels=c.createImageData(w,H);
    for(let row=0;row<H;row++)for(let col=0;col<w;col++){
      const x=(col-64)/44-.19,y=(row-64)/44+.09;
      const d=Math.hypot(x,y*1.19)+.033*Math.sin(6*y);
      const lobe=Math.min(1,Math.max(0,.48+x*.74-y*.42));
      const band=(center,width)=>Math.exp(-(((d-center)/width)**2));
      const a=(.32*band(.95,.21)+.68*band(.955,.044)+.32*band(1.08,.073))*lobe;
      pixels.data.set([255,234,201,Math.round(230*a)],4*(row*w+col));
    }
    c.putImageData(pixels,0,0);
  });
  const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    map,toneMapped:false});
  const geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  return {material,geometry};
}

export function benchOptics(h,pieces,specs){
  let walls,stamp,mode='original',active=false;
  const glass=[],cups=[],reflections=[];
  function lighting(name){
    mode=name;
    if(stamp)stamp.material.opacity=name==='daylight'?.46:name==='night'?.115:name==='dusk'?.185:.24;
  }
  function setup(){
    walls=glassFinish();
    for(const [id,p] of Object.entries(pieces)){
      const spec=specs[id];
      if(spec.chl||spec.shape==='cell')continue;
      p.group.traverse(m=>{
        if(m.material?.name==='Service vessel glass')glass.push([m,m.material]);
      });
      if(spec.shape==='beaker'){
        const {geometry,material}=p.water;
        const wet=material.clone();wet.vertexColors=true;wet.name='Beaker meniscus';
        cups.push([p.water,geometry,material,beakerFill(geometry.parameters.radiusTop),wet]);
      }
      if(!['beaker','flask'].includes(spec.shape)||spec.tag)continue;
      let arc;
      function update(vessel,ml,moving){
        const rests=!moving&&ml>0&&p.water.visible&&vessel.slot==='table'&&vessel.point&&
          Math.abs(p.group.rotation.z)<.001&&Math.abs(vessel.point.y-p.group.position.y-(spec.shape==='beaker'?.010:.013))<.003;
        if(!rests){if(arc)arc.visible=false;return;}
        if(!arc){
          if(!stamp){stamp=glint(h);lighting(mode);}
          arc=new T.Mesh(stamp.geometry,stamp.material);
          arc.name='Bench caustic';arc.renderOrder=-1;arc.raycast=()=>{};
          arc.scale.setScalar(2.91*spec.r);arc.position.y=spec.shape==='beaker'?.011:.014;
        }
        if(!arc.parent)p.group.add(arc);
        arc.visible=true;
      }
      reflections.push({p,update,detach(){arc?.removeFromParent();}});
    }
  }
  function reset(){
    for(const r of reflections)r.detach();
  }
  function setHigh(high){
    if(high===active)return;
    active=high;
    if(high&&!walls)setup();
    for(const [m,original] of glass)m.material=high?walls:original;
    for(const [m,geometry,material,shape,wet] of cups){
      const next=high?wet:material;
      next.color.copy(m.material.color);m.material=next;
      m.geometry=high?shape:geometry;
    }
    if(!high)reset();
    for(const r of reflections)r.p.reflection=high?r.update:null;
  }
  return {setHigh,lighting,reset};
}
