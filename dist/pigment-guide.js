'use strict';
// The teaching bench is isolated from the shared room. Replay rebuilds only
// completed gestures using the same glass transfers and detector as Lab.
const PigmentGuide=(()=>{
  const G=typeof module==='undefined'?Glassware:require('./glassware.js'),C=G.Ch;
  const steps=[
    ['A','water','Set the absorption baseline with the DI water cell.',820,'cell','DI blank'],
    ['A','blue','Measure the blue dye against DI water.',1030,'cup','Erioglaucine'],
    ['A','yellow','Measure the yellow dye at the same settings.',1030,'cup','Tartrazine'],
    ['A','blend','Mix equal portions and scan. Look for both bands in Results.',1160,'cup','Blend & read'],
    ['A','zero','The solvent changed. Reblank with heptane.',860,'cell','Heptane blank'],
    ['A','load','Condition the cell and transfer 800 µL of stock.',950,'cup','Load 6 ppm'],
    ['A','abs','Seat the cell and record the absorption spectrum.',1100,'cell','Absorption'],
    ['B','led','Choose the LED that the standard absorbs more strongly.',360,'violet','405 nm','green','500 nm'],
    ['B','emit','Scan emission at 100 ms. Locate the peak in the emitted light.',980,'reader','Emission'],
    ...[3,1.5,.75,.375].map((c,i)=>['B','serial'+i,'Combine 2 mL of the preceding standard with 2 mL heptane. Condition and scan.',1570,'cup','Make '+c+' ppm']),
    ['C','collect','Take the spinach bag from Sample Pickup.',1200,'bag','Take spinach'],
    ['C','paper','Set the empty weighing paper on the balance.',890,'paper','Place paper'],
    ['C','tare','Zero the balance with only the paper on the pan.',520,'balance','Tare'],
    ['C','weigh','Tip the leaves onto the tared paper. Keep the bag off the pan.',1900,'bag','Weigh spinach'],
    ['C','tipLeaves','Check the net mass, then transfer the leaves to the mortar.',1740,'leafMortar','Transfer'],
    ['C','grind','Grind the spinach with 3 mL acetone.',2650,'mortar','Grind'],
    ['C','filter','Swirl the slurry with the heptane rinse. Filter under vacuum at the hood.',2460,'filter','Filter'],
    ['C','settle','Swirl, vent and settle. Which liquid contains the green pigments?',2380,'funnel','Separate'],
    ['C','layer','Collect the pigment-rich layer. Dry, then use a disposable transfer pipet to move the clear liquid to Tube 2.',3250,'upper','Upper','lower','Lower'],
    ['D','spot','Apply the extract to the origin 1 cm above the plate edge.',1000,'plate','Spot & dry'],
    ['D','run','Develop in heptane/acetone. Watch the different migration rates.',2490,'jar','Develop'],
    ['D','mark','Lift, pencil the solvent front and outline the bands.',1080,'plate','Mark bands'],
    ['E','extract','Reblank with heptane. Scan the extract diluted tenfold.',1520,'cup','Absorption'],
    ['F','compare','Keep the same LED. Compare the diluted extract with the five standards.',1110,'reader','Emission'],
    ['F','report','Open Results to compare pigment bands and spectra.',0,'reader','Results']
  ];
  const firstLeaf=steps.findIndex(row=>row[1]==='collect'),grind=steps.findIndex(row=>row[1]==='grind');
  const checks=[['Dyes','blend'],['Stock','emit'],['Series','serial3'],['Spinach','collect'],['Extract','layer'],['TLC','mark'],['VIS','compare'],['File','report']];
  function draft(){
    const glass=G.create();
    for(const v of Object.values(glass.vessels))v.slot='table';
    return {pigmentGuide:true,glass,chlRun:C.start(),tool:{volume:800},notes:{},events:[],complete:false};
  }
  const checkpoints=s=>s?.legacy?checks.filter(([,p])=>p!=='collect'):checks;
  const step=s=>{
    const n=s.events.length;
    return steps[Math.min(n+(s.legacy&&n>=firstLeaf?grind-firstLeaf:0),steps.length-1)];
  };
  function act(s,id){
    const [part,p,,,target]=step(s);
    if(s.complete||p==='report'||id!==target)return false;
    const g=s.glass,v=g.vessels,r=s.chlRun;
    const op=(k,key)=>C.operate(s,k,key,G);
    const add=(k,name,n)=>G.receive(v[k],G.stockLiquid(name,n));
    const take=(from,to,n)=>{
      const t={held:true};
      while(n>0){
        t.volume=Math.min(n,800);n-=t.volume;
        G.transfer(g,from,t);G.transfer(g,to,t);
      }
    };
    const pour=(from,to)=>{v[from].slot='hand';G.pour(g,to);v[from].slot='table';};
    // A clean, conditioned cell for each load. Finite wet-film carryover
    // and alternate preparation volumes remain available in Lab Mode.
    const fresh=()=>v.cell={slot:'table',ml:0};
    function scan(led=0){
      s.led=led;
      if(C.scan(s))throw Error('Invalid guided pigment read');
      const e=r.spectra.at(-1);
      return led?e.label+' · '+e.value.toFixed(1)+' a.u. at '+e.nm+' nm':e.label+' · '+e.value.toFixed(3)+' AU at '+e.nm+' nm';
    }
    let label='';
    if(p.startsWith('serial')){
      const n=+p.slice(-1),to=n%2?'cylinder8':'cylinder7';
      v[to]={slot:'table',ml:0};
      take(s.last,to,2000);add(to,'n-Heptane',2000);s.last=to;
      fresh();take(to,'cell',800);
      label=C.levels[n+1]+' ppm · '+scan(405)+' · assisted';
    }else switch(p){
      case 'water':case 'zero':
        fresh();add('cell',p==='water'?'Water':'n-Heptane',800);C.scan(s);
        label=s.chlBlank.solvent+' blank';break;
      case 'blue':case 'yellow':case 'blend':
        fresh();
        if(p!=='yellow')add('cell','Erioglaucine',p==='blend'?400:800);
        if(p!=='blue')add('cell','Tartrazine',p==='blend'?400:800);
        label=scan();break;
      case 'load':
        fresh();s.last='beaker';add(s.last,C.standard,10000);take(s.last,'cell',800);
        label='Stock · 6.0 ppm in heptane';break;
      case 'abs':{
        scan();const a=r.spectra.at(-1);
        label='A405 '+a.a405.toFixed(3)+' · A500 '+a.a500.toFixed(3);break;
      }
      case 'led':s.led=405;label='405 nm excitation';break;
      case 'emit':label=scan(s.led);break;
      case 'collect':
        s.bag={leaves:3,held:true};label='Spinach · Sample Pickup';break;
      case 'paper':
        if(!G.balance(g,'pad')||!G.balance(g,'pan'))return false;
        label='Paper · '+G.displayMass(G.reading(g));break;
      case 'tare':
        G.tare(g);label='Tared · '+G.displayMass(G.reading(g));break;
      case 'weigh':
        if(!s.bag?.held||g.paper!=='pan')return false;
        // Only the prepared leaf portion reaches the weighing paper.
        g.solid=s.bag.leaves;s.bag.leaves=0;s.bag.held=false;
        r.weighings.push(G.reading(g));
        label='Spinach · '+G.displayMass(G.reading(g))+' net';break;
      case 'tipLeaves':
        if(!g.solid||!G.balance(g,'pan'))return false;
        v.mortar.leaves=g.solid;g.solid=0;G.balance(g,'pad');
        label='Leaves transferred to mortar';break;
      case 'grind':
        // v1 recordings began Part C with leaves preloaded in the mortar.
        if(s.legacy){
          v.mortar.slot='pan';G.tare(g);
          for(let i=0;i<6;i++){C.addLeaves(v.mortar,.5);r.weighings.push(G.reading(g));}
          v.mortar.slot='table';
        }
        if(!v.mortar.leaves)return false;
        add('mortar','Acetone',3000);op('mortar','grind');C.update(g,120);
        label='3.0 g spinach · 2 min, accelerated';break;
      case 'filter':
        add('mortar','Water',10000);pour('mortar','extractor');
        add('mortar','n-Heptane',10000);add('mortar','Acetone',2000);pour('mortar','extractor');
        op('extractor','swirl');C.update(g,60);pour('extractor','filter');op('filter','vacuum');
        label='Vacuum filtration · Pulp retained';break;
      case 'settle':
        pour('filter','separator');for(let i=0;i<6;i++)op('separator','shake');C.update(g,120);
        label='Three vents · Two layers';break;
      case 'layer':
        pour('separator','beaker2');pour('separator','organic1');
        G.tipIron(g,'Anhydrous magnesium sulfate','organic1',1500);
        g.rod='hand';G.stir(g,'organic1');g.rod='rest';
        // The animation illustrates a representative squeeze. Use the
        // same non-metered portion model as the full bench for all draws.
        for(let remaining=G.volume(v.organic1);remaining>0;){
          const portion=G.bulbTransfer(g,'organic1',true);
          if(!portion)throw Error('Invalid guided extract transfer');
          remaining-=portion.ul;
        }
        label='Upper layer · Dried over magnesium sulfate · Transfer pipet to Tube 2';break;
      case 'spot':
        add('tlc','TLC eluent',5000);op('tlc','line');
        for(let i=0;i<3;i++)take('organic2','tlc',10);C.update(g,60);
        label='Three applications · 1 min dry';break;
      case 'run':op('tlc','develop');C.update(g,250);label='Front 0.5 cm below the top';break;
      case 'mark':
        op('tlc','lift');op('tlc','mark');op('tlc','circle');
        label=r.plates[0].bands.length+' modeled pigment bands';break;
      case 'extract':
        fresh();add('cell','n-Heptane',800);s.led=0;C.scan(s);
        take('organic2','beaker3',400);add('beaker3','n-Heptane',3600);
        fresh();take('beaker3','cell',800);label=scan();break;
      case 'compare':label=scan(405);break;
    }
    s.events.push({id,part,p,label});return true;
  }
  function submit(s){
    if(s.complete||step(s)[1]!=='report'||s.notes.peak!=='676'||s.notes.mixture!=='several'||!C.result(s.chlRun)?.pass)return false;
    s.complete=true;return true;
  }
  const save=s=>JSON.stringify({version:s.legacy?1:2,ids:s.events.map(e=>e.id),notes:s.notes,complete:s.complete});
  function restore(raw,count=Infinity){
    try{
      const data=JSON.parse(raw);
      if(![1,2].includes(data?.version)||!Array.isArray(data.ids)||data.ids.length>=steps.length)return null;
      const s=draft();
      if(data.version===1&&data.ids.length>firstLeaf){
        if(data.ids[firstLeaf]!=='mortar')return null;
        s.legacy=true;
      }
      for(const id of data.ids.slice(0,count))if(!act(s,id))return null;
      for(const k of ['peak','mixture','prediction','reason'])if(typeof data.notes?.[k]==='string')s.notes[k]=data.notes[k].slice(0,1000);
      if(data.complete&&count===Infinity&&!submit(s))return null;
      return s;
    }catch{return null;}
  }
  const collecting=ui=>(ui.motion?.phase??(ui.review?ui.run.events.at(-1)?.p:step(ui.run)[1]))==='collect';
  return {draft,step,checks,checkpoints,collecting,act,submit,restore,save};
})();
if(typeof module!=='undefined')module.exports=PigmentGuide;
