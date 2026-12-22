'use strict';
// A short, isolated Guided session using the same balance, VIS response,
// hydrate, exposure counters and calculation code as the open bench.
const IronGuide=(()=>{
  const G=typeof module==='undefined'?Glassware:require('./glassware.js');
  const Fe=typeof module==='undefined'?IronLab:require('./iron-lab.js');
  const A=typeof module==='undefined'?IronAnalysis:require('./iron-analysis.js');
  const title='Iron Salt & Beer’s Law';
  const portions={std1:250,std2:500,std3:800,std4:1200,std5:1600};
  const name=id=>'S'+id.slice(-1);
  const repeat=(phase,area)=>Array.from({length:4},()=>[phase,area]);
  const steps=[
    ['tare',0,'Place fresh weighing paper on B03 and zero the balance.','pan','Tare'],
    ['weigh',0,'Weigh a portion of Sample 01 for the optical measurement.','jar','Sample 01'],
    ['prepare',0,'Transfer the powder to the flask. Dissolve and make up to 50.00 mL with DI water.','flask','Prepare flask'],
    ['draw',1,'S5 needs 1,600 µL of stock. Draw the first 800 µL.','iron50','Draw 800 µL'],
    ['deliver',1,'Dispense into the empty S5 flask.','std5','S5 · 800 µL'],
    ['redraw',1,'Draw another 800 µL from the same stock.','iron50','Draw 800 µL'],
    ['redeliver',1,'Add the second portion to S5 for 1,600 µL in total.','std5','S5 · +800 µL'],
    ['dilute',1,'Add DI water up to the line. The final 10.00 mL includes the stock.','solvent','DI water'],
    ['mix',1,'Stopper S5 and invert it to mix.','std5','Mix S5'],
    ...repeat('make',1),
    ['blank',2,'Which liquid contains the solvent alone? Draw 700 µL for the blank.','solvent','DI water','high','S5'],
    ['loadBlank',2,'Fill the cell and seat it with the clear face in the beam.','cell','Insert blank'],
    ['zero',2,'Set the water baseline before scanning the salt.','reader','Blank'],
    ['high',2,'Condition the cell with the strongest standard and fill it.','high','Load S5'],
    ['spectrum',2,'Scan S5 to find the wavelength with the strongest signal.','reader','Scan S5'],
    ['peak',2,'Open Results in the notebook and select the absorption maximum.','results','View spectrum'],
    ...repeat('read',2),
    ['sample',2,'Condition and refill the cell with your Sample 01 solution.','flask','Load sample'],
    ['scan',2,'Measure the unknown at the same wavelength as the standards.','reader','Read sample'],
    ['empty',0,'Weigh the empty drying vial for a separate portion of Sample 01.','vial','Weigh vial'],
    ['loaded',0,'Add fresh solid from the same jar. Record the combined mass.','jar','Add solid'],
    ['oven',3,'Dry the loaded vial for one simulated hour.','oven','Start drying'],
    ['cool',3,'Cool the vial in the desiccator. Cooling time is illustrative.','cooler','Cool vial'],
    ['final',0,'Weigh the cooled vial. The difference is the water lost.','pan','Weigh again'],
    ['desk',0,'Read the final gross mass. Take your readings to the calculation desk.','pan','Calculation desk'],
    ...['fit','concentration','complex','water','balance','charge'].map(name=>[name,4,'Write the next line on the sheet.','write']),
    ['report',4,'Use your charge balance to finish the notebook.','report']
  ];
  const checkpoints=[['Mix','mix'],['Flasks','make'],['Blank','zero'],['Peak','peak'],['Scans','read'],['Sample','scan'],['Dry','cool'],['Desk','charge'],['Report','report']];
  const priorChecks=[['Prepare','prepare'],...checkpoints.slice(2).filter(([,p])=>p!=='read')];
  // Preserve the provenance of archived runs that used supplied standards.
  const prior=steps.filter(row=>row[1]!==1&&row[0]!=='read');
  const sequence=s=>s.legacy?prior:steps;
  function step(s){
    const row=sequence(s)[s.events.length],p=row?.[0];
    if(p!=='make'&&p!=='read')return row;
    const remaining=Object.keys(portions).filter(id=>p==='make'?!s.glass.vessels[id].mixed:
      !s.ironRun.readings.some(r=>r.prep?.id===id));
    const instruction=p==='make'?'Choose a flask to add stock, dilute to 10.00 mL and mix.':
      'Choose a standard to condition the cell and read at '+s.nm+' nm.';
    return [...row,(5-remaining.length)+'/5 · '+instruction,...remaining.flatMap(id=>[id,name(id)])];
  }
  const phase=s=>sequence(s)[s.events.length]?.[0];
  const area=s=>s.reviewArea??sequence(s)[s.events.length]?.[1]??4;

  const draft=()=>{
    const glass=G.create();glass.micro=false;
    for(const id of ['unknown50','iron50','cell','dryVial'])glass.vessels[id].slot='table';
    return {iron:true,glass,waste:0,ironRun:Fe.start(undefined,{glass}),tool:{held:false,volume:700},events:[],notes:{},complete:false};
  };
  const balance=(s,key,grams,name)=>G.balance(s.glass,key,false,grams,name);
  function weigh(s,g,name){
    return balance(s,'stand')&&balance(s,'salt',g,name)&&balance(s,'pan')&&balance(s,'stand');
  }
  function makeUp(s,id){
    const g=s.glass,v=g.vessels[id];
    G.receive(v,G.stockLiquid('Water',G.specs[id].nominal*1000-G.volume(v)));
    v.slot='hand';G.invert(g,id);v.slot='table';
  }
  function stock(s){
    const g=s.glass;
    balance(s,'pad');balance(s,'pan');G.tare(g);
    for(const grams of [.25,.25,.25,.213])weigh(s,grams,'Fe standard');
    balance(s,'pan');G.tipPaper(g,'iron50');balance(s,'pad');makeUp(s,'iron50');
    for(const id of Object.keys(portions))g.vessels[id].slot='table';
  }
  function pipette(s,id,q){
    const t=s.tool;
    t.volume=q;t.held=true;
    if(!G.transfer(s.glass,id,t))return false;
    if(!t.load){t.volume=700;t.held=false;}
    return true;
  }
  function prepare(s,id){
    for(let n=portions[id];n>0;n-=800){
      const q=Math.min(n,800);
      if(!pipette(s,'iron50',q)||!pipette(s,id,q))return false;
    }
    makeUp(s,id);
    return true;
  }
  const prepared=id=>name(id)+' · '+portions[id]+' µL stock, DI water to 10.00 mL, mixed.';
  function load(s,id){
    const g=s.glass,t=s.tool;
    // The shortened lesson groups emptying, conditioning and seating.
    // Use the stock and cell volumes, including film retained after a pour.
    for(const q of [200,200,700]){
      g.vessels.cell.slot='hand';
      G.pour(g,'waste',(_,ul)=>{s.waste+=ul;return ul;});
      g.vessels.cell.slot='table';
      t.held=true;t.volume=q;
      if(!G.transfer(g,id,t)||!G.transfer(g,'cell',t))return false;
      t.held=false;
    }
    g.vessels.cell.slot='vis';return true;
  }
  function legacyReadings(s){
    const r=s.ironRun;
    for(let i=1;i<5;i++){
      const ref={glass:structuredClone(s.glass),ironRun:Fe.start(),feBlank:s.feBlank,tool:{held:true,volume:700}};
      ref.glass.vessels.cell=G.create().vessels.cell;
      const t=ref.tool;
      G.transfer(ref.glass,'std'+i,t);G.transfer(ref.glass,'cell',t);
      Fe.scan(ref);
      r.readings.push({...ref.ironRun.readings.at(-1),provided:true});
    }
  }
  const data=s=>A.analyse(s.ironRun);
  const mass=g=>g.toFixed(4)+' g';
  const latest=s=>s.ironRun.readings.at(-1);
  const high=s=>s.ironRun.readings[0];
  const max=s=>high(s)?.points.reduce((p,q)=>q[1]>p[1]?q:p)[0];
  function act(s,id){
    const g=s.glass,r=s.ironRun,w=r.weights,v=g.vessels.dryVial,p=phase(s);
    if(!p||s.complete)return false;
    if(p==='peak'){
      if(id!==String(max(s)))return false;
    }else if(p==='make'||p==='read'){
      if(!step(s).some((x,i)=>i>=3&&i%2===1&&x===id))return false;
    }else if(id!==step(s)[3])return false;
    let label;
    switch(p){
      case 'tare':
        balance(s,'pad');balance(s,'pan');G.tare(g);label='B03 tared with paper.';break;
      case 'weigh':
        if(!weigh(s,.125,'Fe unknown'))return false;
        s.net=G.reading(g);label='Sample 01 · optical portion, net '+mass(s.net);break;
      case 'prepare':
        balance(s,'pan');G.tipPaper(g,'unknown50');balance(s,'pad');makeUp(s,'unknown50');
        stock(s);
        if(s.legacy)for(const key of Object.keys(portions))prepare(s,key);
        label='Optical portion dissolved and mixed in 50.00 mL. '+(s.legacy?'Standards supplied.':'Stock supplied · 0.9630 g in 50.00 mL.');break;
      case 'draw':case 'redraw':case 'deliver':case 'redeliver':
        if(!pipette(s,id,800))return false;
        label=id==='iron50'?'Drew 800 µL of stock.':'S5 · '+G.volume(g.vessels.std5)+' µL stock in flask.';break;
      case 'dilute':
        G.receive(g.vessels.std5,G.stockLiquid('Water',10000-G.volume(g.vessels.std5)));
        label='S5 · DI water to the 10.00 mL mark.';break;
      case 'mix':
        g.vessels.std5.slot='hand';
        if(!G.invert(g,'std5'))return false;
        g.vessels.std5.slot='table';label=prepared('std5');break;
      case 'make':
        if(!prepare(s,id))return false;
        label=prepared(id)+' Assisted.';break;
      case 'blank':s.tool.held=true;s.tool.load=G.stockLiquid('Water',700);label='DI water · 700 µL.';break;
      case 'loadBlank':
        if(!G.transfer(g,'cell',s.tool))return false;
        s.tool.held=false;g.vessels.cell.slot='vis';label='Cell seated · 1 cm path.';break;
      case 'zero':
        if(Fe.scan(s)||!s.feBlank?.diWater)return false;
        label='VIS 03 · DI water blank.';break;
      case 'high':case 'sample':
        if(!load(s,p==='high'?'std5':'unknown50'))return false;
        label='Conditioned and loaded with '+(p==='high'?'S5.':'Sample 01.');break;
      case 'spectrum':case 'scan':
        if(!s.feBlank||Fe.scan(s))return false;
        label=(p==='scan'?'Sample 01':'S5')+' · '+latest(s).value.toFixed(3)+' AU at '+Fe.peak+' nm.';break;
      case 'peak':
        s.nm=Number(id);
        if(s.legacy)legacyReadings(s);
        label='Fixed wavelength · '+id+' nm.'+(s.legacy?' S1–S4 supplied.':'');break;
      case 'read':
        if(!s.feBlank||!s.nm||!g.vessels[id].mixed||!load(s,id)||Fe.scan(s))return false;
        latest(s).assisted=true;
        label=name(id)+' · '+latest(s).value.toFixed(3)+' AU at '+s.nm+' nm. Assisted scan.';break;
      case 'empty':
        G.tare(g);v.slot='pan';Fe.weigh(s);label='Empty vial · '+mass(w.empty);break;
      case 'loaded':
        G.tipIron(g,'Fe unknown','dryVial',575);Fe.weigh(s);
        label='Vial + second portion · '+mass(w.loaded);break;
      case 'oven':case 'cool':{
        const bay=p==='oven'?'oven':'cooler';
        v.slot='hand';
        if(!Fe.station(s,bay))return false;
        Fe.advance(g,Fe.limits[bay]);
        label=p==='oven'?'Oven · 60 min, time-lapse.':'Cooled · 5 min, illustrative time-lapse.';break;
      }
      case 'final':
        v.slot='pan';Fe.weigh(s);label='Cooled vial + dry salt · '+mass(w.dry);break;
      case 'desk':label='Collected optical and drying records.';break;
      case 'report':return false;
      default:label=lines(s)[lineIndex(s)][1];
    }
    s.events.push({phase:p,id,label});return true;
  }
  const lineIndex=s=>s.events.length-sequence(s).findIndex(x=>x[0]==='fit');
  function lines(s){
    const d=data(s),{fit:f,gross:[empty,loaded,dry]}=d;
    if(!d.match)return [];
    const n=d.moles.toFixed(7);
    return [
      ['Fit the five standards','A = '+f.m.toFixed(5)+' C '+(f.b<0?'−':'+')+' '+Math.abs(f.b).toFixed(5),'Fit A = mC + b at '+d.nm+' nm. C is in mM. Keep the intercept.'],
      ['Read the unknown','C = ('+d.a.toFixed(3)+' − ('+f.b.toFixed(5)+')) / '+f.m.toFixed(5)+' ≈ '+d.c.toFixed(3)+' mM','Rearrange to C = (A − b) / m. Use the unknown absorbance at the same wavelength.'],
      ['Find the complex fraction',n+' × '+Fe.complexMass.toFixed(3)+' / '+d.mass.toFixed(4)+' × 100 ≈ '+d.complex.toFixed(2)+'%','n = '+d.c.toFixed(3)+' mM × 0.05000 L / 1000 = '+n+' mol. Multiply by g/mol, then divide by the optical mass.'],
      ['Find water by mass loss','('+loaded.toFixed(4)+' − '+dry.toFixed(4)+') / '+(loaded-empty).toFixed(4)+' × 100 ≈ '+d.water.toFixed(2)+'%','Use the other portion. Subtract the empty vial ('+mass(empty)+') from the loaded vial. Assume only water escapes.'],
      ['Balance the mass','100 − '+d.complex.toFixed(2)+' − '+d.water.toFixed(2)+' ≈ '+d.rest.toFixed(2)+'%','The fraction left after ferrioxalate and water belongs to the counterions.'],
      ['Balance the charge','('+d.mass.toFixed(4)+' × '+(d.rest/100).toFixed(4)+') / (3 × '+n+') ≈ '+d.equivalent.toFixed(2)+' g/mol of charge','Each [Fe(C₂O₄)₃]³⁻ needs three positive charges. Divide counterion mass by 3n.']
    ];
  }
  function submit(s,choice){
    if(phase(s)!=='report'||s.complete||!choice||choice!==data(s).match)return false;
    s.choice=choice;s.complete=true;return true;
  }
  // Rebuild only valid recorded prefixes. No mutable Lab Mode objects or
  // user-authored HTML enter the review, and notes never drive the answer.
  function restore(raw,through){
    try{
      const log=JSON.parse(raw);
      if(![1,2].includes(log.version)||!Array.isArray(log.ids)||log.ids.length>=steps.length)return null;
      const s=draft();
      // A v1 file after the blank contains supplied flasks. New or early
      // drafts have no optical work to lose and can prepare them by hand.
      if(log.version===1&&log.ids.length>3)s.legacy=true;
      for(const id of log.ids){
        if(!act(s,id))return null;
        if(through===s.events.at(-1).phase&&phase(s)!==through)return s;
      }
      if(through)return null;
      for(const name of ['prediction','observations','reason','ion'])
        if(typeof log.notes?.[name]==='string')s.notes[name]=log.notes[name].slice(0,1000);
      if(log.choice&&!submit(s,log.choice))return null;
      return s;
    }catch{return null;}
  }
  const save=s=>JSON.stringify({version:s.legacy?1:2,ids:s.events.map(e=>e.id),notes:s.notes,choice:s.choice});
  return {title,portions,name,draft,step,area,phase,act,lines,lineIndex,data,submit,save,restore,high,max,latest,mass,checkpoints,priorChecks};
})();
if(typeof module!=='undefined')module.exports=IronGuide;
