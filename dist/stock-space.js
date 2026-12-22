import * as T from './vendor/three.module.min.js';
import {axis,arrivalX} from './stock-catalog.js?v=190';

// Both camera paths share the same numeric coordinates in the short throat.
// Beyond it the stock camera walks its own scene. No building object or
// building light belongs to this scene, even on the longest shelf layout.
const seam=4.766;
const closedAt=arrivalX-.035;
export function shutterAt(x){
  return T.MathUtils.smoothstep(x,4.905,closedAt);
}

// From the lab side only, write a border into the fresh depth buffer.
// The lab colour is preserved outside the frame. A held bottle closer
// than the opening still draws in front of it.
function aperture(){
  const vertices=[];
  function strip(l,r,b,t){
    vertices.push(seam,b,l,seam,b,r,seam,t,l, seam,t,l,seam,b,r,seam,t,r);
  }
  const left=axis-.657,right=axis+.657;
  strip(-100,left,-100,100);strip(right,100,-100,100);
  strip(left,right,-100,.018);strip(left,right,2.44,100);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  const mask=new T.Mesh(geometry,new T.MeshBasicMaterial({colorWrite:false}));
  mask.name='Reagent opening · depth border';
  mask.raycast=()=>{};
  // Sort before all opaque shelf hardware, including nested groups.
  mask.renderOrder=-10;
  return mask;
}

// A single baked panel texture belongs to the cabinet. Repeat it down
// the telescoping side rails so the seams move with the travelling back.
function liner(h){
  const map=h.tex(256,256,(c,w,H)=>{
    const wash=c.createLinearGradient(0,0,0,H);
    for(const [t,color] of [[0,'#353341'],[.046,'#d2c5bd'],[.065,'#a8a3b7'],[.23,'#817d94'],[.8,'#685f78'],[.97,'#454254'],[1,'#373447']])
      wash.addColorStop(t,color);
    c.fillStyle=wash;c.fillRect(0,0,w,H);
    for(const x of [0,128]){
      c.fillStyle='#353343';c.fillRect(x,0,2,H);
      c.fillStyle='#aaa3b375';c.fillRect(x+2,0,1,H);
      for(const y of [25,217])for(let i=0;i<4;i++){
        c.fillStyle='#353344';c.fillRect(x+38,y+3*i,54,1.5);
        c.fillStyle='#cec9e045';c.fillRect(x+38,y+3*i+1.5,54,.8);
      }
    }
    for(const y of [11,240]){
      c.fillStyle='#373543';c.fillRect(0,y,w,6);
      c.fillStyle=y===11?'#fff3d4':'#b1a0bf';c.fillRect(0,y+1,w,1.9);
    }
  });
  map.wrapS=T.RepeatWrapping;
  function material(texture){
    return h.std(0xeeeaff,.08,.66,{map:texture,emissiveMap:texture,emissive:0x86859b});
  }
  const jamb=material(map);
  function rails(count){
    const texture=map.clone();texture.repeat.x=count;texture.needsUpdate=true;
    return material(texture);
  }
  return {jamb,rails};
}

export function stockSpace(h,facade,doors,hand){
  const {world,box,std,flat,steel}=h;
  const scene=new T.Scene();
  scene.name='Reagent inventory';
  scene.fog=new T.Fog(0x282635,13,30);
  const fill=new T.HemisphereLight(),key=new T.DirectionalLight();
  key.position.set(-3,5,1.5);
  scene.add(fill,key);
  function lighting(mode){
    const day=mode==='daylight',night=mode==='night',late=mode==='dusk';
    fill.color.setHex(day?0xd3e5ff:night?0xc2cdec:0xd6d4ed);
    fill.groundColor.setHex(day?0xb7a595:0x827989);
    fill.intensity=day?2.45:night?1.48:late?2.04:1.87;
    key.color.setHex(day?0xffebd2:night?0xd9e3ff:0xffe5d3);
    key.intensity=day?1.54:night ? .96 : 1.28;
  }
  lighting('original');
  const trim=std(0x494654,.26,.54),panel=std(0x6c687f,.18,.47);
  const seamLight=flat(0xd4caeb,{toneMapped:false});
  const pivots=new T.Group();
  pivots.position.copy(facade.position);pivots.quaternion.copy(facade.quaternion);
  const border=aperture();
  scene.add(pivots,border);
  // A shallow sleeve bridges the hinged front and the telescoping rails.
  // Its rear-facing shutters part again before the eye reaches the sill.
  const leaves=[];
  for(const sign of [-1,1]){
    box(.29,2.48,.048,trim,4.91,1.22,axis+sign*.678,scene,false);
    const leaf=new T.Group();
    leaf.position.x=4.79;
    leaf.name='Return shutter';
    scene.add(leaf);
    box(.028,2.44,.665,panel,0,1.224,0,leaf,false);
    box(.01,2.435,.034,steel,.018,1.224,-sign*.311,leaf,false);
    box(.012,1.99,.008,seamLight,.024,1.224,-sign*.302,leaf,false);
    for(const y of [.21,2.23])box(.014,.012,.53,trim,.016,y,0,leaf,false);
    leaves.push({leaf,sign});
  }
  for(const y of [-.023,2.48])box(.29,.08,1.36,trim,4.91,y,axis,scene,false);
  const enclosed=camera=>camera.position.x>=closedAt;
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),v=new T.Vector3();
  const opening=new T.Box3(new T.Vector3(seam,.018,axis-.657),new T.Vector3(seam,2.44,axis+.657));
  const bounds=new T.Box2(),size=new T.Vector2(),oldClip=new T.Vector4();
  let joined=false,lab=true,stock=false,clip=false;
  // A sealed aisle never looks into the building. At the sill the door
  // can be off-screen, fill the entire image, or occupy only part of it.
  function coverage(camera){
    lab=!enclosed(camera);stock=true;clip=false;
    if(!lab)return;
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const {x,y,z}=camera.position;
    const e=camera.projectionMatrix.elements;
    // Looking straight through the sill within a few millimetres of it,
    // the near plane can cut away the whole aperture. Keep the overlap
    // until the near-plane corners have actually crossed, in either direction.
    const atSill=Math.abs(x-seam)<=camera.near*Math.hypot(1,1/e[0],1/e[5]);
    if(!atSill&&!frustum.setFromProjectionMatrix(matrix).intersectsBox(opening)){
      if(x<seam)stock=false;
      else lab=false;
      return;
    }
    // A tilted view may graze the broad bounding box even when every
    // view ray points away from the opening.
    let full=x<seam&&!atSill,away=true;
    // Require a small margin around all four eye rays. This keeps the
    // actual lab-side jamb, sill and overhead edge in the overlap pass.
    for(const u of [-1,1])for(const w of [-1,1]){
      v.set(u/e[0],w/e[5],-1).applyQuaternion(camera.quaternion);
      if((seam-x)*v.x>=0)away=false;
      const d=(seam-x)/v.x;
      const height=y+d*v.y;
      if(!(d>0&&height>.019&&height<2.439&&Math.abs(z+d*v.z-axis)<.656))full=false;
    }
    if(away){stock=x>=seam;lab=!stock;return;}
    if(full){lab=false;return;}
    if(x>=seam||atSill)return;
    bounds.makeEmpty();
    for(const h of [.018,2.44])for(const side of [-1,1]){
      v.set(seam,h,axis+side*.657);
      if(v.applyMatrix4(camera.matrixWorldInverse).z>=-camera.near)return;
      bounds.expandByPoint(v.applyMatrix4(camera.projectionMatrix));
    }
    bounds.min.clampScalar(-1,1);bounds.max.clampScalar(-1,1);
    clip=true;
  }
  function update(open,camera){
    if(joined!==open){
      joined=open;
      (joined?pivots:facade).add(...doors);
    }
    if(open)coverage(camera);
    else{lab=true;stock=false;}
    const parent=stock?scene:world;
    if(hand.parent!==parent)parent.add(hand);
    if(!joined)return;
    const x=camera.position.x,amount=shutterAt(x);
    border.visible=x<seam;
    // When paused flush with the jamb the eye's near plane can cut
    // the border. Keep the narrow sleeve ahead of that plane.
    border.position.x=Math.max(0,x+camera.near+.002-seam);
    for(const {leaf,sign} of leaves){
      leaf.visible=amount>0;
      leaf.position.z=axis+sign*(1.002-.672*amount);
    }
  }
  const background=new T.Color(0x24222f);
  function render(renderer,camera){
    if(lab)renderer.render(world,camera);
    if(!stock)return;
    const auto=renderer.autoClear,shadow=renderer.shadowMap;
    const pending=shadow.needsUpdate;
    const crop=clip&&!hand.visible&&renderer.getScissorTest&&!renderer.getScissorTest();
    try{
      shadow.needsUpdate=false;
      scene.background=lab?null:background;
      if(crop){
        // In CSS pixels, rounded outward. Never crop a foreground hand.
        renderer.getScissor(oldClip);renderer.getSize(size);
        const {min,max}=bounds;
        const l=Math.floor((min.x+1)*size.x/2),b=Math.floor((min.y+1)*size.y/2);
        renderer.setScissor(l,b,Math.ceil((max.x+1)*size.x/2)-l,Math.ceil((max.y+1)*size.y/2)-b);
        renderer.setScissorTest(true);
      }
      if(lab){renderer.autoClear=false;renderer.clearDepth();}
      renderer.render(scene,camera);
    }finally{
      if(crop){renderer.setScissor(oldClip);renderer.setScissorTest(false);}
      renderer.autoClear=auto;
      shadow.needsUpdate=pending;
    }
  }
  let lining;
  return {scene,lighting,render,update,enclosed,across:camera=>camera.position.x>=seam,get lining(){return lining??=liner(h);}};
}
