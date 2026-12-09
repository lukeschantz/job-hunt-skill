import importlib
import json
from common import PrivateTest

class ProfileTests(PrivateTest):
    def api(self):
        try:return importlib.import_module('job_hunt.profile')
        except ImportError:self.fail('reviewed profile handling is not implemented')

    def test_confirmed_correction_keeps_history_and_education_exact(self):
        api=self.api()
        profile={'name':'Morgan Example','facts':[{'id':'F1','text':'MBA coursework completed; degree not awarded','status':'candidate_confirmed','sources':['resume-v1']}], 'confirmed':True,'revision':0}
        p=api.confirm_profile(self.root,profile,[{'id':'resume-v1','kind':'candidate_report'}])
        profile['revision']=p['revision']
        profile['facts'][0]['text']='Completed MBA coursework; no degree awarded'
        updated=api.confirm_profile(self.root,profile,[{'id':'resume-v1','kind':'candidate_report'}])
        self.assertEqual(updated['revision'],2);self.assertEqual(len(updated['history']),1)
        self.assertEqual(updated['history'][0]['facts'][0]['text'],'MBA coursework completed; degree not awarded')
        self.assertIn('no degree awarded',(self.root/'candidate/career-record.md').read_text())
        self.assertNotEqual(p['fingerprint'],updated['fingerprint'])

    def test_manual_career_view_edit_requires_reconciliation(self):
        api=self.api();profile={'name':'Morgan Example','confirmed':True,'facts':[],'revision':0}
        profile=api.confirm_profile(self.root,profile,[])
        view=self.root/'candidate/career-record.md';view.write_text(view.read_text()+'\nMy correction\n')
        before=view.read_bytes()
        with self.assertRaises(ValueError):api.confirm_profile(self.root,profile,[])
        self.assertEqual(view.read_bytes(),before)

    def test_preferences_keep_unknown_terms_and_validate_units(self):
        api=self.api()
        preferences={'confirmed':True,'roleFamilies':['accelerator operations'],'locations':['UK'],'compensation':None,'schedule':None}
        saved=api.write_preferences(self.root,preferences)
        self.assertIsNone(saved['compensation']);self.assertNotIn('workAuthorization',saved)
        preferences['compensation']={'minimum':100000,'currency':'GBP'}
        with self.assertRaises(ValueError):api.write_preferences(self.root,preferences)

    def test_facts_need_sources_and_uncertainty_status(self):
        api=self.api()
        issues=api.validate_profile({'name':'Morgan Example','facts':[{'id':'F1','text':'Managed a fund'}]})
        self.assertTrue(issues)
