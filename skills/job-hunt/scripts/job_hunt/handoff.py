"""Portable context and reviewed packets; native actions belong to the host."""
import copy
from pathlib import Path
from urllib.parse import urlsplit
from .store import ValidationError, read_json, safe_path, load_state, update_state
from .documents import find_role, current_review
from .workspace import utcnow

HOSTS=('codex','claude-code')

def host_capabilities(root,host):
    if host not in HOSTS:raise ValidationError('Choose codex or claude-code.')
    return read_json(safe_path(root,'workspace.json')).get('capabilities',{}).get(host,{})


def build_job_handoff(root: Path, job_id: str, host: str) -> dict:
    capabilities=host_capabilities(root,host);state=load_state(root);role=find_role(state,job_id)
    link=role.get('hostLinks',{}).get(host,{})
    prompt=f'''Use the job-hunt skill with private workspace {Path(root).resolve()} to prepare job {job_id}: {role['company']} — {role['title']}.
Read candidate/profile.json, candidate/career-record.md, candidate/preferences.json, search/sources.json and this job in tracker.json. Read the actual recorded posting snapshots and current file versions. Reconcile candidate corrections, preserve notes/rank/status, and distinguish verified terms from unknowns. Prepare a supported resume, cover letter and answers, then show concrete versions for review. Do not infer applied status or submission permission. Create/select the user's Job Hunt project and a focused conversation only using supported host actions; otherwise guide the user and reuse this handoff.'''
    return {'workspaceId':state['workspaceId'],'jobId':job_id,'host':host,'conversationAction':'native_available' if capabilities.get('conversations')=='available' else 'guided','conversationLink':link.get('url'),'sessionId':link.get('sessionId'),'prompt':prompt,'posting':role['url'],'availability':role.get('availability','unverified'),'reviewCurrent':current_review(root,role),'submissionAuthorized':False}


def record_host_link(root: Path, job_id: str, host: str, link: dict) -> dict:
    host_capabilities(root,host)
    if link.get('verified') is not True or not link.get('source') or not (link.get('id') or link.get('sessionId')):raise ValidationError('Record an actual tool receipt or user-confirmed session, not a proposed link.')
    url=link.get('url')
    if url:
        p=urlsplit(url);allowed=('http','https','codex') if host=='codex' else ('http','https')
        if p.scheme not in allowed or (p.scheme in ('http','https') and (not p.netloc or p.username or p.password)):raise ValidationError('Unsupported conversation URL; do not invent a host deep link.')
    state=load_state(root)
    def apply(s):
        role=find_role(s,job_id);role.setdefault('hostLinks',{})[host]={**copy.deepcopy(link),'recordedAt':utcnow()}
        if url:role['chatUrl']=url
    return update_state(root,state['revision'],apply)


def autofill_packet(root: Path, job_id: str, host: str) -> dict:
    capabilities=host_capabilities(root,host);role=find_role(load_state(root),job_id)
    if not current_review(root,role) or not role['review'].get('readyForAutofill'):
        raise ValidationError('Review exact current export files and answers before autofill.')
    if role.get('availability')!='verified_listing':raise ValidationError('Recheck the employer application route before autofill.')
    return {'jobId':job_id,'host':host,'mode':'supported_browser' if capabilities.get('browser')=='available' else 'manual_handoff','posting':role['url'],'documents':copy.deepcopy(role['review']['documents']),'answers':copy.deepcopy(role['review']['answers']),'submissionAuthorized':False,'next':'Read the actual form; fill only reviewed values; hand off new/unknown fields and stop before Submit.'}
