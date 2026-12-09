const test=require('node:test'),assert=require('node:assert/strict');
const Files=require('../../skills/job-hunt/assets/tracker/storage.js');
globalThis.crypto ||=require('node:crypto').webcrypto;
const fixture=()=>({schemaVersion:1,workspaceId:'synthetic-document-review',revision:0,resumeFamilies:[],roles:[{id:'job-a',rank:1,title:'Synthetic role',company:'Example',url:'https://example.org/job-a'}]});
function readableDirectory(files){
  const folder=prefix=>({getDirectoryHandle:async name=>folder(prefix+name+'/'),getFileHandle:async name=>({getFile:async()=>{const relative=prefix+name;if(!files.has(relative))throw Error('Missing synthetic file');return new File([files.get(relative)],name);}})});
  return folder('');
}
async function reviewedODT(){
  const state=fixture(),role=state.roles[0],profile='{"confirmed":true,"name":"Synthetic Candidate"}',resume='Synthetic ODT bytes';
  const version={id:'resume-v1',kind:'resume',path:'jobs/job-a/Resume.odt',hash:await Files.hash(resume),status:'approved',label:'Approved synthetic resume'};
  role.documentVersions=[version];role.currentDocuments={resume:version.id};
  role.review={confirmed:true,checks:{claims:true,education:true,rendered:true,extractedText:true},profileHash:await Files.hash(profile),postingFingerprint:await Files.postingHash(role),documents:{resume:{id:version.id,path:version.path,hash:version.hash}}};
  const directory=readableDirectory(new Map([['candidate/profile.json',profile],[version.path,resume]]));
  return{state,role,directory};
}
test('ODT exports require both rendering and extracted-text review before approval',async()=>{
  const {state,role,directory}=await reviewedODT();
  assert.equal(await Files.reviewCurrent(role,directory),true,'fully inspected exact bytes should be approved');
  for(const missing of ['rendered','extractedText']){
    role.review.checks[missing]=false;
    const view=await Files.project(state,directory);
    assert.equal(view.roles[0].reviewCurrent,false,missing+' review is required for ODT exports');
    assert.match(view.roles[0].quickLinks[0].label,/needs review/);
    role.review.checks[missing]=true;
  }
});
test('document versions and current links remain identifiable after safe status projection',async()=>{
  const state=fixture(),role=state.roles[0];
  role.documentVersions=[{id:'resume-v1',kind:'resume',path:'jobs/job-a/Resume-first.pdf',status:'working',label:'Original first draft label'},{id:'resume-v2',kind:'resume',path:'jobs/job-a/Resume-second.pdf',status:'working',label:'Original second draft label'}];
  role.resumeVersions=structuredClone(role.documentVersions);role.currentDocuments={resume:'resume-v2'};
  const before=structuredClone(state),view=await Files.project(state,null),projected=view.roles[0];
  for(const key of ['documentVersions','resumeVersions']){
    assert.notEqual(projected[key][0].label,projected[key][1].label,'same-status versions must be distinguishable');
    for(const doc of projected[key]){assert.match(doc.label,/Resume \(working\)/);assert.ok(doc.label.includes(doc.id));assert.ok(doc.label.includes(doc.path.split('/').at(-1)));}
  }
  const current=projected.quickLinks[0];assert.ok(current.label.includes('resume-v2'));assert.ok(current.label.includes('Resume-second.pdf'));
  assert.deepEqual(state,before,'projection must preserve original persisted labels and records');
});
test('version identity does not restore stale custom approval wording',async()=>{
  const {state,role,directory}=await reviewedODT();role.review.checks.rendered=false;
  const before=structuredClone(state),view=await Files.project(state,directory),doc=view.roles[0].documentVersions[0];
  assert.match(doc.label,/needs review/);assert.ok(doc.label.includes('resume-v1'));assert.ok(!/approved/i.test(doc.label));
  assert.ok(!/approved/i.test(view.roles[0].quickLinks[0].label));assert.deepEqual(state,before);
});
test('concurrent folder fallback sessions hand off edits without replacing the shared original',async()=>{
  const initial=JSON.stringify(fixture());let original=initial,writes=0;
  const handle={getFile:async()=>new File([original],'tracker.json'),createWritable:async()=>{writes++;return{write:async text=>{original=text;},close:async()=>{},abort:async()=>{}};}};
  const directory={getFileHandle:async name=>{if(name!=='tracker.json')throw Error('Unexpected file access');return handle;},getDirectoryHandle:async()=>{throw Error('Fallback must not create backup folders');}};
  const a=new Files.Session(),b=new Files.Session();await a.openDirectory(directory);await b.openDirectory(directory);
  const results=await Promise.all([a.save(Files.patch(a.state,'job-a',{revision:0,notes:'First candidate note'})),b.save(Files.patch(b.state,'job-a',{revision:0,notes:'Second candidate note'}))]);
  assert.deepEqual(results.map(result=>result.status),['copy_required','copy_required']);assert.equal(writes,0);assert.equal(original,initial);
  assert.equal(a.pendingCopy.handoff.baseRevision,0);assert.equal(b.pendingCopy.handoff.baseRevision,0);
  assert.equal(a.pendingCopy.state.roles[0].notes,'First candidate note');assert.equal(b.pendingCopy.state.roles[0].notes,'Second candidate note');
  assert.equal(a.state.revision,0);assert.equal(b.state.revision,0);
});
test('approval of a reviewed document never transfers to a mirror at a different path',async()=>{
  const {state,role,directory}=await reviewedODT();
  role.resumeVersions=[{...role.documentVersions[0],path:'jobs/job-a/unreviewed/Resume.odt',label:'Unreviewed source label'}];
  const before=structuredClone(state),view=await Files.project(state,directory);
  assert.equal(view.roles[0].documentVersions[0].status,'approved');
  assert.equal(view.roles[0].resumeVersions[0].status,'needs review');
  assert.deepEqual(state,before);
  role.resumeVersions=[{...role.documentVersions[0]}];delete role.resumeVersions[0].kind;
  assert.equal((await Files.project(state,directory)).roles[0].resumeVersions[0].status,'needs review','missing kind cannot inherit reviewed provenance');
});
test('every submitted document kind needs exact evidence and an immutable submitted path',async()=>{
  for(const kind of ['resume','cover_letter','attachment']){
    const state=fixture(),role=state.roles[0],version={id:kind+'-v1',kind,status:'submitted',path:'jobs/job-a/submitted/report-1/'+kind+'/Export.pdf',hash:'a'.repeat(64),label:'Original source label'};
    role.documentVersions=[version];
    let projected=(await Files.project(state,null)).roles[0].documentVersions[0];
    assert.equal(projected.status,'unconfirmed copy',kind+' requires a submission record');
    role.submissions=[{id:'report-1',evidence:{kind:'candidate_report',reviewedVersionsConfirmed:true},documents:{[kind]:{id:version.id,path:version.path,hash:version.hash}}}];
    projected=(await Files.project(state,null)).roles[0].documentVersions[0];assert.equal(projected.status,'submitted',kind+' exact submitted record should remain valid');
    const before=structuredClone(state);
    for(const [field,value] of [['id','different-version'],['hash','b'.repeat(64)],['path','jobs/job-a/submitted/report-2/'+kind+'/Export.pdf']]){
      role.submissions[0].documents[kind][field]=value;
      assert.equal((await Files.project(state,null)).roles[0].documentVersions[0].status,'unconfirmed copy',kind+' must match '+field);
      role.submissions=structuredClone(before.roles[0].submissions);
    }
    version.path='jobs/job-a/working/Export.pdf';role.submissions[0].documents[kind].path=version.path;
    assert.equal((await Files.project(state,null)).roles[0].documentVersions[0].status,'unconfirmed copy',kind+' working path cannot claim submitted');
    assert.equal(version.label,'Original source label');
  }
});
test('the submitted resume API requires an explicit matching document kind',()=>{
  const role=fixture().roles[0],version={id:'letter-v1',kind:'cover_letter',status:'submitted',path:'jobs/job-a/submitted/report-1/resume/Export.pdf',hash:'a'.repeat(64)};
  role.submissions=[{id:'report-1',evidence:{kind:'candidate_report',reviewedVersionsConfirmed:true},documents:{resume:{id:version.id,path:version.path,hash:version.hash}}}];
  assert.equal(Files.submittedVersion(role,version),false);
  delete version.kind;assert.equal(Files.submittedVersion(role,version),false);
});
test('opening the exact reconciled handoff as a plain file clears the pending lock',async()=>{
  const state=fixture(),session=new Files.Session();await session.openFile(new File([JSON.stringify(state)],'tracker.json'));
  await session.save(Files.patch(session.state,'job-a',{revision:0,notes:'Candidate correction'}));
  const pending=session.pendingCopy;
  const newer=structuredClone(pending.state);newer.revision++;
  for(const unresolved of [state,newer]){
    await assert.rejects(session.openFile(new File([JSON.stringify(unresolved)],'tracker.json')),/pending copy has not been reconciled/);
    assert.equal(session.pendingCopy,pending);assert.equal(session.state.revision,0);
  }
  await session.openFile(new File([JSON.stringify(pending.state)],'tracker.json'));
  assert.equal(session.pendingCopy,null);assert.equal(session.state.revision,1);
  const next=await session.save(Files.patch(session.state,'job-a',{revision:1,notes:'Next correction'}));assert.equal(next.status,'copy_required');
});
