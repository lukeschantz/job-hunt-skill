"""Research leases prevent overlapping agents without blocking browser edits."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4
from .store import ValidationError, load_state, update_state, read_json, safe_path


def clock(value=None):
    value=value or datetime.now(timezone.utc)
    if value.tzinfo is None:raise ValidationError('Use timezone-aware run times.')
    return value


def require_token(state, token, now=None):
    current=state.get('activeResearchRun');when=clock(now)
    if not current or current['token']!=token or datetime.fromisoformat(current['expiresAt'])<=when:
        raise ValidationError('Research lease expired or was replaced; start a fresh run before importing.')
    return current


def require_confirmed(root):
    for relative in ('candidate/profile.json','candidate/preferences.json','search/sources.json'):
        if read_json(safe_path(root,relative)).get('confirmed') is not True:
            raise ValidationError('Review profile, preferences and source strategy before research.')


def start_run(root: Path, now: datetime, *, scheduled=False) -> dict:
    when=clock(now);require_confirmed(root)
    if scheduled and not schedule_is_current(root):raise ValidationError("Schedule receipt is missing/stale; verify native setup before unattended research.")
    state=load_state(root)
    run={'id':str(uuid4()),'token':str(uuid4()),'startedAt':when.isoformat(),'expiresAt':(when+timedelta(minutes=15)).isoformat()}
    def apply(s):
        prior=s.get('activeResearchRun')
        if prior and datetime.fromisoformat(prior['expiresAt'])>when:raise ValidationError('Another research run is active; skipped overlap.')
        if prior:s.setdefault('runs',[]).append({k:v for k,v in {**prior,'status':'interrupted'}.items() if k!='token'})
        s['activeResearchRun']=run
    updated=update_state(root,state['revision'],apply)
    return {**run,'revision':updated['revision']}


def renew_run(root: Path, token: str, now: datetime) -> dict:
    when=clock(now);state=load_state(root)
    def apply(s):require_token(s,token,when)['expiresAt']=(when+timedelta(minutes=15)).isoformat()
    updated=update_state(root,state['revision'],apply)
    return {**updated['activeResearchRun'],'revision':updated['revision']}


def finish_run(root: Path, token: str, report: dict, *, now=None) -> dict:
    when=clock(now);state=load_state(root)
    coverage=report.get('coverage',[])
    if not isinstance(coverage,list) or any(not isinstance(c,dict) or not c.get('sourceId') or c.get('outcome') not in ('success','blocked','error','manual_only','unavailable') for c in coverage):raise ValidationError('Provide actual source coverage and outcomes.')
    if report.get('status')=='completed' and not coverage:raise ValidationError('A completed search needs source coverage; otherwise report partial/interrupted.')
    if set(report)-{'status','coverage','summary','changes','warnings'}:raise ValidationError('Unexpected run report fields.')
    if report.get('status') not in ('completed','partial','interrupted'):raise ValidationError('Declare completed, partial or interrupted.')
    def apply(s):
        run=require_token(s,token,when)
        s.setdefault('runs',[]).append({**{k:v for k,v in run.items() if k!='token'},**report,'finishedAt':when.isoformat()})
        s['runs']=s['runs'][-100:];s['activeResearchRun']=None
    return update_state(root,state['revision'],apply)


def schedule_prompt(root: Path, host: str) -> dict:
    from .handoff import host_capabilities
    require_confirmed(root);host_capabilities(root,host)
    preferences=read_json(safe_path(root,'candidate/preferences.json'));schedule=preferences.get('schedule')
    if not schedule or schedule.get('cadence')=='manual':raise ValidationError('Choose an explicit recurring cadence/timezone/effort first.')
    prompt=f"""Use the job-hunt skill with private workspace {Path(root).resolve()}.
This is a research-only run. Read current candidate/profile.json, candidate/preferences.json and search/sources.json; follow the skill research reference. Check the stored schedule receipt and run research-start --scheduled. If setup is stale or another run is active, report that state without overlapping work. Renew the 15-minute lease at batch boundaries. Check interested jobs/deadlines and pending sources, then approved source/role-family coverage within the user's effort limit. Save exact source evidence and posting snapshots; import a whitelisted update using the run token/current revision. Preserve personal notes, ranks, interests, answers, submitted versions and application outcomes. Report blocked/manual-only sources separately from zero results, finish with actual coverage, and follow notification preferences. Do not apply, submit, create accounts, contact anyone or publish."""
    return {'status':'prompt_only','host':host,'requestedSchedule':schedule,'prompt':prompt,'next':'User reviews this prompt/cadence; create through supported native host controls and record the actual receipt.'}


def record_schedule(root: Path, receipt: dict) -> dict:
    from .handoff import host_capabilities
    from .profile import fingerprint
    host_capabilities(root,receipt.get('host'))
    allowed={'prompt_only','guided_pending','verified_native','failed'}
    if receipt.get('status') not in allowed:raise ValidationError('Declare the actual schedule setup state.')
    request=read_json(safe_path(root,'candidate/preferences.json')).get('schedule')
    if receipt['status']=='verified_native':
        require_confirmed(root)
        if not request or request.get('cadence')=='manual' or not receipt.get('nativeId') or not receipt.get('evidence') or receipt.get('confirmedOptIn') is not True:raise ValidationError('Native setup needs explicit opt-in, requested schedule and actual host ID/evidence.')
    state=load_state(root)
    def apply(s):
        if s.get('schedule'):s.setdefault('scheduleHistory',[]).append(s['schedule'])
        s['schedule']={**receipt,'requestedSchedule':request,'scheduleFingerprint':fingerprint(request),'recordedAt':clock().isoformat()}
    return update_state(root,state['revision'],apply)


def schedule_is_current(root: Path) -> bool:
    from .profile import fingerprint
    receipt=load_state(root).get('schedule',{})
    current=read_json(safe_path(root,'candidate/preferences.json')).get('schedule')
    return bool(current and current.get('cadence')!='manual' and receipt.get('status')=='verified_native' and receipt.get('confirmedOptIn') is True and receipt.get('nativeId') and receipt.get('scheduleFingerprint')==fingerprint(current))
