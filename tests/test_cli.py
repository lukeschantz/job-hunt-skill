import json
from pathlib import Path
import subprocess
import sys
from common import PrivateTest

CLI=Path(__file__).resolve().parents[1]/'skills/job-hunt/scripts/job_hunt_cli.py'
class CLITests(PrivateTest):
    def run_cli(self,command,*args):
        result=subprocess.run([sys.executable,'-B',str(CLI),command,'--workspace',str(self.root),*map(str,args)],text=True,capture_output=True)
        try:data=json.loads(result.stdout or result.stderr)
        except json.JSONDecodeError:data={'unstructured':result.stderr}
        return result,data

    def test_export_is_private_and_does_not_overwrite(self):
        target=self.root.parent/'export.json';result,data=self.run_cli('export-state','--output',target)
        self.assertEqual(result.returncode,0,result.stderr);self.assertEqual(json.loads(target.read_text())['roles'],[])
        result,_=self.run_cli('export-state','--output',target);self.assertEqual(result.returncode,2)

    def test_profile_preferences_and_sources_are_executable_commands(self):
        inputs=[('profile-confirm',{'profile':{'name':'Morgan Example','confirmed':True,'revision':0,'facts':[{'id':'F1','text':'Coordinated community events','status':'candidate_confirmed','sources':['user']} ]},'sources':[{'id':'user','kind':'candidate_report'}]}),('preferences-save',{'confirmed':True,'roleFamilies':['operations'],'locations':['UK'],'compensation':None,'schedule':None}),('sources-save',{'confirmed':True,'selections':[{'sourceId':'vc-platform','enabled':True,'priority':1,'query':'operations'}],'privateSources':[]})]
        for command,data in inputs:
            path=self.root.parent/(command+'.json');path.write_text(json.dumps(data));result,_=self.run_cli(command,'--input',path);self.assertEqual(result.returncode,0,result.stderr)
        result,run=self.run_cli('research-start');self.assertEqual(result.returncode,0,result.stderr);self.assertIn('token',run)
        result,_=self.run_cli('schedule-check');self.assertEqual(result.returncode,0,result.stderr)

    def test_capabilities_are_explicit_and_unknown_values_rejected(self):
        path=self.root.parent/'capabilities.json';path.write_text(json.dumps({'codex':{'browser':'unknown'}}))
        result,data=self.run_cli('capabilities-save','--input',path);self.assertEqual(result.returncode,0,result.stderr)
        path.write_text(json.dumps({'codex':{'browser':'guaranteed_magic'}}))
        result,_=self.run_cli('capabilities-save','--input',path);self.assertEqual(result.returncode,2)
