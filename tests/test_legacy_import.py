import importlib
import json
from common import PrivateTest, role

class LegacyTests(PrivateTest):
    def test_legacy_import_is_idempotent_and_preserves_unknown_fields(self):
        try: api=importlib.import_module('job_hunt.store')
        except ImportError:self.fail('legacy importer is not implemented')
        old=role();old['customField']={'retain':'exactly'}
        source=self.root.parent/'old.json';source.write_text(json.dumps({'revision':8,'roles':[old],'resumeFamilies':[]}))
        before=source.read_bytes();api.import_legacy(self.root,source)
        api.import_legacy(self.root,source)
        self.assertEqual(api.load_state(self.root)['roles'],[old]);self.assertEqual(source.read_bytes(),before)
