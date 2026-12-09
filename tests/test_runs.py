import importlib
from datetime import datetime,timezone,timedelta
import json
from common import PrivateTest
from job_hunt.store import load_state

class RunTests(PrivateTest):
    def api(self):
        try:return importlib.import_module('job_hunt.runs')
        except ImportError:self.fail('research run leases are not implemented')

    def ready(self):
        for p in ('candidate/profile.json','candidate/preferences.json','search/sources.json'):
            path=self.root/p;data=json.loads(path.read_text());data['confirmed']=True;path.write_text(json.dumps(data))

    def test_overlap_renewal_and_expired_tokens(self):
        api=self.api();self.ready();now=datetime(2026,12,9,12,tzinfo=timezone.utc)
        first=api.start_run(self.root,now)
        with self.assertRaises(ValueError):api.start_run(self.root,now)
        api.renew_run(self.root,first['token'],now+timedelta(minutes=10))
        with self.assertRaises(ValueError):api.start_run(self.root,now+timedelta(minutes=20))
        new=api.start_run(self.root,now+timedelta(minutes=26))
        self.assertNotEqual(first['token'],new['token'])
        with self.assertRaises(ValueError):api.finish_run(self.root,first['token'],{'status':'completed'},now=now+timedelta(minutes=27))
        api.finish_run(self.root,new['token'],{'status':'partial','coverage':[]},now=now+timedelta(minutes=27))
        self.assertIsNone(load_state(self.root)['activeResearchRun'])

    def test_unconfirmed_workspace_cannot_start_recurrence(self):
        api=self.api()
        with self.assertRaises(ValueError):api.start_run(self.root,datetime.now(timezone.utc))
