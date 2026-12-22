import * as T from './vendor/three.module.min.js';
import {ironTags} from './stock-catalog.js?v=190';
import {glassFinish} from './bench-optics.js?v=1';

// Illustrations only. The catalogue, not a package or its colour, owns
// identity, labels and eligibility for transfers. Unknown stock stays sealed.
const clear=new Set(['Water','Ethanol','Ethanol 50% (v/v)','Isopropanol','Glycerol',
  'Propylene glycol','Ethyl acetate','Cyclohexane']);
const crystals=new Set(['Sodium chloride','Sea salt','Potassium chloride','Epsom salt',
  'Glucose','Fructose','Sucrose','Maltose','Citric acid']);
const starch=new Set(['Rice starch','Potato starch','Corn starch']);
const dye={Tartrazine:0xe5b440,Erioglaucine:0x3094ba,'Chlorophyll a 6 ppm':0x76a382,
  'Iodine tincture 2%':0x9d5430};
const powder={Curcumin:0xecad32,'Fe standard':0xa6be85,'Fe unknown':0xa6be85};
export function packaging(item){
  const {name,liquid,shelf}=item;
  if(item.bag)return null;
  if(liquid||clear.has(name))return {wide:false,fill:'liquid',color:dye[name]??0xbcd8dc};
  if(ironTags[name]||name==='Curcumin'||crystals.has(name)||starch.has(name))
    return {wide:true,fill:crystals.has(name)?'grain':'powder',color:powder[name]??0xe4ddd3};
  const wide=!['Solvents','Acids'].includes(shelf?.category);
  return {wide,fill:null,amber:!wide||['Indicators','Colors','Optics','Vitamins'].includes(shelf?.category)};
}

function turn(points,n=28){
  return new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),n);
}

// A turned lip and a ribbed grip share one draw. Fold the flutes into the
// existing lid silhouette rather than adding a ring of individual meshes.
function lid(){
  const points=[[0,-.028],[.059,-.028],[.063,-.026],[.063,-.021],[.06,-.019],
    [.064,-.017],[.064,.022],[.062,.026],[.055,.028],[0,.028]];
  const geom=turn(points,80),p=geom.attributes.position;
  for(let i=1;i<80;i+=2)for(const j of [5,6]){
    const k=i*points.length+j;
    p.setX(k,p.getX(k)*.963);p.setZ(k,p.getZ(k)*.963);
  }
  geom.computeVertexNormals();
  return geom;
}
function shell(wide,short){
  const end=short?.188:.254,r=short?.083:wide?.072:.048;
  const wall=[[.0,.006],[.061,.006],[.078,0],[.088,.002],[.094,.009],[.094,.014],
    [.092,.016],[.094,.019],[.094,short?.174:.182],[.092,short?.18:.199]];
  if(!short)wall.push([.084,.209],[r+.008,.222],[r,.231],[r+.004,.234],[r,.237]);
  wall.push([r,end-.004],[r+.002,end],[r-.004,end],[r-.004,end-.008]);
  return turn(wall).translate(0,short?-.094:0,0);
}
function filling(kind,short){
  if(kind==='liquid')return turn([[0,.009],[.081,.011],[.088,.019],[.088,.176],
    [.087,.174],[.084,.172],[.075,.171],[0,.171]]);
  const top=short?.142:.15;
  const g=turn([[0,.009],[.083,.012],[.088,.02],[.088,top],[.074,top+.004],
    [.046,top+.011],[.02,top+.013],[0,top+.014]],24);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)>.1){
    const x=p.getX(i),z=p.getZ(i);
    p.setY(i,p.getY(i)+.084*x+.042*z+Math.sin(x*265+z*92)*(kind==='grain'?.0026:.0007));
  }
  g.computeVertexNormals();return g;
}

function appearance(mesh,geometry,material){
  mesh.geometry=geometry;mesh.material=material;
}
function baseline(mesh){
  const {geometry,material,raycast}=mesh;
  return ()=>{
    appearance(mesh,geometry,material);
    mesh.raycast=raycast;
  };
}

// Preserve the original staged and carried mesh contacts across quality
// changes, including an existing no-op raycast on a held object.
function keepPick(mesh){
  if(mesh.raycast!==T.Mesh.prototype.raycast)return;
  const shape=mesh.geometry,mat=mesh.material;
  mesh.raycast=function(ray,hits){
    const g=this.geometry,m=this.material;
    try{
      appearance(this,shape,mat);
      T.Mesh.prototype.raycast.call(this,ray,hits);
    }finally{appearance(this,g,m);}
  };
}

export function stockFinish(){
  const cache=new Map();
  function share(key,create){
    if(!cache.has(key))cache.set(key,create());
    return cache.get(key);
  }
  const coat=(color,r=.43)=>share(color,()=>new T.MeshStandardMaterial({color,roughness:r,metalness:.05}));
  function dress(item,body,cover,wrap,short){
    const {wide,fill,color,amber}=packaging(item);
    const undo=[body,cover,wrap].map(baseline);
    keepPick(body);keepPick(cover);keepPick(wrap);
    const material=fill?share('glass',()=>glassFinish(true)):coat(amber?0x664033:0xb6b3b5,.25);
    appearance(body,share('wall'+wide+short,()=>shell(wide,short)),material);
    const cap=short?0x4a3840:wide?0x3c494e:0x354364;
    appearance(cover,share('lid',lid),coat(cap));
    wrap.geometry=share('print',()=>new T.CylinderGeometry(.0952,.0952,.112,36,1,true,-1.25,2.5));
    let content;
    if(fill){
      const inside=fill==='liquid'?share('fill'+color,()=>new T.MeshBasicMaterial({
        color,transparent:true,opacity:color===0xbcd8dc?.55:.84,depthWrite:false
      })):coat(color,.9);
      content=new T.Mesh(share(fill+short,()=>filling(fill,short)),inside);
      content.name='Stock contents';content.raycast=()=>{};
      content.renderOrder=1;body.parent.add(content);
      body.renderOrder=2;
    }
    return ()=>{content?.removeFromParent();body.renderOrder=0;for(const fn of undo)fn();};
  }
  return {dress};
}

// The four teaching stocks keep their label textures, targets and exact
// original pose. Detail geometry is allocated only on first use in High.
export function teachingStock(body,cover,label,r,h){
  const restore=[body,cover,label].map(baseline);
  let detail;
  return high=>{
    if(!high){for(const fn of restore)fn();return;}
    if(!detail){
      detail={
        body:turn([[0,0],[r*.84,0],[r*.96,.007],[r,.018],[r,h*.77],[r*.94,h*.83],
          [r*.67,h*.9],[r*.61,h*.93],[r*.61,h],[0,h]]).translate(0,-h/2,0),
        cap:lid().scale(.72*r/.064,1,.72*r/.064),
        wrap:new T.CylinderGeometry(r+.001,r+.001,h*.30,28,1,true,-.92,1.84).translate(0,0,-r-.001)
      };
    }
    keepPick(body);keepPick(cover);keepPick(label);
    body.geometry=detail.body;cover.geometry=detail.cap;label.geometry=detail.wrap;
  };
}
