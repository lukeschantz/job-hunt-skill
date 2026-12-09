'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Theme=require('../../skills/job-hunt/assets/tracker/theme.js');
function fixture(value=null,blocked=false){
 const events={},controlEvents={},saved=new Map(value==null?[]:[['job-hunt-theme',value]]),attributes={};
 const control={setAttribute:(k,v)=>attributes[k]=v,addEventListener:(n,f)=>controlEvents[n]=f};
 const doc={readyState:'complete',documentElement:{dataset:{}},querySelector:()=>control};
 const view={addEventListener:(n,f)=>events[n]=f,get localStorage(){if(blocked)throw Error('Storage unavailable');return{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};}};
 return{doc,view,control,attributes,saved,events,controlEvents};
}
test('appearance defaults to dark, including old system and invalid preferences',()=>{for(const value of [null,'system','pink','dark'])assert.equal(Theme.preference(value),'dark');assert.equal(Theme.preference('light'),'light');});
test('new users start in dark without querying system appearance',()=>{const f=fixture();Theme.install(f.doc,f.view);assert.equal(f.doc.documentElement.dataset.theme,'dark');assert.equal(f.attributes['aria-label'],'Switch to light mode');});
test('icon button toggles light and dark with an accessible action label',()=>{const f=fixture();Theme.install(f.doc,f.view);f.controlEvents.click();assert.equal(f.doc.documentElement.dataset.theme,'light');assert.equal(f.attributes['aria-label'],'Switch to dark mode');f.controlEvents.click();assert.equal(f.doc.documentElement.dataset.theme,'dark');assert.equal(f.attributes['aria-label'],'Switch to light mode');});
test('appearance choice is saved and restored',()=>{const f=fixture();Theme.install(f.doc,f.view);f.controlEvents.click();assert.equal(f.saved.get('job-hunt-theme'),'light');const fresh=fixture(f.saved.get('job-hunt-theme'));Theme.install(fresh.doc,fresh.view);assert.equal(fresh.doc.documentElement.dataset.theme,'light');});
test('blocked storage does not prevent toggling appearance',()=>{const f=fixture(null,true);Theme.install(f.doc,f.view);f.controlEvents.click();assert.equal(f.doc.documentElement.dataset.theme,'light');});
test('appearance changes synchronize across tabs',()=>{const f=fixture();Theme.install(f.doc,f.view);f.saved.set('job-hunt-theme','light');f.events.storage({key:'job-hunt-theme'});assert.equal(f.doc.documentElement.dataset.theme,'light');});
