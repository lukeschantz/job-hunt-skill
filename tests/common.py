import copy
from pathlib import Path
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'skills/job-hunt/scripts'))
from job_hunt.workspace import init_workspace

class PrivateTest(unittest.TestCase):
    def setUp(self):
        self.scratch = tempfile.TemporaryDirectory(); self.addCleanup(self.scratch.cleanup)
        self.root = Path(self.scratch.name)/'Search é'; init_workspace(self.root)

def role():
    return {'id':'role-one','company':'Example Org','title':'Program Manager','rank':1,'interest':'interested','notes':'My note','url':'https://careers.example.org/jobs/123','materials':[],'resumeVersions':[], 'application':{'status':'preparing','submittedAt':None,'resumeVersionId':None},'answers':{'travel':'Ask me'},'chatUrl':None}
