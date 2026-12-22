import * as T from './vendor/three.module.min.js';

// One leaf mesh per blade. Roll the edges away from the central vein and
// keep the stem and ribs on the blade as it turns over in the paper.
function spinach(h,parent,count=5){
  const {tex,put,flat}=h;
  const blade=tex(192,320,(c,w,H)=>{
    const gradient=c.createLinearGradient(0,0,w,0);
    for(const [at,color] of [[0,'#79a747'],[.42,'#428e39'],[.6,'#50953e'],[1,'#387432']])gradient.addColorStop(at,color);
    c.fillStyle=gradient;c.fillRect(0,0,w,H);
    c.strokeStyle='#bcdb7c';c.lineCap='round';
    for(let i=0;i<7;i++){
      const y=72+i*34;
      c.lineWidth=2+i*.31;
      for(const sign of [-1,1]){
        c.beginPath();c.moveTo(96,y);
        c.bezierCurveTo(96+sign*27,y-13,96+sign*57,y-14,96+sign*89,y-54);c.stroke();
      }
    }
    for(let i=0;i<12;i++){
      c.lineWidth=1+i*.95;c.beginPath();c.moveTo(96,17+i*25);c.lineTo(96,46+i*25);c.stroke();
    }
    c.fillStyle='#b1cd68';c.fillRect(0,274,w,46);
  });
  const colors=[0xf4ffff,0xdce6b8,0xbfdec7,0xe4f7d6,0xd4faa3];
  return Array.from({length:count},(_,i)=>{
    const color=colors[i%colors.length];
    const geom=new T.PlaneGeometry(1,1,8,24),a=geom.attributes.position;
    for(let k=0;k<a.count;k++){
      const x=a.getX(k)*2,y=.5-a.getY(k),v=y/.86;
      const width=v>=1?.004:.004+.052*Math.sin(Math.PI*v)**.65*(.72+.46*v);
      a.setXYZ(k,x*width*(1+.085*Math.cos(19*y+i+x))+.009*Math.sin(5*y+i),
        (.5-y)*.21,.013*x*x+.005*Math.sin(16*y+i)*x-.008*Math.cos(y*6));
    }
    geom.computeVertexNormals();
    // Preserve vein contrast under the bright bench task light.
    const mat=flat(color,{map:blade,side:T.DoubleSide});
    return put(geom,mat,0,0,0,parent,false);
  });
}

function pouch(h,node,root){
  const {box,flat,put,label,std}=h;
  const bag=node(root);
  const film=std(0xe0f5ff,.05,.24,{side:T.DoubleSide,transparent:true,opacity:.16,depthWrite:false});
  const seam=flat(0xedeafa,{transparent:true,opacity:.59,depthWrite:false});
  const zipper=flat(0x9c95bb);
  for(const side of [-1,1]){
    const geom=new T.PlaneGeometry(.404,.36,24,18),v=geom.attributes.position;
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),y=v.getY(i),f=Math.sin(66*x+7*y);
      const pillow=Math.max(0,(1-(x/.202)**2)*(1-(y/.18)**2));
      v.setXYZ(i,x+.004*Math.sin(y*29+x*8),y+.003*f,
        side*(.002+Math.sqrt(pillow)*(.057+.006*f+.004*Math.cos(88*x-34*y))));
    }
    geom.computeVertexNormals();
    put(geom,film,0,0,0,bag,false);
    box(.006,.36,.004,seam,side*.202,0,0,bag,false);
    box(.411,.008,.004,seam,0,.178*side,0,bag,false);
    box(.408,.007,.008,zipper,0,.145+.006*side,.031,bag,false);
  }
  label(.173,.041,'SPINACH','','#283b31','#edeace',.062,-.107,.062,bag);
  return bag;
}

function branch(parent){
  const o=new T.Group();parent.add(o);return o;
}
function pulp(h,parent){
  const {put,flat}=h;
  // Fragments are irregular curled laminae with broad wet faces, not
  // a particle emitter. Replace the blades progressively under the pestle.
  const fragments=branch(parent),shades=[0x396323,0x54782c,0x214c21,0x70933a].map(c=>flat(c,{side:T.DoubleSide}));
  const pieces=Array.from({length:26},(_,i)=>{
    const shape=new T.CircleGeometry(.039,6),a=shape.attributes.position;
    for(let j=1;j<=a.count-1;j++){
      const k=j%6;
      a.setXYZ(j,a.getX(j)*(.78+.2*Math.sin(i+k)),a.getY(j)*(.54+.23*Math.cos(i*k)),.007*Math.sin(k*7+i));
    }
    shape.computeVertexNormals();
    const angle=i*2.4,r=.105*Math.sqrt(i/26);
    const leaf=put(shape,shades[i%4],r*Math.sin(angle),.145+.005*(i%5),r*Math.cos(angle),fragments,false);
    leaf.rotation.set(-1.37+.21*Math.sin(i),.25*Math.cos(i),angle);
    return leaf;
  });
  return {fragments,pieces};
}

// One lightweight packet in the same placement envelope as the other
// samples. Its visible fill follows the finite ledger wherever it is parked.
export function labPacket(h,parent){
  const bag=pouch(h,branch,parent),leaves=spinach(h,bag,12);
  bag.scale.set(.513,.764,.75);bag.position.y=.138;
  for(const [i,leaf] of leaves.entries()){
    const slot=[0,-1,1,-2,2][i%5];
    leaf.position.set(slot*.055,.023*Math.cos(i*3),.005*(i-6));
    leaf.rotation.z=-slot*.26+.068*Math.sin(i);
  }
  return grams=>{
    bag.visible=grams!=null;
    if(!bag.visible)return;
    leaves.forEach((leaf,i)=>{
      leaf.visible=i<Math.ceil(grams*2);
      leaf.scale.setScalar(.75+.25*Math.min(1,grams/2));
    });
  };
}

// Shared bench and Guided mortar. Use simulated elapsed work for the
// leaf transition and a separate stroke phase for the visible handle.
export function mortarContents(h,parent){
  const {fragments,pieces}=pulp(h,parent);
  const whole=branch(parent),blades=spinach(h,whole,12);
  return (mass,t,phase=0)=>{
    whole.visible=mass>0&&t<1;fragments.visible=mass>0&&t>0;
    if(!mass)return;
    const size=Math.min(1,Math.cbrt(mass/3));
    if(whole.visible)for(const [i,leaf] of blades.entries()){
      const angle=i*2.51,delay=.12*(i%5),cut=T.MathUtils.smoothstep(t,.06+delay,.52+delay);
      leaf.visible=i<Math.ceil(mass*2);
      leaf.scale.setScalar(.84*(1-cut)*(.8+.2*size));
      leaf.position.set(.039*Math.sin(angle),.162+.004*i-.04*cut,.038*Math.cos(angle));
      leaf.rotation.set(-1.39+.21*Math.cos(angle),-.21*Math.sin(angle),angle+cut);
    }
    if(fragments.visible){
      fragments.rotation.y=.2*Math.sin(phase);
      for(const [i,leaf] of pieces.entries())leaf.scale.setScalar(size*T.MathUtils.smoothstep(t,i*.027,.32+i*.027));
    }
  };
}

// While a portion is in flight, count each leaf in only one place.
export function leafFlight(action,flow){
  const count=Math.ceil(action.amount*2),delay=count>1?.4/(count-1):0;
  const phase=i=>flow>=1?1:flow*(count>1?1.4:1)-i*delay;
  let waiting=0,landed=0;
  for(let i=0;i<count;i++){
    if(phase(i)<=0)waiting++;
    if(phase(i)>=1)landed++;
  }
  return {count,phase,waiting,landed};
}

export function paperContents(h,paper,service){
  const pile=branch(paper),blades=spinach(h,pile,12);
  const fall=branch(service),loose=spinach(h,fall,12);
  pile.visible=fall.visible=false;
  for(const [i,leaf] of blades.entries()){
    leaf.position.set(Math.sin(2.4*i)*.033,.016+.006*i,Math.cos(2.4*i)*.012);
    leaf.rotation.set(-1.5,.09,i*2.4);leaf.scale.setScalar(.8);
  }
  return (grams,action,mouth,flow,bagLip)=>{
    const pouring=action?.source==='paper';
    const flight=action&&leafFlight(action,flow);
    const amount=bagLip?grams+flight.waiting/2:pouring?flight.waiting/2:grams-(action?.destination==='pan'&&!flight.landed?action.amount:0);
    pile.visible=amount>0;
    if(pile.visible)blades.forEach((leaf,i)=>leaf.visible=i<Math.ceil(amount*2));
    fall.visible=!!action&&flow>0&&flow<1;
    if(!fall.visible)return;
    fall.position.copy(mouth);
    loose.forEach((leaf,i)=>{
      const t=T.MathUtils.clamp(flight.phase(i),0,1);
      leaf.visible=i<flight.count&&t>0&&t<1;
      if(!leaf.visible)return;
      if(bagLip){
        // Lift through the open sash before turning over the zip.
        const lift=T.MathUtils.smoothstep(t,0,.49),arc=T.MathUtils.smoothstep(t,.42,1);
        leaf.position.copy(blades[Math.min(blades.length-1,Math.round(grams*2))].position);
        leaf.position.lerp(new T.Vector3(.03,.18,.33),lift).lerp(bagLip.clone().sub(mouth),arc);
        leaf.position.y+=.14*Math.sin(arc*Math.PI);
        leaf.rotation.set(-1.5*(1-lift),.09,.4*Math.sin(t*Math.PI));
        leaf.scale.setScalar(.8-.24*arc);
        return;
      }
      leaf.scale.setScalar(.8);
      leaf.position.set(.026*Math.sin(i*2.4),(pouring?.138:.21)*(1-t*t),.018*Math.cos(i*2.4));
      leaf.rotation.set(-1.45*t,.14*Math.sin(t*6),i*2.4+1.6*(1-t));
    });
  };
}

export function leafPrep(h,kit,root,mortar,clone){
  const {node,pickup}=kit,{V}=h;
  const bag=pouch(h,node,root),balance=clone(kit.balance),paper=clone(kit.paper);
  paper.children[kit.paper.children.indexOf(kit.mound)].visible=false;
  const bunch=node(root),blades=spinach(h,bunch);

  const smooth=T.MathUtils.smoothstep;
  function grind(t){
    const work=T.MathUtils.smoothstep(t,.035,.94);
    mortar.show({leaves:3,ground:120*work,stroke:t,agitate:t>0&&t<1});
  }
  function draw(p,u,s,trial){
    const collecting=p==='collect',tipping=p==='tipLeaves',weigh=p==='weigh';
    const paperMove=p==='paper',lift=smooth(u,.08,.77);
    const settle=Math.sin(Math.PI*smooth(u,.7,.98));
    const pan=V(-.06,.222,-.04),pad=V(-.495,.015,.30),bowl=V(.5,0,.08);
    const whole=!!s.glass.solid||weigh&&u>.68;
    bag.visible=!tipping;balance.visible=paper.visible=mortar.o.visible=!collecting;
    bunch.visible=true;bunch.scale.setScalar(1);bunch.rotation.set(0,0,0);
    if(collecting){
      // Use the actual room ledge, below the wall map. The bag travels
      // toward the viewer, then remains in hand at the weighing station.
      const shelf=pickup();
      const raise=smooth(u,.055,.36),pull=smooth(u,.24,.81);
      bag.position.copy(root.worldToLocal(shelf.localToWorld(V(-.16*pull,
        1.254+.107*raise-.04*pull+.008*settle,.138+.276*pull))));
      bag.rotation.set(-.095*pull,-Math.PI/2+.1*raise,.09*lift+.04*settle);
      bag.scale.x=1-.057*Math.sin(Math.PI*raise)-.025*pull;
    }else{
      const raise=weigh?smooth(u,.035,.26)*(1-smooth(u,.69,.94)):0;
      const tip=weigh?smooth(u,.18,.35)*(1-smooth(u,.65,.82)):0;
      const shake=tip*Math.sin(38*u)*Math.sin(Math.PI*smooth(u,.25,.74));
      bag.position.set(-.53+.276*raise,.265+.372*raise+.015*shake,.016+.153*raise);
      bag.rotation.set(-.28+.24*raise,0,-.14-2.25*tip+.075*shake);
      bag.scale.x=.975-.036*tip;
      balance.position.set(-.06,0,0);
      paper.rotation.set(0,0,0);
      if(paperMove){
        paper.position.copy(pad).lerp(pan,lift);
        paper.position.y+=.134*Math.sin(lift*Math.PI)+.002*settle;
        paper.rotation.z=.09*Math.sin(2*Math.PI*lift);
      }else if(tipping){
        // Lift clear of the shield through the open front, then tip over
        // the bowl. Retract outside the pan only after the last stem lands.
        const lift=smooth(u,.035,.205),a=smooth(u,.19,.397),b=smooth(u,.739,.963);
        const tilt=smooth(u,.365,.51)*(1-smooth(u,.689,.794));
        paper.position.copy(pan).lerp(V(-.06,.343,.386),lift).lerp(V(.412,.472,.08),a).lerp(pad,b);
        paper.position.y+=.062*Math.sin(a*Math.PI)+.21*Math.sin(b*Math.PI);
        paper.position.z+=.35*Math.sin(b*Math.PI);
        paper.rotation.z=-1.22*tilt+.045*tilt*Math.sin(53*u);
      }else paper.position.copy(pan);
      mortar.o.position.copy(bowl);mortar.o.rotation.z=0;mortar.o.scale.setScalar(1.39);mortar.show({leaves:0});
      const glass=trial&&u>(weigh?.679:tipping?.063:paperMove?.766:.44)?trial.glass:s.glass;
      kit.mass(Glassware.displayMass(Glassware.reading(glass)),(weigh&&whole||tipping&&u<.063)?'NET · SPINACH':'B03');
    }
    bunch.position.set(0,0,0);
    for(const [i,leaf] of blades.entries()){
      const a=i*2.51,offset=i-2;
      const pour=tipping?1:weigh?smooth(u,.326+i*.058,.43+i*.058):0;
      const release=tipping?smooth(u,.447+i*.033,.555+i*.033):0;
      const packet=V(offset*.055,.022*Math.sin(a),offset*.012).applyQuaternion(bag.quaternion).add(bag.position);
      const weighed=V(.048*Math.cos(a),.014+i*.007,.023*Math.sin(a)).applyQuaternion(paper.quaternion).add(paper.position);
      const dest=bowl.clone().add(V(.045*Math.sin(a),.225+.009*i,.044*Math.cos(a)));
      const neck=V(.007,.157,.027).applyQuaternion(bag.quaternion).add(bag.position);
      const fold=V(.133,.023,.006).applyQuaternion(paper.quaternion).add(paper.position);
      leaf.position.copy(packet).lerp(neck,Math.min(1,pour*2)).lerp(weighed,Math.max(0,pour*2-1));
      leaf.position.lerp(fold,Math.min(1,release*2)).lerp(dest,Math.max(0,release*2-1));
      leaf.position.y+=.012*Math.sin(Math.PI*(release+pour));
      leaf.position.x+=.012*Math.sin(2*Math.PI*(release+pour));
      leaf.quaternion.copy(bag.quaternion);
      leaf.rotateZ(-offset*.23+.04*Math.sin(11*u+i)*Math.sin(Math.PI*u));
      leaf.quaternion.slerp(paper.quaternion.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-1.45,.12,a))),pour);
      leaf.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(-1.23,.12,a)),release);
      leaf.scale.setScalar((1+.055*offset)*(1-.116*release));
    }
    return {bag,balance,paper,leafMortar:mortar.o};
  }
  return {draw,grind};
}
