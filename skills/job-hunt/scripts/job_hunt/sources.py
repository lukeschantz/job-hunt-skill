"""Candidate-free source catalog, private selection and honest access health."""
import copy
from pathlib import Path
from urllib.parse import urlsplit
from .store import ValidationError, read_json, atomic_json, workspace_lock, safe_path
from .workspace import SKILL_ROOT


def public_url(value):
    if not isinstance(value,str):return False
    p=urlsplit(value)
    return p.scheme in ('http','https') and bool(p.netloc) and not p.username and not p.password


def validate_catalog(catalog: dict) -> list[dict]:
    if not isinstance(catalog,dict) or catalog.get('schemaVersion')!=1 or not isinstance(catalog.get('sources'),list):return [{'message':'Unsupported source catalog.'}]
    issues=[];ids=set()
    for s in catalog['sources']:
        if not isinstance(s,dict) or not isinstance(s.get('id'),str) or not s['id'] or s['id'] in ids:
            issues.append({'message':'Source IDs must be unique.'});continue
        ids.add(s['id'])
        if not public_url(s.get('url')) or not s.get('name') or not s.get('employerScope') or not s.get('kind'):issues.append({'id':s['id'],'message':'Source needs name, safe URL, kind and employer scope.'})
        if any(not isinstance(s.get(k),list) for k in ('roleFamilies','industries','regions','queryHints')):issues.append({'id':s['id'],'message':'Coverage and query hints must be lists.'})
        if s.get('access') not in ('public','login','membership','unknown') or s.get('retrieval') not in ('public_page','public_api','browser_manual','unverified'):issues.append({'id':s['id'],'message':'Declare access and retrieval method.'})
        if s.get('retrieval')=='public_api' and (not s.get('verifiedAt') or not s.get('verificationNote')):issues.append({'id':s['id'],'message':'An API/feed requires observed verification, not a guessed URL.'})
    return issues


def load_catalog():return read_json(SKILL_ROOT/'assets/source-catalog.json')


def select_sources(catalog: dict, selection: dict) -> list[dict]:
    combined={'schemaVersion':1,'sources':catalog.get('sources',[])+selection.get('privateSources',[])}
    errors=validate_catalog(combined)
    if errors or selection.get('confirmed') is not True:raise ValidationError('Review source strategy first: '+str(errors))
    known={s['id']:s for s in combined['sources']};rows=[];seen=set()
    for chosen in selection.get('selections',[]):
        key=chosen.get('sourceId')
        if key not in known or key in seen:raise ValidationError('Unknown or duplicate source selection.')
        seen.add(key)
        if type(chosen.get('enabled')) is not bool or type(chosen.get('priority')) is not int:raise ValidationError('Source selection needs enabled and integer priority.')
        if chosen['enabled']:
            row=copy.deepcopy(known[key]);row.update({k:copy.deepcopy(chosen[k]) for k in ('priority','query','filters','reason') if k in chosen});rows.append(row)
    return sorted(rows,key=lambda r:r['priority'])


def save_selection(root: Path, selection: dict) -> list[dict]:
    rows=select_sources(load_catalog(),selection)
    with workspace_lock(root):atomic_json(safe_path(root,'search/sources.json'),{'schemaVersion':1,**selection})
    return rows


def record_source_observation(state: dict, observation: dict) -> None:
    key=observation.get('sourceId');outcome=observation.get('outcome');when=observation.get('attemptedAt')
    if not isinstance(key,str) or not key or not when or outcome not in ('success','blocked','error','manual_only','unavailable'):
        raise ValidationError('Source observation needs sourceId, attemptedAt and outcome.')
    count=observation.get('jobsFound')
    if outcome=='success' and (type(count) is not int or count<0):raise ValidationError('Successful source checks need a nonnegative result count.')
    rows=state.setdefault('sourceHealth',{});old=rows.get(key,{})
    record={**old,'lastAttempt':when,'outcome':outcome,'reason':observation.get('reason'),'jobsFound':count if outcome=='success' else None,'lastSuccess':old.get('lastSuccess'),'nextRetry':observation.get('nextRetry')}
    if outcome=='success':record['lastSuccess']=when
    rows[key]=record
