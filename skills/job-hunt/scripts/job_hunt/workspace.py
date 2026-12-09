"""Private workspace setup; never stores personal data in the installed skill."""
from dataclasses import dataclass
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import platform
import sys
from uuid import uuid4

SKILL_ROOT = Path(__file__).resolve().parents[2]

def utcnow():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')

@dataclass(frozen=True)
class WorkspacePaths:
    root: Path
    @property
    def tracker(self): return self.root / 'tracker.json'
    @property
    def profile(self): return self.root / 'candidate/profile.json'
    @property
    def preferences(self): return self.root / 'candidate/preferences.json'
    @property
    def sources(self): return self.root / 'search/sources.json'

def private_write(path, value):
    data = json.dumps(value, ensure_ascii=False, indent=2) + '\n'
    with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), 'w', encoding='utf-8') as f:
        f.write(data)

def init_workspace(root: Path) -> WorkspacePaths:
    root = Path(root).expanduser().resolve()
    if root.is_relative_to(SKILL_ROOT):
        raise ValueError('Choose a private workspace outside the installed skill.')
    paths = WorkspacePaths(root)
    if root.exists() and any(root.iterdir()):
        required = [root/'workspace.json', paths.tracker, paths.profile, paths.preferences, paths.sources]
        if not all(p.is_file() and not p.is_symlink() for p in required):
            raise ValueError('Existing folder is not a complete workspace; preserve it and choose a new folder.')
        if json.loads(required[0].read_text(encoding='utf-8')).get('schemaVersion') != 1:
            raise ValueError('Unsupported workspace schema; no files changed.')
        root.chmod(0o700)
        return paths
    root.mkdir(parents=True, exist_ok=True, mode=0o700)
    root.chmod(0o700)
    for name in ('candidate','candidate/originals', 'search', 'jobs', 'runs', 'backups'):
        (root/name).mkdir(parents=True, exist_ok=True, mode=0o700)
    identity = str(uuid4())
    private_write(root/'workspace.json', {'schemaVersion': 1, 'workspaceId': identity, 'createdAt': utcnow(), 'capabilities': {}})
    private_write(paths.tracker, {'schemaVersion': 1, 'workspaceId': identity, 'revision': 0, 'roles': [], 'resumeFamilies': [], 'sourceHealth': {}, 'runs': [], 'activeResearchRun': None})
    private_write(paths.profile, {'schemaVersion': 1, 'revision': 0, 'confirmed': False, 'name': None, 'facts': [], 'history': []})
    private_write(paths.preferences, {'schemaVersion': 1, 'confirmed': False, 'roleFamilies': [], 'locations': [], 'compensation': None, 'schedule': None})
    private_write(paths.sources, {'schemaVersion': 1, 'confirmed': False, 'selections': [], 'privateSources': []})
    return paths

def doctor(root: Path) -> dict:
    result = {'python': platform.python_version(), 'pythonSupported': sys.version_info >= (3, 11), 'platform': platform.system(), 'workspace': {'status': 'invalid'}, 'capabilities': {}}
    try:
        root = Path(root).resolve()
        config = json.loads((root/'workspace.json').read_text(encoding='utf-8'))
        for path in ('tracker.json', 'candidate/profile.json', 'candidate/preferences.json', 'search/sources.json'):
            data = json.loads((root/path).read_text(encoding='utf-8'))
            if data.get('schemaVersion') != 1: raise ValueError('Unsupported schema')
        result['workspace'] = {'status': 'valid', 'workspaceId': config['workspaceId']}
        result['capabilities'] = config.get('capabilities', {})
        result['note'] = 'Research, browser, export, scheduling and conversation tools require verification in the active agent session.'
    except (OSError, ValueError, KeyError) as error:
        result['workspace']['error'] = str(error)
    return result


def save_capabilities(root: Path, capabilities: dict) -> dict:
    from .store import ValidationError, read_json, atomic_json, safe_path, workspace_lock
    if not isinstance(capabilities,dict):raise ValidationError('Provide capabilities by host.')
    allowed={'research','browser','export','conversations','scheduling'}
    for host,values in capabilities.items():
        if host not in ('codex','claude-code') or not isinstance(values,dict):raise ValidationError('Capabilities need codex/claude-code host objects.')
        if set(values)-allowed or any(v not in ('available','unavailable','unknown') for v in values.values()):raise ValidationError('Record available/unavailable/unknown for known capabilities.')
    with workspace_lock(root):
        path=safe_path(root,'workspace.json');config=read_json(path)
        config.setdefault('capabilities',{}).update(capabilities);config['capabilitiesCheckedAt']=utcnow();atomic_json(path,config)
    return config['capabilities']
