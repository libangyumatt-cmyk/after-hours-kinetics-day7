'use strict';
const ReversiblePlan=(()=>{
  const min=-.15,max=.55;
  function lock(times,{first,second,low,high,note=''}){
    if(!times.includes(first)||!times.includes(second))throw new RangeError('Choose both sample times.');
    if(!Number.isFinite(low)||!Number.isFinite(high)||low<min||high>max||low>high)throw new RangeError('Set a valid forecast range.');
    return Object.freeze({first,second,low,high,note:String(note).trim().slice(0,180)});
  }
  const inside=(plan,delta)=>delta>=plan.low&&delta<=plan.high;
  const timing=(plan,readings)=>readings.length<2?'stopped':readings[1].t===plan.second?'kept':'changed';
  const bandPosition=n=>100*((Math.max(min,Math.min(max,n))-min)/(max-min));
  return {min,max,lock,inside,timing,bandPosition};
})();
if(typeof module!=='undefined')module.exports=ReversiblePlan;
