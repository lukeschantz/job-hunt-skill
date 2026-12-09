import importlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1] / 'skills/job-hunt/scripts'
sys.path.insert(0, str(SCRIPTS))

class WorkspaceTests(unittest.TestCase):
    def api(self):
        try:
            return importlib.import_module('job_hunt.workspace')
        except ImportError:
            self.fail('workspace initialization is not implemented')

    def test_setup_is_private_and_idempotent(self):
        api = self.api()
        with tempfile.TemporaryDirectory() as t:
            root = Path(t) / 'Private Search é'
            api.init_workspace(root)
            state = (root / 'tracker.json').read_bytes()
            api.init_workspace(root)
            self.assertEqual((root / 'tracker.json').read_bytes(), state)
            self.assertEqual(json.loads(state)['roles'], [])
            self.assertIsNone(json.loads((root/'candidate/preferences.json').read_text())['compensation'])
            self.assertEqual(api.doctor(root)['workspace']['status'], 'valid')

    def test_refuse_nonempty_unknown_workspace(self):
        api = self.api()
        with tempfile.TemporaryDirectory() as t:
            root = Path(t); (root/'keep.txt').write_text('preserve')
            with self.assertRaises(ValueError): api.init_workspace(root)
            self.assertEqual((root/'keep.txt').read_text(), 'preserve')
            self.assertFalse((root/'tracker.json').exists())

    def test_reject_workspace_inside_skill(self):
        api = self.api()
        with self.assertRaises(ValueError): api.init_workspace(SCRIPTS.parent/'private-example')

if __name__ == '__main__': unittest.main()
