import importlib
from common import PrivateTest,role
from job_hunt.store import load_state,update_state,atomic_json

class HandoffTests(PrivateTest):
    def api(self):
        try:return importlib.import_module('job_hunt.handoff')
        except ImportError:self.fail('portable job handoff is not implemented')

    def test_missing_capabilities_produce_guided_handoff_not_fake_chat(self):
        api=self.api();update_state(self.root,0,lambda s:s.update(roles=[role()]))
        data=api.build_job_handoff(self.root,'role-one','claude-code')
        self.assertEqual(data['conversationAction'],'guided');self.assertIsNone(data['conversationLink']);self.assertIn('profile.json',data['prompt'])
        self.assertFalse(data['submissionAuthorized'])

    def test_links_require_actual_host_receipt(self):
        api=self.api();update_state(self.root,0,lambda s:s.update(roles=[role()]))
        with self.assertRaises(ValueError):api.record_host_link(self.root,'role-one','codex',{'url':'javascript:bad','id':'invented','verified':False})
        state=api.record_host_link(self.root,'role-one','claude-code',{'sessionId':'fictional-local-session','verified':True,'source':'user-confirmed session'})
        self.assertIsNone(state['roles'][0]['chatUrl']);self.assertEqual(state['roles'][0]['hostLinks']['claude-code']['sessionId'],'fictional-local-session')

    def test_no_review_means_no_autofill_packet(self):
        api=self.api();update_state(self.root,0,lambda s:s.update(roles=[role()]))
        with self.assertRaises(ValueError):api.autofill_packet(self.root,'role-one','codex')
