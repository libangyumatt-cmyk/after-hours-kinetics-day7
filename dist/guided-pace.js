'use strict';
// Only wall time spent displaying a Guided action changes. A lesson's
// trial, experimental time and readings never flow through this clock.
function createGuidedPace(control,host){
  // New 1× is the former quarter-speed. A new preference namespace
  // avoids interpreting the old numeric multiplier on a different scale.
  const key='after-hours/guided/animation-speed-v2';
  const valid=value=>[.5,.75,1,1.5,2,4].includes(+value)?+value:1;
  let rate=1,active=null;
  try{rate=valid(host.localStorage.getItem(key));}catch{}
  control.value=String(rate);

  // The renderer reads the same start and duration used for the commit.
  // Rebase at the current fraction if speed changes during a VIS action.
  function schedule(step,progress,now){
    host.clearTimeout(step.timer);
    const m=step.motion;
    m.duration=step.ms*4/rate;
    m.start=now-progress*m.duration;
    const timer=step.timer=host.setTimeout(()=>{
      if(step!==active||timer!==step.timer)return;
      active=null;
      step.commit();
    },Math.ceil((1-progress)*m.duration));
  }
  control.onchange=()=>{
    const next=valid(control.value);
    if(rate===next)return;
    rate=next;
    if(active){
      const m=active.motion,now=host.performance.now();
      schedule(active,Math.max(0,Math.min(1,(now-m.start)/m.duration)),now);
    }
    try{host.localStorage.setItem(key,String(rate));}catch{}
  };
  function cancel(motion){
    if(active&&motion===active.motion){
      host.clearTimeout(active.timer);
      active=null;
    }
  }
  function play(motion,commit){
    if(active)cancel(active.motion);
    if(!motion.duration)return commit();
    active={motion,commit,ms:motion.duration};
    schedule(active,0,motion.start);
  }
  return {play,cancel,get rate(){return rate/4;}};
}
if(typeof module!=='undefined')module.exports=createGuidedPace;
const GuidedPace=typeof document!=='undefined'&&createGuidedPace(document.getElementById('guided-speed'),window);
