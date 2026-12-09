'use strict';
// One approved private folder; standard-library HTTP and atomic JSON writes.
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
globalThis.crypto ||= crypto.webcrypto;
const Files=require('../assets/tracker/storage.js');
const ASSETS=path.resolve(__dirname,'../assets/tracker');
const TYPES={'.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.html':'text/plain; charset=utf-8','.htm':'text/plain; charset=utf-8','.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.doc':'application/msword','.rtf':'application/rtf','.odt':'application/vnd.oasis.opendocument.text'};
const assets={'/styles.css':'text/css','/storage.js':'text/javascript','/host.js':'text/javascript','/app.js':'text/javascript','/theme.js':'text/javascript'};
const error=(status,message)=>Object.assign(new Error(message),{status});
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
const encode=value=>JSON.stringify(value).replace(/[<>&]/g,c=>({'<':'\\u003c','>':'\\u003e','&':'\\u0026'}[c]));
async function recoverLock(workspace){
  const root=await fs.realpath(workspace),file=path.join(root,'.tracker-write.lock'),guard=path.join(root,'.tracker-recovery.lock');
  try{await fs.mkdir(guard,{mode:0o700});}catch(e){if(e.code==='EEXIST')return{recovered:false,reason:'Recovery is already in progress; verify its owner before retrying.'};throw e;}
  try{
    let raw;try{raw=await fs.readFile(file,'utf8');}catch(e){if(e.code==='ENOENT')return{recovered:false,reason:'No lock.'};throw e;}
    let owner;try{owner=JSON.parse(raw);}catch{return{recovered:false,reason:'Unrecognized lock; preserve and inspect it.'};}
    if(!Number.isInteger(owner.pid)||owner.pid<=0)return{recovered:false,reason:'Unrecognized owner; preserve the lock.'};
    try{process.kill(owner.pid,0);return{recovered:false,reason:'The owner is still running.'};}catch(e){if(e.code!=='ESRCH')return{recovered:false,reason:'Owner status could not be established.'};}
    if(await fs.readFile(file,'utf8')!==raw)return{recovered:false,reason:'The lock owner changed.'};
    await fs.unlink(file);return{recovered:true};
  }finally{await fs.rmdir(guard).catch(()=>{});}
}
async function prepareHelper(workspace){
  const root=await fs.realpath(workspace),target=path.join(root,'tracker.json'),token=crypto.randomBytes(32).toString('hex');
  const inside=resolved=>resolved===root||resolved.startsWith(root+path.sep);
  async function read(){if((await fs.lstat(target)).isSymbolicLink())throw error(400,'The tracker file must be inside the approved folder.');const raw=await fs.readFile(target,'utf8');return{raw,state:Files.validate(JSON.parse(raw))};}
  await read();let expectedOrigin=null;
  async function change(body){
    let lock,temporary;
    const lockPath=path.join(root,'.tracker-write.lock');
    try{
      try{lock=await fs.open(lockPath,'wx',0o600);}catch(e){if(e.code==='EEXIST')throw error(409,'The tracker write lock is occupied. Ask your agent to verify the owner and recover an orphan before retrying.');throw e;}
      await lock.writeFile(JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));
      const {raw,state}=await read();
      if(body.revision!==state.revision || body.baselineHash!==digest(raw))throw error(409,'The tracker changed. Refresh and review your draft before saving.');
      let next;
      if(body.action==='patch')next=Files.patch(state,body.id,{revision:body.revision,...body.changes});
      else if(body.action==='reorder')next=Files.reorder(state,body.id,body.beforeId,body.revision);
      else throw error(400,'Unknown edit action.');
      const backupDir=path.join(root,'backups');await fs.mkdir(backupDir,{recursive:true,mode:0o700});
      if(!inside(await fs.realpath(backupDir)))throw error(400,'Backups must stay inside the approved folder.');
      await fs.writeFile(path.join(backupDir,`tracker-r${state.revision}-${crypto.randomUUID()}.json`),raw,{flag:'wx',mode:0o600});
      if((await read()).raw!==raw)throw error(409,'The tracker changed. Refresh and review your draft before saving.');
      const text=JSON.stringify(next,null,2)+'\n';temporary=path.join(root,'.tracker-'+crypto.randomUUID()+'.tmp');
      const file=await fs.open(temporary,'wx',0o600);try{await file.writeFile(text);await file.sync();}finally{await file.close();}
      if((await read()).raw!==raw)throw error(409,'The tracker changed. Refresh and review your draft before saving.');
      await fs.rename(temporary,target);temporary=null;return text;
    }finally{if(temporary)await fs.unlink(temporary).catch(()=>{});if(lock){await lock.close();await fs.unlink(lockPath).catch(()=>{});}}
  }
  async function document(relative){
    if(!Files.safePath(relative))throw error(404,'File not found.');
    const {state}=await read();const allowed=new Set(['candidate/profile.json']);
    for(const role of state.roles)for(const item of [...(role.materials||[]),...(role.resumeVersions||[]),...(role.documentVersions||[])])if(item.path)allowed.add(item.path);
    for(const family of state.resumeFamilies)for(const item of family.examples||[])if(item.path)allowed.add(item.path);
    if(!allowed.has(relative))throw error(404,'File not found.');
    const resolved=await fs.realpath(path.join(root,relative)).catch(()=>null);
    if(!resolved||!inside(resolved))throw error(404,'File not found.');
    const type=relative==='candidate/profile.json'?'application/json':TYPES[path.extname(relative).toLowerCase()];
    if(!type)throw error(404,'File not found.');
    return{bytes:await fs.readFile(resolved),type};
  }
  const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src blob:; base-uri 'none'; frame-ancestors 'self'; form-action 'none'"};
  async function handle(request){
    try{
      const url=new URL(request.url),host=request.headers.get('host')||url.host;
      if(!expectedOrigin || url.origin!==expectedOrigin || !/^127\.0\.0\.1:\d+$/.test(host) || host!==url.host)throw error(403,'Unrecognized local host.');
      const origin=request.headers.get('origin');
      if(origin && origin!==url.origin)throw error(403,'This request is from another origin.');
      if(url.pathname.startsWith('/api/')){
        if(request.headers.get('x-job-hunt-token')!==token)throw error(403,'Open the tracker from its current local link.');
        if(request.method==='POST' && !origin)throw error(403,'A same-origin edit is required.');
      }
      if(request.method==='GET' && ['/','/index.html'].includes(url.pathname)){
        const {state}=await read();let html=await fs.readFile(path.join(ASSETS,'index.html'),'utf8');
        html=html.replace(/(<script id="job-hunt-host" type="application\/json">)[\s\S]*?(<\/script>)/,(_,a,b)=>a+encode({token,workspaceId:state.workspaceId,workspaceName:state.workspaceName||'Job Hunt'})+b);
        return new Response(html,{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
      }
      if(request.method==='GET' && assets[url.pathname])return new Response(await fs.readFile(path.join(ASSETS,url.pathname.slice(1))),{headers:{...headers,'content-type':assets[url.pathname]+'; charset=utf-8'}});
      if(request.method==='GET' && url.pathname==='/api/tracker')return new Response((await read()).raw,{headers:{...headers,'content-type':'application/json'}});
      if(request.method==='GET' && url.pathname==='/api/file'){const file=await document(url.searchParams.get('path'));return new Response(file.bytes,{headers:{...headers,'content-type':file.type}});}
      if(request.method==='POST' && url.pathname==='/api/change'){
        const text=await request.text();if(Buffer.byteLength(text)>1048576)throw error(413,'This edit is too large.');
        const body=JSON.parse(text);
        if(!body||typeof body!=='object'||Object.keys(body).some(k=>!['action','id','beforeId','changes','revision','baselineHash'].includes(k)))throw error(400,'Invalid edit request.');
        return new Response(await change(body),{headers:{...headers,'content-type':'application/json'}});
      }
      throw error(404,'Page not found.');
    }catch(e){const status=e.status||(e.code==='ENOENT'?404:400);return new Response(JSON.stringify({error:e.status||e.code==='ENOENT'?e.message:'The workspace edit could not be completed: '+e.message}),{status,headers:{...headers,'content-type':'application/json'}});}
  }
  return{root,token,handle,setOrigin(origin){if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))throw error(400,'Use the bound local origin.');expectedOrigin=origin;}};
}
async function start(workspace,port=0){
  await recoverLock(workspace);
  const helper=await prepareHelper(workspace);
  const server=http.createServer(async(req,res)=>{
    try{
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>1048576){res.writeHead(413,{'content-type':'application/json'});res.end('{"error":"This edit is too large."}');return;}chunks.push(chunk);}
      const body=Buffer.concat(chunks);const request=new Request(new URL(req.url,'http://127.0.0.1:'+req.socket.localPort),{method:req.method,headers:req.headers,...(body.length?{body}: {})});
      const result=await helper.handle(request);res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
    }catch{res.writeHead(400,{'content-type':'application/json'});res.end('{"error":"Request could not be completed."}');}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  helper.setOrigin('http://127.0.0.1:'+server.address().port);
  return{server,url:'http://127.0.0.1:'+server.address().port,workspace:helper.root};
}
module.exports={prepareHelper,start,recoverLock};
if(require.main===module){
  const args=process.argv.slice(2),index=args.indexOf('--workspace'),p=args.indexOf('--port');
  if(index<0||!args[index+1]){process.stderr.write('Choose the approved private workspace with --workspace.\n');process.exitCode=2;}
  else start(path.resolve(args[index+1]),p<0?0:Number(args[p+1])).then(({url})=>process.stdout.write(url+'\n')).catch(e=>{process.stderr.write(e.message+'\n');process.exitCode=2;});
}
