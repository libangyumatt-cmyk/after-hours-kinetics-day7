'use strict';
const SafetyModel=(()=>{
  const objects={bench:'Work tray',book:'Notebook',door:'Door handle',gloves:'Remove gloves & wash hands'};
  const newTrace=()=>({glove:true,residue:false,seen:[],trail:[]});
  function contact(s,object){
    if(!Object.hasOwn(objects,object))return s;
    if(object==='gloves'){
      if(!s.glove)return s;
      return {...s,glove:false,residue:false,trail:[...s.trail,{object,transfer:false,gloved:false}]};
    }
    if(object==='bench'&&!s.glove)return s;
    const residue=object==='bench'||s.residue||s.seen.includes(object);
    const transfer=object!=='bench'&&residue&&!s.seen.includes(object);
    const seen=transfer?[...s.seen,object]:s.seen;
    return {...s,residue,seen,trail:[...s.trail,{object,transfer,gloved:s.glove}]};
  }
  const cleanTouch=e=>e.object==='book'||e.object==='door';
  const ready=s=>s.trail.some((e,i)=>e.object==='bench'&&s.trail.slice(i+1).some(cleanTouch));
  const safeTrace=s=>ready(s)&&s.seen.length===0&&s.trail.some((e,i)=>e.object==='gloves'&&s.trail.slice(i+1).some(cleanTouch));
  function respond(id,state,action){
    if(state.finished)return state;
    const say=(message,updates={})=>({...state,message,...updates});
    if(id===202){
      if(action==='monitor')return say('The airflow monitor shows an alarm. Muting it would not restore airflow.',{inspected:true});
      if(action==='bench')return say('Pause here. An airflow alarm means you should not continue using the hood.');
      if(action==='stop')return say('Work is stopped. Tell the TA what you saw; do not silence the alarm or resume on your own.',{stopped:true});
      if(action==='ta')return state.stopped?say('The TA takes over. The hood stays out of use until it is cleared.',{finished:true}):say('Stop hood work first, then notify the TA.');
    }
    if(id===203){
      if(action==='vial')return say('The vial has no identifying label. Its color and location do not establish what it contains.',{inspected:true});
      if(action==='log')return say('The prep note lists several solutions. Nothing ties this particular vial to one of them.',{inspected:true});
      if(action==='use')return say('Leave the vial closed and unused. A guess is not verification, and neither is a generic SDS.');
      if(action==='ta')return state.inspected?say('You report an unlabeled vial and leave it untouched. The TA handles identification or disposal under local procedures.',{finished:true}):say('Inspect the vial or the prep note before telling the TA what is missing.');
    }
    return state;
  }
  return {objects,newTrace,contact,ready,safeTrace,respond};
})();
if(typeof module!=='undefined')module.exports=SafetyModel;
