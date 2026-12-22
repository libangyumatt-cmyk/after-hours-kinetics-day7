import * as T from './vendor/three.module.min.js';

// Both stations share the reversed service counter's local coordinates.
export function counterTools(h,service,hitbox){
  const {V,box,tube,rod,ring,flat,std,label,put,bone,steel,charcoal,silver,darkSteel}=h;
  const group=new T.Group();
  service.add(group);
  const part=(x,y,z)=>{
    const p=new T.Group();group.add(p);p.position.set(x,y,z);return p;
  };
  // Use a world-space assembly like the other portable instruments.
  const plate=new T.Group();
  plate.userData.assembly='magnet';
  plate.position.y=1.059;
  service.parent.add(plate);
  const teal=flat(0xb5e0db),ceramic=std(0xcdcbd3,.15,.38);
  h.hardware.bevel(box(.42,.087,.42,darkSteel,0,.046,0,plate,false),.017);
  h.hardware.bevel(box(.43,.063,.419,std(0x8c899d,.21,.56),0,.068,0,plate,false),.014);
  tube(.189,.018,charcoal,0,.107,-.018,plate,false,40);
  tube(.182,.014,ceramic,0,.121,-.018,plate,false,40);
  ring(.155,.002,steel,0,.129,-.018,plate);
  const lamp=tube(.012,.009,flat(0x605864),-.172,.065,.213,plate,false);
  lamp.rotation.x=Math.PI/2;
  const dial=tube(.03,.027,charcoal,.147,.061,.221,plate,false);
  dial.rotation.x=Math.PI/2;
  h.hardware.grip(dial,28);
  h.hardware.trim(plate,'magnet');
  box(.004,.003,.018,bone,0,.014,.014,dial,false);
  label(.19,.049,'MAGNETIC','STIRRER','#dfe9ea','#222831',-.04,.057,.211,plate);
  box(.116,.007,.025,charcoal,-.08,.102,.18,plate,false);
  hitbox('glass:plate',.44,.15,.44,0,.078,0,plate);
  hitbox('glass:bar',.16,.07,.074,-.088,.112,.185,plate);
  hitbox('glass:speed',.124,.105,.081,.15,.063,.216,plate);
  hitbox('glass:motor',.17,.088,.052,-.104,.047,.224,plate);
  const bar=new T.Group();plate.add(bar);
  put(new T.CapsuleGeometry(.012,.073,5,16),flat(0xfff9ed),0,0,0,bar,false).rotation.z=Math.PI/2;
  tube(.013,.01,steel,0,0,0,bar,false).rotation.z=Math.PI/2;
  const swirl=new T.Group();plate.add(swirl);
  for(let i=0;i<3;i++){
    const arc=put(new T.TorusGeometry(.46+i*.19,.022,6,32,3.6),teal,0,0,0,swirl,false);
    arc.rotation.set(-Math.PI/2,0,i*1.9);
  }
  const deck=V(-.075,1.069,.692);
  for(const x of [-.262,.112])box(.014,.016,.44,silver,x,1.04,.667,group,false);
  for(let i=0;i<7;i++)box(.38,.012,.012,steel,deck.x,1.059,.51+i*.055,group,false);

  // A bent wash-bottle nozzle runs into the open mouth before inversion.
  const bottle=part(0,0,0),home=V(-.084,1.021,.292);
  const cap=std(0x668c94,.16,.44);
  tube(.082,.191,bone,0,.1,0,bottle,false);
  tube(.038,.055,bone,0,.222,0,bottle,false,28,.082);
  tube(.046,.043,cap,0,.266,0,bottle,false);
  label(.097,.035,'RINSE','WATER','#d2edeb','#39404b',0,.114,.083,bottle);
  rod([0,.28,0],[0,.347,0],.012,cap,bottle);
  rod([0,.347,0],[.198,.402,0],.011,cap,bottle);
  rod([.198,.402,0],[.218,.354,0],.009,cap,bottle);
  hitbox('glass:rinse',.398,.31,.41,deck.x,1.183,deck.z,group);
  hitbox('glass:rinse',.21,.38,.23,home.x,1.21,home.z,group);
  const water=flat(0xb7e2ec,{transparent:true,opacity:.78});
  const spray=tube(.009,1,water,0,0,0,group,false,10);
  const drain=tube(.012,1,water,0,0,0,group,false,10);
  const hook=V(-1.287,1.391,.302);
  rod([-1.287,1.39,.205],hook.toArray(),.014,silver,group);
  box(.203,.019,.036,steel,hook.x,hook.y,hook.z,group,false);
  const cloth=part(0,0,0);
  const fabric=std(0xffffff,0,1,{side:T.DoubleSide,vertexColors:true});
  const fold=new T.PlaneGeometry(1,1,36,40);
  const a=fold.attributes.position,colors=[];
  const weave=new T.Color(0x829da0),hem=new T.Color(0xb9ccca);
  // Taper over the rail, soften the corners and fan out towards the hem.
  // The stripe follows the folds instead of sitting on a straight bar.
  for(let i=0;i<a.count;i++){
    const u=a.getX(i)*2,t=.5-a.getY(i);
    const corner=Math.max(0,1-Math.min(t,1-t)*12);
    const phase=9.7*u+.85*t+.41*Math.sin(5*u-2*t);
    const width=.104+.022*Math.sin(1.94*t)-.024*(1-Math.sqrt(1-corner**2));
    const x=width*u+.004*Math.sin(t*7+u*3);
    const y=.17-.338*t-t*(.009*Math.sin(4*u+.7)+.006*Math.cos(phase))
      -.014*Math.abs(u)**4*(1-t);
    const z=(.006+.012*t)*Math.cos(phase)+.007*Math.sin(4*u+t*3)+.013*t*t;
    a.setXYZ(i,x,y,z);
    const stitch=t>.89&&t<.94||t===1||Math.abs(u)>.97;
    const color=weave.clone().lerp(hem,stitch?.73:.06*(1+Math.cos(phase)));
    colors.push(color.r,color.g,color.b);
  }
  fold.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  fold.computeVertexNormals();
  put(fold,fabric,0,0,0,cloth,false);
  const back=put(fold,fabric,0,.025,-.019,cloth,false);
  back.scale.set(.96,.85,.58);
  hitbox('glass:cloth',.267,.352,.11,hook.x,hook.y-.15,hook.z,group);
  const place=V();
  function syncPlate(){
    service.worldToLocal(plate.localToWorld(place.set(0,.119,-.018)));
  }
  // Keep the small animated accessories out of the room's cached shadow map.
  group.traverse(obj=>{obj.castShadow=false;});
  let phase=0,last=0;
  function update(state,pieces,now,still,hand,holdScale,wipe,follow){
    const m=state.magnet,id=Glassware.at(state,'plate'),p=pieces[id];
    const seated=p&&!m.paused;
    const turning=seated&&m.on&&!still;
    if(turning)phase=(phase+Math.min(60,now-last)*m.rpm*Math.PI/30000)%(2*Math.PI);
    last=now;
    lamp.material.color.setHex(m.on&&seated?0xa4edde:0x605864);
    dial.rotation.y=(m.rpm-450)*.006;
    bar.position.copy(m.bar&&seated?V(0,.165,-.018):V(-.08,.118,.18));
    bar.rotation.y=phase*(m.bar&&seated?1:0);
    swirl.visible=!!(m.on&&seated&&p.level);
    if(swirl.visible){
      swirl.position.set(0,.122+p.level,-.018);
      swirl.scale.setScalar(Glassware.specs[id].r);
      swirl.rotation.y=phase*.35;
    }
    const held=state.cloth==='hand';
    if(held&&!wipe)follow(cloth,hand);
    else cloth.position.copy(held?wipe:hook);
    cloth.rotation.set(wipe&&held?-Math.PI/2:0,0,held?-.21:0);
    const pressing=held&&!!wipe;
    back.visible=!pressing;
    if(pressing)cloth.scale.set(.60,.52,.23);
    else cloth.scale.setScalar(held?holdScale:1);
    if(!held){cloth.position.y-=.159;cloth.position.z+=.021;}
    else if(wipe)cloth.position.y+=.008;
    return !!turning;
  }
  function rack(p,progress,follow){
    const ramp=(a,b)=>T.MathUtils.smoothstep(progress,a,b);
    const reach=ramp(.04,.24)*(1-ramp(.42,.56));
    const flip=ramp(.56,.84),angle=Math.PI*flip;
    const lift=ramp(.44,.61)*(1-ramp(.85,1));
    const center=deck.clone().add(V(-.39*lift,p.height/2+.25*lift,0));
    p.group.rotation.z=angle;
    if(progress<.2)follow(p.group,deck);
    else p.group.position.copy(center).sub(V(0,p.height/2,0).applyAxisAngle(V(0,0,1),angle));
    const nozzle=Math.max(.22,p.height);
    bottle.position.lerp(deck.clone().add(V(-.218,nozzle-.246,0)),reach);
    if(progress>.235&&progress<.43){
      spray.visible=true;
      spray.scale.y=nozzle+.068;
      spray.position.copy(deck);spray.position.y+=.04+spray.scale.y/2;
    }
    if(progress>.72&&progress<.84){
      const lip=center.add(V(0,p.height/2,0).applyAxisAngle(V(0,0,1),angle));
      drain.visible=true;drain.scale.y=lip.y-.84;
      drain.position.copy(lip);drain.position.y-=drain.scale.y/2;
    }
  }
  function reset(visible){
    group.visible=plate.visible=visible;
    bottle.position.copy(home);
    spray.visible=drain.visible=false;
  }
  return {group,plate,place,syncPlate,deck,reset,rack,update,cloth};
}
