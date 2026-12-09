import copy
import importlib.util
import json
import os
from pathlib import Path
import tempfile
from common import PrivateTest
import test_documents
from test_research import observation
from test_server import HTTPTest
from job_hunt.profile import confirm_profile
from job_hunt.research import merge_research
from job_hunt.store import load_state,update_state
from job_hunt.runs import record_schedule,schedule_is_current
from job_hunt.workspace import init_workspace

ROOT=Path(__file__).resolve().parents[1]
def module(path,name):
    spec=importlib.util.spec_from_file_location(name,ROOT/path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m

class DataRegressions(PrivateTest):
    def test_unchanged_snapshot_with_corrected_terms_changes_fingerprint(self):
        state={'roles':[]};o=observation(snapshotHash='same')
        merge_research(state,{'observations':[o]});first=state['roles'][0]['postingFingerprint']
        o['fields']['deadline']='2027-01-01';merge_research(state,{'observations':[o]})
        self.assertNotEqual(first,state['roles'][0]['postingFingerprint'])

    def test_employer_verification_replaces_discovery_target(self):
        state={'roles':[]};mirror=observation(url='https://mirror.example.org/123',evidence={'sourceUrl':'https://mirror.example.org/123','authority':'mirror','httpStatus':200,'note':'mirror'})
        merge_research(state,{'observations':[mirror]});merge_research(state,{'observations':[observation()]})
        self.assertEqual(state['roles'][0]['url'],observation()['evidence']['sourceUrl'])
        merge_research(state,{'observations':[mirror]})
        self.assertNotEqual(state['roles'][0]['url'],mirror['url'])

    def test_distinct_fragment_routes_and_employers_do_not_merge(self):
        for other in (observation(requisitionId=None,url='https://careers.example.org/#/jobs/B'),observation(requisitionId=None,url='https://careers.example.org/#/jobs/A',company='Other Company',employerKey='other-company')):
            state={'roles':[]}
            merge_research(state,{'observations':[observation(requisitionId=None,url='https://careers.example.org/#/jobs/A')]})
            state['roles'][0]['notes']='Keep my job-specific note'
            merge_research(state,{'observations':[other]})
            self.assertEqual(len(state['roles']),2)
            self.assertEqual(state['roles'][0]['notes'],'Keep my job-specific note')

    def test_pay_revision_clears_prior_numeric_terms(self):
        state={'roles':[]};merge_research(state,{'observations':[observation()]})
        merge_research(state,{'observations':[observation(fields={'postedPay':'USD 38 per hour, no range stated'})]})
        row=state['roles'][0];self.assertIsNone(row['payMin']);self.assertIsNone(row['payCurrency'])

    def test_stale_profile_cannot_replace_confirmed_correction(self):
        p={'name':'Fictional Example','facts':[],'confirmed':True,'revision':0}
        first=confirm_profile(self.root,p,[]);stale=copy.deepcopy(first)
        first['name']='Corrected Example';confirm_profile(self.root,first,[])
        with self.assertRaises(ValueError):confirm_profile(self.root,stale,[])
        self.assertEqual(json.loads((self.root/'candidate/profile.json').read_text())['name'],'Corrected Example')

    def test_manual_schedule_is_never_current(self):
        from job_hunt.profile import write_preferences
        for p in ('candidate/profile.json','search/sources.json'):
            path=self.root/p;v=json.loads(path.read_text());v['confirmed']=True;path.write_text(json.dumps(v))
        write_preferences(self.root,{'confirmed':True,'roleFamilies':[],'locations':[],'compensation':None,'schedule':{'cadence':'manual','timezone':'UTC'}})
        with self.assertRaises(ValueError):record_schedule(self.root,{'host':'codex','status':'verified_native','nativeId':'fictional','evidence':'fixture','confirmedOptIn':True})
        self.assertFalse(schedule_is_current(self.root))

    def test_demo_never_replaces_existing_workspace(self):
        demo=module('scripts/demo.py','demo_regression');before={p:p.read_bytes() for p in self.root.rglob('*') if p.is_file()}
        with self.assertRaises(ValueError):demo.create_demo(self.root)
        self.assertTrue(all(p.read_bytes()==content for p,content in before.items()))

    def test_private_mode_for_precreated_empty_root(self):
        if os.name=='nt':self.skipTest('POSIX permissions')
        root=self.root.parent/'Precreated';root.mkdir(mode=0o755);init_workspace(root)
        confirm_profile(root,{'name':'Fictional','facts':[],'confirmed':True,'revision':0},[])
        for p in (root,root/'candidate',root/'candidate/career-record.md'):
            self.assertEqual(p.stat().st_mode & 0o077,0,str(p))

class ArchiveRegressions(PrivateTest):
    api=test_documents.DocumentTests.api
    prepare=test_documents.DocumentTests.prepare
    def test_submission_documents_with_same_basename(self):
        api,folder,review=self.prepare()
        for kind in ('resume','cover_letter'):
            p=folder/kind/'application.txt';p.parent.mkdir();p.write_text(kind)
            review['documentIds'][kind]=api.register_document(self.root,'role-one',kind,p)['id']
        review['checks'].update(rendered=True,extractedText=True);api.record_review(self.root,'role-one',review)
        state=api.record_submission(self.root,'role-one',{'kind':'candidate_report','note':'Fictional test','submittedAt':'2026-12-09','reviewedVersionsConfirmed':True})
        docs=state['roles'][0]['submissions'][0]['documents'];self.assertNotEqual(docs['resume']['path'],docs['cover_letter']['path'])
        self.assertEqual((self.root/docs['resume']['path']).read_text(),'resume')

class ProjectionRegressions(HTTPTest):
    def test_patch_response_retains_projection_links(self):
        result=json.loads(self.request('/api/roles/role-one','PATCH',{'revision':1,'notes':'edited'})[2])
        self.assertTrue(result['roles'][0].get('quickLinks'))
        self.assertIn(str(self.root.resolve()),result.get('workspacePath',''))

    def test_omitted_document_is_never_current_approved(self):
        from job_hunt.documents import register_document,record_review
        from job_hunt.store import atomic_json
        state=load_state(self.root);update_state(self.root,state['revision'],lambda s:s['roles'][0].update(postingFingerprint='p1'))
        atomic_json(self.root/'candidate/profile.json',{'confirmed':True,'fingerprint':'f1'})
        ids={k:register_document(self.root,'role-one',k,self.root/'jobs/role-one'/n)['id'] for k,n in [('resume','Resume é.md'),('cover_letter','Cover Letter.md')]}
        review={'confirmed':True,'checks':{'claims':True,'education':True},'answers':{},'documentIds':ids,'postingFingerprint':'p1','profileFingerprint':'f1'}
        record_review(self.root,'role-one',review);review['documentIds']={'resume':ids['resume']};record_review(self.root,'role-one',review)
        (self.root/'jobs/role-one/Cover Letter.md').write_text('Changed omitted letter')
        payload=json.loads(self.request('/api/tracker')[2]);row=payload['roles'][0]
        self.assertNotIn('(approved)',next(l['label'] for l in row['quickLinks'] if l['path'].endswith('Cover Letter.md')))
        self.assertNotEqual(next(v['status'] for v in row['documentVersions'] if v['kind']=='cover_letter'),'approved')
        before=payload['viewFingerprint'];(self.root/'jobs/role-one/Resume é.md').write_text('Changed current resume')
        self.assertNotEqual(before,json.loads(self.request('/api/tracker')[2])['viewFingerprint'])

    def test_applied_edit_requires_submission_evidence_workflow(self):
        self.assertEqual(self.request('/api/roles/role-one','PATCH',{'revision':1,'application':{'status':'applied'}})[0],400)
        self.assertEqual(load_state(self.root)['roles'][0]['application']['status'],'preparing')

class PackagingRegressions(PrivateTest):
    def test_unexpected_candidate_text_is_excluded(self):
        api=module('scripts/build_package.py','pack_regression')
        with tempfile.TemporaryDirectory() as t:
            root=Path(t);p=root/'skills/job-hunt/resume.md';p.parent.mkdir(parents=True);p.write_text('Fictional Example, confidential candidate history')
            self.assertNotIn('skills/job-hunt/resume.md',api.package_files(root))
            self.assertTrue(api.validate_package(root,['skills/job-hunt/resume.md']))
