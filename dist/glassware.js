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
    ['flask2','flask',-.10,1.401,.42,.145,.285,125,76],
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
  const names={beaker:'Beaker',flask:'Flask',cylinder:'Graduated cylinder'};
  for(const [id,shape,x,y,z,r,height,capacity,mass] of inventory){
    const level=y<1?'bottom':y<1.9?'middle':'top';
    const position=inventory.filter(row=>row[3]===y&&row[2]<=x).length;
    specs[id]={shape,x,y,z,r,height,capacity,mass,name:names[shape]+' · '+level+' shelf '+position};
  }
  const create = () => ({
    vessels:Object.fromEntries(Object.keys(specs).map(id=>[id,{slot:'cabinet',ml:0}])),
    running:false,offset:0,paper:'pad',solid:0,scoop:'stand',dose:0
  });
  const at = (s,slot) => Object.keys(specs).find(id=>s.vessels[id].slot===slot);
  const held = s=>at(s,'hand')||(s.paper==='hand'?'paper':s.scoop==='hand'?'scoop':null);
  const panFree = s=>s.paper!=='pan'&&!at(s,'pan');
  function move(s,id,slot,pipetteHeld=false){
    const v=s.vessels[id];
    if(!v)return false;
    if(slot==='hand'){
      if(pipetteHeld||held(s))return false;
    }else{
      if(v.slot!=='hand'||!['cabinet','sink','pan'].includes(slot))return false;
      if(slot==='cabinet'&&v.ml>0||slot==='pan'&&!panFree(s)||slot==='sink'&&at(s,slot))return false;
    }
    v.slot=slot;return true;
  }
  function advance(s,seconds){
    const id=at(s,'sink');
    if(!s.running||!id||!Number.isFinite(seconds)||seconds<=0)return;
    // Resolve the 18 mL/s flow into whole μL, carrying sub-μL flow between
    // frames at the nozzle so the last pour can actually empty the vessel.
    const delivered=(s.nozzleFraction??0)+seconds*18000;
    const ul=Math.floor(delivered+1e-8);
    s.nozzleFraction=delivered-ul;
    const v=s.vessels[id];
    v.ml=Math.min(specs[id].capacity,(Math.round(v.ml*1000)+ul)/1000);
  }
  function empty(s){
    const id=at(s,'sink');
    if(id)s.vessels[id].ml=0;
  }
  function pour(s,destination,addWater){
    const id=at(s,'hand'),source=s.vessels[id];
    if(!source?.ml||id===destination)return 0;
    const target=s.vessels[destination];
    let amount=source.ml;
    if(target){
      amount=Math.min(amount,specs[destination].capacity-target.ml);
      target.ml+=amount;
    }else if(destination!=='drain'){
      if(!addWater)return 0;
      const microliters=addWater(destination,Math.floor(amount*1000+1e-8));
      amount=microliters/1000;
    }
    source.ml-=amount;
    if(Math.abs(source.ml)<1e-11)source.ml=0;
    return amount;
  }
  function balance(s,key,pipetteHeld=false){
    const hand=held(s);
    if(pipetteHeld)return false;
    if(key==='pad'&&!hand&&s.paper==='pad')s.paper='hand';
    else if(key==='pad'&&hand==='paper')s.paper='pad';
    else if(key==='pan'&&hand==='paper'&&panFree(s))s.paper='pan';
    else if(key==='pan'&&s.paper==='pan'&&!hand)s.paper='hand';
    else if(key==='stand'&&!hand)s.scoop='hand';
    else if(key==='stand'&&hand==='scoop')s.scoop='stand';
    else if(key==='salt'&&hand==='scoop'&&!s.dose)s.dose=1.5;
    else if(key==='pan'&&hand==='scoop'&&s.paper==='pan'&&s.dose){
      s.solid+=s.dose;s.dose=0;
    }else return false;
    return true;
  }
  function discardSolid(s){
    if(s.paper!=='hand'||!s.solid)return 0;
    const grams=s.solid;
    s.solid=0;
    return grams;
  }
  function gross(s){
    if(s.paper==='pan')return .4+s.solid;
    const id=at(s,'pan');
    return id?specs[id].mass+s.vessels[id].ml:0;
  }
  return {create,specs,at,held,panFree,move,advance,empty,pour,balance,discardSolid,reading:s=>gross(s)-s.offset,tare:s=>{s.offset=gross(s);}};
})();
if(typeof module!=='undefined')module.exports=Glassware;
