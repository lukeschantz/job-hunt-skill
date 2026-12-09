"""Reviewed career evidence and explicit search preferences."""
import copy
import hashlib
import json
from pathlib import Path
import re
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from .store import ValidationError, read_json, atomic_json, workspace_lock, safe_path
from .workspace import utcnow


def fingerprint(value):
    data = json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False).encode()
    return hashlib.sha256(data).hexdigest()


def validate_profile(profile: dict) -> list[dict]:
    issues = []
    if not isinstance(profile, dict) or not isinstance(profile.get('facts'), list):
        return [{'path':'facts','message':'Provide a fact list.'}]
    ids = set()
    for index, fact in enumerate(profile['facts']):
        if not isinstance(fact, dict) or not fact.get('id') or fact['id'] in ids:
            issues.append({'path':f'facts/{index}','message':'Fact needs a unique ID.'}); continue
        ids.add(fact['id'])
        if not isinstance(fact.get('text'), str) or not fact['text'].strip():
            issues.append({'path':fact['id'],'message':'Fact needs exact text.'})
        if fact.get('status') not in ('source_claim','candidate_confirmed','uncertain') or not isinstance(fact.get('sources'),list) or not fact['sources']:
            issues.append({'path':fact['id'],'message':'Fact needs source IDs and an uncertainty/confirmation status.'})
    return issues


def confirm_profile(root: Path, reviewed: dict, source_refs: list[dict]) -> dict:
    issues = validate_profile(reviewed)
    if issues or reviewed.get('confirmed') is not True:
        raise ValidationError('Candidate review is required: '+json.dumps(issues))
    with workspace_lock(root):
        old = read_json(safe_path(root,'candidate/profile.json'))
        if reviewed.get('revision') != old.get('revision',0):
            raise ValidationError('Profile revision changed or was omitted; read and reconcile the current profile before confirming.')
        view = safe_path(root,'candidate/career-record.md')
        if view.exists():
            current_view = hashlib.sha256(view.read_bytes()).hexdigest()
            if current_view != old.get('viewHash') and reviewed.get('reconcileViewHash') != current_view:
                raise ValidationError('Career-record view has edits; reconcile them and acknowledge its current hash before regenerating.')
        sources = {s['id']:s for s in old.get('sources',[]) + source_refs if isinstance(s,dict) and isinstance(s.get('id'),str)}
        if any(any(ref not in sources for ref in f['sources']) for f in reviewed['facts']):
            raise ValidationError('Every fact source must be registered.')
        semantic = {'name':reviewed.get('name'),'facts':copy.deepcopy(reviewed['facts']),'sources':list(sources.values())}
        if not isinstance(semantic['name'],str) or not semantic['name'].strip():raise ValidationError('Confirm a professional name.')
        result = {'schemaVersion':1,**semantic,'confirmed':True,'revision':old.get('revision',0)+1,'updatedAt':utcnow(),'fingerprint':fingerprint(semantic),'history':old.get('history',[])}
        if old.get('confirmed'):result['history'].append({k:v for k,v in old.items() if k not in ('history','viewHash')})
        markdown = '# Career record\n\nReviewed profile revision '+str(result['revision'])+'\n\n'+semantic['name']+'\n\n'
        markdown += '\n'.join('- '+f['id']+': '+f['text']+' ['+f['status']+'; sources: '+', '.join(f['sources'])+']' for f in semantic['facts'])+'\n'
        result['viewHash'] = hashlib.sha256(markdown.encode()).hexdigest()
        # Store profile first; a view-write failure is detectable and never silently reconciled.
        atomic_json(safe_path(root,'candidate/profile.json'),result)
        view.write_text(markdown,encoding='utf-8')
        view.chmod(0o600)
        return result


def write_preferences(root: Path, preferences: dict) -> dict:
    if preferences.get('confirmed') is not True:raise ValidationError('Confirm the search preferences first.')
    for key in ('roleFamilies','locations'):
        if not isinstance(preferences.get(key),list) or not all(isinstance(v,str) for v in preferences[key]):raise ValidationError(f'{key} must be a list of chosen values.')
    pay = preferences.get('compensation')
    if pay is not None:
        if not isinstance(pay,dict) or not re.fullmatch(r'[A-Z]{3}',pay.get('currency','')) or pay.get('period') not in ('annual','monthly','hourly') or pay.get('basis') not in ('base','ote','total','unknown'):
            raise ValidationError('Amounts need currency, period and base/OTE/total/unknown basis.')
        for key in ('minimum','target'):
            value=pay.get(key)
            if value is not None and (type(value) not in (int,float) or value<0):raise ValidationError('Pay amounts must be nonnegative numbers or null.')
    schedule = preferences.get('schedule')
    if schedule:
        if not isinstance(schedule,dict) or schedule.get('cadence') not in ('manual','daily','weekly','weekdays','custom'):raise ValidationError('Choose a cadence.')
        try:ZoneInfo(schedule['timezone'])
        except (KeyError,ValueError,ZoneInfoNotFoundError):raise ValidationError('Choose an explicit IANA timezone.')
    result={'schemaVersion':1,**copy.deepcopy(preferences),'updatedAt':utcnow()}
    fingerprint(result)
    with workspace_lock(root):atomic_json(safe_path(root,'candidate/preferences.json'),result)
    return result
