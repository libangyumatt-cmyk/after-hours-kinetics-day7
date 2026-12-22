'use strict';
const Glassware = (() => {
  const Ch=typeof module==='undefined'?Pigments:require('./pigments.js');
  const CL=typeof module==="undefined"?ClockLab:require("./clock-lab.js");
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
    ['cylinder2','cylinder',-.752,1.993,.41,.060,.453,150,78],
    ['cylinder3','cylinder',-.501,1.993,.43,.051,.374,100,54],
    ['cylinder','cylinder',-.299,1.993,.46,.045,.293,50,38],
    ['cylinder4','cylinder',-.052,1.993,.45,.069,.548,250,105],
    ['cylinder5','cylinder',.208,1.993,.45,.052,.371,100,54],
    ['cylinder6','cylinder',.426,1.993,.45,.044,.292,50,38],
    ['cylinder7','cylinder',.615,1.993,.46,.032,.229,10,17],
    ['cylinder8','cylinder',.796,1.993,.46,.032,.229,10,17],
    ['cell','cell',.181,.811,.51,.065,.235,1,3.2],
    // The low bay below the beakers is open only on the free bench.
    ['iron50','flask',-.76,.241,.51,.105,.325,50,42,'50 A'],
    ['unknown50','flask',-.50,.241,.51,.105,.325,50,42,'50 B'],
    ...Array.from({length:5},(_,i)=>['std'+(i+1),'flask',-.26+i*.21,.241,.51,.073,.252,10,19,'10 · '+(i+1)]),
    ['dryVial','beaker',.785,.241,.51,.055,.16,20,8.4312,'VIAL']
  ];
  const specs={};
  const names={cell:'Microcuvette',beaker:'Beaker',flask:'Volumetric flask',cylinder:'Graduated cylinder'};
  for(const [id,shape,x,y,z,r,height,capacity,mass,tag] of inventory){
    const level=y<1?'bottom':y<1.9?'middle':'top';
    const position=inventory.filter(row=>row[1]!=='cell'&&row[3]===y&&row[2]<=x).length;
    const spec=specs[id]={shape,x,y,z,r,height,capacity,nominal:capacity,mass,name:names[shape]+' · '+level+' shelf '+position};
    if(shape==='cell')spec.name='Microcuvette · bottom shelf';
    if(tag){
      spec.tag=tag;
      spec.name=(id==='dryVial'?'Drying vial':names[shape])+' · low shelf '+position+' · '+capacity+' mL';
    }
    if(shape==='flask'){
      spec.shelfHeight=height; // retain the original Guided display
      if(!tag)spec.height=capacity===100?.40:capacity===250?.46:.504;
      calibrate(spec);
    }
    if(shape==='cylinder'){
      spec.division=capacity===10?.2:capacity<=100?1:capacity===150?2:5;
      if(capacity===10)spec.labOnly=true;
      else spec.guidedX=[-.53,-.26,-.032,.207,.49,.713][position-1];
    }
  }
  for(const [id,name,x,r,height,capacity,mass] of Ch.pieces)
    specs[id]={shape:'extract',name,x:x*1.19,y:1.166,z:-.275,r,height,capacity,nominal:capacity,mass,chl:true,labOnly:true};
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
    if(spec.shape==='cell')return Math.round(ml*1000)+' µL';
    if(spec.shape==='flask')return (ml===spec.nominal?'At':ml>spec.nominal?'Above':'Below')+' '+spec.nominal+' mL mark';
    const step=spec.division?spec.division/10:spec.nominal<=75?2:spec.nominal<=250?5:10;
    const n=Number((Math.round(ml/step)*step).toFixed(2));
    if(!n)return '<'+step+' mL';
    return '≈ '+n+' mL';
  }
  const create = () => ({
    vessels:Object.fromEntries(Object.keys(specs).map(id=>[id,{slot:'cabinet',ml:0}])),
    burette:{ml:0,open:false,fraction:0},cloth:'hook',magnet:{rpm:450,bar:false,on:false,turns:0},
    running:false,offset:0,unit:'g',jar:false,paper:'pad',solid:0,scoop:'stand',rod:'rest',dose:0,drawn:0
  });
  // An optional paper label belongs to the physical flask. Its fixed tag,
  // chemical preparation and observation IDs must survive edits unchanged.
  function noteText(value){
    if(typeof value!=='string')return '';
    return Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ')
      .trim().replace(/\s+/g,' ')).slice(0,16).join('').trim();
  }
  function labelFlask(s,id,text){
    const v=s.vessels[id];
    if(!v||specs[id]?.shape!=='flask'||typeof text!=='string')return false;
    const label=noteText(text);
    if(label)v.note=label;
    else delete v.note;
    return true;
  }
  const at = (s,slot) => Object.keys(specs).find(id=>s.vessels[id].slot===slot);
  const held = s=>s.jar?'jar':at(s,'hand')||(s.paper==='hand'?'paper':s.scoop==='hand'?'scoop':s.rod==='hand'?'rod':s.cloth==='hand'?'cloth':null);
  const panFree = s=>s.paper!=='pan'&&!at(s,'pan');
  function move(s,id,slot,pipetteHeld=false){
    const v=s.vessels[id];
    if(!v)return false;
    if(slot==='hand'){
      if(pipetteHeld||held(s))return false;
    }else{
      if(v.slot!=='hand'||!['cabinet','sink','pan','plate','buret'].includes(slot))return false;
      if(slot==='buret'&&(s.micro||specs[id].shape==='cell'||at(s,slot)))return false;
      if(slot==='plate'&&(specs[id].shape!=='beaker'||at(s,'plate')))return false;
      if(slot==='cabinet'&&(v.ml>0||v.solid||v.leaves||v.cake||v.plate)||slot==='pan'&&!panFree(s)||slot==='sink'&&at(s,slot))return false;
    }
    // Lifting the beaker parks the magnetic bar in its recess.
    if(v.slot==='plate')parkBar(s);
    if(id==='filter')delete v.hose;
    delete v.point;
    if(v.slot==='sink')delete s.fineFlow;
    v.slot=slot;return true;
  }
  // The wash station has a separate drain. It never consumes a sample
  // or borrows water from the faucet. Only an empty vessel can be inverted.
  function rinse(s){
    const id=held(s)||at(s,'sink'),v=s.vessels[id];
    if(!v||!v.film&&(v.ml||v.solution?.dissolved)||v.solid||at(s,'dryer'))return false;
    if(v.leaves||v.cake||v.plate)return false;
    if(v.slot==='sink')delete s.fineFlow;
    v.slot='dryer';
    return id;
  }
  function finishRinse(s,id){
    const v=s.vessels[id];
    if(v?.slot!=='dryer'||!v.film&&(v.ml||v.solution?.dissolved)||v.solid)return false;
    if(v.film)remove(v,volume(v));
    if(v.conditioning)v.conditioning={count:0};
    for(const key of ['vents','rest','sealed','ground','crushed','agitate'])delete v[key];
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
    if(!needsMix(v)){m.turns=0;return false;}
    if(!Number.isFinite(seconds)||seconds<=0)return false;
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
    if(v.residue!=null&&!v.solid&&(!v.ml||v.film||v.rinseUl))v.rinseUl=(v.rinseUl||0)+added;
    receive(v,water(added));
  }
  // Keep the public mL reading, doing transfers in μL like the Free Bench.
  // Pure water needs no solution payload. Other liquids retain extensive amounts,
  // so taking an aliquot or diluting with the tap conserves each component.
  function volume(v){
    const ul=v.ml*1000;
    return Math.abs(ul-Math.round(ul))<1e-8?Math.round(ul):ul;
  }
  const water=volume=>({volume,amounts:[0,0,0],live:false,quenched:false,source:'Water'});
  // Extensive volumes (µL) from each labelled stock survive mixing and
  // subdivision. The teaching model adds volumes without contraction.
  const stocks=['Ethanol','Ethanol 50% (v/v)'],liquids=[...stocks,'Water',...Object.keys(CL.liquids),...Object.keys(Ch.liquids)];
  const salts={'Fe standard':'iron','Fe unknown':'unknownIron',...CL.solids,'Anhydrous magnesium sulfate':'drySalt'};
  const species=Object.values(salts);
  const tracers=[...species,...Object.values(CL.liquids),...Ch.keys];
  function alcohol(load){
    const a=load?.stocks;
    return a?a[0]+a[1]/2:0;
  }
  function strength(load){
    return alcohol(load)?+(100*alcohol(load)/load.volume).toFixed(2)+'% v/v ethanol':'';
  }
  function stockLiquid(name,ul){
    if(!liquids.includes(name)||!Number.isInteger(ul)||ul<1)return null;
    // Stockroom ID 'Water' denotes the deionized water bottle. Faucet
    // fills and earlier saves have no evidence of that source.
    if(Ch.liquids[name])return {...water(ul),source:name,[Ch.liquids[name]]:ul};
    if(CL.liquids[name])return {...water(ul),source:name,[CL.liquids[name]]:ul};
    if(name==='Water')return {...water(ul),diWater:true};
    return {...water(ul),source:name===stocks[0]?'100% ethanol':'50% ethanol',reagent:'solvent',
      stocks:name===stocks[0]?[ul,0]:[0,ul]};
  }
  function sample(v,ul){
    if(!v.solution){
      const load=water(ul);
      // A drawn portion includes any retained film, unlike the record
      // of the fresh blank placed in the cell.
      if(v.diWater&&(!v.carry?.volume||v.carry.diWater))load.diWater=true;
      return load;
    }
    const fraction=ul/volume(v);
    const portion={...v.solution,volume:ul,amounts:v.solution.amounts.map(n=>n*fraction)};
    delete portion.blending;
    if(portion.rx)portion.rx={...portion.rx};
    if(portion.stocks)portion.stocks=portion.stocks.map(n=>n*fraction);
    if(portion.dissolved)portion.dissolved*=fraction;
    for(const k of tracers)if(portion[k])portion[k]*=fraction;
    if(portion.curcumin)portion.curcumin*=fraction;
    return portion;
  }
  // Maximum wetted volume is a visual trace only. Zero means dry powder
  // contacted the base. Pure water and solvent leave no new deposit.
  function contact(v){
    if(v.carry&&v.rinseUl)return;
    if(Ch.present(v.solution)||CL.present(v.solution)||v.solid||v.solution?.dissolved||v.solution?.amounts?.some(n=>n>0)){
      v.residue=Math.max(v.residue??0,v.ml);
      delete v.residueLeft;
      delete v.rinseUl;
    }
  }
  // Teaching approximation, not a specified cuvette retention volume.
  // The wet walls hold up to 4 µL of the actual homogeneous liquid. It
  // remains in ml/solution (and on the balance), never a second reservoir.
  const filmUl=4;
  function available(v,id){
    return id==='cell'?Math.max(0,volume(v)-filmUl):volume(v);
  }
  function clearWeighing(v){
    delete v.b03Mass;delete v.b03Count;
  }
  function remove(v,ul,pouredFrom){
    contact(v);
    const before=volume(v),rest=before-ul;
    clearWeighing(v); // any new preparation from the remainder needs a new weighing
    // VIS records only unscanned portions of a tagged preparation poured
    // down to the wet film. A partial pour or an emptied scan isn't a rinse.
    if(v.conditioning&&pouredFrom?.shape==='cell'&&before>filmUl&&rest<=filmUl&&ul>0){
      const batch=v.solution?.preparation?.batch,prior=v.conditioning;
      v.conditioning=batch&&!prior.scanned
        ?{batch,count:1+(batch===prior.batch?prior.count:0)}:{count:0};
    }
    if(v.rinseUl&&ul>0){
      // A partial pour earns only its share. Aspiration also removes
      // that share from the budget but does not wash the walls.
      const fresh=v.rinseUl*(ul/before);
      if(rest>0&&!(pouredFrom?.shape==='cell'&&rest<=filmUl))v.rinseUl-=fresh;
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
    if(rest<=0){delete v.agitate;delete v.rest;delete v.vents;delete v.sealed;delete v.diWater;delete v.film;delete v.carry;delete v.settled;v.ml=0;if(!v.solid)delete v.feWeighed;delete v.solution;delete v.mixed;return;}
    if(v.carry){
      v.carry.volume*=rest/before;
      v.carry.dissolved*=rest/before;
      for(const k of tracers)if(v.carry[k])v.carry[k]*=rest/before;
    }
    if(v.solution)v.solution=sample(v,rest);
    v.ml=rest/1000;
  }
  function receive(v,load){
    const before=volume(v),total=before+load.volume;
    if(v.vents)delete v.rest;
    delete v.mixed;
    if(load.volume){delete v.drySeconds;delete v.coolSeconds;}
    if(load.dissolved)clearWeighing(v);
    // The tag applies only when every fresh addition has a confirmed
    // bottle source. A single unknown addition invalidates that claim.
    const di=load.diWater===true&&(!before||v.film||v.diWater===true);
    if(v.film){
      const pureFilm=v.diWater&&!v.solution&&(!v.carry?.volume||v.carry.diWater);
      v.carry={volume:before,dissolved:v.solution?.dissolved||0};
      if(pureFilm)v.carry.diWater=true;
      for(const k of tracers)if(v.solution?.[k])v.carry[k]=v.solution[k];
      delete v.film;
    }
    if(di)v.diWater=true;else delete v.diWater;
    if(v.solution||load.dissolved||load.source!=='Water'){
      const a=v.solution??water(before);
      const same=!before||a.source===load.source;
      const quenched=before?a.quenched:load.quenched;
      v.solution={volume:total,source:same?load.source:'Mixed sources',
        reagent:same?load.reagent:undefined,quenched,live:!quenched&&(a.live||load.live),
        amounts:a.amounts.map((n,i)=>n+load.amounts[i])};
      if(load.preparation&&(!before||before===v.carry?.volume||a.preparation?.batch===load.preparation.batch))
        v.solution.preparation=load.preparation;
      if(a.stocks||load.stocks){
        v.solution.stocks=stocks.map((_,i)=>(a.stocks?.[i]||0)+(load.stocks?.[i]||0));
        if(load.source!=='Water')delete v.rinseUl;
      }
      for(const k of tracers)if(a[k]||load[k])v.solution[k]=(a[k]||0)+(load[k]||0);
      CL.combine(v.solution,a,load,before===v.carry?.volume);
      Ch.combine(v.solution,a,load,before===v.carry?.volume);
      // The film contributes to absorbance, not batch identity.
      const oldFe=(a.iron||a.unknownIron)&&before!==v.carry?.volume;
      const newFe=load.iron||load.unknownIron;
      if(oldFe||newFe){
        // A dilution still has a source but no longer has the old flask's
        // final volume. Only a fresh inversion can document the new batch.
        const prior=a.feOrigin||a.fePrep,next=load.feOrigin||load.fePrep;
        const origin=oldFe?prior:next;
        v.solution.feWeighed=(!oldFe||!!a.feWeighed)&&(!newFe||!!load.feWeighed);
        if(origin&&(!oldFe||!newFe||prior?.batch===next?.batch)){
          if(oldFe&&(!newFe||a.feOrigin)||newFe&&load.feOrigin||
             !oldFe&&newFe&&before>(v.carry?.volume||0))v.solution.feOrigin=origin;
          else v.solution.fePrep=origin;
        }
      }
      if(a.curcumin||load.curcumin)v.solution.curcumin=(a.curcumin||0)+(load.curcumin||0);
      if(a.dissolved||load.dissolved)v.solution.dissolved=(a.dissolved||0)+(load.dissolved||0);
    }
    v.ml=total/1000;
    contact(v);
  }
  function empty(s){
    const id=at(s,'sink'),v=s.vessels[id];
    if(v){
      const ul=available(v,id);
      if(ul>0)remove(v,ul,specs[id]);
      if(id==='cell'&&v.ml)v.film=true;
    }
  }
  // One squeeze of an uncalibrated disposable bulb. A nominal 3 mL
  // capacity bounds each draw, never a minimum or a recipe target.
  function bulbDraw(s,from,pairedRack=false){
    const to=from==='organic1'?'organic2':from==='organic2'?'organic1':null;
    if(!to||held(s))return;
    const a=s.vessels[from],b=s.vessels[to];
    if(a.sealed||b.sealed||a.slot!=='table'||b.slot!=='table')return;
    // The Guided rack fixes both tubes in place. Free Lab uses live poses.
    if(!pairedRack&&(!a.point||!b.point||Math.abs(a.point.y-b.point.y)>.01||
       Math.hypot(a.point.x-b.point.x,a.point.z-b.point.z)>.8))return;
    const ul=Math.min(3000,volume(a),specs[to].capacity*1000-volume(b));
    if(ul>0)return {from,to,ul};
  }
  function bulbTransfer(s,from,pairedRack=false){
    const stroke=bulbDraw(s,from,pairedRack);
    if(!stroke)return;
    const {to,ul}=stroke,a=s.vessels[from],load=sample(a,ul);
    remove(a,ul);receive(s.vessels[to],load);
    return {...stroke,load};
  }
  function transfer(s,id,tool){
    const v=s.vessels[id],draw=!tool.load;
    if(!v||v.sealed||v.slot==='dryer'||!tool.held||held(s))return null;
    const ul=draw?tool.volume:tool.load.volume;
    if(!Number.isInteger(ul)||ul<1||ul>800)return null;
    if(!draw&&id==='tlc'&&tool.load.volume<=50&&Ch.spot(v,tool))return {draw,load:{volume:ul,reagent:'solvent'}};
    if(draw?v.film||ul>volume(v):ul+volume(v)>specs[id].capacity*1000)return null;
    const load=draw?sample(v,ul):tool.load;
    if(draw){
      remove(v,ul);
      if(id==='cell'&&v.ml&&!available(v,id))v.film=true;
    }else receive(v,load);
    if(v.slot==='plate'&&!v.ml)spin(s,0);
    tool.load=draw?load:null;
    return {draw,load};
  }
  const buretteCapacity=50000;
  // Integer µL from one physical press. A fine tap, then a slow first
  // second for trimming, then a faster stream. No target fill level.
  function chargeDose(ms){
    if(!Number.isFinite(ms)||ms<0)return 0;
    return Math.round(50+Math.max(0,Math.min(ms,1100)-150)+Math.max(0,ms-1100)*10);
  }
  function charge(s,source,ms,sent=0){
    const b=s.burette,id=at(s,'hand'),v=s.vessels[id];
    if(s.micro||!Number.isSafeInteger(sent)||sent<0)return 0;
    let ul=Math.min(buretteCapacity-volume(b),chargeDose(ms)-sent);
    if(ul<=0)return 0;
    if(liquids.includes(source)){
      if(held(s))return 0;
      if(source===Ch.standard){
        ul=Math.min(ul,s.chlStock||0);
        if(!ul)return 0;
        s.chlStock-=ul;
      }
      receive(b,stockLiquid(source,ul));
    }else{
      if(!v||v.sealed||id!==source||v.solid)return 0;
      ul=Math.min(ul,available(v,id));
      if(ul<=0)return 0;
      receive(b,sample(v,ul));
      remove(v,ul,specs[id]);
      if(id==='cell'&&!available(v,id))v.film=true;
    }
    return ul;
  }
  function drainBurette(s,accept){
    const b=s.burette,ul=volume(b);
    if(s.micro||!ul||!accept||at(s,'buret'))return 0;
    const accepted=accept('waste',ul,sample(b,ul));
    if(!Number.isSafeInteger(accepted)||accepted<=0||accepted>ul)return 0;
    remove(b,accepted);
    b.open=false;b.fraction=0;
    return accepted;
  }
  function stockDose(s,name,id,ms){
    if(s.micro||held(s)||!liquids.includes(name)||!Number.isFinite(ms)||ms<0)return 0;
    const b=id==='burette',v=b?s.burette:s.vessels[id];
    if(!b&&(!v||v.sealed||!['table','pan','sink','plate','buret'].includes(v.slot)))return 0;
    if(name===Ch.standard&&!(s.chlStock>0))return 0;
    const space=(b?buretteCapacity:specs[id].capacity*1000)-volume(v);
    if(name==='Water'&&!b&&specs[id].profile){
      // Hold for a stream. Slow through the neck, with 20 µL taps.
      const fast=Math.max(0,specs[id].nominal*1000-volume(v)-400);
      const t=Math.max(0,ms-175),rate=specs[id].nominal<=10?7:25;
      return Math.min(Math.floor(space),Math.round(20+Math.min(fast,t*rate)+Math.max(0,t-fast/rate)*.22));
    }
    // A short glass pour is 1 mL. Blend into the familiar 35 mL/s rate.
    const amount=b?chargeDose(ms):ms>=250?ms*35:1000+Math.max(0,ms-150)*77.5;
    return Math.min(name===Ch.standard?s.chlStock:Infinity,Math.floor(space),Math.round(amount));
  }
  function stockPour(s,name,id,ms){
    const ul=stockDose(s,name,id,ms);
    const v=id==='burette'?s.burette:s.vessels[id];
    if(ul<1)return 0;
    if(name===Ch.standard)s.chlStock-=ul;
    receive(v,stockLiquid(name,ul));
    return ul/1000;
  }
  // Keep the charge in this same tube. An attached sample must stay accessible.
  function stowBurette(s){
    if(s.micro||at(s,'buret'))return false;
    s.burette.open=false;
    s.burette.fraction=0;
    return true;
  }
  function outlet(s){
    const b=s.burette,id=at(s,'buret');
    return !s.micro&&b?.open&&b.ml&&id?Math.min(volume(b),specs[id].capacity*1000-volume(s.vessels[id])):0;
  }
  function dispense(s,seconds){
    const limit=outlet(s);
    if(!(limit>0)||!Number.isFinite(seconds)||seconds<=0)return 0;
    const b=s.burette,amount=b.fraction+seconds*2000;
    const ul=Math.min(limit,Math.floor(amount+1e-8));
    b.fraction=ul===limit?0:Math.max(0,amount-ul);
    if(!ul)return 0;
    receive(s.vessels[at(s,'buret')],sample(b,ul));
    remove(b,ul);
    return ul;
  }
  function pour(s,destination,accept){
    const id=at(s,'hand'),source=s.vessels[id];
    if(!source?.ml||source.sealed||id===destination)return 0;
    const target=s.vessels[destination];
    let ul=available(source,id);
    if(!ul)return 0;
    if(target?.sealed||target?.slot==='dryer')return 0;
    if(destination==='burette')return charge(s,id,0)/1000;
    if(target){
      ul=Math.min(ul,specs[destination].capacity*1000-volume(target));
      if(ul<=0)return 0;
      // Preserve the net reading on quantitative transfer of the whole
      // dissolved portion. Never attribute the full mass to an aliquot.
      const whole=ul===volume(source)&&source.b03Mass&&!source.solid&&
        Math.abs(source.b03Mass-source.solution?.unknownIron)<1e-10&&
        !target.solid&&!target.solution?.dissolved&&specs[destination].shape==='flask';
      if(id==='separator'){
        const bottom=Ch.partition(source,ul,sample);
        if(bottom){receive(target,bottom);return bottom.volume/1000;}
      }
      const portion=sample(source,ul);
      if(id==='mortar'&&source.leaves){
        const pulp=source.leaves*ul/volume(source);
        portion.pulp=(portion.pulp||0)+pulp;
        source.leaves-=pulp;source.agitate=0;
        if(!source.leaves){delete source.ground;delete source.crushed;}
      }
      receive(target,portion);
      if(whole){
        target.b03Mass=source.b03Mass;
        if(source.b03Count)target.b03Count=source.b03Count;
      }
    }else if(destination!=='drain'){
      if(!accept||ul<1)return 0;
      ul=accept(destination,Math.floor(ul),sample(source,Math.floor(ul)));
    }
    if(!ul)return 0;
    remove(source,ul,specs[id]);
    if(id==='cell'&&!available(source,id))source.film=true;
    return ul/1000;
  }
  // Dry transfers resolve to the balance tick. Dissolved mass stays
  // unrounded, including the tiny fractions in pipette aliquots.
  const addMass=(a,b)=>Math.round((a+b)*10000)/10000;
  const canStir=(v,id)=>(v?.slot==='table'||v?.slot==='pan')&&!['flask','cell'].includes(specs[id]?.shape);
  function invert(s,id){
    const v=s.vessels[id];
    if(specs[id]?.shape!=='flask'||v.slot!=='hand'||!v.ml)return false;
    if(needsMix(v))dissolve(v);
    if(!v.mixed&&(v.solution?.iron||v.solution?.unknownIron)){
      const l=v.solution,prior=l.feOrigin||l.fePrep,parent=prior?.stock||prior;
      delete l.feOrigin;
      const stock=parent&&l.iron&&(prior.id!==id||prior.stock)?{batch:parent.batch,grams:parent.grams,ml:parent.ml,weighed:parent.weighed}:null;
      s.batchNo=(s.batchNo||0)+1;
      l.fePrep={id,batch:s.batchNo,ml:v.ml,grams:l.iron||l.unknownIron,
        b03Mass:l.unknownIron?v.b03Mass:undefined,
        ...(l.unknownIron&&v.b03Count?{b03Count:v.b03Count}:{}),
        weighed:!!l.feWeighed,stock,
        portion:stock?l.iron*stock.ml*1000/stock.grams:null,clear:!v.solid};
    }
    v.mixed=true;
    return true;
  }
  function stir(s,id){
    const v=s.vessels[id];
    if(held(s)!=='rod'||!canStir(v,id)||!v.ml||!v.solid&&!needsMix(v)&&!CL.present(v.solution))return false;
    return dissolve(v);
  }
  // Solubilities in g per mL of additive solvent, simulated at 25 °C.
  // Pure curcumin (PC), Table 1, Food Sci. Technol. 35 (2015):
  // https://www.scielo.br/j/cta/a/MngxC7yjbmBGnY4PGwQkKkh/?lang=en
  // Water: 1.34 mg/L; 99.5% ethanol: 8895.89 mg/L. Use the latter as
  // a proxy for neat ethanol. Both curve shapes and the *generic* salt
  // endpoints are illustrative, not measured mixture solubilities.
  const solubility={
    salt:x=>.001+.349*(1-x)**3,
    curcumin:x=>.00000134+(.00889589-.00000134)*x**5
  };
  // dissolved / solid are total grams. Curcumin is the tagged subset
  // in each phase; the balance is demo salt. Kinetic species are separate.
  // Evaluate only on mixing. Each solid has its own mass budget and
  // saturation limit; changing solvent can also bring material back out.
  function equilibrium(v){
    const liquid=v.solution,x=Math.min(1,alcohol(liquid)/volume(v));
    const yellow=(v.curcuminSolid||0)+(liquid?.curcumin||0);
    // Teaching limits in g/mL, not measured hydrate solubilities.
    const tagged={};
    let total=0,clear=0;
    for(const k of species){
      const grams=(liquid?.[k]||0)+(v[k+'Solid']||0);
      if(!grams)continue;
      const limit=k==='drySalt'&&liquid?.heptane?0:(CL.limits[k]??(k==='iron' ? .08 : .045))*(1-x)**2;
      tagged[k]=Math.min(grams,v.ml*limit);
      tagged[k+'Solid']=grams-tagged[k];
      total+=grams;clear+=tagged[k];
    }
    const salt=Math.max(0,(v.solid||0)+(liquid?.dissolved||0)-yellow-total);
    const curcumin=Math.min(yellow,v.ml*solubility.curcumin(x));
    const clearSalt=Math.min(salt,v.ml*solubility.salt(x));
    const solid=yellow-curcumin+(salt-clearSalt)+(total-clear);
    return {...tagged,curcumin,dissolved:curcumin+clearSalt+clear,solid,curcuminSolid:yellow-curcumin};
  }
  function needsMix(v){
    if(!v?.ml||!(v.solid||v.solution?.dissolved))return false;
    if(v.solid&&!v.settled)return true;
    const next=equilibrium(v);
    return Math.abs(next.solid-(v.solid||0))>1e-14||
      Math.abs(next.curcuminSolid-(v.curcuminSolid||0))>1e-14;
  }
  function dissolve(v){
    const next=equilibrium(v);
    const liquid=v.solution??=water(volume(v));
    if(v.drySaltSolid&&liquid.heptane&&liquid.pigment)liquid.driedChl=liquid.pigment;
    liquid.dissolved=next.dissolved;
    if(v.ironSolid||v.unknownIronSolid)liquid.feWeighed=!!v.feWeighed;
    for(const k of species){
      if(next[k])liquid[k]=next[k];else delete liquid[k];
      if(next[k+'Solid']>1e-14)v[k+'Solid']=next[k+'Solid'];else delete v[k+'Solid'];
    }
    if(next.curcumin)liquid.curcumin=next.curcumin;
    if(next.curcuminSolid>1e-14)v.curcuminSolid=next.curcuminSolid;
    else delete v.curcuminSolid;
    if(next.solid>1e-14){v.solid=next.solid;v.settled=true;}
    else{delete v.solid;delete v.settled;}
    contact(v);
    return true;
  }
  function concentration(v){
    if(!v?.ml||v.solid&&!v.settled||!v.solution?.dissolved)return null;
    return v.solution.dissolved*1000/v.ml;
  }
  // Depth in CSS pixels, output in 0.1 mg balance ticks. Keep the first
  // few milligrams spread over a generous part of the stroke in both labs.
  function scoopTicks(depth,width,micro=false){
    if(!Number.isFinite(depth)||depth<7)return 0;
    const span=Math.min(156,Math.max(108,width*.38));
    const u=Math.min(1,(depth-7)/(span-7));
    return Math.round(1+69*u*u+(micro?0:80*u**5));
  }
  const pinch=s=>Math.min(s.dose,s.feDose&&s.dose>.002 ? .001 : .0001);
  function acceptsSolid(s,id){
    const v=s.vessels[id],hand=held(s);
    const pouring=hand==='jar'&&!s.micro;
    if(id==='pan')return pouring&&s.paper==='pan'&&!s.paperLeaves;
    if(hand==='paper'&&s.paperLeaves)return id==='mortar'&&['table','pan'].includes(v.slot)&&v.ml<specs[id].capacity;
    return id!=='cell'&&(pouring||hand==='paper'&&s.solid>0)&&!!v&&
      (v.slot==='table'||v.slot==='pan'||v.slot==='plate'&&!s.magnet.on)&&v.ml<specs[id].capacity;
  }
  // Decant from the existing demo salt jar only. The paper and open
  // vessels share the same inert solute and mass ledger as the spatula.
  function tipJar(s,id,ms=0){
    if(!s.jar||!acceptsSolid(s,id)||!Number.isFinite(ms)||ms<0)return 0;
    const grams=addMass(.25,Math.min(1.75,Math.max(0,ms-260)*.0008));
    if(id==='pan')s.solid=addMass(s.solid,grams);
    else deposit(s.vessels[id],grams);
    s.drawn=addMass(s.drawn,grams);
    return grams;
  }
  // Reuse the existing curcumin stock only in the unassigned Lab. VIS
  // still requires the weighed portion and its matched solvent.
  function tipCurcumin(s,name,id,ms){
    const v=s.vessels[id];
    if(s.micro||held(s)||name!=='Curcumin'||!v||specs[id].shape!=='beaker'||
       !(v.slot==='table'||v.slot==='pan'||v.slot==='plate'&&!s.magnet.on)||
       v.ml>=specs[id].capacity||!Number.isFinite(ms)||ms<0)return 0;
    const grams=addMass(.005,Math.min(.01,Math.max(0,ms-260)*.000005));
    deposit(v,grams,true);
    return grams;
  }
  function deposit(v,grams,yellow=false){
    delete v.mixed;clearWeighing(v);
    // A partial residue may be much smaller than the 0.1 mg weighing tick.
    if(yellow)v.curcuminSolid=+((v.curcuminSolid||0)+grams).toFixed(14);
    v.solid=+((v.solid||0)+grams).toFixed(14);
    delete v.settled;
    contact(v);
  }
  function ironDeposit(v,k,grams,weighed){
    if(!v.solid&&!v.ml)v.feWeighed=weighed;
    else v.feWeighed=weighed&&(v.feWeighed||!v.solid&&!v.solution?.dissolved);
    if(v.solution){delete v.solution.fePrep;delete v.solution.feOrigin;}
    v[k+'Solid']=(v[k+'Solid']||0)+grams;
    deposit(v,grams);
    delete v.drySeconds;delete v.coolSeconds;
  }
  function tipIron(s,name,id,ms){
    const v=s.vessels[id],k=salts[name];
    if(!k||!v||held(s)||!['table','pan','plate'].includes(v.slot)||id==='cell'||v.ml>=specs[id].capacity||!Number.isFinite(ms)||ms<0)return 0;
    const grams=addMass(.025,Math.min(.5,Math.max(0,ms-200)*.0002));
    ironDeposit(v,k,grams,false);
    return grams;
  }
  function tipPaper(s,id){
    if(held(s)!=='paper'||!acceptsSolid(s,id))return 0;
    if(s.paperLeaves){
      const mass=s.paperLeaves;
      if(!Ch.addLeaves(s.vessels[id],mass))return 0;
      delete s.paperLeaves;
      return mass;
    }
    const grams=s.solid,v=s.vessels[id];
    // A second tared transfer into the same preparation adds to the
    // recorded total only while all previous material is accounted for.
    const previous=v.b03Mass||0,count=v.b03Count||(previous?1:0);
    const measured=s.b03Paper===grams&&s.unknownIronPaper===grams&&
      Math.abs(previous-(v.solid||0)-(v.solution?.dissolved||0))<1e-10;
    delete s.b03Paper;
    const yellow=s.micro?grams:Math.min(grams,s.yellowPaper||0);
    if(yellow)deposit(s.vessels[id],yellow,true);
    let rest=grams-yellow;
    for(const k of species){
      const q=s[k+'Paper']||0;
      if(q)ironDeposit(s.vessels[id],k,q,true);
      rest-=q;delete s[k+'Paper'];
    }
    if(rest>1e-10)deposit(s.vessels[id],rest,false);
    if(measured){
      v.b03Mass=addMass(previous,grams);
      if(count)v.b03Count=count+1;
    }
    s.yellowPaper=0;
    s.solid=0;
    return grams;
  }
  function balance(s,key,pipetteHeld=false,grams=.001,source=null){
    const hand=held(s);
    if(pipetteHeld)return false;
    if(key==='jar'&&!s.micro&&(!hand||hand==='jar'))s.jar=!s.jar;
    else if(key==='rod'&&!hand)s.rod='hand';
    else if(key==='rod'&&hand==='rod')s.rod='rest';
    else if(key==='pad'&&!hand&&s.paper==='pad')s.paper='hand';
    else if(key==='pad'&&hand==='paper')s.paper='pad';
    else if(key==='pan'&&hand==='paper'&&panFree(s))s.paper='pan';
    else if(key==='pan'&&s.paper==='pan'&&!hand){
      // Snapshot the actual net B03 reading before the paper leaves the pan.
      // A direct jar pour or an untared gross value is not a net observation.
      delete s.b03Paper;
      if(s.unknownIronPaper&&s.offset===.4)s.b03Paper=Number((gross(s)-s.offset).toFixed(4));
      s.paper='hand';
    }
    else if(key==='stand'&&!hand)s.scoop='hand';
    else if(key==='stand'&&hand==='scoop')s.scoop='stand';
    else if(key==='salt'&&hand==='scoop'&&!s.dose&&Number.isFinite(grams)&&grams>=.0001&&grams<=(salts[source] ? .25 : s.micro?.007:.015)){
      // Net amount removed from the demo jar, including the current spoon.
      s.feDose=salts[source]||null;s.yellowDose=0;s.dose=addMass(0,grams);s.drawn=addMass(s.drawn,s.dose);
    }else if(key==='shake'&&hand==='scoop'&&s.dose>0){
      const returned=pinch(s);
      s.dose=addMass(s.dose,-returned);if(!s.dose)delete s.feDose;s.yellowDose=Math.min(s.yellowDose||0,s.dose);s.drawn=addMass(s.drawn,-returned);
    }else if(key==='pan'&&hand==='scoop'&&s.paper==='pan'&&!s.paperLeaves&&s.dose){
      if(s.feDose){const key=s.feDose+'Paper';s[key]=addMass(s[key]||0,s.dose);delete s.feDose;}
      s.solid=addMass(s.solid,s.dose);s.yellowPaper=addMass(s.yellowPaper||0,s.yellowDose||0);s.dose=0;s.yellowDose=0;
    }else return false;
    return true;
  }
  function discardSolid(s){
    if(held(s)==='scoop'&&s.dose){
      const grams=s.dose;delete s.feDose;s.dose=0;s.yellowDose=0;return grams;
    }
    const source=s.paper==='hand'?s:s.vessels[at(s,'hand')];
    if(source===s&&s.paperLeaves){
      const mass=s.paperLeaves;delete s.paperLeaves;return mass;
    }
    if(source&&!source.ml&&(source.cake||source.leaves)){
      const mass=source.cake||source.leaves;
      delete source.leaves;delete source.cake;delete source.ground;delete source.crushed;delete source.agitate;return mass;
    }
    if(!source?.solid||source.ml)return 0;
    const grams=source.solid;
    if(source===s){delete s.b03Paper;s.solid=0;s.yellowPaper=0;for(const k of species)delete s[k+'Paper'];}
    else{contact(source);for(const k of species)delete source[k+'Solid'];delete source.feWeighed;clearWeighing(source);delete source.drySeconds;delete source.coolSeconds;delete source.solid;delete source.curcuminSolid;delete source.settled;}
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
  const estimate=grams=>'≈ '+(grams*1000).toFixed(1)+' mg';
  const summaryMass=grams=>rounded(grams,10,1)+' g';
  function gross(s){
    if(s.paper==='pan')return addMass(.4,s.solid+(s.paperLeaves||0));
    const id=at(s,'pan');
    const v=s.vessels[id];
    // Additive model: 1 g/mL for water and 0.789 g/mL for ethanol.
    return v?specs[id].mass+(v.leaves||v.cake||0)+(v.solution?.pulp||0)+v.ml-alcohol(v.solution)*.000211+(v.solid||0)+(v.solution?.dissolved||0):0;
  }
  return {create,tracers,Ch,CL,noteText,labelFlask,receive,salts,species,tipIron,liquids,solubility,equilibrium,needsMix,tipCurcumin,stocks,stockLiquid,alcohol,strength,stockDose,stockPour,charge,drainBurette,buretteCapacity,stowBurette,outlet,dispense,rinse,finishRinse,cloth,motor,spin,turnsPerMix,specs,levelAt,radiusAt,volumeLabel,invert,at,held,panFree,move,place,slide,clearSpot,pickupPair,footprint,onTable,advance,volume,bulbDraw,bulbTransfer,transfer,empty,pour,balance,canStir,stir,concentration,scoopTicks,pinch,acceptsSolid,tipPaper,tipJar,discardSolid,cycleUnit,displayMass,estimate,summaryMass,reading:s=>Number((gross(s)-s.offset).toFixed(10)),tare:s=>{s.offset=gross(s);}};
})();
if(typeof module!=='undefined')module.exports=Glassware;
