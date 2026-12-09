"""Local JSON job-search helpers. Research and writing run in the agent host."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sys

if sys.version_info < (3,11):
    raise SystemExit('Job Hunt requires Python 3.11 or later.')

from job_hunt.workspace import init_workspace, doctor, save_capabilities
from job_hunt.store import read_json, load_state, import_legacy, export_state
from job_hunt.profile import confirm_profile, write_preferences
from job_hunt.sources import load_catalog, save_selection
from job_hunt.research import import_research
from job_hunt.runs import start_run, renew_run, finish_run, schedule_prompt, record_schedule, schedule_is_current
from job_hunt.documents import register_document, record_review, review_is_current, record_submission
from job_hunt.handoff import build_job_handoff, record_host_link, autofill_packet


def input_object(path):
    value=read_json(path)
    if not isinstance(value,dict):raise ValueError('Input JSON must be an object.')
    return value


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    commands=('setup','doctor','state','catalog','export-state','import-legacy','profile-confirm','preferences-save','sources-save','capabilities-save','research-start','research-renew','research-import','research-finish','document-register','review-record','review-check','submission-record','handoff','host-link-record','autofill-packet','schedule-prompt','schedule-record','schedule-check','serve')
    input_commands={'import-legacy','profile-confirm','preferences-save','sources-save','capabilities-save','research-finish','review-record','submission-record','host-link-record','schedule-record'}
    job_commands={'document-register','review-record','review-check','submission-record','handoff','host-link-record','autofill-packet'}
    host_commands={'handoff','host-link-record','autofill-packet','schedule-prompt'}
    for name in commands:
        p=sub.add_parser(name);p.add_argument('--workspace',type=Path,required=True)
        if name in input_commands:p.add_argument('--input',type=Path,required=True)
        if name in job_commands:p.add_argument('--job',required=True)
        if name in host_commands:p.add_argument('--host',choices=('codex','claude-code'),required=True)
        if name in ('research-renew','research-import','research-finish'):p.add_argument('--token','--run-token',dest='token',required=True)
        if name=='research-import':p.add_argument('--observations',type=Path,required=True);p.add_argument('--expected-revision',type=int,required=True)
        if name=='research-start':p.add_argument('--scheduled',action='store_true')
        if name=='document-register':p.add_argument('--kind',choices=('resume','cover_letter','attachment'),required=True);p.add_argument('--path',type=Path,required=True)
        if name=='export-state':p.add_argument('--output',type=Path,required=True)
        if name=='serve':p.add_argument('--port',type=int,default=0)
    args=parser.parse_args(argv);root=args.workspace;c=args.command
    try:
        data=input_object(args.input) if c in input_commands and c!='import-legacy' else None
        now=datetime.now(timezone.utc)
        if c=='setup':result={'workspace':str(init_workspace(root).root),'next':'Confirm career facts, preferences and source strategy before research.'}
        elif c=='doctor':result=doctor(root)
        elif c=='state':result=load_state(root)
        elif c=='catalog':result=load_catalog()
        elif c=='export-state':export_state(root,args.output);result={'exported':str(args.output)}
        elif c=='import-legacy':result=import_legacy(root,args.input)
        elif c=='profile-confirm':result=confirm_profile(root,data.get('profile',{}),data.get('sources',[]))
        elif c=='preferences-save':result=write_preferences(root,data)
        elif c=='sources-save':result=save_selection(root,data)
        elif c=='capabilities-save':result=save_capabilities(root,data)
        elif c=='research-start':result=start_run(root,now,scheduled=args.scheduled)
        elif c=='research-renew':result=renew_run(root,args.token,now)
        elif c=='research-import':result=import_research(root,args.expected_revision,input_object(args.observations),args.token,now=now)
        elif c=='research-finish':result=finish_run(root,args.token,data,now=now)
        elif c=='document-register':result=register_document(root,args.job,args.kind,args.path)
        elif c=='review-record':result=record_review(root,args.job,data)
        elif c=='review-check':result={'current':review_is_current(root,args.job)}
        elif c=='submission-record':result=record_submission(root,args.job,data)
        elif c=='handoff':result=build_job_handoff(root,args.job,args.host)
        elif c=='host-link-record':result=record_host_link(root,args.job,args.host,data)
        elif c=='autofill-packet':result=autofill_packet(root,args.job,args.host)
        elif c=='schedule-prompt':result=schedule_prompt(root,args.host)
        elif c=='schedule-record':result=record_schedule(root,data)
        elif c=='schedule-check':result={'current':schedule_is_current(root)}
        elif c=='serve':
            from job_hunt.server import serve
            serve(root,args.port);return 0
        print(json.dumps(result,ensure_ascii=False,indent=2,allow_nan=False));return 0
    except (ValueError,OSError,KeyError,TypeError) as error:
        print(json.dumps({'error':str(error),'type':type(error).__name__},ensure_ascii=False),file=sys.stderr);return 2

if __name__=='__main__':sys.exit(main())
