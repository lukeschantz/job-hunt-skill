from test_server import HTTPTest
from job_hunt.store import load_state,update_state,atomic_json
from job_hunt.documents import register_document,record_review
import json

class ReviewPayloadTests(HTTPTest):
    def test_changed_approved_file_is_not_labeled_approved(self):
        state=load_state(self.root);update_state(self.root,state['revision'],lambda s:s['roles'][0].update(postingFingerprint='p1'))
        atomic_json(self.root/'candidate/profile.json',{'confirmed':True,'fingerprint':'f1'})
        path=self.root/'jobs/role-one/Resume é.md';version=register_document(self.root,'role-one','resume',path)
        record_review(self.root,'role-one',{'confirmed':True,'checks':{'claims':True,'education':True},'answers':{},'documentIds':{'resume':version['id']},'postingFingerprint':'p1','profileFingerprint':'f1'})
        path.write_text('Changed after approval')
        payload=json.loads(self.request('/api/tracker')[2]);row=payload['roles'][0]
        self.assertTrue(row['reviewNeeded']);self.assertIn('needs review',row['quickLinks'][0]['label'])
