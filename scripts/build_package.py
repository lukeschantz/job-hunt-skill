"""Build a candidate-free review archive from an explicit asset allowlist."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile

PRIVATE_NAMES={'tracker.json','profile.json','preferences.json','workspace.json','sources.json','.env'}
BLOCKED_PARTS={'.git','.superpowers','__pycache__','candidate','originals','backups','submitted','workspaces','private'}
PATTERNS=[re.compile(r'/(?:Users|home)/[^/\s]+/'),re.compile(r'[A-Z]:\\Users\\[^\\\s]+\\'),re.compile(r'sk-[A-Za-z0-9_-]{20,}'),re.compile(r'-----BEGIN (?:RSA |EC )?PRIVATE KEY-----'),re.compile(r'codex://threads/[a-f0-9]{8}-[a-f0-9-]{27,}')]


def package_files(root):
    root=Path(root)
    return sorted(['README.md']+[p.relative_to(root).as_posix() for p in (root/'skills/job-hunt').rglob('*') if p.is_file() and '__pycache__' not in p.parts and p.suffix not in ('.pyc','.pyo')])


def validate_package(root,files):
    root=Path(root).resolve();issues=[]
    for relative in files:
        p=Path(relative);actual=root/p
        if p.is_absolute() or '..' in p.parts or not (relative=='README.md' or relative.startswith('skills/job-hunt/')):issues.append(relative+': not in package allowlist');continue
        if p.name in PRIVATE_NAMES or p.name.startswith('.env') or BLOCKED_PARTS.intersection(p.parts):issues.append(relative+': private/runtime filename');continue
        if actual.is_symlink() or not actual.resolve().is_relative_to(root) or not actual.is_file():issues.append(relative+': unsafe/missing asset');continue
        try:text=actual.read_text(encoding='utf-8')
        except UnicodeError:issues.append(relative+': unexpected binary asset');continue
        if any(pattern.search(text) for pattern in PATTERNS):issues.append(relative+': possible private path/credential/session')
    return issues


def build(root,output):
    root=Path(root).resolve();output=Path(output).resolve();files=package_files(root);issues=validate_package(root,files)
    if issues:raise ValueError('\n'.join(issues))
    if output.is_relative_to(root/'skills'):raise ValueError('Write review archives outside the installed skill.')
    manifest={'schemaVersion':1,'status':'private-development-review; license not selected','files':[{'path':p,'sha256':hashlib.sha256((root/p).read_bytes()).hexdigest()} for p in files]}
    output.parent.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(output,'x',compression=zipfile.ZIP_DEFLATED) as z:
        for p in files:z.write(root/p,p)
        z.writestr('MANIFEST.json',json.dumps(manifest,indent=2)+'\n')
    return manifest

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,required=True);args=p.parse_args()
    result=build(Path(__file__).resolve().parents[1],args.output);print(json.dumps({'files':len(result['files']),'output':str(args.output),'status':result['status']},indent=2))
