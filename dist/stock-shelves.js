import * as T from './vendor/three.module.min.js';
import {axis,start,rackDepth,levels,extension} from './stock-catalog.js?v=129';

// A real aperture in the east wall. The inactive infill is the original
// wall material, so neither the cabinet nor its contents appear in Guided.
export function eastWall({world,box},wall,trim){
  const panel=(l,r,y,h,m,d,x,parent)=>box(d,h,r-l,m,x,y,(l+r)/2,parent,false);
  const infill=new T.Group();world.add(infill);
  for(const [l,r,parent] of [[-2.785,axis-.7,world],[axis+.7,8.545,world],[axis-.7,axis+.7,infill]]){
    panel(l,r,2.3,4.75,wall,.15,5.09,parent);
    panel(l,r,.08,.14,trim,.16,5.09*.981,parent);
  }
  panel(axis-.7,axis+.7,3.6375,2.075,wall,.15,5.09,world);
  return infill;
}
export function buildStore(h,data,stock,infill){
  const {world,box,std,flat,plane,tex,steel,silver,darkSteel}=h;
  function group(parent,x=0,y=0,z=0,angle=0){
    const g=new T.Group();g.position.set(x,y,z);g.rotation.y=angle;parent.add(g);return g;
  }
  const facade=group(world,4.98,0,axis,-Math.PI/2),hand=group(world);
  hand.visible=facade.visible=false;
  const paint=std(0x746d84,.24,.58),trim=std(0x494654,.36,.54);
  const lit=c=>flat(c,{toneMapped:false});
  const cool=lit(0xc8cfed),warm=lit(0xe9c59e);
  const light=lit(0xe2ceaf),lav=lit(0xc7b5db),ink=lit(0x292637);
  const block=(g,m,w,h,d,x,y,z)=>box(w,h,d,m,x,y,z,g,false);
  function print(g,w,h,x,y,z,pixels=384){
    const map=tex(pixels,Math.round(pixels*h/w),()=>{});
    const plate=plane(w,h,flat(0xffffff,{map,toneMapped:false}),x,y,z,g);
    return (title,sub='',bg='#353143',fg='#f3ecde',paired=false)=>{
      const c=map.image.getContext('2d'),W=map.image.width,H=map.image.height;
      c.fillStyle=bg;c.fillRect(0,0,W,H);c.textAlign='center';c.fillStyle=fg;
      c.font='600 '+H*(sub ? .40 : .62)+'px sans-serif';
      c.fillText(title,W/2,H*(sub ? .43 : .72),W*.89);
      if(sub){
        if(!paired)c.font='600 '+H*.28+'px monospace';
        c.fillText(sub,W/2,H*.89,W*.92);
      }
      map.needsUpdate=true;return plate;
    };
  }
  // Recessed twin doors and a narrow pass-through tray next to the jamb.
  for(const side of [-1,1]){
    block(facade,trim,.092,2.68,.36,side*.704,1.34,.015);
    block(facade,steel,.016,2.61,.018,side*.669,1.305,.20);
  }
  block(facade,trim,1.50,.23,.34,0,2.555,.03);
  block(facade,lav,1.31,.013,.012,0,2.441,.205);
  print(facade,1.12,.173,0,2.552,.204)('R E A G E N T S');
  block(facade,darkSteel,1.39,.035,.42,0,.001,.025);
  const doors=[-1,1].map(side=>{
    const d=group(facade,side*.65,0,.126);
    block(d,paint,.646,2.42,.062,-side*.324,1.22,0);
    block(d,trim,.492,.814,.02,-side*.32,1.809,.04);
    block(d,ink,.444,.758,.018,-side*.32,1.81,.056);
    for(let i=0;i<10;i++)block(d,i%3?trim:paint,.017,.747,.015,-side*(.133+i*.042),1.81,.069);
    for(const y of [.958,1.312])block(d,darkSteel,.028,.029,.085,-side*.559,y,.076);
    block(d,silver,.036,.391,.042,-side*.559,1.135,.12);
    for(let i=0;i<4;i++)block(d,trim,.31,.016,.018,-side*.324,.225+i*.052,.037);
    return d;
  });
  const station=group(facade,.94,0,.02);
  block(station,trim,.381,.586,.066,0,1.27,0);
  block(station,steel,.379,.048,.31,0,1.01,.124);
  block(station,ink,.326,.015,.262,0,1.041,.129);
  print(station,.35,.088,0,1.508,.038)('TRAY   /   01');
  block(station,light,.319,.009,.011,0,1.453,.042);
  const tint=['#dec4e7','#c6c6e8','#a9ccc6','#dccfb6','#d2bdbf','#c3d3e0','#e4b797','#c9d5b2'];
  const glass=[std(0x423744,.16,.22),std(0x6b4841,.22,.3),std(0x354554,.26,.26)];
  const cap=std(0x272634,.08,.48);
  const shape=new T.LatheGeometry([[0,0],[.085,0],[.094,.012],[.094,.186],[.09,.202],[.077,.216],[.055,.228],[.055,.254],[0,.254]].map(p=>new T.Vector2(...p)),24);
  const lid=new T.CylinderGeometry(.064,.064,.056,24);
  const wrap=new T.CylinderGeometry(.095,.095,.112,24,1,true,-1.32,2.64);
  const shadow=lit(0x242230);
  function bottle(parent,x,y,z){
    const g=group(parent,x,y,z);
    const body=h.put(shape,glass[0],0,0,0,g,false);
    h.put(lid,cap,0,.263,0,g,false);
    const map=tex(384,180,()=>{});
    h.put(wrap,flat(0xffffff,{map,toneMapped:false}),0,.115,0,g,false);
    let id;
    return {g,set(item){
      if(item.id===id)return;
      id=item.id;body.material=glass[item.shelf.index%3];
      const c=map.image.getContext('2d');
      c.fillStyle='#e8e2d7';c.fillRect(0,0,384,180);
      c.fillStyle=tint[item.shelf.index%8];c.fillRect(0,0,384,52);
      c.textAlign='center';c.fillStyle='#403749';c.font='bold 31px monospace';
      c.fillText(item.shelf.code+'  /  '+(item.slot+1),192,38,240);
      c.font='bold 43px sans-serif';c.fillText(item.name,192,112,253);
      c.font='23px monospace';c.fillText('SEALED',192,151);
      map.needsUpdate=true;
    }};
  }
  const carried=bottle(hand,0,0,0),parked=bottle(station,0,1.05,.139);
  hand.traverse(o=>{o.raycast=()=>{};});
  // One reusable model per concurrent placement. Keep labels, contact
  // geometry and the item's shelf identity on the same live group.
  const staged=group(world),models=[];
  function placeModels(){
    let n=0;
    for(const {item,x,y,z,angle} of stock.occupied()){
      const model=models[n]??(models[n]=bottle(staged,0,0,0));
      model.set(item);
      model.g.position.set(x,y,z);model.g.rotation.y=angle;
      model.g.userData.reagent=item;
      model.g.visible=true;
      n++;
    }
    for(;n<models.length;n++)models[n].g.visible=false;
  }
  function target(parent,x,y,z,w,h,d){
    const obj=block(parent,ink,w,h,d,x,y,z);
    obj.visible=false;return obj;
  }
  const front=target(facade,0,1.24,.08,1.48,2.49,.28);
  const tray=target(station,0,1.25,.137,.396,.635,.36);
  // Pool shelf bays. Each bay's fixed joinery is one instanced draw.
  const cube=new T.BoxGeometry(),finish=std(0xffffff,.08,.78);
  const interiors=new Map();
  // Build each interior on first use. Only one can be mounted or picked.
  // All share the same facade, hinge pivots, inventory, tray and hand.
  function interior({count,long,rowX,rackCentre,rackWidth,wallHalf}){
    // Four pairs use two eye-level tiers with a clear opening below.
    const decks=count===4?[1.77,1.26]:levels;
    const boards=long?[.57,1.31,1.76,2.15]:[...decks,2.15];
    const [linerHeight,linerY]=count===4?[.89,1.705]:[1.59,1.36];
    const hall=new T.Group(),surfaces=[],handles=[];
    // The liner and the rails lengthen as one
    // with the moving back and the door stays fixed to the original frame.
    const shell=group(hall,0,0,axis);
    function bay(index){
      const g=group(shell,rowX(index)),parts=[],targets=[];
      function piece(c,w,h,d,x,y,z){parts.push([c,new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z)]);}
      // One thin open rack on either side of the clear centre. The long
      // dimension (Z), edge lighting, front lip and print all cross the path.
      for(const s of [-1,1]){
        const z=s*rackCentre;
        piece(0x514c61,rackDepth,.15,rackWidth,0,.077,z);
        piece(0x716a7f,rackDepth,.40,rackWidth,0,.361,z);
        piece(0x92879e,.024,.024,.21,-.185,.443,z);
        for(const d of [-1,1]){
          const post=z+d*(rackWidth/2-.021);
          piece(0x625c72,.038,2.21,.042,.145,1.22,post);
          piece(0x998faa,.03,2.21,.033,-.143,1.22,post);
        }
        // Recessed liners separate adjacent tiers from the bottles behind.
        if(!long)piece(0x524e63,.021,linerHeight,rackWidth-.062,.177,linerY,z);
        for(const y of boards){
          piece(0x9e96b0,rackDepth,.044,rackWidth,0,y,z);
          piece(0x4c465e,.019,.051,rackWidth,-.181,y,z);
          piece(0x786d88,.021,.052,rackWidth,.161,y+.029,z);
        }
        piece(0x534e63,rackDepth,.167,rackWidth,0,2.254,z);
        block(g,cool,.023,.012,rackWidth-.07,-.122,2.121,z);
      }
      const mesh=new T.InstancedMesh(cube,finish,parts.length);
      parts.forEach(([c,m],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c));});
      g.add(mesh);
      const faces=[-1,1].map(side=>{
        const face=group(g,0,0,side*rackCentre,-Math.PI/2);
        if(long){
          const name=print(face,rackWidth-.02,.156,0,2.254,.186,512);
          const header=target(face,0,2.253,.192,rackWidth,.24,.06);
          targets.push(header);
          const slots=Array.from({length:4},(_,i)=>{
            const x=i%2?.231:-.231,y=i<2?1.783:1.333;
            const model=bottle(face,x,y,0);
            const strip=block(face,shadow,.31,.009,.145,x,y,.027);
            const mark=block(face,lav,.29,.009,.01,x,y+.028,.218);
            const hit=target(face,x,y+.134,.064,.38,.406,.315);
            const tag=print(face,.359,.081,x,y-.022,.221,320);
            const ring=block(face,light,.367,.093,.007,x,y-.022,.216);
            targets.push(hit);
            return {hit,model,mark,tag,ring,strip};
          });
          return {face,side,header,name,tiers:[slots]};
        }
        // Keep the tier range at the inside edge, visible through the gap.
        const range=print(face,.45,.155,-side*.521,2.254,.186,256);
        const name=print(face,1.026,.155,side*.227,2.254,.186,512);
        const header=target(face,0,2.253,.192,rackWidth,.204,.055);
        targets.push(header);
        const tiers=decks.map(height=>{
          const deck=group(face,0,height+.023,0);
          return Array.from({length:4},(_,i)=>{
            const x=(i-1.5)*.356;
            const model=bottle(deck,x,0,0);
            const strip=block(deck,shadow,.268,.008,.144,x,0,.027);
            const mark=block(deck,lav,.255,.008,.012,x,.029,.185);
            // Labels sit in front of the bottles. Give them their own
            // pick plane so a low label never selects the tier below it.
            const hit=target(deck,x,.122,.018,.336,.335,.114);
            const caption=target(deck,x,-.027,.211,.344,.094,.006);
            const tag=print(deck,.344,.094,x,-.027,.211,360);
            const ring=block(deck,light,.353,.105,.007,x,-.027,.206);
            targets.push(hit,caption);
            return {hit,caption,model,mark,tag,ring,strip};
          });
        });
        return {face,side,header,name,range,tiers};
      });
      return {g,faces,index,targets};
    }
    // A recessed end panel with a brass pull and slotted vents. This
    // single rigid part travels from the hinges to the last bay. Its wide
    // side flanges cover the growing cabinet without stretching the pull.
    const back=group(hall,start,0,axis,-Math.PI/2);
    back.name='Sliding cabinet back';
    block(back,trim,2*wallHalf+.08,2.52,.063,0,1.22,-.032);
    block(back,paint,1.106,2.29,.034,0,1.225,.018);
    for(const s of [-1,1]){
      block(back,silver,.018,2.28,.022,s*.567,1.22,.026);
      block(back,darkSteel,.051,.094,.067,s*.179,1.385,.064);
      block(back,steel,.92,.023,.025,0,1.46+s*.67,.045);
    }
    block(back,warm,.409,.039,.044,0,1.385,.104);
    for(let n=0;n<5;n++)block(back,trim,.353,.017,.021,0,1.987-n*.044,.04);
    const badge=block(back,lav,.109,.109,.016,0,1.631,.047);
    badge.rotation.z=Math.PI/4;
    // Overlapping slide rails run from the fixed hinge sockets to the
    // moving back. Their sliding ends give the viewer a second depth cue.
    const rails=group(shell,start);
    rails.name='Cabinet runners';
    block(rails,trim,1,.08,2*wallHalf,.5,-.052,0);
    block(rails,trim,1,.10,2*wallHalf,.5,2.49,0);
    for(const s of [-1,1]){
      block(rails,trim,1,2.5,.06,.5,1.22,s*wallHalf);
      for(const y of [.008,2.415]){
        block(rails,steel,1,.035,.047,.5,y,s*.625);
        block(rails,y>1?light:lav,1,.009,.014,.5,y-.013,s*.599);
      }
      block(hall,trim,.65,2.47,.076,5.32,1.22,axis+s*.692);
      block(hall,trim,.036,2.47,wallHalf-.65,start-.025,1.22,axis+s*(wallHalf+.65)/2);
      for(const y of [.08,2.415])block(hall,steel,.63,.047,.162,5.32,y,axis+s*.565);
    }
    block(hall,trim,.69,.08,1.406,5.30,-.052,axis);
    block(hall,trim,.69,.112,1.406,5.30,2.496,axis);
    const exit=group(hall,5.561,2.321,axis,Math.PI/2);
    block(exit,trim,.72,.18,.04,0,.029,-.021);
    print(exit,.67,.124,0,0,0)('LAB');
    const exitHit=target(exit,0,0,0,.75,.20,.04);
    exitHit.userData.exit=true;
    let section=-1;
    function loadSection(){
      if(section===data.section)return;
      section=data.section;
      surfaces.length=0;surfaces.push(exitHit);
      for(let i=0;i<data.count;i++){
        const b=handles[i]??(handles[i]=bay(i));
        surfaces.push(...b.targets);
        for(const {face,side,header,name,range,tiers} of b.faces){
          const rows=tiers.map((_,t)=>data.at(i,side,t)).filter(Boolean);
          face.visible=!!rows.length;
          header.userData={shelf:rows[0]};
          if(long&&rows.length){
            const shelf=rows[0];
            name(shelf.code+'  /  '+shelf.category,'',tint[shelf.index%8],'#292639');
          }else if(rows.length){
            const tintColor=tint[(rows[0].index+2*i)%8];
            const categories=[...new Set(rows.map(r=>r.category))];
            const split=Math.ceil(categories.length/2);
            range(rows[0].code+(rows.length>1?'–'+rows.at(-1).code:''),'',tintColor,'#292639');
            name(categories.slice(0,split).join(' · '),categories.slice(split).join(' · '),'#353143',tintColor,true);
          }
          tiers.forEach((slots,t)=>slots.forEach(({model,hit,caption,tag,strip},k)=>{
            const item=rows[t]?.items[k];hit.userData={item};
            if(caption)caption.userData={label:item};
            strip.visible=!!item;
            const label=item?.name||'';
            const space=!long&&label.length>11?label.indexOf(' '):-1;
            const top=space>0?label.slice(0,space):label,sub=space>0?label.slice(space+1):'';
            tag(top,sub,'#302c3b',tint[(rows[t]?.index??0)%8],true).visible=!!item;
            if(item)model.set(item);
          }));
        }
      }
    }
    return {hall,surfaces,extend(rear,width,focus){
      back.position.x=rear;
      shell.scale.z=width;
      rails.scale.x=Math.max(.0001,rear-start);
      loadSection();
      for(const b of handles)b.g.visible=rowX(b.index)-.23<rear;
      for(const b of handles)if(b?.g.visible)for(const f of b.faces)if(f.face.visible){
        for(const slots of f.tiers)for(const {model,hit,mark,ring} of slots){
          const item=hit.userData.item;
          model.g.visible=!!item&&stock.present(item);
          mark.visible=!!item&&item===stock.hand;
          ring.visible=!!item&&item===focus;
        }
      }
    }};
  }
  let active=null;
  return {front,tray,facade,placeModels,staged,get surfaces(){return active?.surfaces??[];},
    draw(free,inside,phase,focus,camera){
      facade.visible=staged.visible=free;infill.visible=!free;
      const open=inside||phase>0;
      const {doors:angle,rear,width}=extension(phase,data.end);
      doors.forEach((d,i)=>d.rotation.y=(i?-1:1)*angle*1.52);
      if(open&&!interiors.has(data.layout))interiors.set(data.layout,interior(data.layout));
      const next=open?interiors.get(data.layout):null;
      if(next!==active){
        active?.hall.removeFromParent();
        active=next;
        if(active)world.add(active.hall);
      }
      active?.extend(rear,width,focus);
      parked.g.visible=!!stock.tray;
      if(stock.tray)parked.set(stock.tray);
      hand.visible=free&&!!stock.hand;
      if(hand.visible){
        carried.set(stock.hand);
        const half=.163*Math.tan(camera.fov*Math.PI/360);
        const size=Math.min(half*1.46,half*camera.aspect*1.36);
        hand.scale.setScalar(size);
        hand.position.set(.55*half*camera.aspect,-.41*half-.145*size,-.163).applyQuaternion(camera.quaternion).add(camera.position);
        hand.quaternion.copy(camera.quaternion);
        hand.rotateZ(-.16);
      }
    }};
}
