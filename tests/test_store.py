import importlib
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from unittest.mock import patch
from common import PrivateTest, role


def race_write(root):
    from job_hunt.store import update_state, RevisionConflict
    try:
        update_state(Path(root),0,lambda s:s.update(marker='saved')); return 'saved'
    except RevisionConflict: return 'conflict'

class StoreTests(PrivateTest):
    def api(self):
        try: return importlib.import_module('job_hunt.store')
        except ImportError: self.fail('atomic JSON store is not implemented')

    def test_parallel_same_revision_only_one_wins(self):
        api=self.api()
        with ProcessPoolExecutor(max_workers=2) as pool: results=list(pool.map(race_write,[str(self.root)]*2))
        self.assertEqual(sorted(results), ['conflict','saved'])
        self.assertEqual(api.load_state(self.root)['revision'],1)

    def test_failed_replace_preserves_valid_state(self):
        api=self.api(); before=(self.root/'tracker.json').read_bytes()
        with patch.object(api.os,'replace',side_effect=OSError('disk error')):
            with self.assertRaises(OSError): api.update_state(self.root,0,lambda s:s.update(marker=1))
        self.assertEqual((self.root/'tracker.json').read_bytes(),before)

    def test_corruption_and_future_schema_preserved(self):
        api=self.api()
        for content in ('broken json','{"schemaVersion":99}'):
            (self.root/'tracker.json').write_text(content)
            with self.assertRaises(ValueError):api.load_state(self.root)
            self.assertEqual((self.root/'tracker.json').read_text(),content)

    def test_reject_duplicate_roles_and_bool_revision(self):
        api=self.api()
        with self.assertRaises(ValueError):api.update_state(self.root,False,lambda s:None)
        with self.assertRaises(ValueError):api.update_state(self.root,0,lambda s:s.update(roles=[role(),role()]))
        self.assertEqual(api.load_state(self.root)['roles'],[])

    def test_backup_and_safe_path(self):
        api=self.api(); api.update_state(self.root,0,lambda s:s.update(roles=[role()]))
        backup=json.loads((self.root/'backups/state-00000000.json').read_text())
        self.assertEqual(backup['roles'],[])
        for path in ('../secret.txt','/etc/hosts','jobs/../secret'):
            with self.assertRaises(ValueError):api.safe_path(self.root,path)
        outside=self.root.parent/'secret';outside.write_text('private')
        (self.root/'jobs/escape').symlink_to(outside)
        with self.assertRaises(ValueError):api.safe_path(self.root,'jobs/escape')
