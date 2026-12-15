'use strict';
(()=>{
  const dialog=document.getElementById('lab-settings');
  const open=document.getElementById('open-settings');
  const tabs=[...dialog.querySelectorAll('[role=tab]')];
  function show(tab){
    for(const button of tabs){
      const selected=button===tab;
      button.setAttribute('aria-selected',String(selected));
      button.tabIndex=selected?0:-1;
      const page=document.getElementById(button.getAttribute('aria-controls'));
      page.hidden=!selected;
      if(selected)page.scrollTop=0;
    }
    tab.focus({preventScroll:true});
  }
  for(const tab of tabs){
    tab.onclick=()=>show(tab);
    tab.onkeydown=e=>{
      const i=tabs.indexOf(tab);
      const target={ArrowDown:(i+1)%tabs.length,ArrowUp:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
      if(target===undefined)return;
      e.preventDefault();
      show(tabs[target]);
    };
  }
  open.onclick=()=>{
    if(dialog.open)return;
    dialog.showModal();
    show(tabs[0]);
  };
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  document.getElementById('close-settings').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>open.focus({preventScroll:true}));
})();
