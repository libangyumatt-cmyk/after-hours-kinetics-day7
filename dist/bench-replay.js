'use strict';
const BenchReplay=(()=>{
  const labels={
    1:['Mix tubes','Dose time','Solvent / B dose','Fill vials','Read pair'],
    2:['Work out A & B','Compare branches'],
    3:['Prepare solution','Mix tube','Apply dose','Fill first vial','Read plan'],
    4:['Prepare','Mix','B pulse','Fill vial'],
    5:['Open case','First slip','Repeat','Reference'],
    6:['Prepare solutions','Mix','Dose checkpoint','Fill vials','Read results'],
    7:['Example recipe','Mix tubes','Fill vials','Read pair']
  };
  const eligible=(day,done)=>Object.hasOwn(labels,day)&&done.includes(day);
  const stop=message=>({message});
  const op=(type,...args)=>({type,args});
  const act=(station,action,values={})=>op('act',station,action,values);
  // Playback owns the close-ups. A manual hit on the same object never
  // needs a camera command.
  function transfer(tool,volume,source,dest,accept,destView=dest.split(':')[0]){
    const sourceView=source.startsWith('stock:')?'prep':'rack';
    const shot=(part,view)=>({...op('hit',part),view});
    if(!tool.held)return shot('pipette',sourceView);
    if(tool.load)return accept(tool.load)?shot(dest,destView):stop('Finish the loaded transfer manually.');
    if(tool.volume!==volume)return op('volume',volume);
    return shot(source,sourceView);
  }
  function next(day,target,x){
    const {tool,p}=x;
    if(day===4){
      if(p.prepMissing.length){
        const reagent=tool.load?.reagent??p.prepMissing[0];
        return transfer(tool,500,'stock:'+reagent,'rack:control',l=>l.role==='prep'&&p.prepMissing.includes(reagent));
      }
      if(target>=1&&!p.started)return act('rack','mix-tube');
      if(target>=2&&!p.atDose)return act('timer','advance-clock',{targetAge:'5'});
      if(target>=2&&!p.dosed)return transfer(tool,200,'stock:B','rack:control',l=>l.role==='pulse');
      if(target>=3&&!p.inVial){
        if(!p.selected)return stop('Choose a sampling age or reference on the timer, then tap Fill vial.');
        return transfer(tool,50,p.reference?'stock:ref':'rack:control','vials:control',l=>l.selection===p.selected);
      }
    }else if(day===1||day===7){
      if(day===7&&!x.mixed){
        for(const [key,recipe] of Object.entries(x.recipes)){
          for(const [reagent,volume] of Object.entries(recipe)){
            const current=x.s.tubes[key].base[reagent];
            if(current===volume)continue;
            if(x.custom)return stop('Finish your own recipe at the rack and mix it manually.');
            return transfer(tool,volume,'stock:'+reagent,'rack:'+key,l=>l.reagent===reagent&&l.volume===volume,'prep');
          }
        }
      }
      if(!x.mixed&&(day===1||target>=1)){
        if(tool.load)return stop('Finish the loaded transfer before mixing.');
        return op('operate','mix');
      }
      if(day===1&&target>=1&&x.s.clock<500)return op('operate','waitToDose');
      if(day===1&&target>=2){
        for(const [key,reagent] of [['control','solvent'],['spike','B']]){
          if(!x.s.dayOne.doses[key])return transfer(tool,150,'stock:'+reagent,'rack:'+key,l=>l.reagent===reagent&&l.volume===150,
            Object.keys(x.s.dayOne.doses).length?'rack':'prep');
        }
      }
      if(target>=labels[day].length-2&&!x.s.read){
        for(const key of ['control','spike']){
          if(x.s.tubes[key].sample)continue;
          if(!tool.load&&!x.canDraw(key))return stop('Choose a sampling age with the timer before filling the vials.');
          return transfer(tool,50,'rack:'+key,'vials:'+key,l=>l.kind==='sample'&&l.key===key);
        }
      }
      if(target===labels[day].length-1&&!x.s.read){
        if(['control','spike'].some(k=>!x.s.tubes[k].sample?.quench))
          return stop('Choose whether to quench the vials or read them live at the probe.');
        return op('operate','read');
      }
    }else if(day===2){
      if(!p.worked)return act('desk','work');
      if(target>=1&&!p.workedRoutes)return act('desk','work-routes');
    }else if(day===3){
      if(!p.locked)return stop('Choose your sampling plan in the notebook and lock it first.');
      if(p.stage==='prep'){
        const reagent=p.prepMissing.includes(tool.load?.reagent)?tool.load.reagent:p.prepMissing[0];
        return transfer(tool,p.volume,'stock:'+reagent,'rack:control',l=>l.role==='design-prep'&&l.reagent===reagent&&l.volume===p.volume);
      }
      if(p.stage==='mix')return act('rack','mix-tube');
      if(p.stage==='wait-dose'||p.stage==='wait-sample')return act('timer','advance-clock');
      if(p.stage==='dose')return transfer(tool,p.volume,'stock:B','rack:control',l=>l.role==='pulse'&&l.volume===p.volume);
      if(p.stage==='sample'){
        const source=p.reference?'stock:ref':'rack:control';
        return transfer(tool,50,source,'vials:control',l=>l.kind==='sample'&&l.role===(p.reference?'reference':'reaction'));
      }
      if(p.stage==='read'&&target===4)return act('probe','read-vial');
    }else if(day===5){
      if(!p.dosed)return act('rack','dose');
      if(p.count<target)return p.selected?act('probe','read'):act('timer','set-'+p.next);
    }else if(day===6){
      if(!p.locked)return stop('Choose the tube setup, sampling time and channel in the notebook first.');
      if(p.stage==='prep'){
        const step=p.prepMissing.find(x=>x.reagent===tool.load?.reagent)??p.prepMissing[0];
        return transfer(tool,p.volume,'stock:'+step.reagent,'rack:'+step.key,
          l=>l.role==='branch-prep'&&l.reagent===step.reagent&&l.volume===p.volume);
      }
      if(p.stage==='mix')return act('rack','mix-tube');
      if(p.stage==='wait-dose'||p.stage==='wait-sample')return act('timer','advance-clock');
      if(p.stage==='dose')return transfer(tool,p.volume,'stock:'+p.reagent,'rack:'+p.key,l=>l.role==='branch-dose'&&l.key===p.key&&l.reagent===p.reagent);
      if(p.stage==='sample')return transfer(tool,50,'rack:'+p.key,'vials:'+p.key,l=>l.kind==='sample'&&l.key===p.key);
      if(p.stage==='read'&&target===4)return act('probe','read-vial');
    }
    return {complete:true,message:'Checkpoint reached. Continue manually.'};
  }
  function reached(day,x){
    const {p,s}=x;
    if(day===2)return [p.worked,p.workedRoutes];
    if(day===3)return [p.locked&&!p.prepMissing.length,p.started,p.dosed,p.inVial||p.count>0,p.finished];
    if(day===4)return [!p.prepMissing.length,p.started,p.dosed,p.inVial||(p.measured&&!p.selected)];
    if(day===5)return [p.dosed,p.count>=1,p.count>=2,p.count>=3];
    if(day===6)return [p.locked&&!p.prepMissing.length,p.started,p.started&&p.dosed,p.inVial||p.finished,p.finished];
    const filled=['control','spike'].every(k=>s.tubes[k].sample);
    if(day===1)return [x.mixed,s.clock>=500,Object.keys(s.dayOne.doses).length===2,filled,s.read];
    const recipeReady=Object.entries(x.recipes).every(([key,recipe])=>
      Object.entries(recipe).every(([r,v])=>s.tubes[key].base[r]===v));
    return [recipeReady,x.mixed,filled,s.read];
  }
  function player(schedule,unschedule){
    let token=0,timer=null;
    function cancel(){token++;unschedule(timer);timer=null;}
    function start(step){
      cancel();const id=token;
      function tick(){
        if(id!==token)return;
        const delay=step();
        if(id===token&&delay!=null)timer=schedule(tick,delay);
      }
      tick();
    }
    return {start,cancel};
  }
  return {eligible,labels,next,reached,player};
})();
if(typeof module!=='undefined')module.exports=BenchReplay;
