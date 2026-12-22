'use strict';
const SafetyObserve=(()=>{
  const beat=(station,action,seconds,note,hazard=null)=>Object.freeze({station,action,seconds,note,hazard});
  const hazard=(title,why)=>Object.freeze({title,why});
  const book=hazard('Contaminated gripper on the notebook','The robot’s gripper covers just handled a work tray. For people, the corresponding precaution is to remove gloves and wash before handling clean shared items.');
  const door=hazard('Contaminated gripper on the door handle','A shared exit handle is a clean touch surface. The transfer can reach other people who never came to this bench.');
  const airflow=hazard('Work continued under a low-flow alarm','The indicator changed to LOW FLOW before the next reach. Stop work and notify the TA; do not silence the alarm or resume until cleared.');
  const unknown=hazard('The unlabeled vial was opened','The prep note does not identify that vial. Leave it closed and unused, and ask the TA rather than inferring its contents.');
  const glove=[
    beat(201,'idle',2.0,'R-03 waits at the bench with clean gripper covers.'),
    beat(201,'bench',2.7,'The robot handles the work tray while wearing gloves.'),
    beat(201,'book',2.8,'Still wearing the same gloves, the robot touches the notebook.',book),
    beat(201,'walk',2.0,'The robot steps away from the bench toward the exit.'),
    beat(205,'door',2.7,'At the door, the robot presses the handle without removing the gloves.',door)
  ];
  const hood=[
    beat(202,'idle',2.4,'The robot stands in front of the hood. The monitor reads FLOW OK.'),
    beat(202,'bench',2.6,'The robot reaches toward a vial on the hood worktop.'),
    beat(202,'alarm',2.8,'The monitor changes from FLOW OK to LOW FLOW. The robot looks up.'),
    beat(202,'continue',2.9,'With LOW FLOW still displayed, the robot reaches into the hood again.',airflow),
    beat(202,'idleAlarm',1.7,'The robot pulls back. The alarm is still on.')
  ];
  const sample=[
    beat(203,'idle',2.0,'A capped vial and a prep note are on the bench. There is no label on the vial.'),
    beat(203,'log',2.8,'The robot checks a note that lists several solutions.'),
    beat(203,'vial',3.2,'The robot removes the cap from the unlabeled vial.',unknown),
    beat(203,'mix',4.1,'R-03 uses the unidentified training liquid. A simulated incident follows.',
      hazard('An unidentified liquid was used','A bottle without a verified identity should stay closed. If there is a fire or unexpected reaction, back away, alert others and follow the lab’s emergency procedure.'))
  ];
  const cracked=hazard('Damaged glassware was put into service','A hairline crack is enough to take glassware out of service. Inspect before use. If it is already leaking, leave it in place, keep people clear, and alert the TA.');
  const blocked=hazard('An empty crate blocked the exit','Even temporary storage can obstruct evacuation. Keep exit approaches clear from the start, rather than waiting for an emergency.');
  const glass=[
    beat(206,'idle',2,'R-03 approaches the glassware tray.'),
    beat(206,'glassNote',2.5,'R-03 checks the tray but does not inspect the glass rim.'),
    beat(206,'glassSet',3.8,'R-03 sets down the damaged vessel. Liquid starts seeping into the tray.',cracked),
    beat(206,'idle',2.1,'A small puddle has collected beneath the glass.')
  ];
  const exit=[
    beat(207,'idle',2,'The exit route is clear.'),
    beat(207,'crate',4,'R-03 leaves an empty delivery crate directly in front of the exit.',blocked),
    beat(207,'route',3,'R-03 checks the doorway. The crate cuts across the walking route.'),
    beat(207,'idle',1.4,'The doorway is still obstructed.')
  ];
  const residual=hazard('Powered off did not mean cool','A recently switched-off hot plate can still burn. Do not use the power light alone to decide that the surface is safe to touch.');
  const mismatch=hazard('The proposed waste container did not match the sample','Check the full label and your lab’s designated waste stream before transferring anything. Do not guess based on color, a similar bottle, or which container is closer.');
  const heat=[
    beat(208,'idle',2.1,'The heating plate is on. The nearby ceramic tile is unheated.'),
    beat(208,'switchOff',2.6,'R-03 switches the plate off. Its power indicator goes dark.'),
    beat(208,'hotReach',3.4,'R-03 reaches toward the plate after switching it off but stops short.',residual),
    beat(208,'standClear',1.6,'R-03 steps aside for a simulated thermal scan.')
  ];
  const waste=[
    beat(209,'idle',2.0,'Two labeled practice stations are ready.'),
    beat(209,'wastePick',2.8,'R-03 lifts a closed training sample.'),
    beat(209,'wasteWrong',3.6,'R-03 takes it to the wrong waste stream. No transfer takes place.',mismatch),
    beat(209,'standClear',1.5,'R-03 steps aside, leaving the capped sample for a label check.')
  ];
  const mixed=[
    beat(203,'log',2.9,'The robot checks the prep note. An unlabeled vial is on the tray.'),
    beat(203,'vial',3.2,'The robot removes the cap from the unlabeled vial.',unknown),
    beat(203,'walk',1.9,'The robot steps away from the bench.'),
    beat(202,'bench',2.9,'At the hood, the robot reaches toward a vial while the monitor reads FLOW OK.'),
    beat(202,'alarm',2.5,'The monitor changes to LOW FLOW.'),
    beat(202,'continue',3.1,'The robot reaches back into the hood without stopping work.',airflow),
    beat(202,'walk',1.7,'The robot steps away from the hood.'),
    beat(201,'bench',2.7,'The robot returns to the work tray with gloves on.'),
    beat(201,'book',2.6,'The same gloved hand touches a notebook at the bench.',book),
    beat(206,'glassSet',3.8,'The cracked vessel starts leaking on the tray.',cracked),
    beat(208,'switchOff',2.6,'R-03 switches the heater off. Its power indicator goes dark.'),
    beat(208,'hotReach',3.4,'R-03 reaches toward the recently switched-off surface.',residual),
    beat(209,'wastePick',2.8,'R-03 lifts a closed training sample.'),
    beat(209,'wasteWrong',3.6,'R-03 takes the sample to a different stream than the label specifies.',mismatch),
    beat(207,'crate',4,'R-03 leaves an empty delivery crate in front of the exit.',blocked),
    beat(205,'door',2.8,'The robot presses the exit handle with the same gloves.',door)
  ];
  const ppe=[
    beat(210,'idle',1.1,'R-03 is ready for an inert splash demonstration.'),
    beat(210,'splash',3.4,'The same eight simulated drops meet the same target area.'),
    beat(210,'showPPE',1.25,'Compare the deposits before replaying.')
  ];
  const response=[beat(211,'idle',1.2,'The emergency fixtures are at the green station on the rear wall of Room 03.')];
  const ppeTakeaway=hazard('The drops landed on different surfaces','The first trial left 8 marks on the robot. In the matched second trial, 7 of the 8 marks landed on the coat or goggles and 1 reached the shell. These are scripted counts, not real protection rates. PPE does not replace safer technique or splash controls.');
  const responseTakeaway=hazard('Know where both stations are before a spill','The eyewash and shower serve different exposures. Know how to activate them and alert your TA. This is a location and control practice scene, not a substitute for your course’s emergency procedure.');
  const scripts=Object.freeze({210:ppe,211:response,201:glove,202:hood,203:sample,204:mixed,206:glass,207:exit,208:heat,209:waste});
  const script=id=>scripts[id]??[];
  const length=id=>script(id).reduce((t,b)=>t+b.seconds,0);
  function cue(id,time){
    const list=script(id);if(!list.length)return null;
    const t=Math.max(0,Math.min(length(id),Number.isFinite(time)?time:0));
    let start=0;
    for(let index=0;index<list.length;index++){
      const b=list[index],end=start+b.seconds;
      if(t<end||index===list.length-1)return {...b,index,start,end,t,progress:(t-start)/b.seconds};
      start=end;
    }
  }
  // A brief grace period after each beat lets viewers mark what they just saw.
  function mark(id,time){
    const current=cue(id,time);if(!current)return null;
    const previous=script(id)[current.index-1];
    return !current.hazard&&previous?.hazard&&current.t-current.start<.65?current.index-1:current.index;
  }
  function review(id,flags){
    let start=0;
    return script(id).map((b,index)=>{
      const f=flags.has(index),entry={index,start,title:b.hazard?.title??'Routine action',note:b.note,
        why:b.hazard?.why??'This action, by itself, did not introduce the safety issue shown in this scene.',
        result:b.hazard?(f?'Spotted':'Not marked'):'Marked for a closer look',hazard:!!b.hazard};
      start+=b.seconds;return b.hazard||f?entry:null;
    }).filter(Boolean);
  }
  // A live run keeps object state and actor travel separate from the viewer.
  // The east aisle is the only route between the front of the bench and the hood.
  const stations=Object.freeze({201:[-1.63,1.87],202:[3.30,-.92],203:[-.84,1.89],205:[4.27,4.48],206:[-1.73,1.88],207:[3.66,4.39],208:[-.25,1.88],209:[1.16,1.88],210:[-1.22,2.65],211:[3.45,7.72]});
  const near=[4.26,1.92],far=[4.26,-.92];
  function path(from,to){
    const finish=stations[to];
    return from===202?[far,near,finish]:to===202?[near,far,finish]:[finish];
  }
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function live(id){
    const beats=script(id).filter(b=>b.action!=='walk');
    if(!beats.length)return null;
    const first=beats[0].station;
    let location=stations[first].slice(),yaw=0,index=0,age=0,t=0,route=[],station=first,travel=false,done=false;
    let tracking=false,capOpen=false,alarm=false,incident=false,leak=0,crate=0,light=false,routeCheck=0,powerOff=false,wasteAtWrong=false,wasteSorted=false;
    const trace=new Set(), checked=new Set();
    let uv=false,ppeProtected=false,ppeImpact=false,rinse=null;
    function repeatProtected(){
      if(id!==210||!done||ppeProtected)return false;
      ppeProtected=true;ppeImpact=false;index=0;age=0;done=false;tracking=false;
      return true;
    }
    function fixture(key){
      if(id!==211||!done||!['eyewash','shower'].includes(key))return null;
      checked.add(key);rinse=rinse===key?null:key;
      return key==='eyewash'?'Eyewash: dual nozzles, for eye exposure.':'Safety shower: broad rinse for body exposure.';
    }
    const checks={
      201:{bench:'Work tray: the tracer was picked up here.',book:'Notebook: the same tracer transferred to a shared item.',door:'Door handle: tracer made it all the way to the exit.'},
      202:{monitor:'LOW FLOW: the ventilation fault did not clear on its own.',bench:'The simulated tracer escaped past the sash instead of staying inside.'},
      203:{vial:'The bottle had no verified identity.',spill:'The training tray shows a scorch mark. This was a fictional incident, not a real reagent combination.'},
      206:{crack:'Under the inspection light, a hairline crack catches the light. The wet trail leads back to it.'},
      207:{crate:'The crate crosses the marked exit route. The doorway was clear before delivery.'},
      208:{heater:'Heater: still hot. The dark power indicator only tells you that it was switched off.',tile:'Reference tile: cool. It was not heated.'},
      209:{sample:'The closed sample label says TRAINING STREAM B. The station R-03 chose accepts A only.',receiver:'The station card says B. It matches the sample label. The sample is now staged there, still capped.'}
    };
    function toggleUV(){
      if(id!==201||!done)return false;
      uv=!uv;return true;
    }
    function inspect(key){
      if(!done||!checks[id]?.[key]||(id===201&&(!uv||!trace.has(key))))return null;
      if(id===206){if(!leak)return null;light=true;}
      if(id===207){if(!crate)return null;if(routeCheck===2)return 'The empty crate is moved aside. The marked exit route is clear.';if(!checked.has(key))routeCheck=1;}
      if(id===209&&key==='receiver'){
        if(!checked.has('sample'))return 'Read the sample label first; do not route by appearance alone.';
        wasteSorted=true;
      }
      checked.add(key);return checks[id][key];
    }
    const seen=new Set(),flags=new Set(),completed=new Set();
    function clearRoute(){
      if(id!==207||!done||routeCheck!==1)return false;
      routeCheck=2;return true;
    }
    function tick(dt,viewer,visible=true){
      if(done||!Number.isFinite(dt)||dt<=0)return;
      dt=Math.min(.17,dt);t+=dt;
      const b=beats[index];
      if(travel){
        const next=route[0],d=distance(location,next);
        if(d<.03){
          location=next.slice();route.shift();
          if(!route.length){travel=false;station=b.station;age=0;tracking=false;}
        }else{
          const f=Math.min(1,dt*1.42/d);
          yaw=Math.atan2(next[0]-location[0],next[1]-location[1]);
          location=location.map((v,i)=>v+(next[i]-v)*f);
        }
        return;
      }
      // A robot that has just reached another bench waits for its observer.
      // Once the action begins it plays out live, including if the viewer turns away.
      if(!tracking){
        if(viewer&&distance(location,viewer)>3.35)return;
        tracking=true;
      }
      age+=dt;
      if(b.hazard&&visible&&age>b.seconds*.30&&age<b.seconds*.89)seen.add(index);
      if(b.action==='splash'&&age>b.seconds*.55)ppeImpact=true;
      if(b.action==='vial'&&age>b.seconds*.80)capOpen=true;
      if(b.action==='mix'&&age>b.seconds*.58)incident=true;
      if(['bench','book','door'].includes(b.action)&&(station===201||station===205)&&age>b.seconds*.48)trace.add(b.action);
      if(b.action==='glassSet'&&age>b.seconds*.43)leak=Math.max(leak,Math.min(1,(age/b.seconds-.43)/.57));
      if(b.action==='crate')crate=Math.max(crate,Math.min(1,age/b.seconds/.73));
      if(b.action==='switchOff'&&age>b.seconds*.46)powerOff=true;
      if(b.action==='wasteWrong'&&age>b.seconds*.73)wasteAtWrong=true;
      if(b.action==='alarm'&&age>b.seconds*.23)alarm=true;
      if(age<b.seconds)return;
      completed.add(index);
      if(index===beats.length-1){done=true;age=b.seconds;return;}
      const prev=station;index++;age=0;
      if(beats[index].station!==prev){route=path(prev,beats[index].station);travel=true;tracking=false;}
    }
    function snapshot(){
      const b=beats[index];
      return {id,index,t,station,location:location.slice(),yaw,action:travel?'travel':b.action,progress:travel?0:Math.min(1,age/b.seconds),travel,tracking,done,alarm,capOpen,incident,leak,crate,light,routeCheck,powerOff,wasteAtWrong,wasteSorted,uv,ppeProtected,ppeImpact,rinse,trace:[...trace],checked:[...checked],finished:done};
    }
    function tag(){
      if(done||travel||!tracking)return false;
      const previous=beats[index-1];
      const credit=!beats[index].hazard&&previous?.hazard&&previous.station===station&&age<.64?index-1:index;
      if(flags.has(credit))return false;
      flags.add(credit);return true;
    }
    function findings(){
      if(id===210||id===211){
        if(!done||(id===210&&!ppeProtected)||(id===211&&checked.size<2))return [];
        return [{...(id===210?ppeTakeaway:responseTakeaway),hazard:false,result:'Training takeaway'}];
      }
      return beats.map((b,i)=>{
        const hit=flags.has(i);
        if(!b.hazard&&!hit)return null;
        const result=b.hazard?(hit?'Marked':seen.has(i)?'Not marked':'Out of view or not clearly observed'):'Marked for a closer look';
        return {index:i,station:b.station,action:b.action,hazard:!!b.hazard,result,
          title:b.hazard?.title??'Routine action',why:b.hazard?.why??'This action, by itself, did not introduce the safety issue shown here.'};
      }).filter(Boolean);
    }
    return {tick,snapshot,tag,findings,toggleUV,inspect,clearRoute,repeatProtected,fixture};
  }
  return {script,length,cue,mark,review,live,stations,path};
})();
if(typeof module!=='undefined')module.exports=SafetyObserve;
