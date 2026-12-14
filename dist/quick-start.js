'use strict';
const LabQuickStart=(()=>{
  const seenKey='after-hours/quick-start/v1';
  function bind({atCalendar,hasCompleted}){
    const guide=document.getElementById('lab-guide');
    const help=document.getElementById('quick-start');
    const invite=document.getElementById('guide-invite');
    let seen=false;
    try{seen=localStorage.getItem(seenKey)==='seen';}catch{}
    invite.hidden=seen||!atCalendar||hasCompleted;
    function dismissInvite(){
      if(seen)return;
      seen=true;
      invite.hidden=true;
      try{localStorage.setItem(seenKey,'seen');}catch{}
    }
    function open(){
      if(guide.open)return;
      guide.showModal();
      dismissInvite();
    }
    help.addEventListener('click',open);
    invite.addEventListener('click',open);
    guide.addEventListener('keydown',event=>{
      // Escape should close the tour, not also close the notebook underneath.
      if(event.key==='Escape')event.stopPropagation();
    });
    guide.addEventListener('close',()=>help.focus({preventScroll:true}));
    return {dismissInvite};
  }
  return {bind};
})();
