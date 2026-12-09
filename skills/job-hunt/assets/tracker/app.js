"use strict";

const interests = {
  unmarked: "Unmarked",
  maybe: "Maybe",
  interested: "Interested",
  high: "High",
  pass: "Pass",
};
const stages = {
  unconfirmed: "Unconfirmed",
  not_applied: "Not applied",
  preparing: "Preparing",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};
const interviewOutcomes = {
  unknown: "Unknown",
  reached: "Reached interview",
  not_reached: "Did not reach interview",
};
const arrangementLabels = ["Remote", "Hybrid", "On-site", "Unspecified"];
const filters = document.querySelector("#filters");
const rows = document.querySelector("#role-rows");
const details = document.querySelector("#details");
const sortControl = document.querySelector("#sort");
const showPass = document.querySelector("#show-pass");
const reloadButton = document.querySelector("#reload");
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const drafts = new Map();
let state = null;
let visible = [];
let selected = null;
let view = "roles";
let busy = false;
let conflict = false;
let draggedId = null;
let refreshing = false;
let exportingCSV = false;

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function button(text, className, handler) {
  const control = element("button", text, className);
  control.type = "button";
  control.addEventListener("click", handler);
  return control;
}

function displayNotice(message, { error = false, refresh = false } = {}) {
  const notice = document.querySelector("#notice");
  notice.dataset.tone = error ? "error" : "info";
  document.querySelector("#notice-message").textContent = message;
  reloadButton.hidden = !refresh;
  document.querySelector("#dismiss-notice").hidden = refresh;
  notice.hidden = !message;
}

const hostText=document.querySelector("#job-hunt-host")?.textContent.trim();
const session=hostText?new JobHuntHostSession(JSON.parse(hostText)):new JobHuntFiles.Session();

function updateConnection() {
  const label = document.querySelector("#connection-status");
  if(session.remote){
    document.querySelector("#save-hint").textContent="Interest in the list saves immediately. Use Save changes for every edit in the detail form.";
    for(const id of ["open-workspace","open-file-copy","download-pending","clear-pending"])document.querySelector("#"+id).hidden=true;
    label.textContent=session.connectionStatus==="connected"?"Connected to "+(session.config.workspaceName||"Job Hunt")+". Your edits save to the shared tracker.":"Could not connect to the local helper. Choose Refresh saved files to retry.";
    return;
  }
  document.querySelector("#save-hint").textContent="Edits download a handoff for your agent. Ask your agent for the tracker link to save directly.";
  document.querySelector("#download-pending").hidden=!session.pendingCopy;
  document.querySelector("#clear-pending").hidden=!session.pendingCopy;
  label.textContent = session.pendingCopy ? "Changes downloaded — give tracker-changes.json to your agent to reconcile with the saved tracker." : session.directory ? "Viewing " + session.directory.name + ". Save changes downloads a handoff for your agent. Use the local helper for direct saves." : session.sourceMode==="snapshot" ? "Showing your saved jobs. Save changes downloads a handoff for your agent. Use the local helper for direct saves." : session.state ? "Copy mode. Save changes downloads a handoff for your agent; the saved tracker stays unchanged. Use the local helper for direct saves." : "Open your Job Hunt folder to view and save your roles.";
}

function showRequestError(error) {
  if (error.name === "AbortError") return;
  displayNotice(error.message || "The file could not be opened or saved. Your draft is still here.", {error:true, refresh:conflict});
}

async function openWorkspace() {
  if (busy || refreshing) return;
  if ((drafts.size || session.pendingCopy) && !window.confirm("You have pending changes. Keep the current folder open unless you have saved them. Open another file anyway?")) return;
  try {
    if (typeof window.showDirectoryPicker === "function") {
      const directory = await window.showDirectoryPicker({mode:"read"});
      await session.openDirectory(directory);
    } else { document.querySelector("#choose-file").click(); return; }
    drafts.clear(); selected=null; conflict=false;
    state=session.view;
    updateConnection(); fillFilters(); render(); displayNotice("");
  } catch(error) { showRequestError(error); }
}

async function load() {
  if (busy) return;
  if (!session.handle && !session.remote) { await openWorkspace(); return; }
  busy=true;
  try {
    await session.refresh(); state=session.view;
    conflict=false; updateConnection(); fillFilters();
    displayNotice(drafts.size ? "Latest data opened. Review your draft before saving." : "Latest saved data opened.");
  } catch(error) { showRequestError(error); }
  finally { busy=false; updateConnection(); render(); }
}

function canRefresh() {
  return session.handle && state && !document.hidden && !busy && !conflict && !draggedId && !drafts.size && !session.pendingCopy;
}

async function refreshInBackground() {
  if (!canRefresh() || refreshing) return;
  refreshing=true;
  const sourceHandle=session.handle, sourceDirectory=session.directory, sourceState=state, sourceSavedState=session.state, sourceBaseline=session.baseline;
  try {
    const raw=await (await sourceHandle.getFile()).text();
    const parsed=JobHuntFiles.validate(JSON.parse(raw));
    if(parsed.workspaceId!==sourceState.workspaceId)throw new Error("Saved workspace identity changed. Reconnect the folder intentionally.");
    const latest=await JobHuntFiles.project(parsed,sourceDirectory);
    if(!canRefresh() || state!==sourceState || session.state!==sourceSavedState || session.baseline!==sourceBaseline || session.handle!==sourceHandle || session.directory!==sourceDirectory || latest.viewFingerprint===state.viewFingerprint)return;
    session.state=parsed;session.baseline=raw;session.view=latest;state=latest;fillFilters();render();
  } catch(error) { displayNotice("Could not refresh the saved files. Your current view is preserved; reconnect the folder to retry.",{error:true}); }
  finally {refreshing=false;}
}

function downloadCopy(text) {
  const url=URL.createObjectURL(new Blob([text],{type:"application/json"}));
  const anchor=element("a");anchor.href=url;anchor.download="tracker-changes.json";anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}

async function downloadCSV() {
  if(exportingCSV || busy || !session.state || !visible.length)return;
  const saved=new Map(session.state.roles.map(role=>[role.id,role]));
  const roles=visible.map(role=>saved.get(role.id)).filter(Boolean);
  exportingCSV=true;updateExportButton();
  try{
    const result=await JobHuntFiles.exportCSV(roles,session.directory);
    const url=URL.createObjectURL(new Blob([result.text],{type:"text/csv;charset=utf-8"}));
    const anchor=element("a");anchor.href=url;anchor.download="job-hunt-"+localToday()+".csv";anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    displayNotice("Exported "+roles.length+" saved roles in the current filter and sort order."+(drafts.size?" Unsaved edits are excluded.":"")+(result.unread?" "+result.unread+" posting snapshots could not be read; see Source read errors in the CSV.":""));
  }catch(error){showRequestError(error);}
  finally{exportingCSV=false;updateExportButton();}
}
function updateExportButton(){
  const control=document.querySelector("#export-csv");
  control.disabled=exportingCSV || busy || !session.state || !visible.length;
  control.textContent=exportingCSV?"Exporting…":"Export CSV";
}

async function mutate(action, payload, afterSave) {
  if (busy || conflict) return;
  if (!session.state) {displayNotice("Open your Job Hunt folder first.");return;}
  if(session.pendingCopy){displayNotice("Give the downloaded changes to your agent to reconcile before making more changes.",{error:true});return;}
  busy=true;render();
  try {
    if(session.remote){const saved=await session.mutate(action,payload,state.revision);state=session.view;afterSave();updateConnection();return;}
    const next=action==="reorder" ? JobHuntFiles.reorder(session.state,payload.id,payload.beforeId,state.revision) : JobHuntFiles.patch(session.state,payload.id,{revision:state.revision,...payload.changes});
    const saved=await session.save(next);
    state=await JobHuntFiles.project(next,session.directory);
    afterSave();
    if(saved.status==="copy_required") {
      downloadCopy(saved.text);
      displayNotice("Changes downloaded as tracker-changes.json. Give that file to your agent to reconcile with the latest tracker. The saved tracker has not changed.");
    } else if(saved.snapshotUpdated===false){
      displayNotice("Changes saved to tracker.json. The opening preview could not be updated; reconnect the folder when reopening to read the latest saved data.");
    }
    updateConnection();
  } catch(error) {
    if(error.message.includes("changed")){conflict=true;displayNotice("The saved file changed while you were editing. Refresh to review it; your draft will be kept.",{error:true,refresh:true});}
    else showRequestError(error);
  } finally {busy=false;render();}
}

function filterControl(name) {
  return filters.elements.namedItem(name);
}

function addOptions(select, entries) {
  for (const [value, text] of entries) select.add(new Option(text, value));
}

function fillFilters() {
  const resets = (name, entries) => {
    const control = filterControl(name);
    const previous = control.value;
    control.options.length = 1;
    addOptions(control, entries);
    control.value = [...control.options].some(option => option.value === previous) ? previous : "";
  };
  const distinct = (key) => [...new Set(state.roles.map(role => role[key]).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b)).map(value => [value, value]);
  resets("interest", Object.entries(interests));
  resets("stage", Object.entries(stages));
  resets("lane", distinct("lane"));
  resets("roleType", distinct("roleType"));
  const comparable=state.roles.filter(role=>annualBounds(role));
  resets("payCurrency", [...new Set(comparable.map(role=>role.payCurrency))].sort().map(value=>[value,value]));
  for(const name of ["payCurrency","payMin","payMax"])filterControl(name).disabled=!comparable.length;
  document.querySelector('#sort option[value="pay"]').disabled=!comparable.length;
  if(!comparable.length && sortControl.value==="pay")sortControl.value="priority";
  document.querySelector("#pay-coverage").textContent=comparable.length+" of "+state.roles.length+" roles have comparable annual base pay. "+(comparable.length?"Choose a currency; hourly, OTE and unknown terms are excluded.":"Ask your agent to confirm currency, pay period and base pay before comparing.");
  resets("arrangement", arrangementLabels.map(label => [label, label]));
}

function searchable(text) {
  return (text || "").normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function day(value) {
  const prefix = typeof value === "string" ? value.slice(0, 10) : "";
  return /^\d{4}-\d{2}-\d{2}$/.test(prefix) ? prefix : "";
}

function localToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function showDate(value, short = false) {
  const iso = day(value);
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : (short ? shortDate : longDate).format(date);
}

function maxOfficeDays(role) {
  const value = role.officeDays;
  if (Number.isFinite(value)) return value;
  if (Array.isArray(value)) {
    const numbers = value.filter(Number.isFinite);
    if (numbers.length) return Math.max(...numbers);
  }
  if (value && typeof value === "object") {
    return value.max ?? value.min ?? null;
  }
  if (typeof value === "string" && /^\s*\d(?:\s*[-–]\s*\d)?(?:\s+days?)?\s*$/i.test(value)) {
    return Math.max(...value.match(/\d/g).map(Number));
  }
  if (/\b(?:on[- ]site|in[- ]person)\b/i.test(role.location || "") && /\bfull[- ]time\b/i.test(role.workType || "")) return 5;
  return null;
}

function arrangement(role) {
  const text = [role.location, role.workType].filter(Boolean).join(" ");
  if (/\bhybrid\b/i.test(text)) return "Hybrid";
  if (/\bremote\b/i.test(text)) return "Remote";
  if (/\b(?:on[- ]site|in[- ]person)\b/i.test(text)) return "On-site";
  const days = maxOfficeDays(role);
  if (days === 0) return "Remote";
  if (days >= 5) return "On-site";
  if (days > 0) return "Hybrid";
  return "Unspecified";
}

function annualBounds(role) {
  if (role.payPeriod !== "annual" || !["base", "base salary"].includes(role.payBasis) || !role.payCurrency) return null;
  const min = Number.isFinite(role.payMin) ? role.payMin : null;
  const max = Number.isFinite(role.payMax) ? role.payMax : null;
  return min === null && max === null ? null : [min ?? max, max ?? min];
}

function tablePay(role) {
  const posted = typeof role.postedPay === "string" ? role.postedPay.trim() : "";
  if (posted) return [posted];
  const bounds = annualBounds(role);
  if (!bounds) return ["Unknown"];
  const [min, max] = bounds;
  const thousands = min >= 1000 && min % 1000 === 0 && max % 1000 === 0;
  const dollars = value => role.payCurrency + " " + (thousands ? number.format(value / 1000) + "k" : number.format(value));
  return min === max ? [dollars(min)] : [dollars(min) + "–", dollars(max)];
}

function stageOf(role) {
  return role.application?.status || "unconfirmed";
}

function inDateRange(value, from, to) {
  if (!from && !to) return true;
  const date = day(value);
  return !!date && (!from || date >= from) && (!to || date <= to);
}

function readFilters() {
  return Object.fromEntries(new FormData(filters));
}

function passVisibility() {
  return showPass.checked || filterControl("interest").value === "pass";
}

function matches(role, active) {
  if (!passVisibility() && role.interest === "pass") return false;
  if (active.interest && active.interest !== (role.interest || "unmarked")) return false;
  if (active.lane && active.lane !== role.lane) return false;
  if (active.roleType && active.roleType !== role.roleType) return false;
  if (active.stage && active.stage !== stageOf(role)) return false;
  if (active.arrangement && active.arrangement !== arrangement(role)) return false;
  if (active.location && !searchable(role.location).includes(searchable(active.location.trim()))) return false;
  if (active.officeDays) {
    const days = maxOfficeDays(role);
    if (active.officeDays === "unknown") {
      if (days !== null) return false;
    } else if (days === null || (active.officeDays === "5" ? days < 5 : days > Number(active.officeDays))) {
      return false;
    }
  }
  if (!inDateRange(role.foundDate, active.foundFrom, active.foundTo)) return false;
  if (!inDateRange(role.deadline, active.deadlineFrom, active.deadlineTo)) return false;
  if (active.payCurrency && role.payCurrency !== active.payCurrency) return false;
  if (active.payCurrency || active.payMin || active.payMax) {
    if (!active.payCurrency) return false;
    const bounds = annualBounds(role);
    if (!bounds || (active.payMin && bounds[1] < Number(active.payMin)) || (active.payMax && bounds[0] > Number(active.payMax))) return false;
  }
  const terms = searchable(active.query).trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = searchable([role.title, role.company, role.lane, role.roleType, role.niche, role.location, role.workType, role.fit, role.notes].filter(Boolean).join(" "));
  return terms.every(term => haystack.includes(term));
}

function comparePriority(a, b) {
  return (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.id.localeCompare(b.id);
}

function sorted(roles) {
  const byInterest = ["high", "interested", "maybe", "unmarked", "pass"];
  const byStage = ["offer", "interview", "applied", "preparing", "not_applied", "unconfirmed", "rejected", "withdrawn"];
  const comparators = {
    priority: comparePriority,
    found: (a, b) => day(b.foundDate).localeCompare(day(a.foundDate)),
    deadline: (a, b) => (day(a.deadline) || "9999").localeCompare(day(b.deadline) || "9999"),
    pay: (a, b) => Number(!annualBounds(a))-Number(!annualBounds(b)) || (a.payCurrency || 'ZZZ').localeCompare(b.payCurrency || 'ZZZ') || ((annualBounds(b)?.[1] ?? -Infinity) - (annualBounds(a)?.[1] ?? -Infinity)),
    company: (a, b) => a.company.localeCompare(b.company) || a.title.localeCompare(b.title),
    interest: (a, b) => byInterest.indexOf(a.interest || "unmarked") - byInterest.indexOf(b.interest || "unmarked"),
    stage: (a, b) => byStage.indexOf(stageOf(a)) - byStage.indexOf(stageOf(b)),
  };
  const compare = comparators[sortControl.value];
  return [...roles].sort((a, b) => compare(a, b) || comparePriority(a, b));
}

function filterProblem(active) {
  const pairs = [
    ["payMin", "payMax", "The minimum pay exceeds the maximum pay.", Number],
    ["foundFrom", "foundTo", "The first date found is after the last date.", String],
    ["deadlineFrom", "deadlineTo", "The first deadline is after the last deadline.", String],
  ];
  let message = "";
  for (const [from, to, problem, cast] of pairs) {
    const invalid = !!active[from] && !!active[to] && cast(active[from]) > cast(active[to]);
    filterControl(to).setAttribute("aria-invalid", String(invalid));
    if (invalid && !message) message = problem;
  }
  if(!message && (active.payMin || active.payMax) && !active.payCurrency)message="Choose a currency before filtering annual base pay.";
  return message;
}

function updateQueue(useVisibleSelection = false) {
  updateExportButton();
  if (!state) {
    document.querySelector("#queue-count").textContent = busy ? "Loading roles…" : "Roles unavailable";
    return;
  }
  const active = readFilters();
  const problem = filterProblem(active);
  visible = problem ? [] : sorted(state.roles.filter(role => matches(role, active)));
  updateExportButton();
  const passCount = state.roles.filter(role => role.interest === "pass").length;
  const filterCount = Object.entries(active).filter(([key, value]) => key !== "query" && value).length;
  const counter = document.querySelector("#filter-count");
  counter.textContent = filterCount;
  counter.hidden = !filterCount;
  document.querySelector("#show-pass-label").textContent = "Show passed (" + passCount + ")";
  document.querySelector("#queue-count").textContent = visible.length + " of " + state.roles.length + " roles" + (!passVisibility() && passCount ? " · " + passCount + " passed hidden" : "");

  const stillListed = visible.some(role => role.id === selected);
  const exists = state.roles.some(role => role.id === selected);
  if (!exists || (!stillListed && !drafts.has(selected))) selected = visible[0]?.id ?? null;
  const scrollTop = rows.closest(".table-wrap").scrollTop;
  rows.replaceChildren(...visible.map(renderRow));
  rows.closest(".table-wrap").scrollTop = scrollTop;
  const empty = document.querySelector("#queue-empty");
  empty.textContent = problem || (!state.roles.length ? "No jobs yet. Ask your agent to run your first search." : "No roles match. Clear or adjust your filters.");
  empty.hidden = !!visible.length;
}

function tag(value, labels) {
  const badge = element("span", labels[value] || value, "tag");
  badge.dataset.tone = value;
  return badge;
}

function renderRow(role) {
  const tr = element("tr");
  tr.dataset.roleId = role.id;
  tr.classList.toggle("is-selected", role.id === selected);
  const roleCell = element("td");
  const primary = element("div", undefined, "role-cell");
  if (sortControl.value === "priority") {
    const grip = element("span", undefined, "drag-handle");
    grip.draggable = !busy && !conflict;
    grip.title = "Drag to reorder";
    grip.setAttribute("aria-hidden", "true");
    primary.append(grip);
  }
  const choose = button("", "role-select", () => selectRole(role.id, true));
  choose.setAttribute("aria-controls", "details");
  choose.setAttribute("aria-pressed", String(role.id === selected));
  choose.append(element("strong", role.title));
  choose.append(element("small", [role.company, role.lane].filter(Boolean).join(" · ")));
  primary.append(choose);
  roleCell.append(primary);
  const interest = element("td");
  const interestValue = drafts.get(role.id)?.interest ?? role.interest ?? "unmarked";
  const interestControl = selectInput("interest", interestValue, Object.entries(interests));
  interestControl.className = "row-interest";
  interestControl.dataset.tone = interestValue;
  interestControl.setAttribute("aria-label", "Interest for " + role.title + " at " + role.company);
  interestControl.title = drafts.get(role.id)?.interest !== undefined ? "Unsaved interest — review before saving" : "Change interest";
  interestControl.disabled = busy || conflict || !!session.pendingCopy;
  interestControl.addEventListener("change", () => { void changeInterest(role, interestControl.value); });
  interest.append(interestControl);
  const stage = element("td");
  stage.append(tag(stageOf(role), stages));
  const price = tablePay(role);
  const pay = element("td", price[0], "numeral pay-values");
  if (price.length > 1) pay.append(element("wbr"), price[1]);
  if (role.postedPay) pay.title = role.postedPay;
  const deadlineLabel = role.deadlineText?.trim() || (day(role.deadline) ? showDate(role.deadline) : "Unknown");
  const deadline = element("td", deadlineLabel, "numeral deadline-values");
  if (role.deadlineText) deadline.title = role.deadlineText;
  const today = localToday();
  const week = new Date(today);
  week.setUTCDate(week.getUTCDate() + 7);
  const date = day(role.deadline);
  if (date >= today && date <= week.toISOString().slice(0, 10)) deadline.classList.add("deadline-soon");
  tr.append(roleCell, interest, stage, pay, deadline);
  return tr;
}

async function changeInterest(role, value) {
  if (busy || conflict || session.pendingCopy) { render(); return; }
  const draft = { ...(drafts.get(role.id) || {}) };
  if (value === (role.interest || "unmarked")) {
    delete draft.interest;
    if (Object.keys(draft).length) drafts.set(role.id, draft);
    else drafts.delete(role.id);
    render();
    return;
  }
  draft.interest = value;
  drafts.set(role.id, draft);
  await mutate("patch", { id: role.id, changes: { interest: value } }, () => {
    const pending = drafts.get(role.id);
    if (pending) {
      delete pending.interest;
      if (!Object.keys(pending).length) drafts.delete(role.id);
    }
    displayNotice("Interest saved for " + role.company + ".");
  });
  rows.querySelector('[data-role-id="' + role.id + '"] .row-interest')?.focus({ preventScroll: true });
}

function selectRole(id, focusDetails = false) {
  selected = id;
  for (const row of rows.children) {
    const isSelected = row.dataset.roleId === id;
    row.classList.toggle("is-selected", isSelected);
    row.querySelector(".role-select").setAttribute("aria-pressed", String(isSelected));
  }
  renderDetails();
  details.scrollTop = 0;
  if (focusDetails && matchMedia("(max-width: 1100px)").matches) {
    const title = details.querySelector("h3");
    title?.focus({ preventScroll: true });
    details.scrollIntoView({ block: "start" });
  }
}

function safeLink(label, link, protocols = ["https:", "http:"]) {
  if (!link) return null;
  try {
    const url = new URL(link);
    if (!protocols.includes(url.protocol)) return null;
    const anchor = element("a", label);
    anchor.href = url.href;
    if (url.protocol !== "codex:") {
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
    }
    return anchor;
  } catch {
    return null;
  }
}

function fileLink(label, path) {
  if (!JobHuntFiles.safePath(path)) return null;
  const anchor=element("a",label);anchor.href="#";
  anchor.addEventListener("click",async event=>{
    event.preventDefault();
    if(!session.directory){displayNotice("Connect the Job Hunt folder to open this document, or ask your agent to open "+path+".");return;}
    try {
      const file=await JobHuntFiles.fileAt(session.directory,path);
      const suffix=path.split(".").at(-1).toLowerCase();
      const type=suffix==="pdf" ? "application/pdf" : ["md","txt","html","htm"].includes(suffix) ? "text/plain;charset=utf-8" : "application/octet-stream";
      const url=URL.createObjectURL(new Blob([await file.arrayBuffer()],{type}));
      const opened=element("a");opened.href=url;opened.target="_blank";opened.rel="noopener noreferrer";
      if(type==="application/octet-stream")opened.download=file.name;
      opened.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch(error){showRequestError(error);}
  });
  return anchor;
}

function groupLinks(links) {
  const group = element("div", undefined, "open-links");
  group.append(...links.filter(Boolean));
  return group;
}

function factList(entries) {
  const list = element("dl", undefined, "facts");
  for (const [label, value] of entries) {
    if (value !== null && value !== undefined && value !== "") list.append(element("dt", label), element("dd", value));
  }
  return list;
}

function detailSection(title, content, className = "") {
  const section = element("section", undefined, "detail-section " + className);
  if (title) section.append(element("h4", title));
  section.append(content);
  return section;
}

function versionSelect(role, selectedVersion) {
  const options = [["", "Versions unknown"], ...(role.resumeVersions || []).filter(version => version.status === "submitted").map(version => [version.id, version.label])];
  if (selectedVersion && !options.some(([id]) => id === selectedVersion)) options.push([selectedVersion, "Reconcile recorded version with agent"]);
  return options;
}

function wrappedControl(label, control, wide = false) {
  const wrapper = element("label", label, wide ? "full-width" : undefined);
  wrapper.append(control);
  return wrapper;
}

function input(name, value, type = "text", placeholder) {
  const control = element("input");
  control.name = name;
  control.type = type;
  control.value = value;
  if (placeholder) control.placeholder = placeholder;
  return control;
}

function selectInput(name, value, options) {
  const select = element("select");
  select.name = name;
  addOptions(select, options);
  select.value = value;
  return select;
}

function roleDefaults(role) {
  const app = role.application || {};
  return {
    interest: role.interest || "unmarked",
    notes: role.notes || "",
    status: stageOf(role),
    interviewOutcome: app.interviewOutcome || (interviewedRole(role) ? "reached" : "unknown"),
    submittedAt: day(app.submittedAt),
    firstInterviewAt: day(app.firstInterviewAt),
    responseAt: day(app.responseAt),
    source: app.source || "",
    resumeVersionId: app.resumeVersionId || "",
    versionLabel: "",
    versionPath: "",
    versionFamily: "",
  };
}

function renderEditor(role) {
  const form = element("form");
  const originals = roleDefaults(role);
  const draft = drafts.get(role.id) || {};
  const values = { ...originals, ...draft };
  const fields = element("div", undefined, "edit-fields");
  const notes = element("textarea");
  notes.name = "notes";
  notes.value = values.notes;
  notes.rows = 3;
  const dates = element("div", undefined, "full-width date-controls");
  dates.append(
    wrappedControl("Submitted", input("submittedAt", values.submittedAt, "date")),
    wrappedControl("First interview", input("firstInterviewAt", values.firstInterviewAt, "date")),
    wrappedControl("Response", input("responseAt", values.responseAt, "date")),
  );
  fields.append(
    wrappedControl("Interest", selectInput("interest", values.interest, Object.entries(interests))),
    wrappedControl("Application stage", selectInput("status", values.status, Object.entries(stages))),
    wrappedControl("Notes", notes, true),
    dates,
    wrappedControl("Interview outcome", selectInput("interviewOutcome", values.interviewOutcome, Object.entries(interviewOutcomes)), true),
    wrappedControl("Application source", input("source", values.source, "text", "Employer site, referral…"), true),
    wrappedControl("Résumé used", selectInput("resumeVersionId", values.resumeVersionId, versionSelect(role, values.resumeVersionId)), true),
  );

  fields.append(element("p", "Mark Applied only after submitting. Your agent records the exact submitted documents; until then their versions remain unknown.", "full-width"));
  const footer = element("div", undefined, "form-footer");
  const save = element("button", "Save changes", "save-button");
  save.type = "submit";
  const status = element("span");
  status.setAttribute("role", "status");
  const reset = button("Reset draft", "small-button", () => {
    drafts.delete(role.id);
    render();
    details.querySelector('select[name="interest"]')?.focus();
  });
  const updateActions = () => {
    const changed = drafts.has(role.id);
    save.disabled = !changed || busy || conflict || !!session.pendingCopy;
    reset.hidden = !changed || busy;
    status.textContent = changed ? "Unsaved changes" : "";
  };
  updateActions();
  footer.append(save, reset, status);
  form.append(fields, footer);

  for (const control of form.elements) {
    if (control.name) control.disabled = busy || !!session.pendingCopy;
  }
  form.addEventListener("input", event => {
    const { name, value } = event.target;
    if (!Object.hasOwn(originals, name)) return;
    if (value === originals[name]) delete draft[name];
    else draft[name] = value;
    if (Object.keys(draft).length) drafts.set(role.id, draft);
    else drafts.delete(role.id);
    if (name === "interest") {
      const rowInterest = rows.querySelector('[data-role-id="' + role.id + '"] .row-interest');
      if (rowInterest) {
        rowInterest.value = value;
        rowInterest.dataset.tone = value;
        rowInterest.title = draft.interest !== undefined ? "Unsaved interest — review before saving" : "Change interest";
      }
    }
    updateActions();
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const pending = drafts.get(role.id);
    if (!pending) return;
    const payload = {};
    for (const key of ["interest", "notes"]) {
      if (Object.hasOwn(pending, key)) payload[key] = pending[key];
    }
    const application = {};
    for (const key of ["status", "interviewOutcome", "submittedAt", "firstInterviewAt", "responseAt", "source", "resumeVersionId"]) {
      if (Object.hasOwn(pending, key)) application[key] = key==="source" ? pending[key] : pending[key] || null;
    }
    if (Object.keys(application).length) payload.application = application;
    void mutate("patch", {id:role.id,changes:payload}, () => {
      drafts.delete(role.id);
      displayNotice("Changes saved for " + role.company + ".");
    });
  });
  return form;
}

function renderDetails() {
  const scrollTop = details.scrollTop;
  details.replaceChildren();
  const role = state?.roles.find(candidate => candidate.id === selected);
  if (!role) {
    details.append(element("p", state ? "Select a role to see its details." : "Role details will appear here.", "empty"));
    return;
  }
  const header = element("header", undefined, "detail-header");
  const title = element("h3", role.title);
  title.tabIndex = -1;
  header.append(element("p", [role.company, role.lane].filter(Boolean).join(" · "), "detail-context"), title);
  if (role.niche) header.append(element("p", role.niche, "detail-niche"));

  const rank = element("div", undefined, "detail-priority");
  if (role.priority) rank.append(element("span", "Priority " + (role.rank ?? "—") + " · " + role.priority));
  if (sortControl.value === "priority") {
    const moves = element("div", undefined, "move-controls");
    const index = visible.findIndex(candidate => candidate.id === role.id);
    const raise = button("↑ Move up", "move-button", () => reorder(role.id, visible[index - 1]?.id, false, "up"));
    const lower = button("↓ Move down", "move-button", () => reorder(role.id, visible[index + 1]?.id, true, "down"));
    raise.disabled = busy || conflict || index < 1;
    lower.disabled = busy || conflict || index < 0 || index >= visible.length - 1;
    raise.dataset.direction = "up";
    lower.dataset.direction = "down";
    moves.append(raise, lower);
    rank.append(moves);
  }
  if (rank.childElementCount) header.append(rank);
  const materials = role.materials || [];
  const brief = materials.find(item => item.linkKind==="posting_brief");
  const archive = materials.find(item => item.linkKind==="posting_snapshot");
  const postingLink=JobHuntFiles.postingLink(role);
  const quickLinks = groupLinks([
    safeLink(postingLink.label, postingLink.url),
    fileLink("Saved posting", archive?.path),
    fileLink("Posting brief", brief?.path),
    safeLink("Application chat", role.chatUrl, ["codex:", "https:", "http:"]),
    ...(role.quickLinks || []).map(link => {
      const anchor=fileLink(link.label.split(" · ")[0],link.path);
      if(anchor){anchor.title=link.label;anchor.setAttribute("aria-label",link.label);}
      return anchor;
    }),
  ]);
  const handoff = button("Copy preparation prompt", "secondary", async () => {
    const prompt = `Use the job-hunt skill with private workspace ${JSON.stringify(state.workspacePath)} (workspace ID ${state.workspaceId}) to prepare job ${role.id} (${role.company} — ${role.title}). Read current files and review status before drafting; create a focused job conversation if supported.`;
    try { await navigator.clipboard.writeText(prompt); displayNotice("Preparation prompt copied. Paste it into your agent."); }
    catch { displayNotice(prompt); }
  });
  quickLinks.append(handoff);
  if (quickLinks.childElementCount) header.append(quickLinks);
  details.append(header);

  const facts = factList([
    ["Found", day(role.foundDate) && showDate(role.foundDate)],
    ["Posted", day(role.postedDate) && showDate(role.postedDate)],
    ["Deadline", role.deadlineText || (day(role.deadline) && showDate(role.deadline))],
    ["Pay", role.postedPay],
    ["Location", role.location],
    ["Work type", role.workType],
    ["Posting check", role.postingCheck],
    ["Availability", role.availability],
    ["Review", role.reviewNeeded ? "Review current profile, posting and document versions" : null],
  ]);
  const editor = renderEditor(role);
  details.append(detailSection("My tracking", editor));
  if (facts.childElementCount) details.append(detailSection("Posting details", facts));
  const research = factList([["Fit", role.fit], ["Next action", role.nextAction]]);
  if (research.childElementCount) details.append(detailSection("Screening", research, "research"));
  const files = element("ul", undefined, "assets");
  const paths = new Set();
  const currentIds = new Set(Object.values(role.currentDocuments || {}));
  const documents = [...(role.documentVersions || [])].reverse().sort((a, b) => Number(currentIds.has(b.id)) - Number(currentIds.has(a.id)));
  for (const item of [...documents, ...(role.resumeVersions || []), ...materials]) {
    if (!item.path || paths.has(item.path)) continue;
    const link = fileLink(item.label || item.path, item.path);
    if (link) {
      const row = element("li");
      row.append(link);
      files.append(row);
      paths.add(item.path);
    }
  }
  if (files.childElementCount) {
    const fileSection = detailSection("Files", files);
    fileSection.id = "role-files";
    quickLinks.append(Object.assign(element("a", "Files"), { href: "#role-files" }));
    if (!quickLinks.isConnected) header.append(quickLinks);
    details.append(fileSection);
  }
  details.scrollTop = scrollTop;
}

function reorder(id, targetId, after, direction) {
  if (sortControl.value !== "priority" || !targetId || id === targetId || busy || conflict) return;
  const ordered = [...state.roles].sort(comparePriority).filter(role => role.id !== id);
  const position = ordered.findIndex(role => role.id === targetId);
  if (position < 0) return;
  const beforeId = ordered[position + Number(after)]?.id ?? null;
  void mutate("reorder", { id, beforeId }, () => {
    displayNotice("Priority order saved.");
    if (direction) {
      requestAnimationFrame(() => {
        const control = details.querySelector('[data-direction="' + direction + '"]');
        if (control && !control.disabled) control.focus({ preventScroll: true });
        else details.querySelector(".move-button:not(:disabled)")?.focus({ preventScroll: true });
      });
    }
  });
}

function clearDrop() {
  for (const row of rows.querySelectorAll(".drop-before, .drop-after, .dragging")) {
    row.classList.remove("drop-before", "drop-after", "dragging");
  }
  draggedId = null;
}

function dropPosition(event, row) {
  const rect = row.getBoundingClientRect();
  return event.clientY >= rect.top + rect.height / 2;
}

rows.addEventListener("dragstart", event => {
  if (!event.target.closest(".drag-handle") || busy || conflict || sortControl.value !== "priority") {
    event.preventDefault();
    return;
  }
  const row = event.target.closest("tr");
  draggedId = row.dataset.roleId;
  row.classList.add("dragging");
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", draggedId);
  event.dataTransfer.setDragImage(row, 20, 20);
});

rows.addEventListener("dragover", event => {
  const row = event.target.closest("tr");
  if (!draggedId || !row) return;
  for (const other of rows.querySelectorAll(".drop-before, .drop-after")) {
    other.classList.remove("drop-before", "drop-after");
  }
  if (draggedId === row.dataset.roleId) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
  row.classList.add(dropPosition(event, row) ? "drop-after" : "drop-before");
});

rows.addEventListener("drop", event => {
  const row = event.target.closest("tr");
  if (!draggedId || !row) return;
  event.preventDefault();
  const id = draggedId;
  clearDrop();
  reorder(id, row.dataset.roleId, dropPosition(event, row));
});

rows.addEventListener("dragend", clearDrop);

function appliedRole(role) {
  return Boolean(role.application?.submittedAt) || interviewedRole(role) || ["applied", "offer", "rejected"].includes(stageOf(role)) ||
    (role.submissions || []).some(record => ["candidate_report", "observed_confirmation"].includes(record.evidence?.kind));
}

function interviewedRole(role) {
  return role.application?.interviewOutcome === "reached" || Boolean(role.application?.firstInterviewAt) || stageOf(role) === "interview";
}

function countBy(items, keyOf) {
  const counts = new Map();
  for (const item of items) {
    const key = keyOf(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

function countText(count, singular, plural = singular + "s") {
  return count + " " + (count === 1 ? singular : plural);
}

function analysisSection(title, wide = false) {
  const section = element("section", undefined, "analysis-section" + (wide ? " wide" : ""));
  section.append(element("h3", title));
  return section;
}

function barChart(entries) {
  const chart = element("ul", undefined, "chart");
  const maximum = Math.max(1, ...entries.map(([, count]) => count));
  for (const [label, count] of entries) {
    const row = element("li");
    const legend = element("span", undefined, "chart-label");
    legend.append(element("span", label), element("strong", count));
    const track = element("span", undefined, "chart-track");
    track.setAttribute("aria-hidden", "true");
    const bar = element("span", undefined, "chart-bar");
    bar.style.width = 100 * count / maximum + "%";
    track.append(bar);
    row.append(legend, track);
    chart.append(row);
  }
  return chart;
}

function salaryBand(role) {
  const annual = annualBounds(role);
  if (!annual) return "Annual range unavailable";
  const currency = role.payCurrency;
  if (annual[0] < 150000) return `${currency} under 150k`;
  if (annual[0] < 200000) return `${currency} 150k to 199k`;
  if (annual[0] < 250000) return `${currency} 200k to 249k`;
  if (annual[0] < 300000) return `${currency} 250k to 299k`;
  return `${currency} 300k and up`;
}

function renderFunnel(roles, applications) {
  const section = analysisSection("Application funnel", true);
  const interviews = applications.filter(interviewedRole).length;
  const offers = applications.filter(role => stageOf(role) === "offer").length;
  const known = applications.filter(role => interviewedRole(role) || role.application?.interviewOutcome === "not_reached").length;
  const funnel = element("div", undefined, "funnel");
  for (const [label, value] of [["Roles found", roles.length], ["Applied", applications.length], ["Interviews", interviews], ["Offers", offers]]) {
    const metric = element("div", undefined, "funnel-metric");
    metric.append(element("strong", value), element("span", label));
    funnel.append(metric);
  }
  let summary = "No confirmed submissions recorded.";
  if (known) summary = "Interview rate " + Math.round(100 * interviews / known) + "% across " + countText(known, "known interview outcome") + ".";
  else if (applications.length) summary = "No confirmed interview outcomes yet.";
  section.append(element("p", summary, "muted"), funnel);
  return section;
}

function renderFamilies(families, roles, applications) {
  const section = analysisSection("Résumé families", true);
  if (!families.length) {
    section.append(element("p", "No résumé families are recorded.", "muted"));
    return section;
  }
  const list = element("ul", undefined, "family-list");
  for (const family of families) {
    const familyApplications = applications.filter(role =>
      role.resumeVersions?.some(version => version.id === role.application?.resumeVersionId && version.family === family.id && JobHuntFiles.submittedVersion(role, version)));
    const interviewCount = familyApplications.filter(interviewedRole).length;
    const item = element("li");
    const title = element("div", undefined, "family-top");
    const examples = family.examples || [];
    const relatedVersions = roles.flatMap(role => (role.resumeVersions || []).filter(version => version.family === family.id));
    const sampleCount = new Set([...examples, ...relatedVersions].map(sample => sample.path).filter(Boolean)).size;
    title.append(element("strong", family.label), element("span", countText(sampleCount, "sample")));
    item.append(title, element("small", countText(familyApplications.length, "application") + " · " + countText(interviewCount, "interview")));
    const links = groupLinks(examples.map(example => fileLink(example.label, example.path)));
    if (links.childElementCount) item.append(links);
    list.append(item);
  }
  section.append(list);
  return section;
}

function renderRecent(roles) {
  const section = analysisSection("Pending and unknown outcomes", true);
  const pending = roles.filter(role => stageOf(role) === "applied" && !role.application?.responseAt);
  const unknown = roles.filter(role => stageOf(role) === "unconfirmed" && role.interest !== "pass");
  const recentDate = role => day(role.application?.submittedAt) || day(role.foundDate);
  const recent = [...pending, ...unknown].sort((a, b) => recentDate(b).localeCompare(recentDate(a)) || comparePriority(a, b)).slice(0, 8);
  section.append(element("p", countText(pending.length, "awaiting a response", "awaiting a response") + " · " + unknown.length + " unconfirmed among roles still under consideration.", "muted"));
  if (!recent.length) return section;
  const list = element("ul", undefined, "recent");
  for (const role of recent) {
    const entry = element("li");
    const link = button(role.company + " · " + role.title, "", () => {
      const sort = sortControl.value;
      filters.reset();
      sortControl.value = sort;
      if (role.interest === "pass") showPass.checked = true;
      activeView("roles");
      render();
      selectRole(role.id, true);
      if (!matchMedia("(max-width: 900px)").matches) details.querySelector("h3")?.focus();
    });
    const date = recentDate(role);
    const status = stageOf(role) === "applied" ? "Awaiting response" : "Submission unconfirmed";
    entry.append(link, element("small", status + (date ? " · " + showDate(date) : "")));
    list.append(entry);
  }
  section.append(list);
  return section;
}

function renderAnalytics() {
  const content = document.querySelector("#analytics-content");
  if (!state) {
    document.querySelector("#analytics-count").textContent = "Tracker data unavailable";
    content.replaceChildren();
    return;
  }
  const { roles, resumeFamilies } = state;
  document.querySelector("#analytics-count").textContent = countText(roles.length, "tracked role") + " across all stages and interest levels";
  const applications = roles.filter(appliedRole);
  const laneCounts = [...countBy(roles, role => role.lane || "Unspecified")].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const salaryCounts = countBy(roles, salaryBand);
  const arrangementCounts = countBy(roles, arrangement);
  const lane = analysisSection("Roles by job group");
  lane.append(barChart(laneCounts));
  const pay = analysisSection("Posted annual pay");
  pay.append(element("p", "Groups use the low end of the posted range.", "muted"), barChart([...salaryCounts].sort()));
  const work = analysisSection("Work arrangement");
  work.append(barChart(arrangementLabels.map(label => [label, arrangementCounts.get(label) || 0])));
  content.replaceChildren(lane, pay, work, renderFunnel(roles, applications), renderFamilies(resumeFamilies || [], roles, applications), renderRecent(roles));
}

function activeView(nextView) {
  view = nextView;
  for (const switcher of document.querySelectorAll("[data-view]")) {
    if (switcher.dataset.view === view) switcher.setAttribute("aria-current", "page");
    else switcher.removeAttribute("aria-current");
  }
  document.querySelector("#roles-view").hidden = view !== "roles";
  document.querySelector("#analytics-view").hidden = view !== "analytics";
  if (view === "analytics") renderAnalytics();
}

function render(selectVisible = false) {
  updateQueue(selectVisible);
  renderDetails();
  if (view === "analytics") renderAnalytics();
}

function preventDraftLoss(event) {
  if (drafts.size || session.pendingCopy) { event.preventDefault(); event.returnValue=""; }
}

document.querySelectorAll("[data-view]").forEach(control => {
  control.addEventListener("click", () => activeView(control.dataset.view));
});
document.querySelector("#toggle-filters").addEventListener("click", event => {
  const advanced = document.querySelector("#advanced-filters");
  advanced.hidden = !advanced.hidden;
  event.currentTarget.setAttribute("aria-expanded", String(!advanced.hidden));
});
document.querySelector("#clear-filters").addEventListener("click", () => {
  const sort = sortControl.value;
  filters.reset();
  sortControl.value = sort;
  render(true);
});
filters.addEventListener("submit", event => event.preventDefault());
filters.addEventListener("input", () => render(true));
showPass.addEventListener("input", () => render(true));
reloadButton.addEventListener("click", load);
document.querySelector("#export-csv").addEventListener("click",downloadCSV);
document.querySelector("#dismiss-notice").addEventListener("click", () => displayNotice(""));
window.addEventListener("beforeunload", preventDraftLoss);
window.addEventListener("focus", refreshInBackground);
document.addEventListener("visibilitychange", refreshInBackground);
window.setInterval(refreshInBackground, 30000);

document.querySelector("#open-workspace").addEventListener("click",openWorkspace);
document.querySelector("#refresh-file").addEventListener("click",load);
document.querySelector("#open-file-copy").addEventListener("click",()=>{
  if(drafts.size && !window.confirm("Your draft is not saved. Open a file and discard that draft?"))return;
  document.querySelector("#choose-file").click();
});
document.querySelector("#download-pending").addEventListener("click",()=>{if(session.pendingCopy)downloadCopy(session.pendingCopy.text);});
document.querySelector("#clear-pending").addEventListener("click",async()=>{
  if(!session.pendingCopy || !window.confirm("Clear the pending handoff? Do this only after your agent has reconciled it, or if you want to discard those exported edits."))return;
  session.pendingCopy=null;state=session.view;conflict=false;updateConnection();fillFilters();render();displayNotice("Reopen or refresh the saved tracker to see the agent's reconciled changes.");
});
document.querySelector("#choose-file").addEventListener("change",async event=>{
  const file=event.target.files[0];if(!file)return;
  try{await session.openFile(file);drafts.clear();selected=null;conflict=false;state=session.view;updateConnection();fillFilters();render();displayNotice("");}
  catch(error){showRequestError(error);}finally{event.target.value="";}
});
async function initialize(){
  state={schemaVersion:1,workspaceId:"",revision:0,roles:[],resumeFamilies:[]};
  fillFilters();render();
  if(session.remote){
    busy=true;try{await session.refresh();state=session.view;fillFilters();render();}catch(error){showRequestError(error);}finally{busy=false;updateConnection();render();}return;
  }
  const snapshot=document.querySelector("#job-hunt-data")?.textContent.trim();
  if(snapshot){try{state=await session.openSnapshot(snapshot);fillFilters();render();}catch(error){showRequestError(error);}}
  updateConnection();
}
void initialize();
