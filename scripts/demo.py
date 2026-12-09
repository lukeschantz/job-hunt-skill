"""Create a synthetic review workspace outside the installed skill."""
import argparse
from datetime import datetime,timezone
import json
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'skills/job-hunt/scripts'))
from job_hunt.workspace import init_workspace
from job_hunt.profile import confirm_profile,write_preferences
from job_hunt.sources import save_selection
from job_hunt.runs import start_run,finish_run
from job_hunt.research import import_research
from job_hunt.store import load_state
from job_hunt.documents import register_document


def create_demo(root):
    root=Path(root)
    if root.exists() and any(root.iterdir()):raise ValueError('Demo requires a new or empty folder; existing workspaces are preserved.')
    init_workspace(root)
    example=ROOT/'examples/fictional-candidate'
    payload=json.loads((example/'profile-input.json').read_text());confirm_profile(root,payload['profile'],payload['sources'])
    write_preferences(root,json.loads((example/'preferences.json').read_text()));save_selection(root,json.loads((example/'sources.json').read_text()))
    now=datetime.now(timezone.utc);run=start_run(root,now);profile=json.loads((root/'candidate/profile.json').read_text())
    obs={'company':'Example Foundation','title':'Accelerator Program Coordinator','employerKey':'example-foundation','requisitionId':'fictional-123','url':'https://careers.example.org/jobs/fictional-123','checkedAt':now.isoformat(),'availability':'verified_listing','evidence':{'sourceUrl':'https://careers.example.org/jobs/fictional-123','authority':'employer','httpStatus':200,'note':'FICTIONAL controlled fixture; not a live employer observation'},'fields':{'lane':'Program operations','roleType':'Community and programs','location':'UK remote','workType':'Fictional full-time employee role; benefits unknown','postedPay':'GBP 60,000–75,000 annual base (fictional)','payMin':60000,'payMax':75000,'payCurrency':'GBP','payPeriod':'annual','payBasis':'base salary','fit':'F001 supports participant communications and events. Budget ownership remains unknown.','nextAction':'Review the fictional packet; no real application.'},'snapshotText':'FICTIONAL POSTING\nCoordinate program events and participant communications. No real vacancy or deadline is represented.'}
    import_research(root,run['revision'],{'profileFingerprint':profile['fingerprint'],'observations':[obs],'sourceObservations':[{'sourceId':'vc-platform','attemptedAt':now.isoformat(),'outcome':'success','jobsFound':1,'reason':'Synthetic fixture only; no live source fetched'},{'sourceId':'venture-capital-careers','attemptedAt':now.isoformat(),'outcome':'manual_only','reason':'Synthetic coverage limitation'}]},run['token'],now=now)
    finish_run(root,run['token'],{'status':'partial','coverage':[{'sourceId':'vc-platform','outcome':'success'},{'sourceId':'venture-capital-careers','outcome':'manual_only'}],'summary':'Synthetic workflow demonstration; not a live search.'},now=now)
    job=load_state(root)['roles'][0];folder=root/'jobs'/job['id']/'working';folder.mkdir(parents=True,exist_ok=True)
    texts={'resume':('Resume.md','# Morgan Example\n\nFictional candidate\n\nCoordinated community events and participant communications for a fictional nonprofit program.\n\nEducation: coursework completed; no awarded graduate degree claimed.\n'),'cover_letter':('Cover Letter.md','Dear Example Foundation team,\n\nI am interested in program coordination because I enjoy organizing clear participant communications and events. My fictional community-program experience connects to those responsibilities. I would welcome a conversation about the role.\n\nMorgan Example\n')}
    for kind,(name,text) in texts.items():
        path=folder/name
        with path.open('x',encoding='utf-8') as f:f.write(text)
        register_document(root,job['id'],kind,path)
    return {'workspace':str(root.resolve()),'jobId':job['id'],'status':'fictional working drafts; exports/review required'}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--workspace',type=Path,required=True);args=parser.parse_args();print(json.dumps(create_demo(args.workspace),indent=2))
