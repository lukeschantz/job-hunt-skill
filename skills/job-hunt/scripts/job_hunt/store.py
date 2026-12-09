"""Atomic, revisioned JSON storage shared by the browser and agent commands."""
from contextlib import contextmanager
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
from .workspace import SKILL_ROOT, private_write

class ValidationError(ValueError): pass
class UnsupportedSchema(ValidationError): pass
class RevisionConflict(ValidationError): pass


def safe_path(root: Path, relative: str) -> Path:
    root = Path(root).resolve()
    rel = Path(relative)
    if not relative or rel.is_absolute() or '..' in rel.parts or '\\' in relative:
        raise ValidationError('Use a workspace-relative path without traversal.')
    candidate = root / rel
    if not candidate.resolve().is_relative_to(root):
        raise ValidationError('Path escapes the private workspace.')
    return candidate


def read_json(path: Path):
    if path.is_symlink(): raise ValidationError('Refusing a symlinked state file.')
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except (json.JSONDecodeError, UnicodeError) as error:
        raise ValidationError(f'Invalid JSON in {path.name}; original preserved.') from error


def atomic_json(path: Path, value: dict):
    if path.is_symlink(): raise ValidationError('Refusing a symlinked state file.')
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=path.parent, prefix='.save-', delete=False) as f:
            temporary = Path(f.name)
            json.dump(value, f, ensure_ascii=False, indent=2, allow_nan=False)
            f.write('\n'); f.flush(); os.fsync(f.fileno())
        os.replace(temporary, path)
    finally:
        if temporary is not None: temporary.unlink(missing_ok=True)


@contextmanager
def workspace_lock(root: Path):
    path = safe_path(root, '.job-hunt.lock')
    if path.is_symlink(): raise ValidationError('Refusing a symlinked lock.')
    fd = os.open(path, os.O_RDWR | os.O_CREAT, 0o600)
    with os.fdopen(fd, 'r+b') as f:
        if os.name == 'nt':
            import msvcrt
            if os.fstat(f.fileno()).st_size == 0: f.write(b'\0'); f.flush()
            f.seek(0); msvcrt.locking(f.fileno(), msvcrt.LK_LOCK, 1)
            try: yield
            finally: f.seek(0); msvcrt.locking(f.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl
            fcntl.flock(f.fileno(), fcntl.LOCK_EX)
            try: yield
            finally: fcntl.flock(f.fileno(), fcntl.LOCK_UN)


def validate_state(state):
    if not isinstance(state, dict) or state.get('schemaVersion') != 1:
        raise UnsupportedSchema('Unsupported tracker schema; no files changed.')
    if type(state.get('revision')) is not int or state['revision'] < 0:
        raise ValidationError('Tracker revision must be a nonnegative integer.')
    if not isinstance(state.get('workspaceId'), str) or not isinstance(state.get('roles'), list):
        raise ValidationError('Invalid tracker identity or roles.')
    if not isinstance(state.get('resumeFamilies'), list): raise ValidationError('Invalid document families.')
    ids = set(); ranks = set()
    for role in state['roles']:
        if not isinstance(role, dict): raise ValidationError('Invalid role.')
        identity = role.get('id')
        if not isinstance(identity, str) or not re.fullmatch(r'[A-Za-z0-9_-]+', identity) or identity in ids:
            raise ValidationError('Role IDs must be unique safe identifiers.')
        rank = role.get('rank')
        if type(rank) is not int or rank < 1 or rank in ranks: raise ValidationError('Role ranks must be positive and unique.')
        ids.add(identity); ranks.add(rank)
    json.dumps(state, allow_nan=False)


def load_state(root: Path) -> dict:
    state = read_json(safe_path(root, 'tracker.json')); validate_state(state); return state


def update_state(root: Path, expected_revision: int, mutate) -> dict:
    if type(expected_revision) is not int: raise ValidationError('Expected revision must be an integer.')
    with workspace_lock(root):
        before = load_state(root)
        if before['revision'] != expected_revision:
            raise RevisionConflict(f"Data changed (current revision {before['revision']}); reload and review before saving.")
        after = copy.deepcopy(before); mutate(after)
        if after.get('workspaceId') != before['workspaceId'] or after.get('schemaVersion') != before['schemaVersion']:
            raise ValidationError('Cannot change workspace identity/schema during an update.')
        after['revision'] = before['revision'] + 1; validate_state(after)
        backup = safe_path(root, f"backups/state-{before['revision']:08d}.json")
        backup.parent.mkdir(exist_ok=True)
        if not backup.exists(): atomic_json(backup, before)
        atomic_json(safe_path(root, 'tracker.json'), after)
        for stale in sorted(backup.parent.glob('state-*.json'))[:-20]: stale.unlink()
        return after


def import_legacy(root: Path, source: Path) -> dict:
    raw = Path(source).read_bytes(); legacy = json.loads(raw)
    if not isinstance(legacy.get('roles'), list): raise ValidationError('Legacy input needs roles.')
    fingerprint = hashlib.sha256(raw).hexdigest(); state = load_state(root)
    if fingerprint in state.get('legacyImports', []): return state
    if state['roles']: raise ValidationError('Import into a fresh workspace only; source and destination preserved.')
    def apply(s):
        s['roles'] = copy.deepcopy(legacy['roles'])
        s['resumeFamilies'] = copy.deepcopy(legacy.get('resumeFamilies', []))
        s['legacyImports'] = [fingerprint]
        s['legacyImportNote'] = 'Record references retained; source documents were not copied. Add only files explicitly chosen by the user.'
    return update_state(root, state['revision'], apply)


def export_state(root: Path, destination: Path) -> None:
    destination = Path(destination).expanduser().resolve()
    if destination.is_relative_to(SKILL_ROOT): raise ValidationError('Do not export personal data into the skill.')
    private_write(destination, load_state(root))
