'use strict';
// CHEM M2LA teaching and independent bench runs. The response curves are illustrative, not reference
// spectra or measured extinction coefficients. Amounts in glass stay in g.
const VisCore=(()=>{
  const G=typeof module==='undefined'?Glassware:require('./glassware.js');
  const solvent='50% ethanol';
  const stock={volume:800,source:solvent,amounts:[0,0,0],quenched:false,live:false};
  const leds=[405,500];
  const mg=g=>(g*1000).toFixed(1)+' mg';
  // Rebuild pre-v133 saved attempts only. New attempts use the live room
  // inventory and never advance via scripted lesson commands.
  function create(recreate=false){
    const glass=G.create();
    for(const id of ['beaker2','flask2'])glass.vessels[id].slot='table';
    return {glass,recreate,phase:'paper',events:[],tool:{held:false,volume:800,load:null},
      transfer:0,blank:false,cell:null,inserted:false,led:null,emissions:[],rinses:[],notes:{},complete:false};
  }
  // One source for direct targets, the short cue and the active bench area.
  const actions={
    paper:[0,'Place weighing paper on the balance.',['paper','Paper']],
    place:[0,'',['pan','Pan']],
    repip:[2,'',['pip','Pipette']],
    tare:[0,'Zero the balance with the paper in place.',['pan','Tare']],
    powder:[0,'Take a scoop of curcumin. Aim for about 5 mg.',['jar','Curcumin']],
    dose:[0,'Adjust the scoop depth, then tap the pan to weigh.',['pan','Weigh']],
    deposit:[0,'',['pan','Deposit']],
    lift:[0,'Lift the loaded paper from the pan.',['pan','Lift paper']],
    tip:[0,'Tip the weighed powder into the beaker.',['cup','Beaker']],
    solvent:[1,'Add the prepared solvent to the beaker.',['solvent','50% ethanol']],
    stir:[1,'Stir until the suspension is clear.',['rod','Stir']],
    choose:[1,'Choose glassware for a precise 100 mL final volume.',['cup','Beaker'],['cylinder','Cylinder'],['flask','Flask']],
    fill:[1,'Bring the lower meniscus to the 100 mL mark.',['solvent','Fill to line']],
    invert:[1,'Stopper and invert the flask to mix.',['flask','Invert']],
    pipette:[2,'Pick up the 800 µL pipette for the blank.',['pip','Pipette']],
    blank:[2,'Draw a matching blank for the sample.',['solvent','Solvent'],['flask','Sample']],
    dispense:[2,'Dispense into the marked microcuvette.',['cell','Dispense']],
    insert:[2,'Seat the cuvette with its stripe facing the detector.',['cell','Insert →']],
    zero:[2,'Record the solvent baseline.',['reader','Blank']],
    rinse:[2,'Remove and empty the cell. Rinse twice with sample.',['cell','Rinse ×2']],
    draw:[2,'Draw the mixed curcumin sample.',['flask','Sample'],['solvent','Solvent']],
    absorb:[2,'Scan the same cuvette in the same orientation.',['reader','Scan']],
    excite:[2,'Compare the two absorbances. Choose the excitation LED.',['405','405 nm'],['500','500 nm']],
    emit:[2,'Scan fluorescence with the selected LED.',['reader','Scan']],
    compare:[2,'Try the other LED or finish in the notebook.',['405','405 nm'],['500','500 nm']]
  };
  const stage=s=>actions[s.phase][0];
  const concentration=s=>G.concentration(s.glass.vessels.flask2)*1000;
  const gaussian=(n,peak,width)=>Math.exp(-.5*((n-peak)/width)**2);
  function spectrum(s,led=null){
    if(!s.blank||!s.inserted||!s.cell?.dissolved||led!==null&&!leds.includes(led))return null;
    const c=s.cell.dissolved*1e9/s.cell.volume-(s.blankC||0); // g / µL → mg / L
    const absorb=n=>.82*c/50*gaussian(n,432,n<432?39:34);
    const a405=absorb(405),a500=absorb(500);
    const points=[];
    for(let nm=380;nm<=700;nm++){
      const value=led===null?absorb(nm):1100*absorb(led)*gaussian(nm,548,nm<548?31:42);
      points.push({nm,value});
    }
    const peak=points.reduce((p,q)=>q.value>p.value?q:p);
    return {led,c,points,peak,a405,a500,unit:led?'a.u.':'AU'};
  }
  // Seating the cell must not reveal a peak before its scan finishes.
  const recorded=(s,led=null)=>(led===null?(s.absorbance??['excite','emit','compare'].includes(s.phase)):s.emissions.includes(led))
    ?spectrum(s,led):null;
  // The powder path is continuous until the physical balance rounds to 0.1 mg.
  function scoopTicks(dx,width){
    return G.scoopTicks(-dx,width,true);
  }
  const flaskSpec=G.specs.flask2;
  function volumeAt(s,ms){
    if(!Number.isFinite(ms)||ms<0)return null;
    const v=s.glass.vessels;
    if(s.phase==='solvent'||s.phase==='stir')return Math.min(75,v.beaker2.ml+ms*.035);
    if(s.phase!=='fill')return null;
    // A gentle final trickle in the neck. The line is not a stop or snap point.
    const start=v.flask2.ml,bulk=Math.min(Math.max(0,96-start),ms*.026);
    const ml=start+bulk+(ms-bulk/.026)*.00073;
    return Math.min(flaskSpec.capacity,Math.round(ml*1000)/1000);
  }
  const position=ml=>Math.abs(ml-flaskSpec.nominal)<=.08?'line':ml<flaskSpec.nominal?'below':'above';
  const checkpoints=[
    ['Weigh','dose'],['Prepare','invert'],['Blank','zero'],['Absorbance','absorb'],['Emission','emit'],['Conclusion',null]
  ];
  // Rebuild only the recorded prefix. The archive itself never enters act().
  function review(archive,index){
    if(!archive?.complete||archive.recreate||!checkpoints[index])return null;
    const through=step=>archive.events.map(e=>e.phase).lastIndexOf(step)+1;
    const end=through(checkpoints[index][1]);
    if(!end)return null;
    const start=index?through(checkpoints[index-1][1]):0;
    const run=create();
    for(const e of archive.events.slice(0,start))if(act(run,e.id,e.ticks)!==true)return null;
    return {run,queue:archive.events.slice(start,end)};
  }
  function act(s,id,ticks=50){
    if(s.complete||s.bench)return false;
    const manual=s.recreate&&{
      dose:['scoop'],fill:['top','below','line','above'],stir:['solvent','rod']
    }[s.phase];
    if(manual?!manual.includes(id):!actions[s.phase].slice(2).some(([key])=>key===id))return false;
    const g=s.glass,flask=g.vessels.flask2,beaker=g.vessels.beaker2,t=s.tool;
    const done=(phase,label)=>{
      s.events.push({id,ticks,phase:s.phase,label});
      s.phase=phase;
      return true;
    };
    const wrong=message=>({message});
    switch(s.phase){
      case 'paper':
        G.balance(g,'pad');
        if(s.recreate)return done('place','Lifted paper.');
        // falls through
      case 'place':
        G.balance(g,'pan');
        return done('tare','Paper on balance B03.');
      case 'tare':
        G.tare(g);
        return done('powder','Tared with paper.');
      case 'powder':
        G.balance(g,'stand');
        return done('dose','Selected curcumin.');
      case 'dose':
        if(!Number.isInteger(ticks)||ticks<30||ticks>70)return false;
        if(!G.balance(g,'salt',false,ticks/10000))return false;
        if(s.recreate)return done('deposit','Drew a microspatula portion.');
        // Guided weighs immediately. Recreate requires a separate pan contact.
        // falls through
      case 'deposit':
        if(!G.balance(g,'pan'))return false;
        G.balance(g,'stand');
        return done('lift','Net mass '+G.displayMass(G.reading(g))+'.');
      case 'lift':
        G.balance(g,'pan');return done('tip','Lifted paper.');
      case 'tip':
        s.transfer=G.tipPaper(g,'beaker2');G.balance(g,'pad');
        return done('solvent','Transferred '+mg(s.transfer)+' into the beaker.');
      case 'solvent':
      case 'stir':
        if(id==='solvent'){
          const ul=s.recreate?ticks:60000;
          if(!Number.isInteger(ul)||ul<=Math.round(beaker.ml*1000)||ul>75000)return false;
          beaker.ml=ul/1000;beaker.solution={...stock,volume:ul};
          return done('stir','Beaker · '+beaker.ml+' mL of '+solvent+'.');
        }
        if(beaker.ml<30)return wrong('Too little solvent to dissolve the portion.');
        G.balance(g,'rod');G.stir(g,'beaker2');G.balance(g,'rod');
        return done('choose','Stirred to a clear yellow solution.');
      case 'choose':
        if(id!=='flask')return wrong(id==='cup'?'Beaker marks are approximate. Look for one calibrated line.':'Cylinder divisions are useful for measuring portions. Look for one calibrated line.');
        beaker.slot='hand';G.pour(g,'flask2');beaker.slot='table';
        return done('fill','Transferred the full solution to a 100 mL volumetric flask.');
      case 'fill':
        if(s.recreate){
          if(id==='top'){
            if(!Number.isInteger(ticks)||ticks<=Math.round(flask.ml*1000)||ticks>Math.round(flaskSpec.capacity*1000))return false;
            flask.ml=ticks/1000;flask.solution.volume=ticks;
            return done('fill','Added solvent to the flask.');
          }
          if(flask.ml<97)return wrong('The meniscus is below the working range.');
          if(id!==position(flask.ml))return wrong('Check the lowest point of the meniscus against the mark.');
          s.volume=flask.ml;
          return done('invert','Meniscus '+({below:'below',above:'above',line:'on'})[id]+' the line · '+flask.ml.toFixed(3)+' mL simulated.');
        }
        s.volume=flaskSpec.nominal;
        flask.ml=G.specs.flask2.nominal;flask.solution.volume=flask.ml*1000;
        return done('invert','Made up to 100.0 mL with the same solvent.');
      case 'invert':
        flask.slot='hand';G.invert(g,'flask2');flask.slot='table';
        return done('pipette','Mixed by inversion. '+concentration(s).toFixed(1)+' mg/L.');
      case 'repip':case 'pipette':
        t.held=true;return done(s.blank?'draw':'blank','Set up an 800 µL transfer.');
      case 'blank':
        if(id!=='solvent')return wrong('The blank needs the same solvent without curcumin.');
        t.load={...stock};return done('dispense','Drew solvent for the blank.');
      case 'draw':
        if(id!=='flask')return wrong('The solvent baseline is saved. Draw the mixed sample.');
        G.transfer(g,'flask2',t);return done('dispense','Drew 800 µL of sample.');
      case 'dispense':
        s.cell=t.load;t.load=null;t.held=false;
        return done('insert','Filled the microcuvette with 800 µL.');
      case 'insert':
        s.inserted=true;
        return done(s.blank?'absorb':'zero','Wiped and seated the cell, stripe toward detector.');
      case 'zero':
        if(!s.inserted||s.cell.source!==solvent||s.cell.dissolved)return false;
        s.blank=true;return done('rinse','VIS 03 · solvent blank recorded.');
      case 'rinse':
        s.inserted=false;s.cell=null;t.held=true;t.volume=200;
        for(let i=0;i<2;i++){G.transfer(g,'flask2',t);s.rinses.push(t.load);t.load=null;}
        t.volume=800;
        if(s.recreate)t.held=false;
        return done(s.recreate?'repip':'draw','Emptied the blank. Conditioned the cell with two 200 µL sample portions.');
      case 'absorb':
        if(!spectrum(s))return false;
        return done('excite','Recorded absorbance from 380 to 700 nm.');
      case 'excite':case 'compare':
        if(s.emissions.includes(+id))return wrong('That trace is saved. Try the other LED or open Results.');
        s.led=+id;return done('emit','Selected '+id+' nm excitation.');
      case 'emit':
        if(!spectrum(s,s.led))return false;
        s.emissions.push(s.led);
        return done('compare','Recorded fluorescence with '+s.led+' nm excitation.');
    }
    return false;
  }
  // Challenge tolerances are local simulation choices. Either LED is valid.
  const blankUl=800;
  function preparationChecks(grams,ml){
    return {
      mass:Math.abs(Math.round(grams*10000)-50)<=5,
      volume:Math.abs(Math.round(ml*1000)-100000)<=200
    };
  }
  function assess(s){
    if(!s?.recreate||!s.emissions.length)return null;
    const cell=s.glass.vessels.cell,prep=s.cell?.preparation;
    // Pre-existing attempts did not tag aliquots. Preserve their recorded
    // measurements and grades. New runs use the actual volumetric aliquot.
    const legacy=s.absorbance===undefined;
    const ml=legacy?s.volume:prep?.ml;
    const {mass,volume}=preparationChecks(s.transfer,ml);
    const f=recorded(s),em=recorded(s,s.emissions.at(-1));
    const carry=cell?.carry;
    const fresh=s.cell?.volume-(carry?.volume||0);
    const expected=legacy?s.transfer*1e6/ml:
      ((prep?.grams*fresh/(ml*1000)+(carry?.dissolved||0))*1e9/s.cell?.volume-(s.blankC||0));
    const prepared=legacy?s.rinses.length===2&&s.glass.vessels.flask2.mixed&&
      s.events.some(e=>e.id===position(ml)&&e.phase==='fill'):
      s.blankVolume===blankUl&&Math.abs(prep?.grams-s.transfer)<1e-10;
    const valid=!!(s.blank&&s.inserted&&prepared&&fresh===800&&
      f?.peak.value>0&&em?.peak.value>0&&Number.isFinite(em.peak.value)&&
      Math.abs(f.c-expected)<1e-6);
    return {mass,volume,valid,pass:mass&&volume&&valid};
  }
  function submit(s,answer){
    if(s.complete||s.phase!=='compare'||!s.emissions.length)return false;
    const {a405,a500,peak}=spectrum(s);
    if(+answer.abs!==peak.nm||+answer.em!==spectrum(s,s.led).peak.nm||+answer.strong!==(a405>a500?405:500))return false;
    s.complete=true;return true;
  }
  const save=s=>JSON.stringify({recreate:s.recreate,steps:s.events.map(e=>[e.id,e.ticks]),notes:s.notes,complete:s.complete});
  function restore(json){
    try{
      const r=JSON.parse(json),s=create(r.recreate===true);
      if(!Array.isArray(r.steps)||r.steps.length>(s.recreate?2000:30))return null;
      for(const [id,ticks] of r.steps)if(act(s,id,ticks)!==true)return null;
      for(const k of ['prediction','observations','abs','em','strong','reason'])
        if(typeof r.notes?.[k]==='string')s.notes[k]=r.notes[k].slice(0,1000);
      if(r.complete&&!submit(s,s.notes))return null;
      return s;
    }catch{return null;}
  }
  return {create,act,assess,preparationChecks,blankUl,checkpoints,review,scoopTicks,volumeAt,position,actions,stage,submit,save,restore,concentration,spectrum,recorded,mg,leds};
})();
if(typeof module!=='undefined')module.exports=VisCore;
