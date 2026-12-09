'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const css=fs.readFileSync(path.join(__dirname,'../../skills/job-hunt/assets/tracker/styles.css'),'utf8');
const luminance=hex=>{const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;};
const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
for(const [mode,pattern]of [['light',/:root\s*\{([^}]+)\}/],['dark',/:root\[data-theme="dark"\]\s*\{([^}]+)\}/]]){
  test(mode+' text, state labels and focus colors meet contrast targets',()=>{
    const match=css.match(pattern);assert(match,mode+' palette missing');const p=Object.fromEntries([...match[1].matchAll(/--([\w-]+):\s*(#[a-f\d]{6})/gi)].map(x=>[x[1],x[2]]));
    for(const bg of ['page','surface','raised','selected','hover'])for(const fg of ['text','muted','accent'])assert(ratio(p[fg],p[bg])>=4.5,`${mode} ${fg}/${bg}: ${ratio(p[fg],p[bg]).toFixed(2)}`);
    for(const [fg,bg]of [['tag-text','tag-bg'],['positive-text','positive-bg'],['info-text','info-bg'],['amber','warning-bg'],['negative-text','negative-bg'],['applied-text','applied-bg'],['button-text','accent']])assert(ratio(p[fg],p[bg])>=4.5,`${mode} ${fg}/${bg}: ${ratio(p[fg],p[bg]).toFixed(2)}`);
    for(const bg of ['page','surface','raised'])assert(ratio(p['control-line'],p[bg])>=3,`${mode} control boundary/${bg}: ${ratio(p['control-line'],p[bg]).toFixed(2)}`);
  });
}
