import {eastStop} from './lab-walk.js?v=122';

// Illustrative sealed bottles. A shelf address is a location, never a sample
// or a chemistry identifier. New categories and longer rows need no new mesh.
export const starter=[
  ['Solvents','Water','Ethanol','Isopropanol','Acetone'],
  ['Acids','Acetic acid','Citric acid','Hydrochloric acid','Lactic acid'],
  ['Solvents','Ethyl acetate','Glycerol','Propylene glycol','Cyclohexane'],
  ['Bases','Sodium bicarbonate','Sodium carbonate','Sodium hydroxide','Potassium carbonate'],
  ['Catalysts','Manganese dioxide','Catalase','Amylase','Lactase'],
  ['Indicators','Curcumin','Litmus','Bromothymol blue','Phenol red'],
  ['Sodium salts','Sodium citrate','Sodium acetate','Sodium sulfate','Sodium phosphate'],
  ['Optics','Fluorescein','Riboflavin','Indigo carmine','Tartrazine'],
  ['Sugars','Glucose','Fructose','Sucrose','Maltose'],
  ['Starches','Rice starch','Potato starch','Corn starch','Tapioca'],
  ['Salts','Sodium chloride','Sea salt','Potassium chloride','Epsom salt'],
  ['Carbohydrates','Cellulose','Pectin','Inulin','Agar'],
  ['Amino acids','Glycine','Alanine','Serine','Proline'],
  ['Minerals','Chalk','Quartz','Calcite','Gypsum'],
  ['Colors','Indigo','Carmine','Carotene','Annatto'],
  ['Vitamins','Thiamine','Biotin','Niacin','Ascorbic acid']
];
// X runs into the cabinet. Every rung spans Z, split around the same gap.
export const axis=1.16,start=5.62,gapHalf=.645,rackDepth=.36;
export const previewX=4.00,arrivalX=5.18;
const centreLane=gapHalf-.205,stop=rackDepth/2+.21;
// One source for meshes, collision, search routes and the camera. All three
// cabinets fit the same sixteen addresses without paging the starter stock.
function geometry(count,offset,pitch,rackWidth,standOff){
  const rowX=i=>start+offset+i*pitch;
  const nearest=x=>Math.max(0,Math.round((x-rowX(0))/pitch));
  return {count,pitch,rackWidth,rowX,nearest,standOff,long:count===8,
    rackCentre:gapHalf+rackWidth/2,wallHalf:gapHalf+rackWidth+.065,
    end:rowX(count-1)+pitch/2};
}
const standard=geometry(2,3.16,2.48,1.52,1.97);
const medium=geometry(4,3.16,2.48,1.52,1.97);
const extended=geometry(8,2.81,1.88,1.01,1.38);
export const {pitch,rackWidth,rowX}=standard;
export function viewOf({x,z,layout}){
  return [x-layout.standOff,z];
}
// The lower nameplate sits just above the thumbstick in short portrait
// views. This affects only an explicit close look, never entry or walking.
export function shelfPitch(aspect,layout){
  if(layout.count===4)return -.11;
  if(!layout.long)return -.33+.095*clamp((aspect-.8)/.55,0,1);
  return -.031-.124*clamp(Math.min(aspect-.5,1.2-aspect)/.15,0,1);
}
export const shelfFov=(aspect,layout)=>layout.long?clamp(61/Math.sqrt(aspect),57,94):clamp(68/Math.sqrt(aspect),65,94);
export function waypoints(from,[x,z]){
  // Walk across one reading space directly. For other rows leave the
  // shelf sideways first, travel on the centreline, then turn into the gap.
  const path=[];
  if(Math.abs(from.x-x)>1e-6){
    if(Math.abs(from.z-axis)>1e-6)path.push([from.x,axis]);
    if(Math.abs(z-axis)>1e-6)path.push([x,axis]);
  }
  path.push([x,z]);
  return path;
}
// Open frames allow a view of the rows behind them, not a reach through
// an intervening shelf. Reject hits through the solid cabinet shoulders.
export function reachable(from,point,shelf){
  const {rowX,nearest,long}=shelf.layout;
  if(!long&&from.x>=shelf.x)return false; // Only the wide racks have solid liners.
  const dx=point.x-from.x;
  if(Math.abs(dx)<1e-6)return true;
  const crosses=(x,limit)=>{
    const t=(x-from.x)/dx;
    return t>0&&t<1&&Math.abs(from.z+(point.z-from.z)*t-axis)>limit;
  };
  if(crosses(start,.65))return false;
  for(let i=nearest(Math.min(from.x,point.x));rowX(i)<Math.max(from.x,point.x)+rackDepth/2;i++){
    if(i===shelf.bay)continue;
    if(crosses(rowX(i)-rackDepth/2,gapHalf)||crosses(rowX(i)+rackDepth/2,gapHalf))return false;
  }
  return true;
}
// Keep the shallow back visible after the hinges open. Extend by a ratio
// of depths so its apparent motion remains legible at the viewing point.
export const openingMs=1350;
const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u);};
export function extension(phase,end){
  const doors=ease(phase/.22),slide=ease((phase-.335)/.665);
  const depth=end-start;
  const rear=slide===1?end:start+Math.expm1(slide*Math.log1p(depth));
  return {doors,rear,width:.65+.35*ease(slide*1.65)};
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
// A numbered address is one tier. Only its physical row and page change.
export const levels=[1.77,1.365,.96,.555];
const perSection=16;
export function catalog(groups=starter){
  const shelves=[],bottles=[];
  for(const [category,...names] of groups){
    for(let n=0;n<names.length;n+=4){
      const index=shelves.length,side=index%2?1:-1;
      const shelf={index,side,category,code:String(Math.floor(index/2)+1).padStart(2,'0')+(side>0?'R':'L'),
        items:[]};
      names.slice(n,n+4).forEach((name,slot)=>{
        const item={id:bottles.length,name,shelf,slot};
        bottles.push(item);shelf.items.push(item);
      });
      shelves.push(shelf);
    }
  }
  const sections=Math.max(1,Math.ceil(shelves.length/perSection));
  let layout,section=0;
  function setRows(rows){
    const next=rows===8?extended:rows===4?medium:rows===2?standard:null;
    if(!next||layout===next)return false;
    layout=next;
    // Addresses and references survive a switch, including bottles outside.
    const perPair=perSection/rows;
    for(const shelf of shelves){
      shelf.layout=layout;
      shelf.section=Math.floor(shelf.index/perSection);
      shelf.bay=Math.floor(shelf.index%perSection/perPair);
      shelf.tier=Math.floor(shelf.index%perPair/2);
      shelf.x=layout.rowX(shelf.bay);
      shelf.z=axis+shelf.side*layout.rackCentre;
      shelf.heading=0;
    }
    return true;
  }
  setRows(2);
  function select(n){
    if(!Number.isInteger(n)||n<0||n>=sections)return false;
    section=n;
    return true;
  }
  function at(bay,side,tier){
    const perPair=perSection/layout.count;
    if(bay>=layout.count||tier>=perPair/2)return;
    return shelves[section*perSection+bay*perPair+2*tier+(side>0?1:0)];
  }
  function find(query){
    const q=query.trim().toLowerCase();
    if(!q)return shelves.slice(section*perSection,(section+1)*perSection);
    const matches=[];
    for(const b of bottles){
      if([b.name,b.shelf.category,b.shelf.code].some(v=>v.toLowerCase().includes(q)))matches.push(b);
      if(matches.length===12)break;
    }
    return matches;
  }
  return {shelves,bottles,setRows,select,at,find,sections,
    get layout(){return layout;},get count(){return layout.count;},
    get end(){return layout.end;},get section(){return section;}};
}
export const bottleRadius=.11,bottleHeight=.291;
export function inventory(data){
  const table=new Map();
  const clear=(p,r)=>[...table.values()].every(v=>Math.hypot(v.x-p.x,v.z-p.z)>=r+v.r);
  let hand=null,tray=null;
  const present=item=>!!item&&data.bottles[item.id]===item&&item!==hand&&item!==tray&&!table.has(item);
  return {
    present,get hand(){return hand;},get tray(){return tray;},
    take(item){
      if(hand||!item||!present(item))return false;
      hand=item;return true;
    },
    clear,occupied:()=>[...table.values()],
    place({x,y,z},angle){
      if(!hand||![x,y,z,angle].every(Number.isFinite)||!clear({x,z},bottleRadius))return false;
      table.set(hand,{item:hand,x,y,z,angle,r:bottleRadius,height:bottleHeight});
      hand=null;return true;
    },
    lift(item){
      if(hand||!table.delete(item))return false;
      hand=item;return true;
    },
    exchange(){
      if(!!hand===!!tray)return false;
      [hand,tray]=[tray,hand];return true;
    },
    putBack(item){
      if(!hand||item!==hand)return false;
      hand=null;return true;
    },
    reset(){hand=tray=null;table.clear();}
  };
}

// Only pass control at the shared room boundary when pushing into the opening.
// Sliding along the east wall or holding still must not trigger a crossing.
export function enteringDoor({x,z},gaze,[f,s]){
  const toward=gaze.x*f-gaze.z*s;
  return x===eastStop&&Math.abs(z-axis)<=.440001&&
    toward>.5*Math.hypot(gaze.x,gaze.z)*Math.hypot(f,s);
}
export function walkAisle({x,z,yaw},[f,s],dt,layout){
  const {end,rowX,nearest,wallHalf}=layout;
  const d=Math.min(dt,.1)*1.85;
  const dx=d*(Math.cos(yaw)*f-Math.sin(yaw)*s);
  const dz=d*(Math.sin(yaw)*f+Math.cos(yaw)*s);
  // Axis-separated sliding against just the nearest pair of racks.
  // A step is shorter than the padded depth even on a slow frame.
  let next=clamp(x+dx,eastStop,end-.42);
  if(Math.abs(z-axis)>centreLane+1e-6){
    if(Math.abs(z-axis)>.53)next=Math.max(next,start+.22);
    const row=rowX(nearest(next));
    if(Math.abs(next-row)<stop)next=row+(x<row?-stop:stop);
  }
  x=next;
  const inGap=x<start+.22||Math.abs(x-rowX(nearest(x)))<stop-1e-6;
  const half=inGap?centreLane:wallHalf-.21;
  z=clamp(z+dz,axis-half,axis+half);
  return {x,z,outside:x===eastStop&&dx< -1e-8};
}
// The bench blocks a diagonal shortcut from the room. Join its east
// aisle from the near edge, or follow the hood aisle from the window.
export function approach({x,z}){
  const path=[];
  if(x<4.18){
    if(z<1.76){
      if(x<-3.98&&z>-1.54)path.push([-4.22,-1.54]);
      if(x<1.62)path.push([1.62,-1.54]);
      path.push([1.80,-.855],[4.24,-.855]);
    }else path.push([4.24,Math.max(2.06,Math.min(z,2.36))]);
  }
  path.push([previewX,axis],[arrivalX,axis]);
  return path;
}
