from test_server import HTTPTest
from job_hunt.store import load_state,update_state
import json

class PayloadTests(HTTPTest):
    def test_unknown_currency_or_ote_not_an_annual_base_comparison(self):
        state=load_state(self.root)
        update_state(self.root,state['revision'],lambda s:s['roles'][0].update(payMin=200,payMax=240,postedPay='$200–$240; units unclear'))
        payload=json.loads(self.request('/api/tracker')[2])
        self.assertIsNone(payload['roles'][0]['payMin'])
        self.assertEqual(load_state(self.root)['roles'][0]['payMin'],200)
