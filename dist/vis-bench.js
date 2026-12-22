'use strict';
// The VIS method observes the live Lab inventory. Only observations and
// cleanup ownership belong to an attempt.
const VisBench=(()=>{
  const G=typeof module==='undefined'?Glassware:require('./glassware.js');
  const F=typeof module==='undefined'?FreeBench:require('./free-bench.js');
  const V=typeof module==='undefined'?VisCore:require('./vis-core.js');
  const Fe=typeof module==='undefined'?IronLab:require('./iron-lab.js');
  const solvent='50% ethanol',premix='Ethanol 50% (v/v)',powder='Curcumin';
  // Staged stock supplies only the scoop and pipetted blank.
  // A direct pour separately validates the bottle in hand at the target.
  function staged(s,name){
    return s.reagents?.table?.find(b=>b.name===name);
  }
  function atBalance(s){
    return s.reagents?.table?.findLast(b=>(b.name===powder||G.salts[b.name])&&Math.abs(b.y-1.02)<.00001&&b.z>6.7)||null;
  }
  function scoop(s,grams){
    const name=atBalance(s)?.name;
    if(G.salts[name])return G.balance(s.glass,'salt',s.tool.held,grams,name);
    if(!name||!Number.isFinite(grams)||grams>.007)return false;
    if(!G.balance(s.glass,'salt',s.tool.held,grams))return false;
    s.glass.yellowDose=s.glass.dose;
    s.events.push({id:'scoop',source:powder,grams:s.glass.dose});
    return true;
  }
  const matched=load=>load?.source===solvent&&(!load.stocks||load.stocks[0]===0&&Math.abs(load.stocks[1]-load.volume)<1e-6);
  function create(){
    const s=V.create(true);
    s.bench=1;s.phase='prepare';s.glass=G.create();s.glass.ironVersion=Fe.version;s.glass.micro=true;
    return s;
  }
  const flask=s=>s.glass.vessels.flask2;
  const installed=s=>Number.isFinite(s.layout?.vis?.x)&&Number.isFinite(s.layout.vis.z);
  // A tab reload can interrupt a transfer before a method has been opened.
  // Keep the connected inventory together so the source, receiver and waste
  // cannot roll back independently. Never mint a method or resume a flow.
  function transferSnapshot(s){
    const g=s.glass;
    if(!s.shared||s.ironRun||s.chlRun||s.clockRun||s.baseline||s.pausedMethod)return null;
    if(!g.burette.ml&&!G.at(g,'buret')&&
       !Object.keys(G.specs).some(id=>G.specs[id].labOnly&&g.vessels[id].slot!=='cabinet'))return null;
    return JSON.stringify({...s,scanning:undefined});
  }
  function restore(text){
    try{
      const d=JSON.parse(text);
      if(!d?.recreate)return null;
      if(d.bench===1){
        // Pre-burette attempts lack newer station fields. Mount them on
        // a complete bench without mutating any saved vessels or aliquots.
        if(!d.glass?.vessels)return null;
        const defaults=G.create();
        const g=d.glass={...defaults,...d.glass,burette:d.glass?.burette??defaults.burette,
          magnet:d.glass?.magnet??defaults.magnet};
        for(const [id,spec] of Object.entries(G.specs))if((spec.tag||spec.labOnly)&&!g.vessels[id])g.vessels[id]=defaults.vessels[id];
        if(!Array.isArray(d.events)||!Array.isArray(d.rinses)||!Array.isArray(d.emissions)||!d.tool||
           Object.keys(g.vessels).length!==Object.keys(G.specs).length)return null;
        for(const [id,spec] of Object.entries(G.specs)){
          const v=g.vessels[id];
          if(!v||!Number.isFinite(v.ml)||v.ml<0||v.ml>spec.capacity+.00001||
             !['table','cabinet','hand','pan','vis','sink','dryer','plate','buret','oven','cooler'].includes(v.slot)||
             v.slot==='table'&&![v.point?.x,v.point?.y,v.point?.z].every(Number.isFinite)||
             v.slot==='vis'&&id!=='cell'||['oven','cooler'].includes(v.slot)&&id!=='dryVial')return null;
        }
        if(d.inserted!==(g.vessels.cell.slot==='vis')||d.inserted&&!installed(d))return null;
        if([d.tool.held,g.paper==='hand',g.scoop==='hand',g.rod==='hand',...Object.values(g.vessels).map(v=>v.slot==='hand')].filter(Boolean).length>1)return null;
        for(const [id,v] of Object.entries(g.vessels)){
          if(v.note!==undefined&&!G.labelFlask(g,id,v.note))delete v.note;
        }
        // Older practicals identified the premix by its source string alone.
        for(const load of [d.tool.load,...(d.tool.docks??[]).map(t=>t?.load),...Object.values(g.vessels).map(v=>v.solution)]){
          if(load?.source===solvent&&!load.stocks)load.stocks=[0,load.volume];
          if(!d.shared&&load?.dissolved)load.curcumin=load.dissolved;
        }
        // Only legacy practicals used curcumin exclusively.
        if(!d.shared){
          if(d.blank)d.blankVolume??=800;
          for(const v of Object.values(g.vessels))if(v.solid)v.curcuminSolid=v.solid;
          g.yellowPaper=g.solid;g.yellowDose=g.dose;
          const flask=g.vessels.flask2;
          if(flask.mixed&&d.volume&&flask.solution?.dissolved)
            flask.solution.preparation={batch:d.batch=1,ml:d.volume,grams:d.transfer};
        }
        if(d.glass.burette)d.glass.burette.open=false;
        if(d.glass.magnet)d.glass.magnet.on=false;
        d.glass.running=false;
        Fe.restoreModel(d);
        if(d.inserted)d.cell=g.vessels.cell.solution;
        return d;
      }
      const old=V.restore(text);
      if(!old?.recreate||!old.events.length)return null;
      // The previous bench had no world coordinates. Recover the actual
      // portion in its vessel, ready to set down. Retain the filed grade.
      const s=create(),g=s.glass;
      s.previous=V.assess(old);s.transfer=old.transfer;s.events=old.events;
      g.paper=old.glass.paper;g.solid=old.glass.solid;g.offset=old.glass.offset;
      g.scoop=old.glass.scoop;g.dose=old.glass.dose;g.drawn=old.glass.drawn;
      for(const id of ['beaker2','flask2']){
        const v=old.glass.vessels[id];
        if(!v.ml&&!v.solid)continue;
        g.paper='pad';g.scoop='stand';g.vessels[id]={...v,slot:'hand'};
        if(v.solid)g.vessels[id].curcuminSolid=v.solid;
        if(v.solution?.dissolved)g.vessels[id].solution.curcumin=v.solution.dissolved;
        s.beaker='beaker2';
        if(id==='flask2'){
          // Recombine any old sample aliquots for a fresh blank and scan.
          if(old.volume){
            g.vessels[id].ml=old.volume;
            g.vessels[id].solution={...G.stockLiquid(premix,Math.round(old.volume*1000)),dissolved:s.transfer,curcumin:s.transfer};
            s.volume=old.volume;
          }
        }
      }
      return s;
    }catch{return null;}
  }
  // Filling is independent of the preparation and of any notebook entry.
  function pourPlan(s,id,ms,carried){
    const v=s.glass.vessels[id],spec=G.specs[id];
    if(!v||!['table','pan','sink','plate','buret'].includes(v.slot))return {error:'No open vessel'};
    if(!G.liquids.includes(carried)||s.tool.held||G.held(s.glass)||staged(s,carried)||s.reagents?.tray===carried)
      return {error:'Bottle not in hand'};
    if(v.ml>=spec.capacity)return {error:'Vessel full'};
    if(!Number.isFinite(ms)||ms<0)return {error:'Pour interrupted'};
    if(carried==='Water')return {ml:(G.volume(v)+G.stockDose(s.glass,carried,id,ms))/1000};
    return {ml:id==='flask2'?V.volumeAt({...s,phase:'fill'},ms):
      Math.min(spec.capacity,(G.volume(v)+Math.round(ms*35))/1000)};
  }
  function dose(s,id,ms,carried){return pourPlan(s,id,ms,carried).ml||0;}
  function pourStock(s,id,ms,carried){
    const v=s.glass.vessels[id],{ml,error}=pourPlan(s,id,ms,carried);
    if(error)return error;
    const ul=Math.round(ml*1000)-G.volume(v);
    if(ul<1)return 'No liquid delivered';
    G.receive(v,G.stockLiquid(carried,ul));
    return '';
  }
  function add(s,id,ms,carried){return !pourStock(s,id,ms,carried);}
  function read(s,id){
    const v=flask(s);
    if(!v.ml||V.position(v.ml)!==id)return false;
    if(s.meniscus?.ml!==v.ml){
      s.meniscus={ml:v.ml,id};
      s.events.push({id,phase:'fill',ml:v.ml});
    }
    return true;
  }

  // Freeze the actual preparation before the first aliquot, not when
  // looking at the mark. Refilling destroys the previous mixed state.
  function sampleSource(s){
    const v=flask(s);
    if(!v.mixed||!v.solution?.dissolved||v.solid||!matched(v.solution)||
       Math.abs(v.solution.dissolved-(v.solution.curcumin||0))>1e-12)return;
    if(!v.solution.preparation){
      s.batch=(s.batch||0)+1;
      v.solution.preparation={batch:s.batch,ml:v.ml,grams:v.solution.dissolved};
    }
    s.volume=v.solution.preparation.ml;
  }
  function pipette(s,id){
    const t=s.tool,g=s.glass,v=g.vessels[id];
    if(!t.held||G.held(g))return 'Pipette not in hand';
    if(G.liquids.includes(id)){
      if(!staged(s,id))return 'Bottle not on worktop';
      if(t.load)return 'Tip loaded';
      if(id===G.Ch.standard){
        if(!(g.chlStock>=t.volume))return 'Insufficient standard';
        g.chlStock-=t.volume;
      }
      t.load=G.stockLiquid(id,t.volume);
      return t.load?'':'Outside pipette range';
    }
    if(!v||!['table','pan','sink','plate','buret'].includes(v.slot))return 'No open vessel';
    if(id==='flask2'&&!t.load&&G.volume(v)>=t.volume)sampleSource(s);
    return G.transfer(g,id,t)?'':t.load?'Insufficient headroom':'Insufficient liquid';
  }
  function seat(s){
    const g=s.glass,v=g.vessels.cell;
    if(!installed(s))return 'VIS stored';
    if(G.held(g)!=='cell'||s.inserted)return 'No cuvette';
    v.slot='vis';s.inserted=true;s.cell=v.solution;
    delete s.absorptionScan;delete s.feScreen;
    s.phase='ready';s.instrument='';s.emissions=[];s.absorbance=false;s.led=null;
    return '';
  }
  function eject(s){
    if(!s.inserted||s.scanning||G.held(s.glass)||s.tool.held)return false;
    if(!G.move(s.glass,'cell','hand'))return false;
    delete s.feScreen;s.cell=null;s.inserted=false;s.phase='ready';s.instrument='';
    return true;
  }
  // LED keys select emission. Press the selected key again for absorbance.
  function scan(s,led){
    if(!installed(s))return 'VIS stored';
    if(led){
      if(!V.leds.includes(led))return 'Unknown LED';
      delete s.feScreen;s.led=s.led===led?null:led;s.phase=s.led?'emit':'ready';
      return '';
    }
    if(!s.inserted)return 'No cell';
    if(s.used)s.used.cell=true;
    const v=s.glass.vessels.cell,load=s.cell;
    if(G.Ch.present(v.solution)&&!load?.iron&&!load?.unknownIron&&!load?.curcumin&&!G.CL.present(v.solution)||
       s.chlRun&&!v.solution)return G.Ch.scan(s);
    if(G.CL.present(v.solution)||s.clockRun&&!v.solution)return G.CL.scan(s);
    if(load?.iron||load?.unknownIron||s.ironRun&&!load?.curcumin||v.ml&&!load&&!v.film&&!s.baseline)
      return s.led?'No emission model':Fe.scan(s);
    if(!load||v.film)return 'Empty cell';
    if(!matched(load))return 'Solvent mismatch';
    if(Math.abs((load.curcumin||0)-(load.dissolved||0))>1e-12)return 'Unknown sample';
    // Solvent placed in a wet cuvette can have a nonzero optical baseline.
    const fresh=load.volume-(v.carry?.volume||0);
    if(!(load.dissolved>(v.carry?.dissolved||0))){
      if(s.led)return 'No sample';
      s.blank=true;s.blankVolume=fresh;
      s.blankC=(load.dissolved||0)*1e9/load.volume;
      s.blankSample={ul:fresh,baseline:s.blankC};
      v.conditioning={count:0};
      s.phase='zeroed';
      return '';
    }
    if(!s.blank)return 'No blank';
    if(v.conditioning)v.conditioning.scanned=true;
    if(!s.led){
      s.absorbance=true;s.phase='excite';
      // Capture the instrument trace now, even when emission is collected
      // much later. Nothing here aliases a live cell, film or preparation.
      const prep=load.preparation,rinse=v.conditioning;
      s.absorptionScan={
        points:V.recorded(s).points.map(({nm,value})=>[nm,value]),
        grams:s.transfer>0?s.transfer:null,ml:prep?.ml??null,
        blank:s.blankSample?{...s.blankSample}:null,
        film:{ul:v.carry?.volume??0,grams:v.carry?.dissolved??0},
        rinses:rinse&&prep?.batch?(rinse.batch===prep.batch?rinse.count:0):null
      };
    }else{
      if(!s.emissions.includes(s.led))s.emissions.push(s.led);
      s.phase='compare';
    }
    return '';
  }
  // Ignore an untouched pre-existing setup. Only used glass, stock taken
  // out for this run, and material still on its tools need attention.
  const signature=v=>JSON.stringify([v.slot,v.point,v.ml,v.solid,v.residue,v.leaves,v.plate,v.cake,v.solution?.rx?{...v.solution,rx:undefined}:v.solution]);
  const stocks=s=>[s.reagents?.tray,...(s.reagents?.table||[]).map(p=>p.name)].filter(Boolean);
  const tips=t=>[0,1].map(i=>JSON.stringify(F.pipetteAt(t,i)?.load??null));
  function begin(s){
    const g=s.glass;
    s.baseline={
      vessels:Object.fromEntries(Object.entries(g.vessels).map(([k,v])=>[k,signature(v)])),
      running:g.running,held:G.held(g),pipette:s.tool.held,stock:stocks(s),paperLeaves:g.paperLeaves,solid:g.solid,dose:g.dose,tips:tips(s.tool),slot:s.tool.slot??0
    };
    s.used={};s.result=null;s.events=[];s.transfer=0;s.beaker=null;
    delete s.previous;
  }
  function observe(s,heldStock){
    const g=s.glass,b=s.baseline||{},pending=new Set();
    s.used??={};
    for(const [id,v] of Object.entries(g.vessels)){
      if(signature(v)!==b.vessels?.[id])s.used[id]=true;
      if(!s.used[id])continue;
      if(['oven','cooler'].includes(v.slot)||v.slot==='hand'||v.slot==='vis'||v.ml||v.solid||v.leaves||v.cake||v.plate||v.residue!=null||v.film)
        pending.add(G.specs[id].tag||G.specs[id].name.split(' · ')[0]);
    }
    if(g.paperLeaves&&g.paperLeaves!==b.paperLeaves)pending.add('Spinach');
    if(g.solid&&g.solid!==b.solid||g.dose&&g.dose!==b.dose)pending.add('Powder');
    const original=b.tips??[b.tip];
    if(s.tool.held&&(!b.pipette||(s.tool.slot??0)!==(b.slot??0))||
       tips(s.tool).some((load,i)=>load!=='null'&&load!==original[i]))pending.add('Pipette');
    if(G.held(g)&&G.held(g)!==b.held&&!g.vessels[G.held(g)])pending.add('Hand tools');
    if(heldStock||s.reagents?.sampleHand||stocks(s).some(name=>!b.stock?.includes(name)))pending.add('Reagents');
    if(g.running&&!b.running)pending.add('Faucet');
    return [...pending];
  }
  function result(s){
    const grade=V.assess(s);
    if(!grade||!V.recorded(s))return null;
    return {...grade,grams:s.transfer,ml:s.cell?.preparation?.ml??s.volume,
      scan:s.absorptionScan,
      absorbance:V.recorded(s).peak.value,led:s.emissions.at(-1),
      emission:V.recorded(s,s.emissions.at(-1)).peak.value};
  }
  return {begin,observe,result,transferSnapshot,premix,powder,staged,atBalance,scoop,create,restore,dose,pourStock,add,read,sampleSource,pipette,seat,eject,scan};
})();
if(typeof module!=='undefined')module.exports=VisBench;
