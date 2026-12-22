import * as T from './vendor/three.module.min.js';
import {courtyardWindow as frame} from './exterior.js?v=17';
import {bench} from './lab-walk.js?v=83';

export const lightingModes=['original','dusk','daylight','night'];
export const lightingMode=value=>lightingModes.includes(value)?value:'original';

// Daylight uses the existing rear fill as a broad pool of reflected window
// light. Keep its radius short of the bench so its sun patches stay intact.
export function setDaylightFill(windowLight,rear,day){
  // Longer falloff with nearly the same irradiance at the centre of the mixer.
  windowLight.color.setHex(day?0xffdfa9:0xbaacdf);
  windowLight.distance=day?11.5:8;
  windowLight.intensity=day?25:11;
  if(day){
    rear.position.set(-.48,2.37,5.65);
    rear.color.setHex(0xffdab0);
    rear.intensity=28;
    rear.distance=4;
  }else{
    rear.position.set(.62,2.91,6.90);
    rear.color.setHex(0xffdbbc);
    rear.intensity=10;
    rear.distance=5.6;
  }
}

// Slope per metre into the room. The panes, air and patch of sunlight
// on the actual worktop share one projection, even from the side aisle.
const start=frame.z+.18,run=.87,fall=.80,deskY=1.059;
const half=frame.width/2;
export function projectSun(x,y,z){
  return [x-frame.x-run*(z-start),y+fall*(z-start),z-start];
}

export function buildSunlight(){
  const positions=[],coords=[],weights=[],indices=[];
  // A single transparent draw. Each cross-section is clipped by the scene's
  // existing depth buffer. No camera overlay, noise, shadow pass or render target.
  function quad(corners,weight){
    const i=positions.length/3;
    for(const p of corners){
      positions.push(...p);
      coords.push(...projectSun(...p));
      weights.push(weight);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const left=frame.x-half,right=frame.x+half;
  const {top,bottom}=frame;
  const pane=frame.z+.02;
  // A soft highlight behind the mullion, cropped to the opening.
  quad([[left,bottom,pane],[right,bottom,pane],[right,top,pane],[left,top,pane]],-1);
  const slices=16,reach=(top-deskY)/fall;
  for(let i=0;i<slices;i++){
    const d=reach*(i+.5)/slices,z=start+d,x=left+run*d,r=right+run*d;
    const y0=Math.max(deskY,bottom-d*fall),y1=top-d*fall;
    quad([[x,y0,z],[r,y0,z],[r,y1,z],[x,y1,z]],.32/slices);
  }
  // The hood cutout is open, so follow both halves of the slab exactly.
  for(const [x,r,back] of [[-bench.right,bench.cutX,bench.back],[bench.cutX,bench.right,bench.cutZ]]){
    const y=deskY+.001;
    quad([[x,y,bench.front],[r,y,bench.front],[r,y,back],[x,y,back]],1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('aperture',new T.Float32BufferAttribute(coords,3));
  geometry.setAttribute('weight',new T.Float32BufferAttribute(weights,1));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    uniforms:{bounds:{value:new T.Vector3(half,bottom,top)}},
    vertexShader:`
      attribute vec3 aperture;
      attribute float weight;
      varying vec3 v;
      varying float power;
      void main(){
        v=aperture;
        power=weight;
        if(weight>0.0 && weight<1.0)
          power*=smoothstep(0.1,0.9,cameraPosition.z-position.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      uniform vec3 bounds;
      varying vec3 v;
      varying float power;
      void main(){
        float x=abs(v.x), y=v.y, d=v.z;
        float a;
        if(power<0.0){
          vec2 offset=(v.xy-vec2(0.96,bounds.z-0.24))*vec2(0.93,1.14);
          a=0.17*exp(-dot(offset,offset)*2.1);
        }else{
          bool desk=power>0.5;
          float penumbra=desk?0.085:0.16+d*0.082;
          float edge=min(min(x-0.031,bounds.x-x-0.031),min(y-bounds.y-0.03,bounds.z-y-0.03));
          float pane=smoothstep(0.0,penumbra,edge);
          float shaft=smoothstep(bounds.y+0.2,bounds.z-0.26,y);
          // Concentrate scattered light along the high, sun-facing pane
          // instead of adding an even veil across the whole courtyard.
          float sunward=1.0-smoothstep(0.14,0.74,abs(v.x-0.96));
          float air=power*shaft*(0.74+1.15*sunward)*(1.0-smoothstep(1.3,3.55,d));
          float intensity=desk?0.22*(0.6+0.4*shaft):air;
          a=pane*intensity;
        }
        gl_FragColor=vec4(1.0,0.78,0.51,a);
      }`
  });
  const light=new T.Mesh(geometry,material);
  light.name='Courtyard sunlight';
  light.renderOrder=-1;
  light.raycast=()=>{}; // Light must never block a worktop or a glass vessel.
  return light;
}
