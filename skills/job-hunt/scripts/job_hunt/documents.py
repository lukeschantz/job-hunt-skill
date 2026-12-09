"""Exact document versions, current reviews and immutable submission evidence."""
import copy
import hashlib
from pathlib import Path
from uuid import uuid4
from .store import ValidationError, load_state, update_state, safe_path, read_json
from .workspace import utcnow


def find_role(state, job_id):
    for role in state['roles']:
        if role['id']==job_id:return role
    raise ValidationError('Job not found.')


def file_hash(path):return hashlib.sha256(path.read_bytes()).hexdigest()


def register_document(root: Path, job_id: str, kind: str, path: Path) -> dict:
    if kind not in ('resume','cover_letter','attachment'):raise ValidationError('Unsupported document kind.')
    root=Path(root).resolve();path=Path(path)
    if path.is_absolute():
        try:path=path.resolve().relative_to(root)
        except ValueError:raise ValidationError('Choose a document in the private workspace.')
    actual=safe_path(root,path.as_posix())
    if not actual.is_file() or actual.suffix.lower() not in ('.md','.txt','.pdf','.docx','.doc','.rtf'):raise ValidationError('Choose an existing supported document.')
    digest=file_hash(actual);identity=hashlib.sha256((kind+':'+path.as_posix()+':'+digest).encode()).hexdigest()[:16]
    version={'id':identity,'kind':kind,'label':('Resume' if kind=='resume' else 'Cover letter' if kind=='cover_letter' else 'Attachment')+' (working)','path':path.as_posix(),'hash':digest,'status':'working','createdAt':utcnow()}
    state=load_state(root)
    def apply(s):
        if file_hash(actual)!=digest:raise ValidationError('Document changed during registration; retry from its current bytes.')
        role=find_role(s,job_id);versions=role.setdefault('documentVersions',[])
        if not any(v['id']==identity for v in versions):versions.append(version)
        if kind=='resume' and not any(v['id']==identity for v in role.setdefault('resumeVersions',[])):
            role['resumeVersions'].append({**version,'family':None})
        role.setdefault('currentDocuments',{})[kind]=identity
    update_state(root,state['revision'],apply)
    return version


def current_review(root, role):
    review=role.get('review')
    if not review or not review.get('confirmed'):return False
    profile=read_json(safe_path(root,'candidate/profile.json'))
    if not profile.get('confirmed') or profile.get('fingerprint')!=review.get('profileFingerprint') or role.get('postingFingerprint')!=review.get('postingFingerprint') or role.get('answers',{})!=review.get('answers',{}):return False
    versions={v['id']:v for v in role.get('documentVersions',[])}
    try:
        for kind,entry in review['documents'].items():
            v=versions[entry['id']]
            if v['kind']!=kind or v['hash']!=entry['hash'] or file_hash(safe_path(root,v['path']))!=entry['hash']:return False
            if role.get('currentDocuments',{}).get(kind)!=v['id']:return False
    except (OSError,KeyError,ValueError):return False
    return True


def review_is_current(root: Path, job_id: str) -> bool:
    return current_review(root,find_role(load_state(root),job_id))


def record_review(root: Path, job_id: str, review: dict) -> dict:
    if review.get('confirmed') is not True or review.get('unanswered') or not all(review.get('checks',{}).get(k) is True for k in ('claims','education')):
        raise ValidationError('Confirm exact facts/education and resolve required unanswered questions first.')
    if not isinstance(review.get('answers',{}),dict) or not isinstance(review.get('documentIds'),dict) or 'resume' not in review['documentIds']:raise ValidationError('Choose reviewed documents and exact answers.')
    state=load_state(root)
    def apply(s):
        role=find_role(s,job_id);profile=read_json(safe_path(root,'candidate/profile.json'))
        if not profile.get('confirmed') or not profile.get('fingerprint') or review.get('profileFingerprint')!=profile['fingerprint'] or not role.get('postingFingerprint') or review.get('postingFingerprint')!=role['postingFingerprint']:
            raise ValidationError('Review must identify the current confirmed profile and posting.')
        versions={v['id']:v for v in role.get('documentVersions',[])};documents={};exports=True
        for kind,identity in review['documentIds'].items():
            version=versions.get(identity)
            if not version or version['kind']!=kind or version['status']=='submitted':raise ValidationError('Select an existing working document version.')
            path=safe_path(root,version['path'])
            if file_hash(path)!=version['hash']:raise ValidationError('Document bytes changed; register and review the new version.')
            exported=path.suffix.lower() in ('.pdf','.docx','.doc','.rtf','.txt')
            if exported and not all(review.get('checks',{}).get(k) is True for k in ('rendered','extractedText')):
                raise ValidationError('Inspect the export rendering and extracted text before approval.')
            exports=exports and exported
            documents[kind]={'id':identity,'path':version['path'],'hash':version['hash']}
            version['status']='approved';version['label']=('Resume' if kind=='resume' else 'Cover letter' if kind=='cover_letter' else 'Attachment')+' (approved)'
            for resume in role.get('resumeVersions',[]):
                if resume['id']==identity:resume.update(status=version['status'],label=version['label'])
            role.setdefault('currentDocuments',{})[kind]=identity
        prior=role.get('review')
        if prior:role.setdefault('reviewHistory',[]).append(prior)
        role['answers']=copy.deepcopy(review.get('answers',{}));role['reviewNeeded']=False
        role['review']={**copy.deepcopy(review),'documents':documents,'readyForAutofill':exports,'reviewedAt':utcnow()}
    return update_state(root,state['revision'],apply)


def record_submission(root: Path, job_id: str, evidence: dict) -> dict:
    if evidence.get('kind') not in ('candidate_report','observed_confirmation') or not isinstance(evidence.get('note'),str) or not evidence['note'].strip() or not evidence.get('submittedAt') or type(evidence.get('reviewedVersionsConfirmed')) is not bool:
        raise ValidationError('Submission needs an explicit candidate report/observed confirmation, date and known/unknown-version declaration.')
    from datetime import datetime
    try:datetime.fromisoformat(evidence['submittedAt'].replace('Z','+00:00'))
    except (ValueError,TypeError):raise ValidationError('Use an ISO submission date/time.')
    state=load_state(root);submission_id=uuid4().hex
    def apply(s):
        role=find_role(s,job_id);documents={}
        if evidence['reviewedVersionsConfirmed']:
            if not current_review(root,role):raise ValidationError('Reviewed versions are stale; reconcile actual submitted versions or record them as unknown.')
            for kind,entry in role['review']['documents'].items():
                source=safe_path(root,entry['path']);content=source.read_bytes()
                if hashlib.sha256(content).hexdigest()!=entry['hash']:raise ValidationError('Submitted document bytes changed.')
                relative=f'jobs/{job_id}/submitted/{submission_id}/{kind}/{source.name}'
                target=safe_path(root,relative);target.parent.mkdir(parents=True,exist_ok=True)
                with target.open('xb') as f:f.write(content)
                record={'id':submission_id+'-'+kind,'kind':kind,'path':relative,'hash':entry['hash'],'status':'submitted','label':('Resume' if kind=='resume' else 'Cover letter' if kind=='cover_letter' else 'Attachment')+' (submitted)'}
                documents[kind]=record;role.setdefault('documentVersions',[]).append(record)
                if kind=='resume':role.setdefault('resumeVersions',[]).append({**record,'family':None})
        record={'id':submission_id,'evidence':copy.deepcopy(evidence),'documents':documents,'answers':copy.deepcopy(role.get('answers',{})) if evidence['reviewedVersionsConfirmed'] else None,'postingFingerprint':role.get('postingFingerprint'),'recordedAt':utcnow()}
        role.setdefault('submissions',[]).append(record)
        role.setdefault('application',{}).update(status='applied',submittedAt=evidence['submittedAt'],source=evidence['kind'],resumeVersionId=documents.get('resume',{}).get('id'))
        role.setdefault('events',[]).append({'type':'applied','source':evidence['kind'],'at':utcnow(),'submissionId':submission_id})
    try:
        return update_state(root,state['revision'],apply)
    except Exception:
        import shutil
        archive=safe_path(root,f'jobs/{job_id}/submitted/{submission_id}')
        if archive.exists():shutil.rmtree(archive)
        raise
