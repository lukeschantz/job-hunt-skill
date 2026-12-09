# Shared JSON records

Use UTF-8 JSON. Retain unknown fields and existing history. Read actual current files before a write, validate and advance their revision where present, and keep a backup. A candidate correction does not authorize replacing unrelated user edits.

## Private folder

| Path | Contents |
| --- | --- |
| `index.html`, `styles.css`, `storage.js`, `host.js`, `app.js`, `theme.js` | Tracker assets copied from the installed skill for the optional standalone fallback |
| `tracker.json` | Shared roles, tracking, documents, reviews, source health and run history |
| `candidate/profile.json` | Reviewed career facts, source registry and correction history |
| `candidate/career-record.md` | Readable reviewed career record, reconciled with JSON |
| `candidate/preferences.json` | Targets, constraints, compensation, requested schedule |
| `candidate/originals/` | Preserved candidate-provided sources |
| `search/sources.json` | Private selected sources, overrides and queries |
| `jobs/<id>/postings/`, `working/`, `submitted/` | Evidence, editable drafts and immutable submitted copies |
| `backups/`, `runs/` | Recoverable prior state and dated research reports |

## Tracker

Required top-level keys: `schemaVersion:1`, nonempty `workspaceId`, integer `revision >=0`, `roles:[]`, `resumeFamilies:[]`. Optional `workspaceName` and `workspacePath` identify this private search for handoffs. The path is set privately by the agent and never belongs in a reusable template. Optional `capabilities` is host-nested with research/browser/export/conversations/scheduling values available/unavailable/unknown, based on actual observed tools.

Each role requires unique `id` (letters/digits/underscore/hyphen, up to 80 characters), unique positive integer `rank`, `company`, `title`, and an HTTP(S) `url`. Use stable IDs; do not regenerate them after refresh.

Personal fields: `rank`, `interest` (unmarked/maybe/interested/high/pass), `notes`, `application`, `applicationHistory`, `answers`, `submissions`, `documentVersions`, `resumeVersions`, `currentDocuments`, `review`, `reviewHistory`, `chatUrl`, `hostLinks`, `events` and unknown user extensions. Research preserves these; it can set reviewNeeded true when relevant facts change.

Research-owned fields: `company`, `title`, `employerKey`, `requisitionId`, `url`, `verifiedEmployerUrl`, `discoveryUrls`, `lane`, `roleType`, `niche`, `priority`, `workType`, `location`, `officeDays`, `postedDate`, `foundDate`, `deadline`, `deadlineText`, `postedPay`, `payMin`, `payMax`, `payCurrency`, `payPeriod`, `payBasis`, `availability`, `checkedAt`, `evidence`, `postingCheck`, `snapshotHash`, `postingFingerprint`, `researchHistory`, `fit`, `nextAction`, and posting references in `materials`. Keep first-seen foundDate stable. SnapshotHash is the SHA-256 of exact preserved posting text.

`materials` is an array of file-reference objects, each with a safe relative `path` and an optional text `label`; `kind` can describe its purpose. Use `[]` when there are no saved materials. For example, these fields belong on a role with ID `example-role`:

```json
{
  "materials": [
    {
      "kind": "posting",
      "path": "jobs/example-role/postings/original.txt",
      "label": "Original posting"
    }
  ]
}
```

Evidence: `{sourceUrl, authority, httpStatus, note}`; authority is employer/mirror/discovery. Availability: verified_listing/unlisted/unverified/explicitly_closed. Closure adds explicitClosure true backed by actual employer evidence. Observations are appended to researchHistory with date/evidence/fields; older contradictory observations remain history.

Application: `{status, submittedAt, firstInterviewAt, responseAt, source, resumeVersionId, interviewOutcome}`. Status: unconfirmed/not_applied/preparing/applied/interview/offer/rejected/withdrawn. Dates are valid YYYY-MM-DD or null. interviewOutcome: unknown/reached/not_reached. A resumeVersionId identifies an actual submitted version or null; never select an editable working file as what was sent.

The browser's Applied transition records a candidate-report submission with unknown documents and preserves prior application history. Exact copies are reconciled by the agent from evidence; the browser does not infer them from whichever draft is current.

## Candidate and sources

Profile: `{schemaVersion:1, revision, confirmed, name, facts, sources, history}`. Fact: `{id, text, status, sources:[sourceId]}`; status is source_claim/candidate_confirmed/uncertain. Register source IDs and references/observed dates. On correction, read current revision and both career views, preserve the prior record in history, reconcile all edits and increment revision. Set confirmed only after actual candidate review.

Preferences: `{schemaVersion:1, confirmed, roleFamilies:[], locations:[], compensation:null, schedule:null}` plus chosen constraints. Compensation is null or `{minimum, target, currency, period, basis}`; period annual/monthly/hourly, basis base/ote/total/unknown. Unresolved terms are null. Requested schedule includes cadence (manual/daily/weekly/weekdays/custom), IANA timezone, specific time/days, effortMinutes and notification preferences chosen by the person.

Sources: `{schemaVersion:1, confirmed, selections:[], privateSources:[]}`. Selection: `{sourceId, enabled, priority, query}`. Private source records use the public catalog shape; overrides and private queries survive catalog updates. sourceHealth is keyed by sourceId. Each entry stores lastAttempt (an observation object), optional lastSuccess (the latest successful observation), and history. An observation contains sourceId, attemptedAt, outcome and reason; jobsFound is a number only for successful searches. Outcomes are success/blocked/error/manual_only/unavailable. Failed attempts never advance lastSuccess.

## Documents and reviews

DocumentVersion: `{id, kind, label, path, hash, status, createdAt}`. Kind: resume/cover_letter/attachment; status working/approved/submitted. Paths are safe relative paths. Hash is lowercase SHA-256 of exact file bytes. ResumeVersions may reference the same resume version and add family. currentDocuments maps kind to current version ID.

Review: `{confirmed, documentIds, documents, answers, checks, unanswered, profileHash, postingFingerprint, reviewedAt}`. Each documents entry contains the actual registered `{id,path,hash}` for that kind. Include a resume, exact answers and no unresolved required questions. checks.claims and checks.education require actual review; exports additionally need checks.rendered and checks.extractedText after inspection.

profileHash is SHA-256 of the exact current candidate/profile.json bytes. A textual edit invalidates the previous review. postingFingerprint is SHA-256 of canonical JSON containing these keys, sorted recursively, with missing values represented as null:

`availability, company, deadline, deadlineText, location, officeDays, payBasis, payCurrency, payMax, payMin, payPeriod, postedDate, postedPay, snapshotHash, title, url, workType`.

Canonical JSON uses JSON.stringify string/number/boolean encoding, Unicode text, no formatting whitespace and sorted object keys. The browser's `JobHuntFiles.postingHash` implements this definition. Recompute from effective role terms, even if posting text is unchanged. A review is current only if the actual profile hash, posting hash, exact answers and current document bytes/IDs all match. Without the tools or file access to establish those facts, leave review pending.

Submission: `{id, evidence, documents, answers, postingFingerprint, recordedAt}`. Evidence: `{kind, note, submittedAt, reviewedVersionsConfirmed}` with kind candidate_report/observed_confirmation. The role's `submissions` is an array of these records. Each record's `documents` is an object keyed by document kind (such as `resume` or `cover_letter`), with registered `{id, path, hash}` values. Known exact copies go to unique `submitted/<submission-id>/<kind>/<filename>` paths and carry exact hashes. When copies are unknown, use `documents: {}`, `answers: null` and `reviewedVersionsConfirmed: false`. Keep unknown submission dates and version IDs null.

This fictional candidate report records an application without a known submission date or document versions. `recordedAt` is when the report was recorded, not an inferred submission date; use the actual recording time in a real record.

```json
{
  "application": {
    "status": "applied",
    "submittedAt": null,
    "source": "candidate_report",
    "resumeVersionId": null
  },
  "submissions": [
    {
      "id": "candidate-report-1",
      "evidence": {
        "kind": "candidate_report",
        "note": "Candidate reports submitting; date and exact copies are unknown.",
        "submittedAt": null,
        "reviewedVersionsConfirmed": false
      },
      "documents": {},
      "answers": null,
      "postingFingerprint": null,
      "recordedAt": "2026-01-01T12:00:00Z"
    }
  ]
}
```

Later reconciliation appends evidence linked to the original report; preserve that report. Never overwrite submitted files or infer submission from review.

## Runs, handoffs and schedules

Run summaries contain id, startedAt/finishedAt, status completed/partial/interrupted, actual source coverage, changes and warnings. A research token/expiry coordinates an active run; only its owner can finish/import it, and expired tokens are stale. Source coverage failures remain explicit.

A focused handoff names private workspace path/ID, job ID, current posting/evidence, candidate fact mapping, unknowns, desired documents and review state. HostLinks stores only actual returned/user-confirmed IDs or URLs. A Claude CLI session ID does not imply a clickable web URL.

A schedule receipt records host, actual status, requestedSchedule and scheduleFingerprint, confirmedOptIn, native task ID and actual evidence. scheduleFingerprint is SHA-256 of the canonical sorted JSON encoding of the current preferences.schedule object, using the same canonical encoding specified above. A prompt alone is prompt_only/guided_pending. Changed preferences require native reconciliation; manual cadence is never an active recurring task. No receipt is fabricated from a suggested future action.
