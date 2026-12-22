import {eastStop} from './lab-walk.js?v=155';

// A shelf address is a location, never a sample or chemistry identifier.
// New categories and longer rows need no new mesh.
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
// cabinets fit the same two banks of sixteen addresses without paging the starter stock.
function geometry(count,offset,pitch,rackWidth,standOff){
  const rowX=i=>start+offset+i*pitch;
  const nearest=x=>Math.max(0,Math.round((x-rowX(0))/pitch));
  return {count,pitch,rackWidth,rowX,nearest,standOff,long:count===8,
    rackCentre:gapHalf+rackWidth/2,wallHalf:gapHalf+2*rackWidth+.065,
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
const perBank=16,perSection=2*perBank;
// New stock uses the vacant pads of the named face first. Preserve the
// original order of IDs even when a new bottle sits among the first few.
// These keys also identify the original bottles in saved tray/table positions.
// The two printed lines travel with each jar, including at the balance.
export const ironTags={
  'Anhydrous magnesium sulfate':['Anhydrous','magnesium sulfate'],
  'Fe standard':['Ammonium','ferrioxalate trihydrate'],
  'Fe unknown':['Iron Salt','Sample 01'],
  ...Object.fromEntries(['Ascorbic acid','Malonic acid','Sulfamic acid','Manganese sulfate','Sodium iodate'].map(name=>[name,[name,'SOLID']]))
};
const additions=[['01L','Ethanol 50% (v/v)'],['04L','Fe standard']];
export function catalog(groups=starter){
  const shelves=[],bottles=[],samples=[];
  function add(shelf,name){
    const item={id:bottles.length,name,shelf,slot:shelf.items.length};
    bottles.push(item);shelf.items.push(item);
    return item;
  }
  function addShelf(category,code){
    const index=shelves.length,side=index%2?1:-1;
    const shelf={index,side,category,code:code||String(Math.floor(index/2)+1).padStart(2,'0')+(side>0?'R':'L'),items:[]};
    shelves.push(shelf);
    return shelf;
  }
  function append(collection){
    for(const [category,...names] of collection){
      for(let n=0;n<names.length;n+=4){
        const shelf=addShelf(category);
        for(const name of names.slice(n,n+4))add(shelf,name);
      }
    }
  }
  if(groups===starter){
    // Pair each historic four-bottle tier with a second physical module.
    // Assign identities before spreading the original stock across both.
    append(starter.slice(0,perBank));
    for(const shelf of shelves.slice()){
      const outer=addShelf(shelf.category,shelf.code+'B');
      outer.items=shelf.items.splice(2);
      outer.items.forEach((b,i)=>{b.shelf=outer;b.slot=i;});
    }
    for(const [code,name] of additions){
      const shelf=shelves.find(s=>s.code===code);
      if(!shelf||shelf.items.length>=4)throw Error('No free pad on '+code);
      add(shelf,name);
    }
    shelves.find(s=>s.code==='04L').category='Salts';
    bottles.find(b=>b.name==='Fe standard').label=ironTags['Fe standard'].join(' ');
    // Keep ID 66 in the shared inventory, with its own home outside the aisle.
    const sample={id:bottles.length,name:'Fe unknown',record:'ironRun',slot:samples.length,label:ironTags['Fe unknown'].join(' · ')};
    samples.push(sample);bottles.push(sample);
    // Append after the old sample address. Every occupied tier keeps spare space.
    for(const [code,name,category] of [
      ['01R','Malonic acid'],['01RB','Sulfamic acid'],['04LB','Sodium iodate'],
      ['03L','Manganese sulfate'],['01LB','Hydrogen peroxide 3%','Solutions'],
      ['02L','White vinegar','Solutions'],['03R','Iodine tincture 2%'],
      ['04R','Laundry detergent'],['05R','Starch solution']
    ]){
      const shelf=shelves.find(s=>s.code===code);
      if(category)shelf.category=category;
      add(shelf,name).liquid=!ironTags[name];
    }
    for(const [code,name] of [['02LB','n-Heptane'],['05L','Erioglaucine'],['05LB','TLC eluent'],['06L','Anhydrous magnesium sulfate']])
      add(shelves.find(s=>s.code===code),name).liquid=!name.startsWith('Anhydrous');
    for(const b of bottles)if(['Acetone','Tartrazine'].includes(b.name))b.liquid=true;
    const pigment={id:bottles.length,name:'Chlorophyll a 6 ppm',label:'Chl a · 6 ppm',slot:samples.length,record:'chlRun',liquid:true};
    samples.push(pigment);bottles.push(pigment);
    // Append only. Existing bottles, samples and saved addresses keep their IDs.
    const greens={id:bottles.length,name:'Spinach',label:'Spinach',slot:samples.length,record:'chlRun',bag:true};
    samples.push(greens);bottles.push(greens);
    bottles.find(b=>b.name==='Acetic acid').liquid=true;
    bottles.find(b=>b.name==='Water').label='Deionized water';
    bottles.find(b=>b.name==='Ethanol').label='Ethanol 100%';
    bottles.find(b=>b.name==='Curcumin').label='Curcumin · solid';
    append(starter.slice(perBank));
  }else append(groups);
  const sections=Math.max(1,Math.ceil(shelves.length/perSection));
  let layout,section=0;
  function setRows(rows){
    const next=rows===8?extended:rows===4?medium:rows===2?standard:null;
    if(!next||layout===next)return false;
    layout=next;
    // Addresses and references survive a switch, including bottles outside.
    const perPair=perBank/rows;
    for(const shelf of shelves){
      shelf.layout=layout;
      shelf.section=Math.floor(shelf.index/perSection);
      shelf.bank=Math.floor(shelf.index%perSection/perBank);
      shelf.bay=Math.floor(shelf.index%perBank/perPair);
      shelf.tier=Math.floor(shelf.index%perPair/2);
      shelf.x=layout.rowX(shelf.bay);
      shelf.z=axis+shelf.side*(layout.rackCentre+shelf.bank*layout.rackWidth);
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
  function at(bay,side,tier,bank=0){
    const perPair=perBank/layout.count;
    if(bay>=layout.count||tier>=perPair/2)return;
    return shelves[section*perSection+bank*perBank+bay*perPair+2*tier+(side>0?1:0)];
  }
  function find(query){
    const q=query.trim().toLowerCase();
    if(!q)return shelves.slice(section*perSection,(section+1)*perSection);
    const matches=[];
    for(const b of bottles){
      if(!b.shelf)continue;
      if([b.label||b.name,b.name,b.shelf.category,b.shelf.code,b.name==='Water'?'DI water':''].some(v=>v.toLowerCase().includes(q)))matches.push(b);
      if(matches.length===12)break;
    }
    return matches;
  }
  return {shelves,bottles,samples,stockCount:bottles.length-samples.length,setRows,select,at,find,sections,
    get layout(){return layout;},get count(){return layout.count;},
    get end(){return layout.end;},get section(){return section;}};
}
export const bottleRadius=.11,bottleHeight=.291;
export function inventory(data,bench=()=>null,practice=()=>true){
  // The room object survives a change of method. Resolve the live record
  // rather than a saved selection, the last filed result, or a paused notebook.
  function dispatch(item){
    const s=bench(),key=item?.record;
    if(s?.[key]&&practice())return 'issued';
    if(s?.[key]||s?.pausedMethod?.[key]||s?.otherMethod?.[key]||s?.thirdMethod?.[key])return 'paused';
    return 'idle';
  }
  const table=new Map();
  const clear=(p,r,except)=>[...table.values()].every(v=>v.item===except||Math.hypot(v.x-p.x,v.z-p.z)>=r+v.r);
  let hand=null,tray=null;
  const present=item=>!!item&&data.bottles[item.id]===item&&item!==hand&&item!==tray&&!table.has(item);
  return {
    present,dispatch,get leaves(){
      const g=bench()?.glass;
      return g?.spinachLeft??Math.max(0,6-(g?.vessels?.mortar?.leaves||0));
    },get hand(){return hand;},get tray(){return tray;},
    take(item){
      if(hand||!present(item)||item.record&&dispatch(item)!=='issued')return false;
      hand=item;return true;
    },
    clear,occupied:()=>[...table.values()],
    place({x,y,z},angle){
      if(!hand||![x,y,z,angle].every(Number.isFinite)||!clear({x,z},bottleRadius))return false;
      table.set(hand,{item:hand,x,y,z,angle,r:bottleRadius,height:bottleHeight});
      hand=null;return true;
    },
    position:item=>table.get(item),
    slide(item,{x,y,z}){
      const row=table.get(item);
      if(hand||!row||![x,y,z].every(Number.isFinite)||Math.abs(y-row.y)>.00001||
        Math.hypot(x-row.x,z-row.z)<.001||!clear({x,z},row.r,item))return false;
      // Keep facing, map order (the balance source), and inventory identity.
      row.x=x;row.z=z;
      return true;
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
    // Keep a checked-out sample across reload even if its method is paused.
    // Ordinary stock still uses the existing shelf-on-reload convention.
    snapshot(){
      return {...(hand?.record?{sampleHand:hand.name}:{}),tray:tray?.name??null,table:[...table.values()].map(({item,x,y,z,angle})=>
        ({name:item.name,x,y,z,angle}))};
    },
    restore(saved,canPlace=()=>true){
      this.reset();
      const match=name=>data.bottles.find(item=>item.name===name);
      tray=match(saved?.tray)??null;
      const entries=Array.isArray(saved?.table)?saved.table:[];
      for(const p of entries.slice(0,data.bottles.length)){
        const item=match(p?.name);
        if(!present(item)||![p.x,p.y,p.z,p.angle].every(Number.isFinite)||!canPlace(p,bottleRadius))continue;
        // Restoring a committed bottle is not a fresh checkout.
        hand=item;
        if(!this.place(p,p.angle))this.putBack(item);
      }
      const carried=match(saved?.sampleHand);
      if(carried?.record&&present(carried))hand=carried;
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
    // Clear the western furniture before crossing the aisle diagonally.
    if(x<-4.15)path.push([-4.10,z]);
    if(z<1.76){
      if(x<=1.62){
        path.push([x<=-3.98?-4.10:x,-1.54],[1.55,-1.54],[1.55,-.855]);
      }
      // Already alongside the east end? Stay outside the island on approach.
      path.push([Math.max(1.80,x),-.855],[4.24,-.855]);
    }else path.push([4.24,Math.max(2.06,Math.min(z,2.36))]);
  }
  path.push([previewX,axis],[arrivalX,axis]);
  return path;
}
