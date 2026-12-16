'use strict';
const Glassware = (() => {
  // Each row is a single physical piece with its own home on the cabinet.
  const inventory = [
    // id, shape, shelf x/y/z, radius, height, mL, empty g
    ['beaker','beaker',-.59,.811,.46,.149,.256,250,92],
    ['beaker2','beaker',-.24,.811,.46,.116,.207,150,67],
    ['beaker3','beaker',.015,.811,.46,.086,.151,50,34],
    ['beaker4','beaker',.42,.811,.44,.16,.31,400,135],
    ['beaker5','beaker',.65,.811,.22,.123,.241,200,78],
    ['flask','flask',-.55,1.401,.45,.19,.349,250,114],
    ['flask2','flask',-.10,1.401,.42,.145,.285,100,76],
    ['flask3','flask',.30,1.401,.44,.203,.414,500,168],
    ['beaker6','beaker',.68,1.401,.43,.087,.177,75,42],
    ['cylinder2','cylinder',-.53,1.993,.41,.060,.453,150,78],
    ['cylinder3','cylinder',-.26,1.993,.43,.051,.374,100,54],
    ['cylinder','cylinder',-.032,1.993,.46,.045,.293,50,38],
    ['cylinder4','cylinder',.207,1.993,.45,.069,.548,250,105],
    ['cylinder5','cylinder',.49,1.993,.45,.052,.371,100,54],
    ['cylinder6','cylinder',.713,1.993,.45,.044,.292,50,38]
  ];
  const specs={};
  const names={beaker:'Beaker',flask:'Volumetric flask',cylinder:'Graduated cylinder'};
  for(const [id,shape,x,y,z,r,height,capacity,mass] of inventory){
    const level=y<1?'bottom':y<1.9?'middle':'top';
    const position=inventory.filter(row=>row[3]===y&&row[2]<=x).length;
    const spec=specs[id]={shape,x,y,z,r,height,capacity,nominal:capacity,mass,name:names[shape]+' · '+level+' shelf '+position};
    if(shape==='flask'){
      spec.shelfHeight=height; // retain the original Guided display
      spec.height=capacity===100?.40:capacity===250?.46:.504;
      calibrate(spec);
    }
    if(shape==='cylinder')spec.division=capacity<=100?1:capacity===150?2:5;
  }
  // Vertical section of the inner wall. Integrate adjoining frusta once.
  // The neck above the mark can take more liquid up to a separate safe rim.
  function calibrate(spec){
    const {height:h,r,nominal}=spec;
    const profile=spec.profile=[];
    let previous;
    for(const [fraction,width] of [[0,.48],[.026,.69],[.085,.84],[.17,.92],[.235,.91],
      [.30,.84],[.36,.71],[.415,.51],[.455,.32],[.49,.218],[.53,.184],[.785,.184],[.944,.184],[1,.184]]){
      const y=.032+fraction*(h-.032),radius=r*width;
      const total=previous?previous.total+volumeOf(previous,y,radius):0;
      previous={y,radius,total};
      profile.push(previous);
    }
    spec.mark=profile.at(-3).y;
    spec.capacity=Math.floor(nominal*1000*profile.at(-2).total/profile.at(-3).total)/1000;
  }
  function volumeOf(start,y,r){
    return (y-start.y)*(start.radius**2+start.radius*r+r*r)/3;
  }
  function radiusAt(spec,y){
    if(!spec.profile)return spec.r-(spec.shape==='beaker'?.016:.009);
    let a=spec.profile[0];
    for(const b of spec.profile){
      if(y<=b.y)return a===b?a.radius:a.radius+(b.radius-a.radius)*(y-a.y)/(b.y-a.y);
      a=b;
    }
    return a.radius;
  }
  function levelAt(spec,ml){
    if(!spec.profile)return .034+(spec.height-.05)*ml/spec.capacity;
    if(ml===spec.nominal)return spec.mark;
    const target=spec.profile.at(-3).total*ml/spec.nominal;
    let a=spec.profile[0];
    for(const b of spec.profile.slice(1)){
      if(target<=b.total){
        if(a.radius===b.radius)return a.y+(target-a.total)/(a.radius*a.radius);
        let lo=a.y,hi=b.y;
        for(let i=0;i<21;i++){
          const y=(lo+hi)/2,r=a.radius+(b.radius-a.radius)*(y-a.y)/(b.y-a.y);
          if(a.total+volumeOf(a,y,r)<target)lo=y;else hi=y;
        }
        return (lo+hi)/2;
      }
      a=b;
    }
    return spec.height;
  }
  function volumeLabel(spec,ml){
    if(!ml)return 'Empty';
    if(spec.shape==='flask')return (ml===spec.nominal?'At':ml>spec.nominal?'Above':'Below')+' '+spec.nominal+' mL mark';
    const step=spec.division?spec.division/10:spec.nominal<=75?2:spec.nominal<=250?5:10;
    const n=Number((Math.round(ml/step)*step).toFixed(2));
    if(!n)return '<'+step+' mL';
    return '≈ '+n+' mL';
  }
  const create = () => ({
    vessels:Object.fromEntries(Object.keys(specs).map(id=>[id,{slot:'cabinet',ml:0}])),
    cloth:'hook',magnet:{rpm:450,bar:false,on:false,turns:0},
    running:false,offset:0,unit:'g',paper:'pad',solid:0,scoop:'stand',rod:'rest',dose:0,drawn:0
  });
  const at = (s,slot) => Object.keys(specs).find(id=>s.vessels[id].slot===slot);
  const held = s=>at(s,'hand')||(s.paper==='hand'?'paper':s.scoop==='hand'?'scoop':s.rod==='hand'?'rod':s.cloth==='hand'?'cloth':null);
  const panFree = s=>s.paper!=='pan'&&!at(s,'pan');
  function move(s,id,slot,pipetteHeld=false){
    const v=s.vessels[id];
    if(!v)return false;
    if(slot==='hand'){
      if(pipetteHeld||held(s))return false;
    }else{
      if(v.slot!=='hand'||!['cabinet','sink','pan','plate'].includes(slot))return false;
      if(slot==='plate'&&(specs[id].shape!=='beaker'||at(s,'plate')))return false;
      if(slot==='cabinet'&&(v.ml>0||v.solid)||slot==='pan'&&!panFree(s)||slot==='sink'&&at(s,slot))return false;
    }
    // Lifting the beaker parks the magnetic bar in its recess.
    if(v.slot==='plate')parkBar(s);
    delete v.point;
    if(v.slot==='sink')delete s.fineFlow;
    v.slot=slot;return true;
  }
  // The wash station has a separate drain. It never consumes a sample
  // or borrows water from the faucet. Only an empty vessel can be inverted.
  function rinse(s){
    const id=held(s)||at(s,'sink'),v=s.vessels[id];
    if(!v||v.ml||v.solid||v.solution?.dissolved||at(s,'dryer'))return false;
    if(v.slot==='sink')delete s.fineFlow;
    v.slot='dryer';
    return id;
  }
  function finishRinse(s,id){
    const v=s.vessels[id];
    if(v?.slot!=='dryer'||v.ml||v.solid||v.solution?.dissolved)return false;
    delete v.residue;
    delete v.residueLeft;
    delete v.rinseUl;
    return true;
  }
  function cloth(s){
    const hand=held(s);
    if(hand&&hand!=='cloth')return false;
    s.cloth=hand?'hook':'hand';
    return true;
  }
  function parkBar(s){
    Object.assign(s.magnet,{bar:false,on:false,turns:0});
    delete s.magnet.paused;
  }
  function motor(s,action){
    const id=at(s,'plate'),v=s.vessels[id],m=s.magnet;
    if(!v||specs[id].shape!=='beaker'||held(s))return false;
    if(action==='speed')m.rpm=m.rpm===750?150:m.rpm+150;
    else if(action==='bar'&&!m.on){m.bar=!m.bar;m.turns=0;}
    else if(action==='motor'&&m.bar&&(m.on||v.ml))m.on=!m.on;
    else return false;
    return true;
  }
  const turnsPerMix=15;
  function spin(s,seconds){
    const m=s.magnet;
    if(!m.on||!m.bar||m.paused)return false;
    const v=s.vessels[at(s,'plate')];
    if(!v?.ml){m.on=false;m.turns=0;return true;}
    if(!v.solid||!Number.isFinite(seconds)||seconds<=0)return false;
    // A short visual mixing cycle, independent of the kinetics clock.
    m.turns+=seconds*m.rpm/60;
    if(m.turns<turnsPerMix)return false;
    m.turns=0;
    return dissolve(v);
  }
  // Pointer ids change between touch contacts. Match the actual vessel,
  // input type, time and location instead. A drag cancels both taps.
  function pickupPair(){
    let last=null;
    function cancel(){last=null;}
    function tap(id,{clientX:x,clientY:y,timeStamp:time,pointerType:type},start=time){
      if(last&&last.id===id&&last.type===type&&start>=last.time&&start-last.time<=500&&
        Math.hypot(x-last.x,y-last.y)<=(type==='touch'?30:20)){
        cancel();return true;
      }
      last={id,x,y,time,type};
      return false;
    }
    return {tap,cancel};
  }
  function footprint(id){
    const {shape,r}=specs[id];
    return (shape==='cylinder'?1.9*r:r)+.016;
  }
  function onTable(s,except){
    return Object.entries(s.vessels).filter(([id,v])=>id!==except&&v.slot==='table')
      .map(([id,v])=>({...v.point,r:footprint(id),height:specs[id].height}));
  }
  function clearSpot(s,id,point){
    if(!point||!specs[id])return false;
    const {x,y,z}=point;
    return [x,y,z].every(Number.isFinite)&&onTable(s,id).every(p=>Math.hypot(x-p.x,z-p.z)>=p.r+footprint(id));
  }
  function place(s,id,point){
    const v=s.vessels[id];
    if(v?.slot!=='hand'||!clearSpot(s,id,point))return false;
    const {x,y,z}=point;
    v.slot='table';v.point={x,y,z};
    return true;
  }
  function slide(s,id,point){
    const v=s.vessels[id];
    if(!v||held(s)||!['table','plate'].includes(v.slot))return false;
    if(point?.slot==='plate'){
      if(specs[id].shape!=='beaker'||at(s,'plate'))return false;
      delete v.point;
      v.slot='plate';
      return true;
    }
    if(!clearSpot(s,id,point))return false;
    const {x,y,z}=point;
    if(v.slot==='plate')parkBar(s);
    else if(Math.hypot(x-v.point.x,z-v.point.z)<.001)return false;
    v.slot='table';v.point={x,y,z};
    return true;
  }
  function advance(s,seconds){
    const id=at(s,'sink');
    if(!s.running||!id||!Number.isFinite(seconds)||seconds<=0)return;
    // Resolve the 18 mL/s flow into whole μL, carrying sub-μL flow between
    // frames at the nozzle so the last pour can actually empty the vessel.
    const delivered=(s.nozzleFraction??0)+seconds*(s.fineFlow?250:18000);
    const ul=Math.floor(delivered+1e-8);
    s.nozzleFraction=delivered-ul;
    const v=s.vessels[id];
    const added=Math.min(ul,specs[id].capacity*1000-volume(v));
    if(added<=0)return;
    // Only a fresh fill of an empty, used vessel starts a rinse. Track
    // eligible water on the vessel, never on the liquid passed to another.
    if(v.residue!=null&&!v.solid&&(!v.ml||v.rinseUl))v.rinseUl=(v.rinseUl||0)+added;
    receive(v,water(added));
  }
  // Keep the public mL reading, doing transfers in μL like the Free Bench.
  // Pure water needs no payload. Other liquids retain extensive amounts,
  // so taking an aliquot or diluting with the tap conserves each component.
  function volume(v){
    const ul=v.ml*1000;
    return Math.abs(ul-Math.round(ul))<1e-8?Math.round(ul):ul;
  }
  const water=volume=>({volume,amounts:[0,0,0],live:false,quenched:false,source:'Water'});
  function sample(v,ul){
    if(!v.solution)return water(ul);
    const fraction=ul/volume(v);
    const portion={...v.solution,volume:ul,amounts:v.solution.amounts.map(n=>n*fraction)};
    if(portion.dissolved)portion.dissolved*=fraction;
    return portion;
  }
  // Maximum wetted volume is a visual trace only. Zero means dry powder
  // contacted the base. Pure water and solvent leave no new deposit.
  function contact(v){
    if(v.solid||v.solution?.dissolved||v.solution?.amounts?.some(n=>n>0)){
      v.residue=Math.max(v.residue??0,v.ml);
      delete v.residueLeft;
      delete v.rinseUl;
    }
  }
  function remove(v,ul,pouredFrom){
    contact(v);
    const before=volume(v),rest=before-ul;
    if(v.rinseUl&&ul>0){
      // A partial pour earns only its share. Aspiration also removes
      // that share from the budget but does not wash the walls.
      const fresh=v.rinseUl*(ul/before);
      if(rest>0)v.rinseUl-=fresh;
      else delete v.rinseUl;
      if(pouredFrom){
        // Keep an adherent layer (24% of the original, never a fraction
        // of the remainder). Only the automatic wash removes it. The loose
        // film thins with cumulative throughput, independent of pour count.
        const fixed=.24,loose=(v.residueLeft??1)-fixed;
        const washUl=150*pouredFrom.capacity+220*v.residue;
        v.residueLeft=fixed+loose*Math.exp(-fresh/washUl);
      }
    }
    if(rest<=0){v.ml=0;delete v.solution;delete v.mixed;return;}
    if(v.solution)v.solution=sample(v,rest);
    v.ml=rest/1000;
  }
  function receive(v,load){
    const before=volume(v),total=before+load.volume;
    delete v.mixed;
    if(v.solution||load.dissolved||load.source!=='Water'){
      const a=v.solution??water(before);
      const same=!before||a.source===load.source;
      const quenched=before?a.quenched:load.quenched;
      v.solution={volume:total,source:same?load.source:'Mixed sources',
        reagent:same?load.reagent:undefined,quenched,live:!quenched&&(a.live||load.live),
        amounts:a.amounts.map((n,i)=>n+load.amounts[i])};
      if(a.dissolved||load.dissolved)v.solution.dissolved=(a.dissolved||0)+(load.dissolved||0);
    }
    v.ml=total/1000;
    contact(v);
  }
  function empty(s){
    const id=at(s,'sink'),v=s.vessels[id];
    if(v)remove(v,volume(v),specs[id]);
  }
  function transfer(s,id,tool){
    const v=s.vessels[id],draw=!tool.load;
    if(!v||v.slot==='dryer'||!tool.held||held(s))return null;
    const ul=draw?tool.volume:tool.load.volume;
    if(!Number.isInteger(ul)||ul<1||ul>800)return null;
    if(draw?ul>volume(v):ul+volume(v)>specs[id].capacity*1000)return null;
    const load=draw?sample(v,ul):tool.load;
    if(draw)remove(v,ul);else receive(v,load);
    if(v.slot==='plate'&&!v.ml)spin(s,0);
    tool.load=draw?load:null;
    return {draw,load};
  }
  function pour(s,destination,accept){
    const id=at(s,'hand'),source=s.vessels[id];
    if(!source?.ml||id===destination)return 0;
    const target=s.vessels[destination];
    let ul=volume(source);
    if(target?.slot==='dryer')return 0;
    if(target){
      ul=Math.min(ul,specs[destination].capacity*1000-volume(target));
      if(ul<=0)return 0;
      receive(target,sample(source,ul));
    }else if(destination!=='drain'){
      if(!accept||ul<1)return 0;
      ul=accept(destination,Math.floor(ul),sample(source,Math.floor(ul)));
    }
    if(!ul)return 0;
    remove(source,ul,specs[id]);
    return ul/1000;
  }
  // Dry transfers resolve to the balance tick. Dissolved mass stays
  // unrounded, including the tiny fractions in pipette aliquots.
  const addMass=(a,b)=>Math.round((a+b)*10000)/10000;
  const canStir=(v,id)=>(v?.slot==='table'||v?.slot==='pan')&&specs[id]?.shape!=='flask';
  function invert(s,id){
    const v=s.vessels[id];
    if(specs[id]?.shape!=='flask'||v.slot!=='hand'||!v.ml)return false;
    if(v.solid)dissolve(v);
    v.mixed=true;
    return true;
  }
  function stir(s,id){
    const v=s.vessels[id];
    if(held(s)!=='rod'||!canStir(v,id)||!v.ml||!v.solid)return false;
    return dissolve(v);
  }
  function dissolve(v){
    // The inert teaching solute adds mass but no modeled volume or
    // kinetic species. Keep the original solution payload intact.
    const liquid=v.solution??=water(volume(v));
    liquid.dissolved=(liquid.dissolved||0)+v.solid;
    contact(v);
    delete v.solid;
    return true;
  }
  function concentration(v){
    if(!v?.ml||v.solid||!v.solution?.dissolved)return null;
    return v.solution.dissolved*1000/v.ml;
  }
  function acceptsSolid(s,id){
    const v=s.vessels[id];
    return held(s)==='paper'&&s.solid>0&&!!v&&
      (v.slot==='table'||v.slot==='pan'||v.slot==='plate'&&!s.magnet.on)&&v.ml<specs[id].capacity;
  }
  function tipPaper(s,id){
    if(!acceptsSolid(s,id))return 0;
    const v=s.vessels[id],grams=s.solid;
    delete v.mixed;
    v.solid=addMass(v.solid||0,grams);
    contact(v);
    s.solid=0;
    return grams;
  }
  function balance(s,key,pipetteHeld=false,grams=1.5){
    const hand=held(s);
    if(pipetteHeld)return false;
    if(key==='rod'&&!hand)s.rod='hand';
    else if(key==='rod'&&hand==='rod')s.rod='rest';
    else if(key==='pad'&&!hand&&s.paper==='pad')s.paper='hand';
    else if(key==='pad'&&hand==='paper')s.paper='pad';
    else if(key==='pan'&&hand==='paper'&&panFree(s))s.paper='pan';
    else if(key==='pan'&&s.paper==='pan'&&!hand)s.paper='hand';
    else if(key==='stand'&&!hand)s.scoop='hand';
    else if(key==='stand'&&hand==='scoop')s.scoop='stand';
    else if(key==='salt'&&hand==='scoop'&&!s.dose&&Number.isFinite(grams)&&grams>=.0001&&grams<=2){
      // Net amount removed from the demo jar, including the current spoon.
      s.dose=addMass(0,grams);s.drawn=addMass(s.drawn,s.dose);
    }else if(key==='shake'&&hand==='scoop'&&s.dose>0){
      const pinch=Math.min(.1,s.dose);
      s.dose=addMass(s.dose,-pinch);s.drawn=addMass(s.drawn,-pinch);
    }else if(key==='pan'&&hand==='scoop'&&s.paper==='pan'&&s.dose){
      s.solid=addMass(s.solid,s.dose);s.dose=0;
    }else return false;
    return true;
  }
  function discardSolid(s){
    const source=s.paper==='hand'?s:s.vessels[at(s,'hand')];
    if(!source?.solid||source.ml)return 0;
    const grams=source.solid;
    if(source===s)s.solid=0;
    else{contact(source);delete source.solid;}
    return grams;
  }
  // Only the display changes units. Quantize once to 0.1 mg, then
  // shift the decimal point. Round both signs alike and suppress −0.
  const units=['g','mg','kg'];
  const decimals={g:4,mg:1,kg:7};
  function cycleUnit(s){
    s.unit=units[(units.indexOf(s.unit)+1)%units.length];
  }
  function rounded(grams,scale,places){
    const raw=Math.abs(grams)*scale;
    // Half steps such as 0.00015 g can be a float just below the tie.
    const ticks=Math.round(raw+raw*Number.EPSILON);
    return ((grams<0?-ticks:ticks)/10**places).toFixed(places);
  }
  const displayMass=(grams,unit='g')=>rounded(grams,10000,decimals[unit])+' '+unit;
  const estimate=grams=>grams<.1?'<0.1 g':'≈ '+summaryMass(grams);
  const summaryMass=grams=>rounded(grams,10,1)+' g';
  function gross(s){
    if(s.paper==='pan')return addMass(.4,s.solid);
    const id=at(s,'pan');
    const v=s.vessels[id];
    return v?specs[id].mass+v.ml+(v.solid||0)+(v.solution?.dissolved||0):0;
  }
  return {create,rinse,finishRinse,cloth,motor,spin,turnsPerMix,specs,levelAt,radiusAt,volumeLabel,invert,at,held,panFree,move,place,slide,clearSpot,pickupPair,footprint,onTable,advance,volume,transfer,empty,pour,balance,canStir,stir,concentration,acceptsSolid,tipPaper,discardSolid,cycleUnit,displayMass,estimate,summaryMass,reading:s=>Number((gross(s)-s.offset).toFixed(10)),tare:s=>{s.offset=gross(s);}};
})();
if(typeof module!=='undefined')module.exports=Glassware;
