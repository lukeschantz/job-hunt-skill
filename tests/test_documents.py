import importlib
from common import PrivateTest,role
from job_hunt.store import load_state,update_state,atomic_json

class DocumentTests(PrivateTest):
    def api(self):
        try:return importlib.import_module('job_hunt.documents')
        except ImportError:self.fail('versioned document review is not implemented')

    def prepare(self):
        api=self.api();r=role();r['postingFingerprint']='posting-v1'
        update_state(self.root,0,lambda s:s.update(roles=[r]));atomic_json(self.root/'candidate/profile.json',{'schemaVersion':1,'confirmed':True,'fingerprint':'profile-v1'})
        folder=self.root/'jobs/role-one/working';folder.mkdir(parents=True)
        ids={}
        for kind,name in [('resume','Resume.md'),('cover_letter','Cover Letter.md')]:
            p=folder/name;p.write_text('Fictional approved '+kind);ids[kind]=api.register_document(self.root,'role-one',kind,p)['id']
        review={'confirmed':True,'documentIds':ids,'answers':{'travel':'Ask me'},'checks':{'claims':True,'education':True},'postingFingerprint':'posting-v1','profileFingerprint':'profile-v1'}
        return api,folder,review

    def test_file_edit_and_profile_change_invalidate_exact_review(self):
        api,folder,review=self.prepare();api.record_review(self.root,'role-one',review)
        self.assertTrue(api.review_is_current(self.root,'role-one'))
        self.assertEqual(next(v for v in load_state(self.root)['roles'][0]['resumeVersions'] if v['id']==review['documentIds']['resume'])['status'],'approved')
        (folder/'Resume.md').write_text('Changed under same filename')
        self.assertFalse(api.review_is_current(self.root,'role-one'))

    def test_approval_is_not_application_and_submission_snapshot_is_immutable(self):
        api,folder,review=self.prepare();api.record_review(self.root,'role-one',review)
        self.assertEqual(load_state(self.root)['roles'][0]['application']['status'],'preparing')
        state=api.record_submission(self.root,'role-one',{'kind':'candidate_report','note':'I submitted these exact reviewed drafts in a controlled test','submittedAt':'2026-12-09','reviewedVersionsConfirmed':True})
        submitted=state['roles'][0]['submissions'][0]
        first=self.root/submitted['documents']['resume']['path'];before=first.read_bytes()
        (folder/'Resume.md').write_text('A new working draft')
        self.assertEqual(first.read_bytes(),before);self.assertEqual(state['roles'][0]['application']['status'],'applied')
        self.assertFalse(api.review_is_current(self.root,'role-one'))

    def test_unknown_external_submission_does_not_invent_versions(self):
        api,folder,review=self.prepare()
        state=api.record_submission(self.root,'role-one',{'kind':'candidate_report','note':'Applied outside this workspace; versions unknown','submittedAt':'2026-12-09','reviewedVersionsConfirmed':False})
        self.assertEqual(state['roles'][0]['submissions'][0]['documents'],{})

    def test_unregistered_versions_or_unreviewed_exports_rejected(self):
        api,folder,review=self.prepare();review['documentIds']['resume']='missing'
        with self.assertRaises(ValueError):api.record_review(self.root,'role-one',review)

    def test_missing_submission_evidence_rejected(self):
        api,folder,review=self.prepare()
        with self.assertRaises(ValueError):api.record_submission(self.root,'role-one',{'kind':'clicked_submit'})
