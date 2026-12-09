"""Serve one explicit private workspace on loopback."""
import argparse
import copy
from datetime import date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
from urllib.parse import parse_qs, quote, unquote, urlsplit
from uuid import uuid4
from .store import load_state as load_workspace_state, update_state as update_workspace_state, RevisionConflict, ValidationError, safe_path
from .workspace import SKILL_ROOT
from .research import normalize_pay
from .documents import current_review, file_hash
from .profile import fingerprint
TRACKER_DIR = SKILL_ROOT / 'assets/tracker'
ASSETS = {
    '/': ('index.html', 'text/html; charset=utf-8'),
    '/index.html': ('index.html', 'text/html; charset=utf-8'),
    '/styles.css': ('styles.css', 'text/css; charset=utf-8'),
    '/app.js': ('app.js', 'text/javascript; charset=utf-8'),
}
DOCUMENT_TYPES = {
    '.pdf': ('application/pdf', 'inline'),
    '.md': ('text/plain; charset=utf-8', 'inline'),
    '.txt': ('text/plain; charset=utf-8', 'inline'),
    '.html': ('application/octet-stream', 'attachment'),
    '.htm': ('application/octet-stream', 'attachment'),
    '.doc': ('application/msword', 'attachment'),
    '.docx': ('application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'attachment'),
    '.odt': ('application/vnd.oasis.opendocument.text', 'attachment'),
    '.rtf': ('application/rtf', 'attachment'),
}
INTERESTS = {'unmarked', 'maybe', 'interested', 'high', 'pass'}
STAGES = {'unconfirmed', 'not_applied', 'preparing', 'applied', 'interview',
          'offer', 'rejected', 'withdrawn'}
INTERVIEW_OUTCOMES = {'unknown', 'reached', 'not_reached'}
DATE_FIELDS = {'submittedAt', 'firstInterviewAt', 'responseAt'}
MAX_REQUEST_BYTES = 1024 * 1024


class RequestError(Exception):
    def __init__(self, status, message, **details):
        super().__init__(message)
        self.status = status
        self.payload = {'error': message, **details}


class TrackerServer(ThreadingHTTPServer):
    def __init__(self, port, root):
        super().__init__(('127.0.0.1', port), TrackerHandler)
        self.root = Path(root).resolve()
        self.data_path = self.root / "tracker.json"
        self.jobs_dir = self.root
        port = self.server_port
        self.hosts = {f'127.0.0.1:{port}', f'localhost:{port}'}
        if port == 80:
            self.hosts.update({'127.0.0.1', 'localhost'})

    def load_state(self):
        return load_workspace_state(self.root)

    def update_state(self, revision, apply):
        try:
            return update_workspace_state(self.root, revision, apply)
        except RevisionConflict as error:
            raise RequestError(409, str(error)) from error
        except ValidationError as error:
            raise RequestError(400, str(error)) from error

    def resolve_document(self, path):
        if not isinstance(path, str) or '\\' in path:
            return None
        if any(ord(character) < 32 or 0xD800 <= ord(character) <= 0xDFFF for character in path):
            return None
        if any(part in {'', '.', '..'} for part in path.split('/')):
            return None
        suffix = Path(path).suffix.lower()
        if suffix not in DOCUMENT_TYPES:
            return None
        try:
            resolved = (self.jobs_dir / path).resolve(strict=True)
            is_tracker_source = resolved.is_relative_to(TRACKER_DIR)
            is_resume_base = resolved.is_relative_to(TRACKER_DIR / 'Resume bases')
            if (resolved.is_relative_to(self.jobs_dir) and (not is_tracker_source or is_resume_base)
                    and resolved.suffix.lower() == suffix and resolved.is_file()):
                return resolved
        except (OSError, RuntimeError):
            return None
        return None

    def patch_role(self, state, role_id, changes):
        role = find_role(state, role_id)
        if 'interest' in changes:
            role['interest'] = enum_value(changes['interest'], INTERESTS, 'interest')
        if 'notes' in changes:
            if not isinstance(changes['notes'], str):
                raise RequestError(400, 'Notes must be text.')
            role['notes'] = changes['notes']
        versions = role.setdefault('resumeVersions', [])
        if 'resumeVersion' in changes:
            self.add_resume_version(state, versions, changes['resumeVersion'])
        if 'application' in changes:
            application = validate_application(changes['application'], versions)
            previous = role.get('application', {})
            saved = {**previous, **application}
            if ((saved.get('status')=='applied' and previous.get('status')!='applied')
                or any(k in application and application[k]!=previous.get(k) for k in ('submittedAt','resumeVersionId'))):
                raise RequestError(400, 'Ask your agent to record this submission with exact document versions or versions unknown, then refresh. Submission evidence is preserved separately.')
            if saved.get('status') == 'interview' or saved.get('firstInterviewAt'):
                if application.get('interviewOutcome') == 'not_reached':
                    raise RequestError(400, 'An interview stage or date already records that an interview was reached.')
                saved['interviewOutcome'] = 'reached'
            role['application'] = saved

    def add_resume_version(self, state, versions, version):
        if not isinstance(version, dict) or set(version) != {'label', 'path', 'family'}:
            raise RequestError(400, 'A résumé version requires a label, path, and family.')
        label, path, family = version['label'], version['path'], version['family']
        if not isinstance(label, str) or not label.strip():
            raise RequestError(400, 'Enter a label for the résumé version.')
        document = self.resolve_document(path)
        if document is None:
            raise RequestError(400, 'Enter an existing document path relative to this private workspace.')
        if family is not None and all(entry['id'] != family for entry in state['resumeFamilies']):
            raise RequestError(400, 'Select an existing résumé family.')
        for existing in versions:
            other = self.resolve_document(existing['path'])
            if existing['path'] == path or (other is not None and document == other):
                raise RequestError(400, 'This path is already listed for the role.')
        versions.append({'id': uuid4().hex, 'label': label.strip(), 'path': path, 'family': family})


def enum_value(value, allowed, name):
    if not isinstance(value, str) or value not in allowed:
        raise RequestError(400, f'Invalid {name}.')
    return value


def validate_application(application, versions):
    allowed = DATE_FIELDS | {'status', 'source', 'resumeVersionId', 'interviewOutcome'}
    if not isinstance(application, dict) or application.keys() - allowed:
        raise RequestError(400, 'Invalid application fields.')
    if 'status' in application:
        enum_value(application['status'], STAGES, 'application status')
    if 'interviewOutcome' in application:
        enum_value(application['interviewOutcome'], INTERVIEW_OUTCOMES, 'interview outcome')
    for field in DATE_FIELDS & application.keys():
        value = application[field]
        if value is not None:
            if not isinstance(value, str):
                raise RequestError(400, f'{field} must be a valid date or null.')
            try:
                if 'T' in value:
                    valid = datetime.fromisoformat(value.replace('Z', '+00:00')).tzinfo is not None
                else:
                    valid = date.fromisoformat(value).isoformat() == value
            except ValueError:
                valid = False
            if not valid:
                raise RequestError(400, f'{field} must be a valid date or timestamp with a time zone.')
    source = application.get('source')
    if source is not None and not isinstance(source, str):
        raise RequestError(400, 'Application source must be text or null.')
    version_id = application.get('resumeVersionId')
    if version_id is not None and all(version['id'] != version_id for version in versions):
        raise RequestError(400, 'Select a résumé version listed for this role.')
    return application


def find_role(state, role_id):
    for role in state['roles']:
        if role['id'] == role_id:
            return role
    raise RequestError(404, 'Role not found.')


def reorder(state, role_id, before_id):
    if not isinstance(role_id, str) or (before_id is not None and not isinstance(before_id, str)):
        raise RequestError(400, 'Specify a role and a destination role or null.')
    role = find_role(state, role_id)
    before = find_role(state, before_id) if before_id is not None else None
    roles = sorted(state['roles'], key=lambda item: item['rank'])
    if role is not before:
        roles.remove(role)
        destination = roles.index(before) if before is not None else len(roles)
        roles.insert(destination, role)
    for rank, item in enumerate(roles, start=1):
        item['rank'] = rank
    state['roles'] = roles


def listed_paths(state):
    for role in state['roles']:
        for document in role.get('materials', []) + role.get('resumeVersions', []) + role.get('documentVersions', []):
            yield document['path']
    for family in state['resumeFamilies']:
        for document in family.get('examples', []):
            yield document['path']


class TrackerHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.respond(write=False)

    def do_HEAD(self):
        self.respond(write=False)

    def do_PATCH(self):
        self.respond(write=True)

    def do_POST(self):
        self.respond(write=True)

    def respond(self, write):
        try:
            self.check_browser(write)
            target = urlsplit(self.path)
            if write:
                self.write_route(target.path)
            else:
                self.read_route(target)
        except RequestError as error:
            self.send_json(error.status, error.payload)
        except (BrokenPipeError, ConnectionResetError):
            return
        except (ValueError, OSError):
            self.send_json(500, {'error': 'The tracker could not read or save its data.'})

    def check_browser(self, write):
        hosts = self.headers.get_all('Host', [])
        if len(hosts) != 1 or hosts[0].lower() not in self.server.hosts:
            raise RequestError(403, 'Use the tracker’s local address.')
        origins = self.headers.get_all('Origin', [])
        if write and origins and origins != [f'http://{hosts[0].lower()}']:
            raise RequestError(403, 'Open the tracker locally to make changes.')

    def read_route(self, target):
        if target.path == '/api/tracker':
            self.send_json(200, tracker_view(self.server))
        elif target.path == '/file':
            parameters = parse_qs(target.query, keep_blank_values=True)
            values = parameters.get('path', [])
            if len(values) != 1:
                raise RequestError(404, 'File not found.')
            path = values[0]
            state = self.server.load_state()
            if path not in listed_paths(state):
                raise RequestError(404, 'File not found.')
            document = self.server.resolve_document(path)
            if document is None:
                raise RequestError(404, 'File not found.')
            content_type, disposition = DOCUMENT_TYPES[document.suffix.lower()]
            filename = quote(Path(path).name, safe='')
            self.send_file(document, content_type, f"{disposition}; filename*=UTF-8''{filename}")
        elif target.path in ASSETS:
            asset_name, content_type = ASSETS[target.path]
            self.send_file(TRACKER_DIR / asset_name, content_type, None)
        else:
            raise RequestError(404, 'Page not found.')

    def write_route(self, path):
        if self.command == 'POST' and path == '/api/reorder':
            payload = self.read_json()
            if set(payload) != {'revision', 'id', 'beforeId'}:
                raise RequestError(400, 'Send a revision, role ID, and destination role or null.')
            apply = lambda state: reorder(state, payload['id'], payload['beforeId'])
        elif self.command == 'PATCH' and path.startswith('/api/roles/') and path.count('/') == 3:
            role_id = unquote(path.removeprefix('/api/roles/'))
            payload = self.read_json()
            if payload.keys() - {'revision', 'interest', 'notes', 'application', 'resumeVersion'}:
                raise RequestError(400, 'Invalid role fields.')
            apply = lambda state: self.server.patch_role(state, role_id, payload)
        else:
            raise RequestError(404, 'Page not found.')
        self.server.update_state(payload['revision'], apply)
        self.send_json(200, tracker_view(self.server))

    def read_json(self):
        if self.headers.get_content_type() != 'application/json':
            raise RequestError(415, 'Send application/json.')
        lengths = self.headers.get_all('Content-Length', [])
        if (len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdigit()
                or self.headers.get('Transfer-Encoding')):
            raise RequestError(400, 'Send a JSON request body with Content-Length.')
        if len(lengths[0]) > 7 or int(lengths[0]) > MAX_REQUEST_BYTES:
            raise RequestError(413, 'The edit is too large.')
        try:
            body = json.loads(self.rfile.read(int(lengths[0])))
        except (ValueError, RecursionError):
            raise RequestError(400, 'The request body must be valid JSON.') from None
        if not isinstance(body, dict) or type(body.get('revision')) is not int or body['revision'] < 0:
            raise RequestError(400, 'Send the current integer revision.')
        return body

    def send_json(self, status, payload):
        body = json.dumps(payload).encode('utf-8')
        self.send_headers(status, 'application/json; charset=utf-8', len(body))
        if self.command != 'HEAD':
            self.wfile.write(body)

    def send_file(self, path, content_type, disposition):
        try:
            document = path.open('rb')
        except (FileNotFoundError, IsADirectoryError):
            raise RequestError(404, 'File not found.') from None
        with document:
            size = os.fstat(document.fileno()).st_size
            self.send_headers(200, content_type, size, disposition)
            if self.command != 'HEAD':
                shutil.copyfileobj(document, self.wfile)

    def send_headers(self, status, content_type, content_length, disposition=None):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(content_length))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Cross-Origin-Resource-Policy', 'same-origin')
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        if disposition is not None:
            self.send_header('Content-Disposition', disposition)
        self.end_headers()

    def log_message(self, format, *args):
        # Request URLs can contain names of private job materials.
        pass



def tracker_view(server):
    state = copy.deepcopy(server.load_state())
    state['workspacePath']=str(server.root)
    for role in state['roles']:
        normalize_pay(role)
        review_stale = bool(role.get('review')) and not current_review(server.root,role)
        if review_stale: role['reviewNeeded']=True
        reviewed=role.get('review',{}).get('documents',{})
        for doc in role.get('documentVersions',[])+role.get('resumeVersions',[]):
            if doc.get('status')!='approved':continue
            entry=reviewed.get(doc.get('kind'),{})
            try:valid=not review_stale and entry.get('id')==doc['id'] and entry.get('hash')==doc.get('hash') and file_hash(safe_path(server.root,doc['path']))==doc.get('hash')
            except (OSError,ValueError):valid=False
            if not valid:
                doc['status']='needs review'
                doc['label']=doc.get('label','Document').replace('(approved)','(needs review)')
        links=[]
        for kind, title in [('resume','Resume'),('cover_letter','Cover letter')]:
            docs=[v for v in role.get('documentVersions',[]) if v.get('kind')==kind and v.get('status')!='submitted']
            if docs:
                doc=next((v for v in docs if v['id']==role.get('currentDocuments',{}).get(kind)),docs[-1]); label=title+' ('+('needs review' if review_stale and doc.get('status')=='approved' else doc.get('status','working'))+')'
            else:
                matcher=('resume','résumé') if kind=='resume' else ('cover letter',)
                docs=[m for m in role.get('materials',[])+role.get('resumeVersions',[]) if any(t in m.get('label','').casefold() for t in matcher)]
                doc=docs[-1] if docs else None; label=title+' (working)'
            if doc and server.resolve_document(doc['path']): links.append({'label':label,'path':doc['path']})
        role['quickLinks']=links
    state['viewFingerprint']=fingerprint(state)
    return state


def serve(root, port=0):
    load_workspace_state(root)
    try:
        server=TrackerServer(port,root)
    except OSError as error:
        raise ValueError('Cannot bind local port. Choose --port 0 for a free port; other apps were not changed.') from error
    with server:
        print(f'http://127.0.0.1:{server.server_port}',flush=True)
        try:server.serve_forever()
        except KeyboardInterrupt:pass

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace',type=Path,required=True);parser.add_argument('--port',type=int,default=0)
    args=parser.parse_args();serve(args.workspace,args.port)
