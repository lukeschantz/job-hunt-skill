"""Run with Python 3.11+; all personal state needs an explicit workspace."""
import argparse
import json
from pathlib import Path
import sys
from job_hunt.workspace import init_workspace, doctor

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    for command in ('setup', 'doctor'):
        p = sub.add_parser(command); p.add_argument('--workspace', type=Path, required=True)
    args = parser.parse_args()
    try:
        if args.command == 'setup':
            paths = init_workspace(args.workspace)
            result = {'workspace': str(paths.root), 'next': 'Review candidate facts, preferences and source strategy with the user.'}
        else: result = doctor(args.workspace)
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except (ValueError, OSError) as error:
        print(json.dumps({'error': str(error)}), file=sys.stderr); return 2
    return 0

if __name__ == '__main__': sys.exit(main())
