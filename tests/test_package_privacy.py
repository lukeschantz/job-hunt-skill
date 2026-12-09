import importlib.util
from pathlib import Path
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
class PackageTests(unittest.TestCase):
    def api(self):
        path=ROOT/'scripts/build_package.py'
        self.assertTrue(path.is_file(),'package privacy validator is not implemented')
        spec=importlib.util.spec_from_file_location('package_builder',path);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module);return module

    def test_manifest_contains_only_shareable_assets(self):
        api=self.api();files=api.package_files(ROOT)
        self.assertIn('skills/job-hunt/SKILL.md',files)
        self.assertFalse(any('/.superpowers/' in p or p.endswith('tracker.json') for p in files))
        self.assertEqual(api.validate_package(ROOT,files),[])

    def test_controlled_private_files_and_secrets_are_caught(self):
        api=self.api()
        with tempfile.TemporaryDirectory() as t:
            root=Path(t);(root/'skills/job-hunt').mkdir(parents=True)
            private=root/'skills/job-hunt/tracker.json';private.write_text('{"roles":[{"name":"FICTIONAL LEAK"}]}')
            self.assertTrue(api.validate_package(root,['skills/job-hunt/tracker.json']))
            doc=root/'README.md';doc.write_text('token sk-'+('x'*25))
            self.assertTrue(api.validate_package(root,['README.md']))
