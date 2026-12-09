"""Conservative job identity and field-owned research refresh."""
import copy
from datetime import datetime, date
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode, unquote
from .store import ValidationError, load_state, update_state, safe_path
from .sources import public_url, record_source_observation
from .profile import fingerprint
from .runs import require_token

FIELDS={'company','title','lane','roleType','niche','priority','workType','postedPay','payMin','payMax','payBasis','payCurrency','payPeriod','location','officeDays','postedDate','deadline','deadlineText','fit','nextAction'}
AVAILABILITY={'verified_listing','unlisted','unverified','explicitly_closed'}


def canonical_url(url):
    p=urlsplit(url)
    query=[(k,v) for k,v in parse_qsl(p.query,keep_blank_values=True) if not k.lower().startswith('utm_') and k.lower() not in ('gh_src','referrer')]
    return urlunsplit((p.scheme.lower(),p.netloc.lower(),unquote(p.path).rstrip('/'),urlencode(sorted(query)),p.fragment))


def employer_key(value):return ' '.join(value.strip().casefold().split())


def resolve_job_identity(observation: dict, roles: list[dict]) -> str | None:
    key=employer_key(observation.get('employerKey') or observation['company']);req=observation.get('requisitionId')
    for r in roles:
        same_employer=(employer_key(r.get('employerKey') or r['company'])==key or (not (r.get('employerKey') and observation.get('employerKey')) and employer_key(r['company'])==employer_key(observation['company'])))
        existing=r.get('requisitionId')
        if same_employer and req and existing:
            if str(req)==str(existing):return r['id']
            continue
        if same_employer and canonical_url(r['url'])==canonical_url(observation['url']):return r['id']
    return None


def validate_observations(batch: dict) -> list[dict]:
    issues=[]
    if not isinstance(batch,dict) or not isinstance(batch.get('observations'),list):return [{'message':'Provide observations list.'}]
    for i,o in enumerate(batch['observations']):
        if not isinstance(o,dict):issues.append({'index':i,'message':'Observation must be an object.'});continue
        if not all(isinstance(o.get(k),str) and o[k].strip() for k in ('company','title','url','checkedAt')) or not public_url(o.get('url')):
            issues.append({'index':i,'message':'Provide company/title, HTTP(S) URL and checkedAt.'})
        try:
            stamp=datetime.fromisoformat(o.get('checkedAt','').replace('Z','+00:00'))
            if stamp.tzinfo is None:raise ValueError()
        except ValueError:issues.append({'index':i,'message':'checkedAt must be timezone-aware.'})
        evidence=o.get('evidence',{})
        if not isinstance(evidence,dict) or not public_url(evidence.get('sourceUrl')) or not evidence.get('note') or evidence.get('authority') not in ('employer','mirror','discovery'):
            issues.append({'index':i,'message':'Provide explicit source evidence and authority.'})
        if o.get('availability') not in AVAILABILITY or not isinstance(o.get('fields',{}),dict):issues.append({'index':i,'message':'Invalid availability/fields.'})
        for key in ('deadline','postedDate'):
            value=o.get('fields',{}).get(key)
            if value is not None:
                try:datetime.fromisoformat(value.replace('Z','+00:00')) if 'T' in value else date.fromisoformat(value)
                except (ValueError,TypeError):issues.append({'index':i,'message':f'Invalid {key}.'})
    return issues


def normalize_pay(role):
    good=role.get('payPeriod')=='annual' and role.get('payBasis') in ('base','base salary') and isinstance(role.get('payCurrency'),str) and len(role['payCurrency'])==3
    lo,hi=role.get('payMin'),role.get('payMax')
    if not good or type(lo) not in (int,float) or type(hi) not in (int,float) or lo<0 or hi<lo:
        role.update(payMin=None,payMax=None)


def merge_research(state: dict, batch: dict) -> dict:
    issues=validate_observations(batch)
    if issues:raise ValidationError(json.dumps(issues))
    report={'added':[],'refreshed':[],'warnings':[]}
    for o in batch['observations']:
        roles=state['roles'];identity=resolve_job_identity(o,roles)
        fields={k:copy.deepcopy(v) for k,v in o.get('fields',{}).items() if k in FIELDS}
        evidence=copy.deepcopy(o['evidence']);availability=o['availability']
        if availability in ('verified_listing','explicitly_closed') and (evidence.get('authority')!='employer' or evidence.get('httpStatus')!=200):availability='unverified'
        if availability=='explicitly_closed' and evidence.get('explicitClosure') is not True:availability='unverified'
        if identity is None:
            key=employer_key(o.get('employerKey') or o['company'])
            identity=hashlib.sha256((key+':'+str(o.get('requisitionId') or canonical_url(o['url']))).encode()).hexdigest()[:16]
            role={'id':identity,'company':o['company'],'title':o['title'],'url':o['url'],'employerKey':key,'requisitionId':o.get('requisitionId'),'rank':max((r['rank'] for r in roles),default=0)+1,'interest':'unmarked','interestRaw':'—','notes':'','foundDate':o['checkedAt'][:10],'lane':'Unclassified','roleType':'','niche':'','priority':'Verify','materials':[],'resumeVersions':[],'documentVersions':[],'answers':{},'chatUrl':None,'application':{'status':'unconfirmed','submittedAt':None,'firstInterviewAt':None,'responseAt':None,'source':'','resumeVersionId':None,'interviewOutcome':'unknown'}}
            roles.append(role);report['added'].append(identity)
        else:
            role=next(r for r in roles if r['id']==identity);report['refreshed'].append(identity)
        role.setdefault('researchHistory',[]).append({'checkedAt':o['checkedAt'],'availability':availability,'evidence':evidence,'fields':copy.deepcopy(fields)})
        if role.get('checkedAt') and datetime.fromisoformat(o['checkedAt'].replace('Z','+00:00')) < datetime.fromisoformat(role['checkedAt'].replace('Z','+00:00')):
            report['warnings'].append(identity+': retained older observation without replacing newer details');continue
        previous=role.get('postingFingerprint')
        pay_keys={'postedPay','payMin','payMax','payCurrency','payPeriod','payBasis'}
        if pay_keys.intersection(fields):role.update({k:None for k in pay_keys})
        role.update(fields);role.update(availability=availability,checkedAt=o['checkedAt'],evidence=evidence)
        role.setdefault('discoveryUrls',[])
        if o['url'] not in role['discoveryUrls']:role['discoveryUrls'].append(o['url'])
        if evidence.get('authority')=='employer' and evidence.get('httpStatus')==200:
            role['url']=evidence['sourceUrl'];role['verifiedEmployerUrl']=evidence['sourceUrl']
        role['employerKey']=employer_key(o.get('employerKey') or role['company'])
        if o.get('requisitionId'):role['requisitionId']=o['requisitionId']
        role['postingCheck']=o['checkedAt']+' · '+availability+' · '+evidence['note']
        normalize_pay(role)
        if o.get('snapshotHash'):role['snapshotHash']=o['snapshotHash']
        role['postingFingerprint']=fingerprint({'snapshotHash':role.get('snapshotHash'),'fields':{k:role.get(k) for k in sorted(FIELDS)},'availability':availability,'url':role['url']})
        if previous and previous!=role['postingFingerprint']:role['reviewNeeded']=True
        if batch.get('profileFingerprint'):role['profileFingerprint']=batch['profileFingerprint']
        if o.get('snapshotPath'):
            if not any(m['path']==o['snapshotPath'] for m in role['materials']):role['materials'].append({'label':'Original posting','path':o['snapshotPath']})
        normalize_pay(role)
    for obs in batch.get('sourceObservations',[]):record_source_observation(state,obs)
    return report


def import_research(root: Path, expected_revision: int, batch: dict, token: str, *, now=None) -> dict:
    issues=validate_observations(batch)
    if issues:raise ValidationError(json.dumps(issues))
    prepared=copy.deepcopy(batch);initial=load_state(root);require_token(initial,token,now)
    # Snapshot creation precedes references. A failed/conflicting commit can leave
    # an unreferenced snapshot, never a record pointing to a half-written file.
    for o in prepared['observations']:
        if 'snapshotPath' in o or 'snapshotHash' in o:raise ValidationError('Supply snapshotText; paths and hashes are generated locally.')
        text=o.pop('snapshotText',None)
        if text is not None:
            if not isinstance(text,str) or not text.strip():raise ValidationError('Snapshot text must be nonempty.')
            digest=hashlib.sha256(text.encode()).hexdigest()
            identity=resolve_job_identity(o,initial['roles']) or hashlib.sha256((employer_key(o.get('employerKey') or o['company'])+':'+str(o.get('requisitionId') or canonical_url(o['url']))).encode()).hexdigest()[:16]
            relative=f'jobs/{identity}/postings/{digest}.md';path=safe_path(root,relative);path.parent.mkdir(parents=True,exist_ok=True)
            try:
                with path.open('x',encoding='utf-8') as f:f.write(text)
            except FileExistsError:
                if hashlib.sha256(path.read_bytes()).hexdigest()!=digest:raise ValidationError('Existing posting snapshot hash mismatch.')
            o.update(snapshotPath=relative,snapshotHash=digest)
    report={}
    def apply(s):
        require_token(s,token,now);report.update(merge_research(s,prepared))
    state=update_state(root,expected_revision,apply)
    return {'revision':state['revision'],**report}
