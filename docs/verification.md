# Implementation and qualification

Observed on December 9, 2026. This is a private development build, with no remote publication and no selected distribution license.

## Implemented and checked

- JSON workspace setup, confirmed career facts/preferences, source selection, incremental research, tracker, exact document review, submission records, host handoffs and schedule receipt checks are implemented.
- 58 standard-library tests pass on macOS with Python 3.14.2 and 3.12.14. Coverage includes separate-process locking, stale revisions, interrupted atomic replacement, corrupt/future state preservation, personal-field protection, snapshots, identity, pay units, review invalidation, immutable submitted copies, loopback HTTP guards and packaging.
- JavaScript syntax and Codex skill structure validation pass. Runtime helpers need Python 3.11+ and a browser; Node/PyYAML are development checks only. Python 3.11 itself has not yet been exercised here.
- A separate consumer used the skill in a disposable fictional workspace: onboarding, two sources, import, changed deadline, preserved identity/history, complete guided handoffs and honest unsupported scheduling. Missing input-shape examples found during that exercise were added to the routed references. Stale profile revisions were rejected.
- A separate whole-branch review reproduced defects before release. Regression tests and fixes address private archive membership, demo overwrite prevention, private POSIX modes, stale profile updates, fragment-routed job identity, verified employer targets, corrected terms invalidating review, pay-group refresh, current document labels, write-response links, exact submission copies and manual-cadence guards. No reported blocker remains knowingly unfixed; this does not replace real host qualification.

## Fictional browser walkthrough

A temporary workspace contained a clearly fictional program coordinator, two source outcomes, a fictional posting, editable drafts and actual PDF exports. No real profile or search history was copied into it.

- Opened the loopback tracker in the Codex side browser; saved a note and retained direct resume and cover-letter links.
- Opened both actual PDFs from the detail pane; inspected their single pages and extracted text. Coursework remained coursework, without an awarded-degree claim.
- Copied a preparation prompt containing the explicit private workspace path, workspace ID and job ID.
- Verified GBP display and GBP analytics labels, with zero confirmed submissions.
- Used two tracker tabs to cause a revision conflict. The unsaved draft survived the conflict and refresh, then saved after review.
- Filled only reviewed fictional answers in a separate controlled local form. Selected the exact reviewed resume and cover-letter PDFs; their filenames were visible in the controls. Left Submit untouched and the form visibly not submitted. The tracker remained unconfirmed.

The host viewport override did not visibly produce a distinct narrow layout in this walkthrough, so mobile breakpoint qualification is pending.

## Remaining qualification

- **Native Claude Code:** the local launcher points at a missing executable. The shared CLI and guided handoff are tested; a real native Claude Code session/export/browser walkthrough is pending. No installation was repaired implicitly.
- **Native Codex focused chats/projects and recurring research:** generic handoffs/receipts/guards are tested, but no test chat or real recurring task was created. Actual host setup and a real scheduled run remain to be checked in the recipient's environment, after their opt-in.
- **Windows/Linux:** intended portability targets, not qualified platforms. Windows locking, permissions, timezone availability and browser/host integration need actual-system tests. There is no claim of successful native host parity.
- **Live sources:** the catalog is a small dated seed. The fictional walkthrough is not live job research or proof of future source access. During setup, research suitable sources for the candidate and report access limits honestly.
- **Release:** choose a license and review the explicit archive manifest before distribution. The archive builder uses exact checked-in asset paths and leak checks; it does not scan or include candidate workspaces. Updating that list requires deliberate review. Candidate facts always belong in the separate private workspace.

## Reproduce shared checks

```sh
python3 -B -m unittest discover -s tests -v
node --check skills/job-hunt/assets/tracker/app.js
python3 scripts/demo.py --workspace "<new-empty-fictional-test-folder>"
python3 scripts/build_package.py --output "<new-review-archive.zip>"
```

The full development repository contains the test/demo/build scripts. The review ZIP contains only the explicitly listed installable skill, README, this qualification note and hash manifest. It is not a copy of the development folder.
