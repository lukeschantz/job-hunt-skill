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

    def test_schedule_prompt_is_not_created_schedule_and_receipt_is_bound(self):
        api=self.api();self.ready()
        from job_hunt.profile import write_preferences
        write_preferences(self.root,{'confirmed':True,'roleFamilies':['program operations'],'locations':['UK'],'compensation':None,'schedule':{'cadence':'weekly','timezone':'Europe/London','time':'09:00','days':['mon'],'effortMinutes':20}})
        self.assertTrue(hasattr(api,'schedule_prompt'),'schedule prompt/receipt workflow is not implemented')
        prompt=api.schedule_prompt(self.root,'codex')
        self.assertEqual(prompt['status'],'prompt_only');self.assertIn('research-start --scheduled',prompt['prompt'])
        self.assertNotIn('schedule',load_state(self.root))
        with self.assertRaises(ValueError):api.record_schedule(self.root,{'host':'codex','status':'verified_native','confirmedOptIn':True})
        receipt={'host':'codex','status':'verified_native','confirmedOptIn':True,'nativeId':'fictional-schedule-id','evidence':'Controlled host receipt; no task actually created'}
        api.record_schedule(self.root,receipt)
        self.assertTrue(api.schedule_is_current(self.root))
        preferences=self.root/'candidate/preferences.json';d=json.loads(preferences.read_text());d['schedule']['time']='10:00';preferences.write_text(json.dumps(d))
        self.assertFalse(api.schedule_is_current(self.root))
        with self.assertRaises(ValueError):api.start_run(self.root,datetime.now(timezone.utc),scheduled=True)

    def test_completed_report_needs_coverage_not_silence(self):
        api=self.api();self.ready();now=datetime.now(timezone.utc);run=api.start_run(self.root,now)
        with self.assertRaises(ValueError):api.finish_run(self.root,run['token'],{'status':'completed','coverage':[]},now=now)
