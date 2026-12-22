import * as T from './vendor/three.module.min.js';

const rows=[.225,.665,1.105,1.545];
const pitch=.44, face=.352;
export const instrumentSlots=Object.freeze(Array.from({length:12},(_,i)=>'instrument:'+i));
export const isInstrumentSlot=id=>instrumentSlots.includes(id);

export function mountInstrumentLockers(h,root,floor,x=13.84){
  const {box,plane,std,flat,tube}=h;
  const frame=std(0x625b75,.28,.50), inner=std(0x777080,.13,.69), edge=std(0x3b394b,.30,.54);
  const metal=std(0xa6a5b5,.66,.36), seal=std(0x383643,.15,.69), pull=std(0x93809e,.44,.41);
  const pane=flat(0xbfcce2,{transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide});
  const ready=flat(0xbbe3d8,{toneMapped:false});
  const storage=new T.Group();storage.name='Instrument room wall cabinets';root.add(storage);
  const units=[];
  for(const [i,z] of [-.18,.72,1.62].entries()){
    const cabinet=new T.Group(),hinge=new T.Group(),guides=new T.Group();
    cabinet.name='Instrument cabinet '+(i+1);
    cabinet.position.set(x,floor,z);
    cabinet.rotation.y=-Math.PI/2;
    storage.add(cabinet);cabinet.add(hinge,guides);
    hinge.name='Instrument cabinet door';hinge.position.set(-.382,.0,.265);
    const b=(w,a,d,m,x,y,z,g=cabinet)=>box(w,a,d,m,x,y,z,g,false);
    b(.82,1.93,.041,frame,0,1.05,-.25);
    for(const x of [-.394,.394]){
      b(.045,1.94,.521,frame,x,1.05,.01);
      for(const y of [.37,.81,1.25,1.69])for(const off of [-.055,0,.055]){
        b(.006,.011,.013,edge,x-Math.sign(x)*.022,y+off,.101);
      }
    }
    b(.84,.067,.527,edge,0,.132,.008);
    b(.843,.062,.554,frame,0,1.992,.02);
    b(.80,.020,.012,metal,0,1.970,.295);
    b(.75,.036,.060,edge,0,.093,.172);
    for(const x of [-.29,.29])for(const z of [-.17,.164]){
      tube(.034,.078,seal,x,.039,z,cabinet,false,12);
    }
    const lips=[];
    for(const [r,y] of rows.entries()){
      b(.748,.031,.475,inner,0,y-.0155,.006);
      b(.748,.024,.018,metal,0,y-.0135,.244);
      for(const x of [-.29,.29])b(.119,.012,.304,edge,x,y-.038,.008);
      for(const x of [-.24,.24])b(.071,.013,.003,seal,x,y-.013,.254);
      const lip=b(.25,.014,.006,ready,0,y-.012,.261,guides);
      lip.name=instrumentSlots[i*4+r];lips.push(lip);
    }
    // The smoked, gasketed leaf is a real hinge, with the glazing and
    // hardware following independently of the steel cabinet carcass.
    for(const x of [.024,.741]){
      b(.046,1.786,.038,edge,x,1.075,0,hinge);
      b(.015,1.703,.009,seal,x+(x<.1?.024:-.024),1.075,.010,hinge);
    }
    for(const y of [.195,1.955])b(.760,.049,.040,frame,.383,y,0,hinge);
    plane(.676,1.709,pane,.383,1.075,.002,hinge);
    for(const y of [.315,1.81]){
      b(.032,.113,.047,metal,.012,y,-.003,hinge);
      b(.012,.094,.007,edge,.014,y,.024,hinge);
    }
    for(const y of [.981,1.139])b(.036,.035,.057,pull,.696,y,.034,hinge);
    b(.028,.179,.033,metal,.696,1.06,.064,hinge);
    b(.038,.048,.013,edge,.697,.900,.030,hinge);
    b(.013,.004,.006,metal,.697,.899,.039,hinge);
    guides.visible=false;
    units.push({cabinet,hinge,guides,lips});
  }
  function info(slot){
    const i=instrumentSlots.indexOf(slot);
    return i<0?null:{unit:units[i>>2],y:rows[i%4]};
  }
  function target(ray){
    if(!root.visible)return null;
    if(ray.origin.x<9.16||ray.origin.x>x-.39||ray.origin.y<floor+1.0||
      ray.origin.z<-.99||ray.origin.z>2.40)return null;
    for(const [i,{cabinet}] of units.entries()){
      const local=ray.clone().applyMatrix4(cabinet.matrixWorld.clone().invert());
      // Protect against interaction through the back or from the corridor.
      if(local.direction.z>=0||local.origin.z<face||local.origin.z>3.25||Math.abs(local.origin.x) >2.57)continue;
      const distance=(face-local.origin.z)/local.direction.z;
      const p=local.at(distance,new T.Vector3());
      if(Math.abs(p.x)>=.355)continue;
      const r=rows.findIndex(y=>p.y>=y-.034&&p.y<y+pitch-.034);
      if(r>=0)return {slot:instrumentSlots[i*4+r],distance};
    }
    return null;
  }
  return {
    target,
    pose(slot){
      const {unit,y}=info(slot);
      return {cases:unit.cabinet,x:0,y,front:.213,width:.60,depth:.40,height:.365};
    },
    swing(slot,t){info(slot).unit.hinge.rotation.y=-t*1.46;},
    show(free,holding,occupied){
      for(const [i,{guides,lips}] of units.entries()){
        guides.visible=!!(free&&holding);
        if(guides.visible)lips.forEach((lip,j)=>{lip.visible=!occupied(instrumentSlots[i*4+j]);});
      }
    }
  };
}
