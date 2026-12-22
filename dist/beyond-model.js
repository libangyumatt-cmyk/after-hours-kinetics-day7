'use strict';
// Runs are deliberately ephemeral. The calendar persists only the IDs of
// finished drills, separately from the observation and free-bench records.
const BeyondModel=(()=>{
  const key='after-hours/beyond-the-bench/v1';
  // A v229 badge is evidence for one side of a joined chapter. Neither
  // old store is migrated destructively or used for new bench observations.
  const chapterKey='after-hours/safe-chapters/v1';
  const joins={201:'trace',207:'exit',211:'exposure',204:'last'};
  const segments={
    trace:['BENCH','SHARED DESK'],exit:['OBSTRUCTION','EGRESS'],
    exposure:['STATION','SPLASH CASES'],last:['OBSERVATION','RESPONSE']
  };
  const lessons=[
    ['exit','The Other Way Out','Blocked stair • alternate route'],
    ['trace','Clean Side / Dirty Side','Tray to keyboard • UV comparison'],
    ['exposure','The Wrong Stop','Two independent splash cases'],
    ['handoff','The Handoff','Sample Pickup • preparation room'],
    ['service','Out of Service','Instrument room • matching meters'],
    ['response','Fire Response','Extinguisher practice • when to leave'],
    ['last','Last Shift','Independent practice • no prompts']
  ];
  const upper=1.805,lower=-2.395;
  const starts={
    practice:[18.32,lower,4.49,1,0,-.06],alarm:[8.52,upper,4.48,-1,0,-.105],
    tray:[2.66,upper,4.32,0,-1,-.29],
    transfer:[15.28,upper,3.58,0,1,-.21],
    bench:[3.43,upper,2.39,0,1,-.19],window:[4.14,upper,1.91,0,-1,-.45],
    cabinets:[11.61,upper,1.17,1,0,-.18]
  };
  function saved(storage,storeKey=key){
    try{
      const list=JSON.parse(storage.getItem(storeKey));
      if(Array.isArray(list))return new Set(list.filter(id=>lessons.some(row=>row[0]===id)));
    }catch{}
    return new Set();
  }
  function progress(id,oldDone,building,finished){
    const joined=segments[id];
    const b=building.has(id);
    if(finished.has(id)||b&&(!joined||oldDone))return {complete:true,mark:'COMPLETE'};
    if(joined&&(oldDone||b))return {complete:false,partial:true,mark:joined[b?1:0]+'  ✓   1/2',remaining:joined[b?0:1]};
    return {complete:false,mark:''};
  }
  // Arc length along the east aisle, through the physical doorway and up
  // to the sliding door. The same path drives motion and proximity checks.
  const route=[[3.34,2.22],[3.34,3.93],[3.71,4.3],[14.88,4.3],[15.28,4.7],[15.28,5.48]];
  const spans=route.slice(1).map(([x,z],i)=>Math.hypot(x-route[i][0],z-route[i][1]));
  const pathLength=spans.reduce((a,b)=>a+b);
  function pathAt(d){
    for(let i=0;i<spans.length;i++){
      const [x,z]=route[i],[a,b]=route[i+1],len=spans[i];
      if(d<=len)return [x+(a-x)*d/len,z+(b-z)*d/len];
      d-=len;
    }
    return route.at(-1);
  }
  // Only the two demonstration cases use these clocks. A control can be
  // operated immediately, even before the partner reaches the water.
  const travel={eye:4.70,shirt:3.68};
  const ease=v=>{v=Math.min(1,Math.max(0,v));return v*v*(3-2*v);};
  function patient(s){
    const t=s.approach;
    if(s.eye){
      const turn=ease((t-.44)/.98),walk=ease((t-1.04)/2.78),face=ease((t-3.18)/.78);
      const dip=ease((t-3.78)/.92);
      return {x:3.98-.11*Math.sin(Math.PI*walk)-.155*walk,z:4.28+3.47*walk,
        yaw:-2.84+2.77*turn+1.58*face,bow:dip,travel:walk>0&&walk<1,
        look:-.08+.19*turn+.57*dip,side:.35*Math.sin(Math.PI*turn)+.28*Math.sin(Math.PI*face)+.46*dip};
    }
    // Unfold from the previous pose. Move across the clear strip between
    // the bowl and drain and turn the test cloth toward the aisle.
    const rise=ease(t/.66),turn=ease((t-.28)/.69),depart=ease((t-1.2)/.56);
    const roll=ease((t-1.42)/1.84),front=ease((t-2.84)/.84);
    return {x:3.825-1.275*roll,z:7.75-.13*roll-.18*Math.sin(Math.PI*roll),
      yaw:1.51+1.395*turn+1.68*depart-1.74*front,bow:1-rise,travel:roll>0&&roll<1,
      look:.68*(1-rise)+.28*Math.sin(Math.PI*turn)-.19*front,side:.46*(1-rise)-.26*Math.sin(Math.PI*front)};
  }
  function signalActive(s){
    return !!s.alarm&&!s.review&&(s.phase==='alarm'||s.phase==='lobby');
  }
  function signalLevel(s,p){
    if(!signalActive(s))return 0;
    const distance=Math.hypot(p.x-5.1,p.z-5.28,(p.y-upper)*2);
    return Math.round(100*(.22-.115*Math.min(1,distance/16)))/100;
  }
  // An enclosed display, independent of the building's evacuation drills.
  // The plates are US class ratings for these three fictional devices.
  const devices=[
    {key:'water',name:'Water',plate:'A',classes:'A'},
    {key:'co2',name:'CO₂',plate:'B:C',classes:'BC'},
    {key:'powder',name:'Dry chemical',plate:'ABC',classes:'ABC'}
  ];
  const displays=[
    {type:'A',cue:'Paper stack',label:'ORDINARY COMBUSTIBLES'},
    {type:'B',cue:'Flammable liquid',label:'INERT LIQUID MODEL'},
    {type:'C',cue:'Energized equipment',label:'POWER ON'},
    {type:null,cue:'Spreading fire',label:'BEYOND THE DISPLAY LIMIT'}
  ];
  const practiceKey='after-hours/fire-response-practice/v1';
  function response(s,enter,record,finish,practiced){
    const rule='This simulator does not replace training. In a real fire, evacuate and report. Follow site rules. Only trained, authorized personnel may consider responding to a very small, contained fire with a clear escape route.';
    const lanes=[-.30,-.20,-.10,0,.10,.20,.30];
    const target={type:'practice',cue:'Sweep board'};
    Object.assign(s,{devices,displays,round:-1,retired:false,lanes,practiced});
    function reset(){
      s.practice=s.round<0;
      s.display=s.practice?target:displays[s.round];
      s.selected=s.practice?devices[0]:null;
      s.covered=lanes.map(()=>false);s.count=0;s.spraying=false;
      s.aimed=false;s.x=-.34;s.y=.12;
      s.band=s.practice?-.055:s.display.type==='C'?-.073:-.143;
      if(s.practice){
        enter('pin','1  Pull • Tap the gold pin. Real fire? Leave and report.',[0,upper,4.65,0,-1,0]);
      }else if(!s.display.type){
        enter('withdraw','Spreading beyond the marked area. Leave and report now.');
      }else enter('inspectPlate','Choose a simulator cylinder. In a real fire, leave and report.');
    }
    reset();

    // Intersect only the displayed band with the user's continuous gesture.
    // Sampling the whole segment keeps fast and slow swipes equivalent.
    function cover(x,y){
      const dx=s.x-x,dy=s.y-y,len=dx*dx+dy*dy;
      for(const [i,cx] of lanes.entries()){
        if(s.covered[i])continue;
        const t=len?Math.max(0,Math.min(1,((cx-x)*dx+(s.band-y)*dy)/len)):0;
        if(Math.hypot(x+t*dx-cx,y+t*dy-s.band)>.105)continue;
        s.covered[i]=true;s.count++;
      }
      if(s.count!==lanes.length)return;
      s.spraying=false;
      if(s.practice){
        s.practiced=true;
        enter('resolved','PASS • Pull, aim, squeeze, sweep. Ready for the simulator.');
      }else{
        const caption=s.display.cue+' · '+s.display.type;
        record(caption,s.selected.name+' ('+s.selected.plate+')');
        enter('resolved',caption+'  /  Display clear.');
      }
    }
    function guide(){
      if(s.phase!=='aim')return;
      const near=Math.abs(s.y-s.band)<=.105&&Math.abs(s.x)<=.4;
      s.readyToSpray=!s.spraying&&s.aimed&&near;
      if(s.spraying){
        s.message=near?'4  Sweep • Move across the remaining marks.':'Off target • Aim at the row of marks.';
      }else if(!s.aimed||!near){
        s.message=s.practice?'2  Aim • Drag the sight onto a target.':'Aim at the marks along the base.';
      }else{
        s.message='3  Squeeze • Hold Spray or Space and sweep across.';
      }
    }
    function aim(x,y,continuous=true){
      if(s.phase!=='aim'||!Number.isFinite(x)||!Number.isFinite(y))return;
      const ox=s.x,oy=s.y;
      s.x=Math.min(.59,Math.max(-.59,x));
      s.y=Math.min(.215,Math.max(-.274,y));s.aimed=true;
      // A fresh touch can land anywhere. Never count the gap between fingers.
      if(s.spraying)cover(continuous?ox:s.x,continuous?oy:s.y);
      guide();
    }
    function act(name){
      if(s.review)return;
      if(name==='evacuate'){
        s.retired=s.phase!=='withdraw';
        record(s.retired?'Practice ended safely':'Spreading fire',s.retired?
          'You left and reported. You can restart at any time.':
          'You left and reported. No extinguisher was appropriate for this scene.');
        s.spraying=false;s.selected=null;
        finish(rule);return;
      }
      if((s.phase==='resolved'&&name==='advance')||
         (s.practice&&s.phase==='pin'&&s.practiced&&name==='skip')){
        s.round++;reset();return;
      }
      if(s.phase==='pin'){
        if(name==='change'&&!s.practice)reset();
        if(name==='pin'){enter('aim','');guide();}
        return;
      }
      if(s.phase==='aim'){
        if(name==='release')s.spraying=false;
        if(name==='spray'&&!s.spraying&&s.aimed){
          s.spraying=true;cover(s.x,s.y);
        }
        guide();return;
      }
      if(s.phase!=='inspectPlate')return;
      const item=devices.find(d=>d.key===name);
      if(!item)return;
      s.selected=item;
      const plate=item.name+' · '+item.plate;
      if(item.classes.includes(s.display.type))enter('pin',plate+'  /  Tap the gold pin.');
      else s.message=plate+' is not rated for '+s.display.cue.toLowerCase()+'. No release.';
    }
    function tick(dt){
      if(!s.review)s.time+=Math.min(.15,Math.max(0,dt));
      return false;
    }
    return {s,act,aim,tick,permits:()=>false};
  }
  function create(id,practiced=false){
    const title=lessons.find(row=>row[0]===id)?.[1];
    if(!title)throw Error('Unknown building exercise');
    const s={id,title,epoch:0,phase:'',time:0,log:[],review:null,alarm:false,landed:false,
      uv:false,clean:false,seen:[],message:'',rinse:null};
    function enter(phase,message,spawn){
      s.phase=phase;s.time=0;s.message=message;
      if(spawn){s.epoch++;s.spawn=spawn;s.uv=false;}
    }
    const record=(cue,action)=>s.log.push([cue,action]);
    function finish(lesson){
      s.review=lesson;s.uv=false;s.rinse=null;s.phase='review';s.message='';
    }
    if(id==='response')return response(s,enter,record,finish,practiced);
    function alarm(){
      s.alarm=true;s.signalAge=0;s.landed=false;
      enter('alarm',final?'':'Lab alarm • Turn around. Take the East stair to A.');
      record('02 • Fire alarm',final?'The alarm interrupted the pickup at the dispatch window.':'Room 03 signaled an alarm. The west stair was blocked and the lift was unavailable.');
    }
    const final=id==='last';
    const meters=id==='service'||final;
    const handoff=id==='handoff'||final;
    const first=final?'M-47':'M-12',second=final?'M-74':'M-21';
    const fault=final?first:second;
    const packet=final?'C-68':'P-17',order=final?'C-86':'P-71';
    Object.assign(s,{final,meters,handoff,first,second,fault,packet,order,hold:false,
      reported:false,checks:[],interrupted:false,leftLab:false});
    function once(key,topic,line){
      if(s.checks.includes(key))return;
      s.checks.push(key);record(topic,line);
    }
    function exposure(eye){
      s.eye=eye;s.rinse=null;s.practice=false;s.approach=0;s.contact=0;s.arrived=false;
      enter('splash',eye?'Eye splash • Follow R-03. Start the matching fixture immediately.':'New case • Inert splash on clothing. Start the matching fixture immediately.',eye?starts.bench:null);
    }
    if(id==='exposure')exposure(true);
    if(id==='handoff')enter('pickup','Sample Pickup • Walk along the bench, then turn right to compare the sealed packet with the slip.',starts.window);
    if(meters)enter('equipment',final?'R-03  /  “I’m collecting a meter for the evening shift.”':'R-03 is collecting a meter. Inspect the service tag and the repair log on the regular cabinets.',starts.cabinets);
    function station(name){
      if(!['eyewash','shower'].includes(name))return;
      if(s.phase==='locate'){
        s.rinse=s.rinse===name?null:name;
        s.message=s.rinse?(name==='eyewash'?'Eyewash • twin streams at the bowl.':'Safety shower • overhead rinse.'):'Try either fixture or start the cases here.';
        return;
      }
      if(s.phase!=='splash')return;
      const proper=s.eye?'eyewash':'shower';
      const cue=s.eye?'Eye splash':'Soaked clothing';
      const device=name==='eyewash'?'eyewash':'safety shower';
      s.rinse=name;
      if(name!==proper){
        once('wrong-'+name,cue,'First activated the '+device+'.');
        s.message='That starts the '+device+'. For this case, try the other fixture.';
        return;
      }
      record(cue,'Activated the '+device+' at the emergency station.');
      enter('water',device==='eyewash'?'Eyewash on. Keep flushing while help is called.':'Shower on. Keep flushing while help is called.');
    }
    function inspect(name){
      if(s.phase!=='equipment')return;
      if(name==='tag'||name==='log'){
        const tag=name==='tag';
        const note=tag?'DO NOT USE • Meter '+fault+' was returned to a regular bay by mistake.':'Repair log • '+fault+' awaits service. No release recorded. '+(fault===first?second:first)+' is cleared.';
        once(name,tag?'Stop tag':'Repair log',note);
        s.message=note+(!final&&s.checks.length===2?' Select the meter to put on hold.':'');
      }
      if(name==='a'||name==='b'){
        const code=name==='a'?first:second;
        if(!s.checks.includes('tag')||!s.checks.includes('log')){
          s.message=code+'  /  Power off. Release status unknown.';return;
        }
        if(code!==fault){
          once('other','Other unit',code+' was already released.');s.message=code+'  /  Released by service. The open ticket is for another unit.';return;
        }
        record('Regular cabinet','Flagged '+code+' and stopped its checkout before use.');
        enter('flagged',final?'Checkout paused  /  '+code:'Checkout paused. Notify R-03 at the cabinet.');
      }
    }
    function readWindow(name){
      if(s.phase!=='pickup')return;
      if(name==='label'||name==='slip'){
        const label=name==='label';
        const line=label?'Sealed practice packet  /  '+packet:'Pickup slip  /  '+order;
        once(name,label?'Outer label':'Handoff record',line);
        s.message=line;
        if(s.checks.includes('label')&&s.checks.includes('slip')){
          if(final)alarm();
          else s.message='Label '+packet+'  /  Slip '+order+'. Use the pickup window to pause the handoff.';
        }
      }else if(name==='intercom'){
        if(final){
          // The IDs are printed on the physical objects. A player who
          // notices the mismatch may go straight to the window control.
          record('Pickup window',packet+' on the seal, '+order+' on the slip. Reached for the pause button.');
          alarm();return;
        }
        if(!s.checks.includes('label')||!s.checks.includes('slip')){
          s.message='Dispatch pending • One sealed packet and one pickup slip.';return;
        }
        s.hold=true;record('Window','Paused the handoff with the seal intact.');
        enter('hold','Dispatch paused. Ask the preparation room robot to cross-check the record.');
      }
    }
    function interact(name){
      if(id==='exposure'){
        if(name==='practice'&&s.phase==='splash'&&s.eye&&!s.rinse){
          s.practice=true;
          enter('locate','Practice • Walk up to the station. Try the paddle and pull handle.');
        }
        if(name==='cases'&&s.phase==='locate'){
          s.rinse=null;s.practice=false;
          enter('splash','First case • Inert splash at eye level. Start the appropriate fixture.');
        }
        station(name);
        if(s.phase==='water'&&s.contact>=1.2&&name==='next'&&s.eye)exposure(false);
        if(s.phase==='water'&&s.contact>=1.2&&name==='finish'&&!s.eye)finish('Two separate inert simulations. The animation is not a rinse timer. For a real exposure, begin appropriate flushing immediately and continue while help is called. Follow local emergency procedures for flushing duration, contaminated clothing and urgent medical evaluation.');
      }
      if(meters){
        inspect(name);
        if(name==='notify'&&s.phase==='flagged'){
          s.reported=true;record('Equipment hold','Notified R-03. The meter stays unavailable pending authorized clearance.');
          if(final)enter('pickup','R-03  /  “The preparation room has your order at Sample Pickup.”');
          else finish('A switch marked OFF does not isolate equipment. Prevent use and alert the responsible staff. Only authorized personnel handle isolation, repair and release. Check the asset ID before returning any unit to the regular cabinet.');
        }
      }
      if(handoff){
        if(s.phase==='pickup'){readWindow(name);return;}
        if(s.phase==='hold'&&name==='verify'){
          record('Preparation room','Asked the dispatcher to verify both identifiers without opening the packet.');
          enter('verify','The preparation room is checking the dispatch record.');
        }
        if(s.phase==='withheld'&&name==='finish'){
          finish('A sealed packet can still be the wrong handoff. Compare the exterior identifier with the dispatch record before accepting it. Leave mismatches sealed and with the responsible staff for resolution.');
        }
        if(s.alarm&&['label','slip','intercom'].includes(name)&&!s.leftLab&&!s.interrupted){
          s.interrupted=true;
          record('First response','Checked the window again after the alarm. The dispatcher suspended pickup.');
          s.message='';
        }
      }
    }
    function obstruction(){
      enter('blocked','West stair • Report the obstruction beside Room 03.',starts.alarm);
    }
    if(id==='exit')obstruction();
    if(id==='trace'){
      s.distance=0;
      enter('tray','Watch R-03 move from the work tray to the clean notebook.',starts.tray);
    }
    // Check the actual switchback, lower lobby and exterior. Being near the
    // desk on the teaching floor cannot satisfy the check-in.
    function moved(p){
      if(final&&['equipment','flagged'].includes(s.phase)&&p.z>2.52&&p.x>9){
        if(s.phase==='flagged'){
          s.deferred=true;
          record('Cabinet','Put the meter on hold but left before notifying R-03.');
        }else record('Cabinet',s.checks.includes('log')?'Read the service record but left the unit in the regular bay.':'Left the meter without checking its service release.');
        enter('pickup','R-03  /  “An order is waiting at Sample Pickup.”');
      }
      if(!s.alarm||s.review)return;
      if(final&&!s.leftLab&&p.x>5.31){
        s.leftLab=true;s.hold=true;
        record(s.interrupted?'Evacuation':'First response',s.interrupted?'Left the lab after checking the window.':'Left the pending order untouched and exited the lab.');
        s.message='';
      }
      if(p.x>17.2&&p.z< -2.02&&Math.abs(p.y+.295)<.09&&!s.landed){
        s.landed=true;record('East stair','Reached the switchback landing.');
      }
      if(s.landed&&p.z>2.35&&p.x>18.5&&Math.abs(p.y-lower)<.07&&s.phase==='alarm'){
        record('01 • Lobby','Walked down both flights.');
        enter('lobby',final?'':'01 • Leave through the glass entrance. Assembly A is outside.');
      }
      if(s.phase==='lobby'&&p.x>20.55&&Math.abs(p.y-lower)<.07)enter('outside',final?'':'Outside • Follow the signs to Assembly A and check in.');
    }
    function permits(p,from){
      if(id==='exposure'&&from){
        const {x,z}=patient(s);
        // Leave the service lane open for the moving partner. At the line
        // both controls are within reach and clear of the touch joystick.
        if(p.z>6.08&&p.z>from.z&&p.x>2.06&&p.x<4.99)return false;
        if(Math.hypot(p.x-x,p.z-z)<.64&&Math.hypot(p.x-x,p.z-z)<Math.hypot(from.x-x,from.z-z))return false;
      }
      if(id==='trace'&&from){
        // A moving base occupies space in the single-file doorways. Permit
        // backing away and side steps even at the edge of its footprint.
        if(s.phase==='escort'&&p.x>from.x){
          const [x,z]=pathAt(s.distance);
          if(p.x>x-.96&&from.x<=x&&Math.abs(p.z-4.3)<.72&&z<5.04)return false;
        }
        if(s.phase==='roll'&&p.z>from.z&&Math.abs(p.x-15.3)<.6){
          const u=Math.min(1,s.time/3.45);
          if(p.z>5.48+3.69*u*u*(3-2*u)-.56)return false;
        }
      }
      if((id==='exit'||final)&&p.y>1.45){
        if(p.x>1.38&&p.x<8.68&&p.z>5.02)return false;
        if(id==='exit'&&p.x<6.80)return false;
        if(final&&s.leftLab&&p.x<5.3)return false;
      }
      if(id==='trace'&&['tray','book','inspect','escort','handle','decision','stop','miss','missed','slide','pull','follow'].includes(s.phase)&&p.z>5.86&&p.x>14.55&&p.x<15.94)return false;
      return true;
    }
    function act(name,p){
      if(s.review)return;
      interact(name);
      if(id==='exit'&&s.phase==='blocked'&&name==='practice'){
        enter('practice','Optional walk • Leave through the glass doors and check in on the right.',starts.practice);
      }
      if(id==='exit'&&s.phase==='blocked'&&name==='crate'){
        record('West stair','Reported the delivery crate blocking the approach before the drill.');
        alarm();
      }
      if(name==='report'&&p&&Math.abs(p.y-lower)<.08&&p.x>20.55&&Math.hypot(p.x-22.04,p.z-9.32)<2.35){
        if(s.phase==='practice')obstruction();
        else if(s.phase==='outside'&&s.landed){
          record('Assembly A','Checked in with R-03 outside.');
          if(final){
            record('At A','Reported the unresolved pickup to the assembly lead from outside.');
            finish((s.interrupted?'Leave immediately when the alarm sounds. The record can wait. ':'You put evacuation ahead of the handoff. ')+
              'Check the cabinet return and the dispatch IDs before release. Keep equipment on hold and mismatched packages sealed. Report unresolved issues from safety. Follow your own building’s plan and wait for the official all-clear.');
            return;
          }
          finish('Know two ways out before you start. Follow your actual building’s evacuation plan and wardens. Use a clear exit, avoid lifts and report at the designated assembly point. This fictional layout is not a UCI route.');
        }
      }else if(name==='uv'&&['inspect','pull','desk','compare'].includes(s.phase)){
        s.uv=!s.uv;
        s.message=s.uv?'Aim by tapping a surface in reach. Only this practice tracer fluoresces.':'UV off. Turn it on to check for the practice tracer.';
      }else if(name==='again'&&s.phase==='compare'){
        s.seen=[];enter('decision','Fresh surfaces • R-03 is reaching for the pull again.',starts.transfer);
      }else if(name==='stop'&&s.phase==='decision'){
        s.clean=true;record('Before contact','You called a stop. R-03 withdrew the glove before the shared door.');
        enter('stop','R-03 holds back. The door opens without contact.');
      }else if(name==='allow'&&s.phase==='decision')enter('miss','R-03 touches the pull again. Try stopping the transfer earlier.');
      else if(name==='retry'&&s.phase==='missed')enter('decision','Rehearsal reset. The pull is clean again.',starts.transfer);
    }
    function scan(name){
      if(!s.uv)return false;
      if(s.phase==='inspect'){
        if(!['tray','book'].includes(name))return false;
        if(!s.seen.includes(name)){
          s.seen.push(name);
          record('At the bench',name==='tray'?'Found the tracer on the work tray.':'The same pattern reached the notebook.');
        }
        if(s.seen.includes('tray')&&s.seen.includes('book')){
          enter('escort','Turn right and follow R-03 through the lab door to Computation.');
        }else s.message=name==='tray'?'Tray • tracer present. Check the notebook.':'Notebook • tracer present. Check the tray.';
        return true;
      }
      if(!['pull','desk','compare'].includes(s.phase))return false;
      if(name!=='pull'&&!(s.phase!=='pull'&&['keys','mouse'].includes(name)))return false;
      const glow=!s.clean&&name!=='mouse';
      if(s.seen.includes(name))return glow;
      s.seen.push(name);
      const note=({pull:'Door pull',keys:'Keyboard',mouse:'Mouse • control'})[name]+(glow?' — tracer detected.':' — no tracer glow.');
      record(s.clean?'After intervention':'First pass',note);
      if(name==='pull'){
        enter('follow',note+' Follow R-03 through the sliding door.');
      }else if(s.seen.includes('keys')&&(s.clean||s.seen.includes('mouse'))){
        if(s.clean)finish('Stopping the transfer before the first shared touch kept the pull and keys clear of this tracer. The mouse was untouched in both passes. Other contamination can remain invisible under this lamp. Follow local glove removal and hand hygiene procedures.');
        else enter('compare','The glove reached the pull and keys. The mouse stayed dark. Repeat the same route with a clean setup.');
      }else s.message=note+(s.seen.includes('keys')?' Check the mouse as a control.':' Check the keyboard.');
      return glow;
    }
    function tick(dt,p,watching,doorClear=true){
      if(s.review)return false;
      moved(p);
      const delta=Math.min(Math.max(dt,0),.15);
      if(s.phase==='escort'){
        // Keep the last UV reading on the actual surface while the hand
        // is still pointed at it. Looking away extinguishes the flecks.
        if(s.uv){
          s.time+=delta;
          if(s.time>=1.05)s.uv=false;
          return true;
        }
        // The robot cannot cross the lab door before the shared hinge clears.
        // Let the observer catch up, including after stopping to look around.
        const [x,z]=pathAt(s.distance);
        if((p.x<x&&Math.hypot(p.x-x,p.z-z)>4.1)||(!doorClear&&x>4.38&&x<5.23))return false;
        s.distance=Math.min(pathLength,s.distance+delta*2.04);
        s.time+=delta;
        if(s.distance>=pathLength)enter('handle','Look toward the sliding door. Watch the gripper.');
        return true;
      }
      const length=({tray:2.2,book:2.4,follow:1.5,verify:2.8,handle:2.45,stop:1.6,miss:2.3,slide:1.25,roll:3.45,reach:2.35,aside:1.85})[s.phase];
      if(id==='exposure'){
        const duration=s.eye?travel.eye:travel.shirt;
        s.time+=delta;
        // Optional practice holds the partner clear of the streams.
        const limit=s.practice?3.78:duration;
        if(s.approach>limit){
          s.approach=Math.max(limit,s.approach-delta);s.arrived=false;
          return true;
        }
        if(s.approach<limit){
          s.approach=Math.min(limit,s.approach+delta);
          s.arrived=s.approach>=duration;
          return true;
        }
        if(s.phase==='water'&&s.arrived){
          s.contact+=delta;
          return true;
        }
        return false;
      }
      if(signalActive(s))s.signalAge+=delta;
      if(s.phase==='alarm'&&s.time<1.7){s.time+=delta;return true;}
      if(s.phase==='flagged'&&s.time<.92){s.time+=delta;return true;}
      if(!length)return false;
      if(['tray','book','handle','reach','miss'].includes(s.phase)&&!watching)return false;
      s.time+=delta;
      if(s.time<length)return true;
      switch(s.phase){
        case 'tray':enter('book','Watch the same gripper touch the notebook.');break;
        case 'book':enter('inspect','Use the UV wand on the tray and notebook.');break;
        case 'follow':s.uv=false;enter('roll','Walk into Computation. Watch R-03 at the window desk.');break;
        case 'verify':
          record('Dispatch check',packet+' does not match '+order+'. The sealed packet was withheld.');
          enter('withheld','Dispatcher  /  “The IDs differ. The packet is back on hold in preparation.”');break;
        case 'handle':case 'stop':enter('slide','The door is opening.');break;
        case 'miss':enter('missed','The glove touched a shared surface. Reset and intervene before contact.');break;
        case 'slide':enter('pull','Switch on the UV wand. Tap the metal pull on the sliding door.');break;
        case 'roll':enter('reach',s.clean?'R-03 waits clear of the desk.':'Watch which part of the computer R-03 touches.');break;
        case 'reach':enter('aside','R-03 is moving clear of the desk.');break;
        case 'aside':enter('desk',s.clean?'Tap the keyboard to recheck it.':'Tap the keyboard and mouse to compare.');s.uv=true;break;
      }
      return true;
    }
    return {s,act,tick,scan,permits};
  }
  return {lessons,create,key,saved,chapterKey,practiceKey,joins,progress,pathAt,pathLength,patient,signalActive,signalLevel};
})();
if(typeof module!=='undefined')module.exports=BeyondModel;
