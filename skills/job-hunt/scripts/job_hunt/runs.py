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


def start_run(root: Path, now: datetime) -> dict:
    when=clock(now);require_confirmed(root);state=load_state(root)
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
    if report.get('status') not in ('completed','partial','interrupted'):raise ValidationError('Declare completed, partial or interrupted.')
    def apply(s):
        run=require_token(s,token,when)
        s.setdefault('runs',[]).append({**{k:v for k,v in run.items() if k!='token'},**report,'finishedAt':when.isoformat()})
        s['runs']=s['runs'][-100:];s['activeResearchRun']=None
    return update_state(root,state['revision'],apply)
