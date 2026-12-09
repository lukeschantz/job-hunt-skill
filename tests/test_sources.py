import importlib
import copy
from common import PrivateTest

SOURCE={'id':'fund-board','name':'Example fund roles','url':'https://careers.example.org','kind':'specialist_board','roleFamilies':['fund platform'],'industries':['venture'],'regions':['global'],'employerScope':'fund','access':'public','retrieval':'public_page','queryHints':[],'verifiedAt':'2026-12-09','verificationNote':'Public page inspected'}
class SourceTests(PrivateTest):
    def api(self):
        try:return importlib.import_module('job_hunt.sources')
        except ImportError:self.fail('source directory is not implemented')

    def test_duplicate_and_guessed_api_are_invalid(self):
        api=self.api();self.assertTrue(api.validate_catalog({'schemaVersion':1,'sources':[SOURCE,SOURCE]}))
        bad={**SOURCE,'retrieval':'public_api','verifiedAt':None,'verificationNote':''}
        self.assertTrue(api.validate_catalog({'schemaVersion':1,'sources':[bad]}))

    def test_private_selection_survives_catalog_update(self):
        api=self.api();catalog={'schemaVersion':1,'sources':[SOURCE]};selection={'confirmed':True,'selections':[{'sourceId':'fund-board','enabled':True,'priority':2,'query':'community UK','reason':'approved family'}],'privateSources':[]}
        before=copy.deepcopy(selection);rows=api.select_sources(catalog,selection)
        self.assertEqual(rows[0]['query'],'community UK');self.assertEqual(rows[0]['employerScope'],'fund');self.assertEqual(selection,before)
        catalog['sources'][0]={**SOURCE,'name':'Updated public label'}
        self.assertEqual(api.select_sources(catalog,selection)[0]['query'],'community UK')

    def test_failure_does_not_advance_success_or_report_zero(self):
        api=self.api();state={'sourceHealth':{}}
        api.record_source_observation(state,{'sourceId':'fund-board','attemptedAt':'2026-12-08','outcome':'success','jobsFound':4})
        api.record_source_observation(state,{'sourceId':'fund-board','attemptedAt':'2026-12-09','outcome':'blocked','reason':'login required'})
        row=state['sourceHealth']['fund-board'];self.assertEqual(row['lastSuccess'],'2026-12-08');self.assertIsNone(row['jobsFound']);self.assertEqual(row['outcome'],'blocked')
