import copy
import importlib
from common import PrivateTest,role

def observation(**kw):
    value={'company':'Example Org','title':'Program Manager','employerKey':'example-org','requisitionId':'123','url':'https://careers.example.org/jobs/123?utm_source=board','checkedAt':'2026-12-09T12:00:00+00:00','availability':'verified_listing','evidence':{'sourceUrl':'https://careers.example.org/jobs/123','authority':'employer','httpStatus':200,'note':'Description and application control visible'},'fields':{'deadline':'2026-12-15','postedPay':'£70k–£90k base salary','payMin':70000,'payMax':90000,'payCurrency':'GBP','payPeriod':'annual','payBasis':'base salary'}}
    value.update(kw);return value

class ResearchTests(PrivateTest):
    def api(self):
        try:return importlib.import_module('job_hunt.research')
        except ImportError:self.fail('research refresh is not implemented')

    def test_metadata_refresh_preserves_all_personal_fields(self):
        api=self.api();old=role();state={'roles':[copy.deepcopy(old)],'sourceHealth':{}}
        obs=observation();obs['fields']['notes']='must not replace';obs['fields']['application']={'status':'rejected'}
        report=api.merge_research(state,{'observations':[obs]})
        saved=state['roles'][0]
        for key in ('id','rank','interest','notes','answers','chatUrl','application','resumeVersions'):self.assertEqual(saved[key],old[key])
        self.assertEqual(saved['deadline'],'2026-12-15');self.assertEqual(report['added'],[])

    def test_syndication_merges_but_new_requisition_does_not(self):
        api=self.api();state={'roles':[],'sourceHealth':{}}
        api.merge_research(state,{'observations':[observation()]})
        api.merge_research(state,{'observations':[observation(url='https://board.example.org/mirror/abc')]})
        self.assertEqual(len(state['roles']),1)
        api.merge_research(state,{'observations':[observation(requisitionId='456',url='https://careers.example.org/jobs/456')]})
        self.assertEqual(len(state['roles']),2);self.assertEqual([r['rank'] for r in state['roles']],[1,2])

    def test_404_or_mirror_does_not_claim_employer_closed(self):
        api=self.api()
        for evidence in ({'sourceUrl':'https://careers.example.org/jobs/123','authority':'employer','httpStatus':404,'note':'not found'},{'sourceUrl':'https://board.example.org/123','authority':'mirror','httpStatus':200,'note':'closed'}):
            state={'roles':[]};api.merge_research(state,{'observations':[observation(availability='explicitly_closed',evidence=evidence)]})
            self.assertEqual(state['roles'][0]['availability'],'unverified')

    def test_unknown_units_do_not_become_annual_base(self):
        api=self.api();obs=observation(fields={'postedPay':'$200–$240, units unknown','payMin':200,'payMax':240})
        state={'roles':[]};api.merge_research(state,{'observations':[obs]})
        self.assertIsNone(state['roles'][0]['payMin'])

    def test_invalid_protocol_and_missing_evidence_rejected(self):
        api=self.api()
        self.assertTrue(api.validate_observations({'observations':[observation(url='javascript:alert(1)')]}))
        self.assertTrue(api.validate_observations({'observations':[observation(evidence={})]}))
