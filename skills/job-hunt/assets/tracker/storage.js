"use strict";
// Shared file protocol used by the tracker. All IO stays in the selected folder.
(() => {
  const clone = value => JSON.parse(JSON.stringify(value));
  const fail = message => { throw new Error(message); };
  const interests = new Set(["unmarked", "maybe", "interested", "high", "pass"]);
  const stages = new Set(["unconfirmed", "not_applied", "preparing", "applied", "interview", "offer", "rejected", "withdrawn"]);
  const outcomes = new Set(["unknown", "reached", "not_reached"]);
  const terms = ["company","title","url","availability","snapshotHash","workType","postedPay","payMin","payMax","payCurrency","payPeriod","payBasis","location","officeDays","postedDate","deadline","deadlineText"];
  function safePath(path) {
    if (typeof path !== "string" || !path || /[\\:\x00-\x1f\x7f]/.test(path) || path.startsWith("/")) return false;
    try { return !decodeURIComponent(path).split("/").some(part => !part || part === "." || part === ".."); }
    catch { return false; }
  }
  function validate(state) {
    if (!state || state.schemaVersion !== 1 || typeof state.workspaceId !== "string" || !state.workspaceId || !Number.isSafeInteger(state.revision) || state.revision < 0 || !Array.isArray(state.roles) || !Array.isArray(state.resumeFamilies)) fail("Choose a valid Job Hunt tracker.json file. Its existing contents have been preserved.");
    const ids = new Set(), ranks = new Set();
    for (const role of state.roles) {
      if (!role || typeof role.id !== "string" || !/^[\w-]{1,80}$/.test(role.id) || ids.has(role.id) || !Number.isSafeInteger(role.rank) || role.rank < 1 || ranks.has(role.rank) || typeof role.company !== "string" || typeof role.title !== "string") fail("Each role needs a unique ID, unique positive rank, company and title.");
      ids.add(role.id); ranks.add(role.rank);
      try { const u = new URL(role.url); if (!["https:","http:"].includes(u.protocol) || u.username || u.password) throw new Error(); }
      catch { fail("Each posting needs a public HTTP(S) URL."); }
      if (role.notes != null && typeof role.notes !== "string") fail("Role notes must be text.");
    }
    const object=value=>value && typeof value==="object" && !Array.isArray(value);
    for(const key of ["workspaceName","workspacePath"])if(state[key]!=null && typeof state[key]!=="string")fail("Workspace names and paths must be text.");
    for(const key of ["sourceHealth","capabilities"])if(state[key]!=null && !object(state[key]))fail("Invalid workspace "+key+" record.");
    if(state.runs!=null && !Array.isArray(state.runs))fail("Run history must be a list.");
    for(const family of state.resumeFamilies)if(!object(family)||typeof family.id!=="string"||typeof family.label!=="string")fail("Invalid resume family.");
    for(const role of state.roles){
      for(const key of ["lane","roleType","niche","priority","workType","location","postedPay","payCurrency","payPeriod","payBasis","postedDate","foundDate","deadline","deadlineText","fit","nextAction","chatUrl"])if(role[key]!=null && typeof role[key]!=="string")fail("Role "+key+" must be text.");
      for(const key of ["materials","documentVersions","resumeVersions","researchHistory","discoveryUrls","applicationHistory","submissions","events"])if(role[key]!=null && !Array.isArray(role[key]))fail("Role "+key+" must be a list.");
      for(const key of ["application","answers","currentDocuments","review","hostLinks","evidence"])if(role[key]!=null && !object(role[key]))fail("Role "+key+" must be an object.");
      for(const item of [...(role.materials||[]),...(role.documentVersions||[]),...(role.resumeVersions||[])])if(!object(item)||!safePath(item.path)||(item.label!=null && typeof item.label!=="string"))fail("Invalid document reference.");
      if(role.review){
        for(const key of ["documents","answers","checks"])if(role.review[key]!=null && !object(role.review[key]))fail("Invalid review "+key+" record.");
        if(role.review.unanswered!=null && !Array.isArray(role.review.unanswered))fail("Review questions must be a list.");
        for(const entry of Object.values(role.review.documents||{}))if(!object(entry)||typeof entry.id!=="string"||typeof entry.hash!=="string"||!safePath(entry.path))fail("Invalid reviewed document reference.");
      }
      for(const entry of role.submissions||[])if(!object(entry)||!object(entry.documents)||!object(entry.evidence))fail("Invalid submission record.");
    }
    return state;
  }
  function current(state, revision) {
    validate(state);
    if (revision !== state.revision) fail("The tracker changed. Refresh and review your draft before saving.");
    if (state.activeResearchRun && Date.parse(state.activeResearchRun.expiresAt) > Date.now()) fail("Your agent is updating this search. Keep your draft and refresh when it finishes.");
  }
  function isoDate(value) {
    if (value === null || value === "") return null;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(value+"T00:00:00Z").toISOString().slice(0,10) !== value) fail("Use a valid calendar date.");
    return value;
  }
  function submittedDocument(role,version,kind) {
    if(!version || !["resume","cover_letter","attachment"].includes(kind) || version.kind!==kind || typeof version.id!=="string" || !version.id || version.status!=="submitted" || !/^[a-f0-9]{64}$/.test(version.hash || "") || !safePath(version.path))return false;
    return (role.submissions||[]).some(record=>{
      const doc=record.documents?.[kind],evidence=record.evidence;
      return /^[\w-]+$/.test(record.id || "") && evidence?.reviewedVersionsConfirmed===true && ["candidate_report","observed_confirmation"].includes(evidence.kind) && (!doc?.kind || doc.kind===kind) && doc?.id===version.id && doc.hash===version.hash && doc.path===version.path && version.path.startsWith(`jobs/${role.id}/submitted/${record.id}/${kind}/`);
    });
  }
  function submittedVersion(role,version) { return submittedDocument(role,version,"resume"); }
  function patch(state, id, payload) {
    current(state, payload.revision);
    if (Object.keys(payload).some(k => !["revision","interest","notes","application"].includes(k))) fail("Unsupported personal tracking field.");
    const next = clone(state), role = next.roles.find(r => r.id === id);
    if (!role) fail("Role not found.");
    if ("interest" in payload) { if (!interests.has(payload.interest)) fail("Choose an interest level."); role.interest = payload.interest; }
    if ("notes" in payload) { if (typeof payload.notes !== "string") fail("Notes must be text."); role.notes = payload.notes; }
    if (payload.application) {
      const input = payload.application;
      if (typeof input !== "object" || Array.isArray(input) || Object.keys(input).some(k => !["status","submittedAt","firstInterviewAt","responseAt","source","resumeVersionId","interviewOutcome"].includes(k))) fail("Unsupported application field.");
      if ("status" in input && !stages.has(input.status)) fail("Choose an application stage.");
      if ("interviewOutcome" in input && !outcomes.has(input.interviewOutcome)) fail("Choose an interview outcome.");
      if ("source" in input && typeof input.source !== "string") fail("Application source must be text.");
      const before = clone(role.application || {}), app = {...before,...input};
      for (const key of ["submittedAt","firstInterviewAt","responseAt"]) if (key in input) app[key] = isoDate(input[key]);
      if (app.resumeVersionId && (Object.hasOwn(input,"resumeVersionId") || app.resumeVersionId!==before.resumeVersionId)) {
        const version = (role.resumeVersions || []).find(v => v.id === app.resumeVersionId);
        if (!submittedVersion(role,version)) fail("Choose a recorded submitted copy. Ask your agent to reconcile unknown submitted versions.");
      }
      if (app.status === "interview" || app.firstInterviewAt) {
        if (input.interviewOutcome === "not_reached") fail("An interview stage/date already records an interview.");
        app.interviewOutcome = "reached";
      }
      if (app.status === "applied" && before.status !== "applied") {
        app.submittedAt ??= null;
        app.source ||= "candidate_report"; app.resumeVersionId = null;
        (role.submissions ||= []).push({id:crypto.randomUUID(),recordedAt:new Date().toISOString(),evidence:{kind:"candidate_report",note:"Marked Applied by the candidate in the tracker; exact submitted versions pending reconciliation.",submittedAt:app.submittedAt,reviewedVersionsConfirmed:false},documents:{},answers:null});
      }
      if (JSON.stringify(before) !== JSON.stringify(app)) {
        (role.applicationHistory ||= []).push({application:before,changedAt:new Date().toISOString(),source:"candidate_report"});
      }
      role.application = app;
    }
    next.revision++; return validate(next);
  }
  function reorder(state, id, beforeId, revision) {
    current(state, revision);
    if (id === beforeId) fail("Choose a different destination.");
    const next = clone(state), ordered = [...next.roles].sort((a,b) => a.rank-b.rank), index = ordered.findIndex(r => r.id === id);
    if (index < 0 || (beforeId !== null && !ordered.some(r => r.id === beforeId))) fail("Role not found.");
    const [role] = ordered.splice(index,1); ordered.splice(beforeId === null ? ordered.length : ordered.findIndex(r => r.id === beforeId),0,role);
    ordered.forEach((r,i) => r.rank=i+1); next.revision++; return validate(next);
  }
  function stable(value) {
    if (Array.isArray(value)) return "["+value.map(stable).join(",")+"]";
    if (value && typeof value === "object") return "{"+Object.keys(value).sort().map(k => JSON.stringify(k)+":"+stable(value[k])).join(",")+"}";
    return JSON.stringify(value);
  }
  async function hash(value) {
    const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))).map(b=>b.toString(16).padStart(2,"0")).join("");
  }
  const postingHash = role => hash(stable(Object.fromEntries(terms.map(k=>[k,role[k] ?? null]))));
  function snapshotHTML(html,state){
    const data=JSON.stringify(validate(state)).replace(/[<>&]/g,c=>({"<":"\\u003c",">":"\\u003e","&":"\\u0026"}[c]));
    const marker=/(<script\b[^>]*\bid=["']job-hunt-data["'][^>]*>)[\s\S]*?(<\/script\s*>)/i;
    if(!marker.test(html))fail("The tracker HTML has no saved-data marker.");
    return html.replace(marker,(_,opening,closing)=>opening+data+closing);
  }
  async function fileAt(directory,path) {
    if (!directory || !safePath(path)) fail("Reconnect the Job Hunt folder to inspect its documents.");
    const parts=path.split("/"); let folder=directory;
    for (const part of parts.slice(0,-1)) folder=await folder.getDirectoryHandle(part);
    return (await folder.getFileHandle(parts.at(-1))).getFile();
  }
  async function reviewCurrent(role,directory) {
    const review=role.review;
    if (!directory || role.reviewNeeded===true || review?.confirmed!==true || !review.documents?.resume || review.unanswered?.length || review.checks?.claims!==true || review.checks?.education!==true) return false;
    try {
      if (review.postingFingerprint !== await postingHash(role) || stable(role.answers || {}) !== stable(review.answers || {})) return false;
      const profileFile=await fileAt(directory,"candidate/profile.json"), bytes=await profileFile.arrayBuffer(), text=new TextDecoder().decode(bytes);
      if (JSON.parse(text).confirmed!==true || review.profileHash !== await hash(bytes)) return false;
      for (const [kind,entry] of Object.entries(review.documents)) {
        const version=(role.documentVersions || []).find(v=>v.id===entry.id);
        if (!version || version.kind!==kind || role.currentDocuments?.[kind]!==entry.id || version.path!==entry.path || version.hash!==entry.hash || await hash(await (await fileAt(directory,entry.path)).arrayBuffer())!==entry.hash) return false;
        if (/\.(pdf|docx|doc|rtf|odt|txt)$/i.test(entry.path) && (review.checks.rendered!==true || review.checks.extractedText!==true)) return false;
      }
      return true;
    } catch { return false; }
  }
  async function project(state,directory) {
    const view=clone(validate(state));
    for (const role of view.roles) {
      role.reviewCurrent=await reviewCurrent(role,directory);
      role.reviewNeeded=role.reviewNeeded===true || (!!role.review && !role.reviewCurrent);
      for (const doc of [...(role.documentVersions || []),...(role.resumeVersions || [])]) {
        const kind=doc.kind || ((role.resumeVersions||[]).some(v=>v.id===doc.id)?"resume":"attachment");
        const reviewed=role.review?.documents?.[kind];
        const approved=role.reviewCurrent && doc.kind===kind && reviewed?.id===doc.id && reviewed.path===doc.path && reviewed.hash===doc.hash;
        if(doc.status==="approved" && !approved)doc.status="needs review";
        if(doc.status==="submitted" && !submittedDocument(role,doc,kind))doc.status="unconfirmed copy";
        const title=kind==="resume"?"Resume":kind==="cover_letter"?"Cover letter":"Attachment";
        const identity=[doc.path.split("/").at(-1),doc.id].filter(Boolean).join(" · ");
        doc.label=title+" ("+(doc.status || "working")+") · "+identity;
      }
      for(const material of role.materials||[]){
        material.linkKind=/brief/i.test(material.label || "")?"posting_brief":/original posting/i.test(material.label || "")||material.path.includes("/postings/")?"posting_snapshot":"file";
        material.label=material.linkKind==="posting_brief"?"Posting brief":material.linkKind==="posting_snapshot"?"Saved posting":"Saved file";
      }
      role.quickLinks=[];
      for (const kind of ["resume","cover_letter"]) {
        const versions=(role.documentVersions || []).filter(v=>v.kind===kind && v.status!=="submitted");
        const doc=versions.find(v=>v.id===role.currentDocuments?.[kind]) || versions.at(-1);
        if (doc && safePath(doc.path)) role.quickLinks.push({label:doc.label,path:doc.path});
      }
      if (!(role.payPeriod==="annual" && ["base","base salary"].includes(role.payBasis) && /^[A-Z]{3}$/.test(role.payCurrency || "") && Number.isFinite(role.payMin) && Number.isFinite(role.payMax) && role.payMin>=0 && role.payMax>=role.payMin)) {role.payMin=null;role.payMax=null;}
    }
    view.viewFingerprint=await hash(stable(view)); return view;
  }
  class Session {
    constructor(){this.state=null;this.baseline=null;this.handle=null;this.directory=null;this.view=null;this.pendingCopy=null;this.sourceMode="empty";}
    async openFile(fileOrHandle,directory=null,expectedWorkspaceId=null){
      const handle=typeof fileOrHandle.getFile === "function" ? fileOrHandle : null;
      const file=handle ? await handle.getFile() : fileOrHandle, text=await file.text(), parsed=validate(JSON.parse(text));
      if(expectedWorkspaceId && parsed.workspaceId!==expectedWorkspaceId)fail("The saved file belongs to another workspace. Reconnect intentionally to switch.");
      if(this.pendingCopy && stable(parsed)!==stable(this.pendingCopy.state))fail("Your pending copy has not been reconciled. Keep it for your agent, or explicitly discard it first.");
      const view=await project(parsed,directory);
      this.state=parsed;this.baseline=text;this.handle=directory?handle:null;this.directory=directory;this.view=view;this.sourceMode=directory?"folder":"file";
      this.pendingCopy=null;
      return parsed;
    }
    async openSnapshot(text){await this.openFile(new File([text],"tracker.json"));this.sourceMode="snapshot";return this.view;}
    async connectDirectory(directory){
      const before=this.state;
      await this.openFile(await directory.getFileHandle("tracker.json"),directory,before?.workspaceId);
      return {changed:!!before && stable(before)!==stable(this.state)};
    }
    async openDirectory(directory){return this.openFile(await directory.getFileHandle("tracker.json"),directory);}
    async refresh(){
      if(!this.handle)fail("Reopen tracker.json to read the latest saved copy.");
      return this.openFile(this.handle,this.directory,this.state.workspaceId);
    }
    async save(next){
      validate(next);
      if(!this.state || next.workspaceId!==this.state.workspaceId || next.revision!==this.state.revision+1)fail("The tracker changed. Refresh and review your draft before saving.");
      if(this.pendingCopy)fail("Reconcile the pending copy with your agent before another save.");
      // Standalone/folder views hand changes to the agent. Only the local helper
      // writes tracker.json, using its shared exclusive lock and atomic replace.
      const changes=[];
      for(const role of next.roles){const before=this.state.roles.find(r=>r.id===role.id);for(const field of ["rank","interest","notes","application","applicationHistory","submissions"]){if(stable(before?.[field]??null)!==stable(role[field]??null))changes.push({roleId:role.id,field,before:before?.[field]??null,after:role[field]??null});}}
      const handoff={schemaVersion:1,type:"job-hunt-tracker-handoff",workspaceId:next.workspaceId,baseRevision:this.state.revision,baselineHash:await hash(this.baseline),changes,recordedAt:new Date().toISOString()};
      const copy=JSON.stringify(handoff,null,2)+"\n";
      this.pendingCopy={text:copy,state:clone(next),baseline:this.baseline,handoff};return {status:"copy_required",text:copy,state:clone(next)};
    }
  }
  // A CSV is a read-only snapshot of raw saved records, not the projected UI.
  async function exportCSV(roles,directory){
    const headers=['Role ID','Company','Role','Job group','Role type','Location','Work type','Office days per week','Posted pay','Pay minimum','Pay maximum','Pay currency','Pay period','Pay basis','Deadline','Deadline wording','Posted date','Found date','Checked at','Posting check','Availability','Interest','Application stage','Submitted at','Application source','Fit','Next action','Notes','Original posting URL','Verified employer URL','Discovery URLs','Evidence source URLs','Historical source URLs','Snapshot source URLs','All posting and source URLs','Local posting snapshot paths','Source read errors'];
    const cell=value=>{let text=value==null?'':String(value);if(typeof value!=='number'&&(/^[\t\r\n]/.test(text)||/^\s*[=+@-]/.test(text)))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
    const urls=value=>{const found=[];const walk=v=>{if(typeof v==='string'){if(/^https?:\/\//i.test(v))found.push(v);}else if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')for(const [key,item]of Object.entries(v)){if(/urls?$|^href$/i.test(key)||typeof item==='object')walk(item);}};walk(value);return [...new Set(found)];};
    const textURLs=text=>[...new Set((text.match(/https?:\/\/[^\s<>"'\]`]+/gi)||[]).map(url=>{url=url.replace(/[.,;:]+$/,'');while(url.endsWith(')')&&(url.match(/\)/g)||[]).length>(url.match(/\(/g)||[]).length)url=url.slice(0,-1);return url;}))];
    const lines=[headers.map(cell).join(',')];let unread=0;
    for(const role of roles){
      const discovery=urls(role.discoveryUrls),evidence=urls(role.evidence),history=urls(role.researchHistory);
      const postingMaterials=(role.materials||[]).filter(m=>/posting/i.test([m.kind,m.label,m.path].filter(Boolean).join(' ')));
      const paths=[...new Set(postingMaterials.map(m=>m.path).filter(Boolean))],snapshot=[],errors=[];
      for(const path of paths){try{if(!directory)throw Error('folder not connected');const file=await fileAt(directory,path);snapshot.push(...textURLs(await file.text()));}catch{errors.push(path+' (source links not read)');unread++;}}
      const snapshotURLs=[...new Set(snapshot)];
      const all=urls([role.url,role.verifiedEmployerUrl,role.discoveryUrls,role.evidence,role.researchHistory,role.sourceUrl,role.sourceUrls,role.sources,postingMaterials,snapshotURLs]);
      const values=[role.id,role.company,role.title,role.lane,role.roleType,role.location,role.workType,role.officeDays,role.postedPay,role.payMin,role.payMax,role.payCurrency,role.payPeriod,role.payBasis,role.deadline,role.deadlineText,role.postedDate,role.foundDate,role.checkedAt,typeof role.postingCheck==='object'?JSON.stringify(role.postingCheck):role.postingCheck,role.availability,role.interest,role.application?.status,role.application?.submittedAt,role.application?.source,role.fit,role.nextAction,role.notes,role.url,role.verifiedEmployerUrl,discovery.join('\n'),evidence.join('\n'),history.join('\n'),snapshotURLs.join('\n'),all.join('\n'),paths.join('\n'),errors.join('\n')];
      lines.push(values.map(cell).join(','));
    }
    return {text:'\uFEFF'+lines.join('\r\n')+'\r\n',unread};
  }
  function postingLink(role){
    const verified=role.availability==="verified_listing" && role.evidence?.authority==="employer" && role.evidence.httpStatus===200;
    return {label:verified?"Employer posting":"Posting source (unverified)",url:verified?(role.verifiedEmployerUrl||role.evidence.sourceUrl||role.url):role.url};
  }
  globalThis.JobHuntFiles={exportCSV,validate,safePath,patch,reorder,stable,hash,postingHash,snapshotHTML,fileAt,reviewCurrent,project,submittedVersion,postingLink,Session};
})();

if(typeof module!=="undefined" && module.exports)module.exports=globalThis.JobHuntFiles;
