import importlib
import json
import threading
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from urllib.parse import urlencode
from common import PrivateTest,role
from job_hunt.store import load_state,update_state

class HTTPTest(PrivateTest):
    def setUp(self):
        super().setUp()
        try:api=importlib.import_module('job_hunt.server')
        except ImportError:self.fail('portable tracker server is not implemented')
        r=role();r['materials']=[{'label':'Résumé','path':'jobs/role-one/Resume é.md'},{'label':'Cover letter','path':'jobs/role-one/Cover Letter.md'},{'label':'Escape','path':'jobs/role-one/escape.md'}]
        folder=self.root/'jobs/role-one';folder.mkdir()
        (folder/'Resume é.md').write_text('Reviewed resume');(folder/'Cover Letter.md').write_text('Reviewed letter')
        outside=self.root.parent/'outside.md';outside.write_text('private');(folder/'escape.md').symlink_to(outside)
        update_state(self.root,0,lambda s:s.update(roles=[r]))
        self.server=api.TrackerServer(0,self.root);self.addCleanup(self.server.server_close)
        thread=threading.Thread(target=self.server.serve_forever,daemon=True);thread.start();self.addCleanup(self.server.shutdown)
        self.url=f'http://127.0.0.1:{self.server.server_port}'

    def request(self,path='/',method='GET',body=None,headers=None):
        h=headers or {}
        if body is not None:h={**h,'Content-Type':'application/json'};body=json.dumps(body).encode()
        req=Request(self.url+path,data=body,method=method,headers=h)
        try:r=urlopen(req,timeout=3)
        except HTTPError as e:r=e
        with r:return r.status,dict(r.headers),r.read()

class ServerTests(HTTPTest):
    def test_serve_workspace_not_installed_personal_data(self):
        status,_,body=self.request('/api/tracker');self.assertEqual(status,200)
        payload=json.loads(body);self.assertEqual(payload['roles'][0]['notes'],'My note')
        self.assertEqual(payload['roles'][0]['quickLinks'][0]['label'],'Resume (working)')
        self.assertEqual(self.request('/')[0],200)

    def test_personal_patch_conflict_and_research_field_rejection(self):
        self.assertEqual(self.request('/api/roles/role-one','PATCH',{'revision':1,'notes':'saved'})[0],200)
        self.assertEqual(self.request('/api/roles/role-one','PATCH',{'revision':1,'notes':'lost'})[0],409)
        self.assertEqual(self.request('/api/roles/role-one','PATCH',{'revision':2,'deadline':'2027-01-01'})[0],400)
        self.assertEqual(load_state(self.root)['roles'][0]['notes'],'saved')

    def test_documents_allowlist_and_symlink_escape(self):
        status,headers,body=self.request('/file?'+urlencode({'path':'jobs/role-one/Resume é.md'}))
        self.assertEqual(status,200);self.assertEqual(body.decode(),'Reviewed resume');self.assertEqual(headers['Cache-Control'],'no-store')
        for path in ('candidate/profile.json','../outside.md','jobs/role-one/escape.md'):
            self.assertEqual(self.request('/file?'+urlencode({'path':path}))[0],404)

    def test_cross_origin_and_oversized_body_rejected(self):
        self.assertEqual(self.request('/api/roles/role-one','PATCH',{'revision':1,'notes':'bad'},{'Origin':'https://other.example.org'})[0],403)
        self.assertEqual(self.request('/api/roles/role-one','PATCH',{'revision':1,'notes':'short'},{'Content-Length':'1100000'})[0],413)
