'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Only the browser DOM and file IO are doubles. Every application handler,
// filter, sorter and renderer below runs directly from the shipped app.js.
class Node {
  constructor(tag = 'div') {
    this.tag = tag;
    this.children = [];
    this.options = [];
    this.dataset = {};
    this.style = {};
    this.attributes = {};
    this.listeners = {};
    this.value = '';
    this.scrollTop = 0;
    this.checked = false;
    this.hidden = false;
    this.classList = {toggle() {}, add() {}, remove() {}};
  }
  set textContent(value) { this.text = String(value); this.children = []; }
  get textContent() { return (this.text || '') + this.children.map(n => n.textContent || '').join(''); }
  append(...nodes) {
    for (const value of nodes) {
      const node = typeof value === 'string' ? {textContent:value} : value;
      node.parent = this;
      this.children.push(node);
    }
  }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  add(node) { this.options.push(node); this.append(node); }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(name, handler) { (this.listeners[name] ||= []).push(handler); }
  descendants() { return this.children.flatMap(n => [n, ...(n.descendants?.() || [])]); }
  get elements() { return this.controlElements || this.descendants().filter(n => n.name || n.tag === 'button'); }
  get childElementCount() { return this.children.length; }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  querySelectorAll(selector) {
    const scoped = selector.match(/^\[data-role-id="([\w-]+)"\] (.+)$/);
    if (scoped) return this.descendants().find(n => n.dataset?.roleId === scoped[1])?.querySelectorAll(scoped[2]) || [];
    return this.descendants().filter(n => {
      if (selector === 'h3') return n.tag === 'h3';
      if (selector.startsWith('.')) return n.className === selector.slice(1);
      if (selector === 'select[name="interest"]') return n.tag === 'select' && n.name === 'interest';
      return false;
    });
  }
  closest() { return this.parent || this; }
  focus() { this.focused = true; }
  scrollIntoView() {}
  click() { return this.fire('click'); }
  fire(type, target = this) {
    return Promise.all((this.listeners[type] || []).map(handler => handler({target, currentTarget:this, preventDefault() {}})));
  }
}

function harness(roles = [], files) {
  const nodes = new Map();
  const controls = new Map();
  const get = selector => {
    if (!nodes.has(selector)) nodes.set(selector, new Node());
    return nodes.get(selector);
  };
  const filter = name => {
    if (!controls.has(name)) controls.set(name, Object.assign(new Node(), {options:[new Node()]}));
    return controls.get(name);
  };
  get('#job-hunt-host').textContent = '';
  get('#sort').value = 'priority';
  get('#role-rows').parent = new Node();
  get('#filters').controlElements = {namedItem:filter};
  get('#filters').reset = () => {
    for (const control of controls.values()) control.value = '';
    get('#sort').value = 'priority';
  };
  const context = vm.createContext({
    document: {querySelector:get, querySelectorAll:() => [], createElement:tag => new Node(tag), addEventListener() {}},
    window: {addEventListener() {}, setInterval() {}, confirm:() => true},
    JobHuntFiles: files || {Session:class {}, safePath:() => false, postingLink:() => ({label:'Posting', url:'https://example.com'})},
    Option: class extends Node {constructor(text, value) {super('option'); this.textContent = text; this.value = value;}},
    FormData: class {constructor() {return [...controls].map(([name, node]) => [name,node.value])[Symbol.iterator]();}},
    URL, Blob, File,
    setTimeout:callback => callback(),
    matchMedia:() => ({matches:false}),
  });
  const run = code => vm.runInContext(code, context);
  const app = fs.readFileSync(path.join(__dirname, '../../skills/job-hunt/assets/tracker/app.js'), 'utf8');
  vm.runInContext(app.replace('\nvoid initialize();', '\n'), context);
  context.fixtureRoles = roles;
  run('state={roles:fixtureRoles,resumeFamilies:[]};session.view=state;render();');
  return {run, get, filter, context};
}
const role = {id:'example', rank:1, company:'Example', title:'Designer', interest:'unmarked', application:{status:'unconfirmed'}};
const editor = h => h.get('#details').descendants().find(n => n.tag === 'form');
const field = (h, name) => editor(h).elements.find(n => n.name === name);
const inline = h => h.get('#role-rows').querySelector('.row-interest');

test('pay controls explain unavailable metadata instead of offering ineffective comparisons',()=>{
  const h=harness([{...role,postedPay:'$100k–$150k base',payMin:100000,payMax:150000}]);
  h.run('fillFilters()');
  assert.equal(h.get('#sort option[value="pay"]').disabled,true);
  assert.equal(h.filter('payMin').disabled,true);
  assert.match(h.get('#pay-coverage').textContent,/0 of 1/);
});
test('pay controls report comparable coverage and require a selected currency for a range',()=>{
  const h=harness([{...role,payCurrency:'USD',payMin:100000,payMax:150000,payPeriod:'annual',payBasis:'base'}]);
  h.run('fillFilters()');
  assert.equal(h.get('#sort option[value="pay"]').disabled,false);
  assert.equal(h.filter('payMin').disabled,false);
  h.filter('payMin').value='110000';h.run('render(true)');
  assert.match(h.get('#queue-empty').textContent,/Choose a currency/);
});

test('resetting a draft restores both the editor and inline interest', async () => {
  const h = harness([role]);
  h.run("drafts.set('example',{interest:'high'});render();");
  assert.equal(inline(h).value, 'high');
  const reset = editor(h).elements.find(n => n.textContent === 'Reset draft');
  await reset.fire('click');
  assert.equal(h.run('drafts.size'), 0);
  assert.equal(field(h,'interest').value, 'unmarked');
  assert.equal(inline(h).value, 'unmarked');
  assert.equal(inline(h).dataset.tone, 'unmarked');
  assert.equal(inline(h).title, 'Change interest');
});

test('editing interest updates the inline draft without replacing or blurring the editor', async () => {
  const h = harness([role]);
  const form = editor(h), interest = field(h,'interest');
  interest.focus();
  interest.value = 'pass';
  await form.fire('input', interest);
  assert.equal(inline(h).value, 'pass');
  assert.equal(inline(h).dataset.tone, 'pass');
  assert.match(inline(h).title, /Unsaved/);
  assert.equal(editor(h), form);
  assert.equal(field(h,'interest'), interest);
  assert.equal(interest.focused, true);
  interest.value = 'unmarked';
  await form.fire('input', interest);
  assert.equal(inline(h).value, 'unmarked');
  assert.equal(inline(h).title, 'Change interest');
  assert.equal(h.run('drafts.size'), 0);
});

test('analytics shortcuts reveal a passed role and clear excluding filters while retaining sort', async () => {
  const h = harness([{...role,interest:'pass',application:{status:'applied'}}]);
  h.filter('query').value = 'absent';
  h.filter('stage').value = 'interview';
  h.get('#sort').value = 'company';
  h.run("render();activeView('analytics');");
  assert.equal(h.run('visible.length'), 0);
  const link = h.get('#analytics-content').descendants().find(n => n.tag === 'button');
  await link.fire('click');
  assert.equal(h.filter('query').value, '');
  assert.equal(h.filter('stage').value, '');
  assert.equal(h.get('#sort').value, 'company');
  assert.equal(h.get('#show-pass').checked, true);
  assert.deepEqual(Array.from(h.run('visible.map(r=>r.id)')), ['example']);
  assert.equal(h.get('#role-rows').querySelector('.role-select').attributes['aria-pressed'], 'true');
  assert.equal(h.get('#queue-count').textContent, '1 of 1 roles');
  assert.equal(h.run('selected'), 'example');
});

test('missing interest behaves as Unmarked in display, filtering and sorting', () => {
  const missing = {...role};
  delete missing.interest;
  const h = harness([missing, {...role,id:'high',rank:2,interest:'high'}]);
  assert.equal(inline(h).value, 'unmarked');
  h.filter('interest').value = 'unmarked';
  h.run('render(true)');
  assert.deepEqual(Array.from(h.run('visible.map(r=>r.id)')), ['example']);
  h.filter('interest').value = '';
  h.get('#sort').value = 'interest';
  h.run('render(true)');
  assert.deepEqual(Array.from(h.run('visible.map(r=>r.id)')), ['high','example']);
});

test('pending handoffs disable new editor changes and preserve drafts from other roles when cleared', async () => {
  const h = harness([role,{...role,id:'other',rank:2}]);
  h.run("drafts.set('other',{notes:'Still unsaved; not part of exported interest change'});session.pendingCopy={text:'exported'};render();");
  for (const control of editor(h).elements.filter(n => n.name)) assert.equal(control.disabled, true);
  assert.equal(editor(h).elements.find(n => n.textContent === 'Save changes').disabled, true);
  await h.get('#clear-pending').fire('click');
  assert.equal(h.run("drafts.get('other')?.notes"), 'Still unsaved; not part of exported interest change');
  assert.equal(field(h,'notes').disabled, false);
});

test('search, categorical filters, office-day limits, dates and pay ranges select expected roles', () => {
  const h = harness();
  h.context.subject = {...role,title:'Développeur',notes:'creative',lane:'Engineering',roleType:'Full-time',location:'Québec Hybrid',officeDays:[1,3],foundDate:'2026-12-09T03:00:00Z',deadline:'2026-12-14',payMin:150000,payMax:180000,payCurrency:'USD',payPeriod:'annual',payBasis:'base'};
  const cases = [
    [{query:'developpeur creative'},true], [{query:'developpeur absent'},false],
    [{interest:'unmarked'},true], [{interest:'high'},false],
    [{lane:'Engineering'},true], [{lane:'Creative'},false],
    [{roleType:'Full-time'},true], [{roleType:'Contract'},false],
    [{stage:'unconfirmed'},true], [{stage:'applied'},false],
    [{arrangement:'Hybrid'},true], [{arrangement:'Remote'},false],
    [{location:'quebec'},true], [{location:'boston'},false],
    [{officeDays:'2'},false], [{officeDays:'3'},true], [{officeDays:'5'},false], [{officeDays:'unknown'},false],
    [{foundFrom:'2026-12-09',foundTo:'2026-12-09'},true], [{foundTo:'2026-12-08'},false],
    [{deadlineFrom:'2026-12-14',deadlineTo:'2026-12-14'},true], [{deadlineFrom:'2026-12-15'},false],
    [{payCurrency:'USD',payMin:'170000'},true], [{payCurrency:'USD',payMax:'140000'},false],
    [{payCurrency:'CAD'},false], [{payMin:'170000'},false],
  ];
  for (const [active,want] of cases) {
    h.context.active = active;
    assert.equal(h.run('matches(subject,active)'), want, JSON.stringify(active));
  }
  h.context.subject.interest = 'pass';
  assert.equal(h.run('matches(subject,{})'), false);
  h.get('#show-pass').checked = true;
  assert.equal(h.run('matches(subject,{})'), true);
});

test('all sort modes put the hand-ranked fixtures in their expected order', () => {
  const h = harness();
  h.context.items = [
    {...role,id:'older',rank:1,company:'Zebra',foundDate:'2026-12-01',deadline:'2026-12-20',interest:'maybe',application:{status:'preparing'},payCurrency:'USD',payPeriod:'annual',payBasis:'base',payMax:100000},
    {...role,id:'new',rank:2,company:'Alpha',foundDate:'2026-12-09',deadline:'2026-12-12',interest:'high',application:{status:'offer'},payCurrency:'USD',payPeriod:'annual',payBasis:'base',payMax:200000},
    {...role,id:'unknown',rank:3,company:'Unknown'},
  ];
  for (const [sort,want] of Object.entries({priority:['older','new','unknown'],found:['new','older','unknown'],deadline:['new','older','unknown'],pay:['new','older','unknown'],company:['new','unknown','older'],interest:['new','older','unknown'],stage:['new','older','unknown']})) {
    h.get('#sort').value = sort;
    assert.deepEqual(Array.from(h.run('sorted(items).map(r=>r.id)')), want, sort);
  }
});

test('analytics counts all stages and excludes unknown pending outcomes from interview rate', () => {
  const h = harness([
    {...role,id:'interview',application:{status:'interview'}},
    {...role,id:'rejected',rank:2,application:{status:'rejected',interviewOutcome:'not_reached'}},
    {...role,id:'pending',rank:3,application:{status:'applied'}},
    {...role,id:'found',rank:4},
  ]);
  h.run('renderAnalytics()');
  assert.match(h.get('#analytics-count').textContent, /^4 tracked roles/);
  const funnel = h.get('#analytics-content').children.find(n => n.textContent.includes('Application funnel'));
  assert.match(funnel.textContent, /Interview rate 50% across 2 known interview outcomes/);
  const metrics = funnel.descendants().filter(n => n.className === 'funnel-metric');
  assert.deepEqual(metrics.map(n => n.textContent), ['4Roles found','3Applied','1Interviews','0Offers']);
});

test('invalid filter ranges explain the empty queue and recover when corrected', () => {
  const h = harness([role]);
  for (const [from,to,first,last] of [['payMin','payMax','200000','100000'],['foundFrom','foundTo','2026-12-10','2026-12-09'],['deadlineFrom','deadlineTo','2026-12-10','2026-12-09']]) {
    h.filter(from).value = first;
    h.filter(to).value = last;
    h.run('render(true)');
    assert.equal(h.run('visible.length'), 0);
    assert.equal(h.filter(to).attributes['aria-invalid'], 'true');
    assert.equal(h.get('#queue-empty').hidden, false);
    assert.doesNotMatch(h.get('#queue-empty').textContent, /^No roles match/);
    h.filter(from).value = '';
    h.filter(to).value = '';
    h.run('render(true)');
    assert.equal(h.run('visible.length'), 1);
    assert.equal(h.filter(to).attributes['aria-invalid'], 'false');
  }
});

test('office-day representations use their maximum and unknowns stay unknown', () => {
  const h = harness();
  for (const [value,want] of [[0,0],[[1,3],3],[{min:1,max:4},4],['2–3 days',3],[undefined,null]]) {
    h.context.subject = {...role,officeDays:value};
    assert.equal(h.run('maxOfficeDays(subject)'), want);
  }
  h.context.subject = {...role,officeDays:0};
  assert.equal(h.run("matches(subject,{officeDays:'0',arrangement:'Remote'})"), true);
  h.context.subject = {...role,officeDays:5};
  assert.equal(h.run("matches(subject,{officeDays:'5',arrangement:'On-site'})"), true);
  h.context.subject = role;
  assert.equal(h.run("matches(subject,{officeDays:'unknown',arrangement:'Unspecified'})"), true);
});

test('pay comparisons exclude hourly and OTE figures and do not rank different currencies numerically', () => {
  const h = harness();
  for (const [payPeriod,payBasis] of [['hourly','base'],['annual','OTE'],[undefined,'base']]) {
    h.context.subject = {...role,payCurrency:'USD',payMin:200000,payMax:250000,payPeriod,payBasis};
    assert.equal(h.run("matches(subject,{payCurrency:'USD',payMin:'100000'})"), false);
    assert.equal(h.run("matches(subject,{payCurrency:'USD'})"), false);
  }
  h.context.items = [{...role,id:'usd',payCurrency:'USD',payPeriod:'annual',payBasis:'base',payMax:500000}, {...role,id:'cad',rank:2,payCurrency:'CAD',payPeriod:'annual',payBasis:'base',payMax:100000}];
  h.get('#sort').value = 'pay';
  assert.deepEqual(Array.from(h.run('sorted(items).map(r=>r.id)')), ['cad','usd']);
  h.context.subject = {...role,interest:'pass'};
  h.filter('interest').value = 'pass';
  assert.equal(h.run("matches(subject,{interest:'pass'})"), true);
});

test('family analytics attribute applications only to their recorded submitted version', () => {
  const files = require('../../skills/job-hunt/assets/tracker/storage.js');
  const h = harness([],files);
  h.context.families = [{id:'creative',label:'Creative',examples:[{path:'samples/creative.pdf'}]}];
  h.context.items = [
    {...role,id:'submitted',resumeVersions:[{id:'r1',kind:'resume',family:'creative',path:'jobs/submitted/submitted/s1/resume/resume.pdf',status:'submitted',hash:'a'.repeat(64)}],submissions:[{id:'s1',evidence:{kind:'candidate_report',reviewedVersionsConfirmed:true},documents:{resume:{id:'r1',hash:'a'.repeat(64),path:'jobs/submitted/submitted/s1/resume/resume.pdf'}}}],application:{status:'interview',resumeVersionId:'r1'}},
    {...role,id:'unknown',rank:2,resumeVersions:[{id:'r2',family:'creative',path:'samples/creative.pdf'}],application:{status:'applied'}},
  ];
  const section = h.run('renderFamilies(families,items,items.filter(appliedRole))');
  assert.match(section.textContent, /Creative2 samples1 application · 1 interview/);
});


test('standalone saving creates a pending handoff without requesting folder write permission', async () => {
  const files = require('../../skills/job-hunt/assets/tracker/storage.js');
  const h = harness([{...role,url:'https://example.com/job'}], files);
  h.context.pickerRequests = 0;
  h.context.window.showDirectoryPicker = async () => {h.context.pickerRequests++; throw new Error('Unexpected permission request');};
  h.run("state.schemaVersion=1;state.workspaceId='synthetic-ui-workspace';state.revision=0;session.state=state;session.baseline=JSON.stringify(state);");
  await h.run("mutate('patch',{id:'example',changes:{notes:'Saved via handoff'}},()=>{})");
  assert.equal(h.context.pickerRequests, 0);
  assert.equal(h.run("session.pendingCopy.state.roles[0].notes"), 'Saved via handoff');
  assert.equal(h.run('session.state.revision'), 0);
  assert.match(h.get('#notice-message').textContent, /tracker-changes.json/);
});

function savedState(roles = [role], revision = 0) {
  return {schemaVersion:1,workspaceId:'synthetic-interactions',revision,resumeFamilies:[],roles:roles.map(item=>({...item,url:'https://example.com/job'}))};
}

function deferred() {
  let resolve;
  const promise = new Promise(done => {resolve = done;});
  return {promise,resolve};
}

test('a background read cannot replace a newer completed helper save', async () => {
  const files = require('../../skills/job-hunt/assets/tracker/storage.js');
  const initial = savedState();
  const h = harness(initial.roles,files), read = deferred();
  h.context.initial = initial;
  h.context.latest = savedState([{...role,interest:'high'}],2);
  h.context.read = read;
  h.run("state=initial;session.state=initial;session.view=initial;session.baseline=JSON.stringify(initial);session.handle={getFile:async()=>({text:()=>read.promise})};session.remote=true;session.config={};session.connectionStatus='connected';session.mutate=async()=>{session.state=latest;session.view=latest;session.baseline=JSON.stringify(latest);};");
  const refresh = h.run('refreshInBackground()');
  await h.run("mutate('patch',{id:'example',changes:{interest:'high'}},()=>{})");
  read.resolve(JSON.stringify(savedState([{...role,interest:'maybe'}],1)));
  await refresh;
  assert.equal(h.run('state.revision'),2);
  assert.equal(h.run('session.state.revision'),2);
  assert.equal(h.run('session.view.revision'),2);
  assert.equal(h.run('JSON.parse(session.baseline).revision'),2);
  assert.equal(inline(h).value,'high');
});

test('an accepted background refresh updates both the visible and session views', async () => {
  const files = require('../../skills/job-hunt/assets/tracker/storage.js');
  const initial = savedState();
  const h = harness(initial.roles,files);
  h.context.initial = initial;
  h.context.readText = JSON.stringify(savedState([{...role,notes:'Latest agent research'}],1));
  h.run("state=initial;session.state=initial;session.view=initial;session.baseline=JSON.stringify(initial);session.handle={getFile:async()=>({text:async()=>readText})};");
  await h.run('refreshInBackground()');
  assert.equal(h.run('state.revision'),1);
  assert.equal(h.run('session.view.revision'),1);
  assert.equal(h.run('state===session.view'),true);
});

test('a withdrawn application with an explicit Applied report remains in the historical funnel', () => {
  const files = require('../../skills/job-hunt/assets/tracker/storage.js');
  let tracker = files.patch(savedState(), 'example', {revision:0,application:{status:'applied'}});
  tracker = files.patch(tracker, 'example', {revision:1,application:{status:'withdrawn'}});
  const h = harness(tracker.roles,files);
  h.run('renderAnalytics()');
  const metrics = h.get('#analytics-content').descendants().filter(n=>n.className==='funnel-metric');
  assert.equal(metrics[1].textContent,'1Applied');
  h.context.unconfirmed = {...role,application:{status:'withdrawn'},submissions:[{id:'draft',evidence:{kind:'draft'},documents:{}}]};
  assert.equal(h.run('appliedRole(unconfirmed)'),false);
});

test('family outcomes exclude working and unevidenced legacy résumé references', () => {
  const files = require('../../skills/job-hunt/assets/tracker/storage.js');
  const h = harness([],files);
  h.context.families = [{id:'creative',label:'Creative'}];
  h.context.items = [
    {...role,id:'working',resumeVersions:[{id:'working-v1',family:'creative',path:'jobs/working/resume.md',status:'working'}],application:{status:'applied',resumeVersionId:'working-v1'}},
    {...role,id:'legacy',rank:2,resumeVersions:[{id:'legacy-v1',family:'creative',path:'jobs/legacy/resume.pdf',status:'submitted',hash:'a'.repeat(64)}],application:{status:'interview',resumeVersionId:'legacy-v1'}},
  ];
  const section = h.run('renderFamilies(families,items,items.filter(appliedRole))');
  assert.match(section.textContent,/0 applications · 0 interviews/);
});

for (const pendingNotes of [false,true]) test('inline Pass selects a visible role unless the hidden role has a pending draft: '+pendingNotes, async () => {
  const h = harness([role,{...role,id:'next',rank:2}]);
  h.run("session.state=state;session.remote=true;session.config={};session.connectionStatus='connected';session.mutate=async(action,payload)=>{session.view={...state,roles:state.roles.map(item=>item.id===payload.id?{...item,...payload.changes}:item)};session.state=session.view;};");
  if(pendingNotes)h.run("drafts.set('example',{notes:'Keep this draft visible'})");
  await h.run("changeInterest(state.roles[0],'pass')");
  assert.deepEqual(Array.from(h.run('visible.map(item=>item.id)')),['next']);
  assert.equal(h.run('selected'),pendingNotes?'example':'next');
  if(pendingNotes)assert.equal(field(h,'notes').value,'Keep this draft visible');
});

test('a failed manual helper refresh updates connection status and keeps the view and draft', async () => {
  const h = harness([role]);
  h.run("session.remote=true;session.config={};session.connectionStatus='connected';updateConnection();drafts.set('example',{notes:'Keep my draft'});session.refresh=async()=>{session.connectionStatus='disconnected';throw new Error('Helper stopped');};");
  await h.run('load()');
  assert.match(h.get('#connection-status').textContent,/Could not connect/);
  assert.equal(field(h,'notes').value,'Keep my draft');
  assert.equal(h.run('state.roles.length'),1);
  assert.equal(h.get('#notice-message').textContent,'Helper stopped');
});

test('standalone folder viewing requests read access only', async () => {
  const h = harness([role]);
  h.context.window.showDirectoryPicker = async options => {h.context.pickerMode=options.mode;return {name:'Synthetic folder'};};
  h.run('session.openDirectory=async()=>{}');
  await h.run('openWorkspace()');
  assert.equal(h.context.pickerMode,'read');
});

test('helper save guidance distinguishes list interest from the detail form', () => {
  const h = harness([role]);
  h.run("session.remote=true;session.config={};session.connectionStatus='connected';updateConnection();");
  assert.match(h.get('#save-hint').textContent,/Interest in the list saves immediately/);
  assert.match(h.get('#save-hint').textContent,/Save changes.*detail form/);
});

test('CSV button exports raw saved records in filtered sorted order and preserves drafts',async()=>{
  const Files=require('../../skills/job-hunt/assets/tracker/storage.js');
  const raw=[{...role,id:'a',company:'Zulu',payMin:45,payPeriod:'hourly'},{...role,id:'b',company:'Alpha'},{...role,id:'c',company:'Hidden',interest:'pass'}];
  const h=harness(raw.map(r=>({...r,payMin:null})),Files);h.context.raw=raw;
  h.run("session.state={roles:raw};drafts.set('a',{notes:'unsaved'});sortControl.value='company';render();");
  let blob,anchor;
  h.context.URL={createObjectURL(value){blob=value;return 'blob:export';},revokeObjectURL(){}};
  const create=h.context.document.createElement;h.context.document.createElement=tag=>{const n=create(tag);if(tag==='a')anchor=n;return n;};
  await h.get('#export-csv').fire('click');
  assert.ok(blob,'CSV download must be created by the real click handler');
  const text=await blob.text();assert.ok(text.indexOf('"b","Alpha"')<text.indexOf('"a","Zulu"'));assert.ok(!text.includes('"c","Hidden"'));assert.match(text,/"45"/);assert.ok(!text.includes('unsaved'));assert.match(anchor.download,/^job-hunt-\d{4}-\d{2}-\d{2}\.csv$/);assert.equal(h.run('drafts.size'),1);
});
