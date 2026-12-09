'use strict';
(() => {
  const key='job-hunt-theme';
  const preference=value=>value==='light'?'light':'dark';
  function install(doc,view){
    const read=()=>{try{return preference(view.localStorage.getItem(key));}catch{return 'dark';}};
    let chosen=read();
    const apply=()=>{
      doc.documentElement.dataset.theme=chosen;
      const control=doc.querySelector('#theme-mode');
      if(control){
        const label=chosen==='dark'?'Switch to light mode':'Switch to dark mode';
        control.setAttribute('aria-label',label);control.setAttribute('title',label);control.setAttribute('data-mode',chosen);
      }
    };
    apply();
    const bind=()=>{
      const control=doc.querySelector('#theme-mode');if(!control)return;
      apply();
      control.addEventListener('click',()=>{
        chosen=chosen==='dark'?'light':'dark';
        try{view.localStorage.setItem(key,chosen);}catch{}
        apply();
      });
    };
    if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
    view.addEventListener('storage',event=>{if(event.key===key){chosen=read();apply();}});
  }
  const api={preference,install};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof document!=='undefined'&&typeof window!=='undefined')install(document,window);
})();
