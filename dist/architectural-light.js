// All calculations are in metres. Keep the architectural lighting local to
// the receiving material. No screen-space overlay or second scene render.
import * as T from './vendor/three.module.min.js';

const common=`
  varying vec3 sitePoint;
  float falloff(vec2 v){return exp(-dot(v,v));}
  float strip(float x,float r,float blur){return 1.-smoothstep(r,r+blur,abs(x));}
`;
// Fixed sun projection from the real entrance canopy; no shadow map pass.
const campusWall=`
    if(campusDay>.5){
      vec3 q=sitePoint;
      float face=smoothstep(.36,.88,siteNormal.x);
      float shell=(1.-smoothstep(.14,.30,abs(q.x-20.2)))*
        smoothstep(2.35,2.48,q.z)*(1.-smoothstep(10.5,10.68,q.z))*face;
      if(shell>.001){
        float toCanopy=(-1.212-q.y)/.75;
        vec2 hit=q.xz+vec2(.79,.37)*toCanopy;
        float canopy=smoothstep(.0,.095,toCanopy)*smoothstep(20.10,20.29,hit.x)
          *(1.-smoothstep(22.47,22.68,hit.x))*strip(hit.y-4.50,1.26,.14);
        float lintel=(strip(q.z-6.43,.93,.079)+strip(q.z-8.94,1.23,.075))*
          (strip(q.y+.88,.038,.18)+strip(q.y-.025,.04,.20));
        outgoingLight*=mix(vec3(1.),vec3(.83,.78,.70),shell);
        outgoingLight*=mix(vec3(1.),vec3(.46,.55,.72),shell*min(1.,canopy+.48*lintel));
      }
    }`;
const finishes={
  labWall:`
    vec3 p=sitePoint;
    if(p.z< -2.65){
      vec2 d=abs(p.xy-vec2(-2.25,2.61))-vec2(1.76,1.25);
      float distanceToSash=length(max(d,vec2(0.)));
      float bounce=exp(-distanceToSash*1.62);
      float wash=strip(p.x+2.25,1.69,.37)*exp(-abs(p.y-3.93)*5.3);
      outgoingLight=(outgoingLight+diffuseColor.rgb*(vec3(.10,.34,.78)*bounce+
        vec3(1.58,.74,.24)*wash))*(.48+.52*smoothstep(0.,.18,distanceToSash));
    }`,
  epoxy:`
    vec3 ray=reflect(normalize(sitePoint-cameraPosition),vec3(0,1,0));
    vec2 at=sitePoint.xy+ray.xy*(-2.72-sitePoint.z)/min(-.001,ray.z);
    float glass=strip(at.x+2.25,1.46,.58)*strip(at.y-2.61,.98,.67);
    float post=strip(at.x+2.25,.02,.32);
    outgoingLight+=vec3(.027,.058,.090)*glass*(1.-.84*post)*smoothstep(0.,.55,-ray.z);`,
  terrazzo:`
    vec2 p=sitePoint.xz;
    float edge=min(min(20.12-p.x,p.x-5.1),min(p.y-2.5,10.5-p.y));
    if(p.y>6.15&&p.x>8.78) edge=min(edge,p.x-8.78);
    if(p.x>10.58&&p.x<14.05&&p.y<2.9)edge=.45;
    if(p.y>3.85&&p.y<5.16&&p.x>19.5)edge=.42;
    float ao=(1.-.75*exp(-max(edge,0.)*7.))*(1.-.78*falloff((p-vec2(13.94,10.17))/vec2(1.24,.44)));
    ao*=1.-.74*falloff((p-vec2(10.11,9.87))/vec2(.46,.38));
    ao*=1.-.74*falloff((p-vec2(16.10,9.85))/vec2(.46,.38));
    ao*=1.-.74*falloff((p-vec2(12.23,9.99))/vec2(.46,.38));
    float spill=falloff((p-vec2(9.44,8.23))/vec2(1.3,1.79));
    float lane=strip(p.x-14.5,4.,2.)*strip(p.y-5.2,.53,2.);
    vec3 ray=reflect(normalize(sitePoint-cameraPosition),vec3(0,1,0));
    vec2 hp=p+ray.xz*(3.80/max(.05,ray.y));
    float b=.13+.25*min(1.,length(sitePoint-cameraPosition)/6.);
    float glint=strip(hp.x-14.4,5.1,.63)*(strip(hp.y-3.84,.025,b)+strip(hp.y-6.70,.025,b));
    float hoop=0.;
    vec2 ceiling=p+ray.xz*2.85/max(.05,ray.y);
    hoop+=strip(length(ceiling-vec2(16.28,8.07))-.892,.014,b);
    hoop+=strip(length(ceiling-vec2(12.91,7.83))-.84,.014,b);
    float daylight=strip(p.x-14.,4.,.6)*exp(-abs(10.5-p.y)*.66);
    float bays=strip(mod(p.x-9.30,3.22)-1.44,.89,.58);
    outgoingLight=outgoingLight*vec3(.83,.87,.97)+diffuseColor.rgb*(
      vec3(1.,.55,.24)*(spill*1.3+lane*.48)+vec3(.21,.56,1.24)*daylight*bays);
    outgoingLight=(outgoingLight+vec3(.108,.060,.026)*(glint+.72*hoop))*ao;`,
  lobby:`
    vec3 p=sitePoint+vec3(0,4.215,0);
    float h=min(abs(p.y),abs(4.02-p.y));
    float wall=strip(p.z-2.52,.18,.28);
    float beam=strip(p.x-15.97,.57,.66)*strip(p.y-2.54,.21,1.6);
    float bounce=strip(p.z-10.55,.35,1.5)*strip(p.x-14.,3.9,1.3);
    outgoingLight=(outgoingLight+diffuseColor.rgb*(vec3(.99,.51,.2)*wall*beam+vec3(.05,.26,.59)*bounce))
        *(.56+.44*smoothstep(0.,.51,h))*(1.-.33*exp(-abs(p.x-20.11)*8.)*wall);`,
  stair:`
    vec3 p=sitePoint;
    float foot=-2.115+(p.z+2.04)*.47085;
    float side=min(abs(p.x-17.12),abs(p.x-18.47));
    float delta=p.y-foot;
    float light=strip(p.z-.32,1.78,.62);
    float wash=light*exp(-abs(delta-.81)*2.22)*strip(p.x-17.12,.13,.36);
    float toe=exp(-abs(delta)*3.2)*strip(p.x-17.12,.14,.43)*light;
    float ao=1.-.61*exp(-side*11.)*strip(delta,.06,.29);
    float blue=strip(p.x-19.9,1.4,1.1)*strip(p.y,2.6,.64);
    outgoingLight=ao*(outgoingLight+diffuseColor.rgb*(vec3(1.,.46,.15)*(wash*2.7+toe*1.2)
        +vec3(.08,.26,.49)*blue));`
};
export function finish(material,key,campusDay){
  material.customProgramCacheKey=()=> 'wing-'+key+(campusDay?'-campus':'');
  material.onBeforeCompile=s=>{
    const extra=campusDay?'varying vec3 siteNormal;\n':'';
    if(campusDay)s.uniforms.campusDay=campusDay;
    s.vertexShader=extra+'varying vec3 sitePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsitePoint=(modelMatrix*vec4(position,1.)).xyz;'+
        (campusDay?'siteNormal=normalize(mat3(modelMatrix)*normal);':''));
    s.fragmentShader=extra+(campusDay?'uniform float campusDay;\n':'')+common+
      s.fragmentShader.replace('#include <opaque_fragment>',(finishes[key]??'')+
        (campusDay?campusWall:'')+'\n#include <opaque_fragment>');
  };
  return material;
}

// Reflect the viewing ray into simplified ceiling, transom and light
// geometry. Highlights move across the pane as the observer walks past.
export function glazing(room){
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{entryClarity:{value:0}},
    vertexShader:`varying vec3 sitePoint,axis;
      void main(){axis=normalize(mat3(modelMatrix)*normal);
      vec4 p=modelMatrix*vec4(position,1.); sitePoint=p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:common+`
      varying vec3 axis;
      uniform float entryClarity;
      void main(){
        vec3 p=sitePoint,eye=normalize(p-cameraPosition);
        vec3 r=reflect(eye,normalize(axis));
        float fres=pow(1.-abs(dot(eye,axis)),3.);
        float up=max(.001,r.y);
        float line=0.,pane=0.;
        ${room==='lab'?`
          vec2 at=p.xz+r.xz*(4.36-p.y)/up;
          line=(strip(at.y-.27,.046,.038)+strip(at.y-4.2,.046,.052))
              *strip(abs(at.x+.38)-1.77,1.14,.042);
          vec2 rear=p.xy+r.xy*(8.3-p.z)/max(.01,r.z);
          pane=strip(rear.y-2.19,1.,.12)*strip(mod(rear.x,2.8)-1.4,1.25,.04)*.38;
          line+=strip(length(p.xz+r.xz*(2.6-p.y)/up-vec2(-.45,.16))-.32,.047,.021);
        `:`
          vec2 at=p.xz+r.xz*(-.42-p.y)/up;
          line=strip(at.x-14.41,5.1,.05)*(strip(at.y-3.84,.023,.023)+strip(at.y-6.70,.023,.023));
          vec2 opp=p.xy+r.xy*(2.5-p.z)/min(-.02,r.z);
          pane=strip(opp.x-12.32,1.68,.09)*strip(opp.y+2.69,1.24,.04);
          if(p.x>19.8&&p.z<2.43){
            vec2 side=p.yz+r.yz*(17.12-p.x)/min(-.02,r.x);
            line=strip(side.x-.47*side.y+.37,.018,.017)*strip(side.y-.19,2.,.09);
            pane=strip(side.y-.2,1.95,.03)*.55;
          }
        `}
        float shine=min(1.,line);
        vec3 glass=mix(vec3(.122,.22,.35),vec3(.56,.44,.31),pane);
        float opacity=min(.43,.053+.25*fres+.081*pane+.16*shine);
        ${room==='entry'?'opacity*=1.-.60*entryClarity*smoothstep(17.8,20.0,p.x);':''}
        gl_FragColor=vec4(mix(glass,vec3(1.,.78,.51),shine),opacity);
        #include <colorspace_fragment>
      }`
  });
  mat.forceSinglePass=true;
  return mat;
}
