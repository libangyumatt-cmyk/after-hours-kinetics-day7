'use strict';
// Guided time lapses replay mixtures in the same display model as the open
// bench. No access to that bench's specimens, timer or notebook is needed.
const ClockGuide=(()=>{
  const C=typeof module==='undefined'?ClockLab:require('./clock-lab.js');
  const steps=[
    ['A','stir','Dissolve each preweighed mixture with the glass rod.',990,'rod','Stir I & II'],
    ['A','indicator','Add five simulated drops of starch to II.',760,'starch','Starch'],
    ['A','visible','Pour I into stirring II. Watch for repeating color changes.',3200,'left','Combine'],
    ['Ba','iodine','Fresh starch mixture. Add iodine and observe its color.',1000,'iodine','Iodine'],
    ['Ba','clear','Now add vitamin C solution. What changes?',1000,'vitamin','Vitamin C'],
    ['Bb','light','Inspect the fresh detergent mixture with the handheld UV wand.',740,'lamp','Lift · Long UV'],
    ['Bb','zero','Seat the DI water cuvette and blank the VIS.',1250,'cell','DI blank'],
    ['Bb','excite','Select 405 nm excitation to measure emission.',360,'led','405 nm','other','500 nm'],
    ['Bb','scan','Condition and fill the cell from the glowing beaker. Record emission.',1750,'cup','Fill & scan'],
    ['Bb','quench','Add iodine. The next cell transfer and scan are assisted.',2090,'iodine','Iodine'],
    ['Bb','restore','Add vitamin C and repeat the assisted scan.',2090,'vitamin','Vitamin C'],
    ...Array.from({length:3},()=>['C','time','Choose a trial. Add its vitamin C portion and time the glow under UV.',1790]),
    ['D','choose','Repeat the oscillator under UV. Choose a fluorescent indicator instead of starch.',825,'starch','Starch','soap','Detergent'],
    ['D','cycle','Mix II into I under UV. Watch the brightness, not the starch color.',3300,'right','Combine'],
    ['D','report','Open Results to interpret the two clocks.',0,'cup','Results']
  ];
  const checks=[['A','visible'],['Ba','clear'],['Bb','restore'],['C','time'],['D','cycle'],['File','report']];
  const draft=()=>({clockGuide:true,tool:{volume:800},events:[],notes:{},clockRun:C.start(),times:{},complete:false});
  function step(s){
    const row=steps[Math.min(s.events.length,steps.length-1)];
    if(row[1]!=='time')return row;
    return row.concat([1,2,3].filter(i=>!s.times[i]).flatMap(i=>['cup'+i,i+' mL']));
  }
  function mix(mode,n=0){
    if(mode==='A'||mode==='D'){
      return {volume:20250,iodate:.100,sulfamic:.200,malonic:.200,manganese:.012,
        peroxide:10000,[mode==='A'?'starch':'detergent']:250,rx:{age:0}};
    }
    const iodine=n?1500:0,vitamin=mode==='C'?n:Math.max(0,n-1)*1.5;
    return {volume:45500+iodine+vitamin*1000,peroxide:30000,[mode==='C'?'acetic':'vinegar']:15000,
      [mode==='Ba'?'starch':'detergent']:500,iodine,ascorbic:vitamin/30,rx:{age:0}};
  }
  function read(s,stage){
    const source=mix('Bb',stage),l={...source,volume:800};
    for(const k of [...Object.values(C.solids),...Object.values(C.liquids)])if(l[k])l[k]*=800/source.volume;
    // Guided assumes conditioning with fresh portions, neglecting carryover.
    return !C.scan({...s,glass:{vessels:{cell:{ml:.8,solution:l}}}});
  }
  function act(s,id){
    const [part,p,,,target]=step(s);
    if(s.complete||p==='report'||(p==='time'?!step(s).slice(4).some((v,i)=>i%2===0&&v===id):
       id!==(p==='choose'?'soap':target)))return false;
    let label;
    switch(p){
      case 'stir':label='Prepared I and II from the supplied portions.';break;
      case 'indicator':label='Added starch to II.';break;
      case 'visible':
      case 'cycle':{
        const l=mix(part);
        s[part]=C.period(l);
        label=(p==='visible'?'Clear → amber → blue-black → clear':'Bright → dim → bright')+' · '+s[part].toFixed(1)+' s per cycle.';
        break;
      }
      case 'iodine':label='Iodine + starch · '+C.optical(mix('Ba',1)).hue;break;
      case 'clear':label='After vitamin C · '+C.optical(mix('Ba',2)).hue;break;
      case 'light':label='Detergent under long UV · '+C.optical(mix('Bb'),1).hue;break;
      case 'zero':
        s.glass={vessels:{cell:{ml:.8,diWater:true}}};
        if(C.scan(s))return false;
        label='DI blank recorded.';break;
      case 'excite':s.led=405;label='Excitation set to 405 nm.';break;
      case 'scan':case 'quench':case 'restore':{
        if(!read(s,['scan','quench','restore'].indexOf(p)))return false;
        const e=s.clockRun.spectra.at(-1);
        label=e.label+' · '+e.height+' a.u. at 452 nm'+(p==='scan'?'':' · assisted');
        break;
      }
      case 'time':{
        const n=Number(id.slice(-1)),seconds=C.delay(mix('C',n));
        s.times[n]=seconds;label=n+' mL · glow faded at '+seconds.toFixed(1)+' s.';break;
      }
      case 'choose':label='Detergent replaces starch in II.';break;
    }
    s.events.push({id,part,p,label});
    return true;
  }
  function submit(s){
    if(s.complete||step(s)[1]!=='report'||s.notes.trial!=='3'||s.notes.signal!=='light')return false;
    s.complete=true;return true;
  }
  const save=s=>JSON.stringify({version:1,ids:s.events.map(e=>e.id),notes:s.notes,complete:s.complete});
  function restore(raw,count=Infinity){
    try{
      const data=JSON.parse(raw);
      if(data?.version!==1||!Array.isArray(data.ids)||data.ids.length>=steps.length)return null;
      const s=draft();
      for(const id of data.ids.slice(0,count))if(!act(s,id))return null;
      for(const k of ['trial','signal','prediction','reason'])if(typeof data.notes?.[k]==='string')s.notes[k]=data.notes[k].slice(0,1000);
      if(data.complete&&count===Infinity&&!submit(s))return null;
      return s;
    }catch{return null;}
  }
  return {draft,step,checks,mix,act,submit,restore,save};
})();
if(typeof module!=='undefined')module.exports=ClockGuide;
