# Verification

Private development build, December 9, 2026.

## Shared-file checks

The browser-executable checks in `tests/browser/index.html` cover JSON validation, preserved unknown/personal fields, stale revisions, safe document paths, explicit outcome reports, submitted-version boundaries, reordering, shared-file saves, external edits, failed writes, file-copy status, invalid JSON and current-review fingerprints.

The initial protocol run failed because file storage was not implemented. After implementation, 46/46 checks pass under the available JavaScript test engine. File-handle test doubles exercise the IO boundary; this is not evidence of real browser permission or operating-system persistence behavior. Actual end-to-end checks remain separate below.

## Browser and host qualification

- The automated browser in this development session blocks local file URLs. Direct local opening, browser folder permission, real save/reopen, document opening and handoff-download interaction require a manual recipient-browser walkthrough. They are not claimed as verified here.
- The tracker uses relative HTML/CSS/JavaScript assets and browser file access. Folder connection is the preferred experience. A fallback download is a structured change handoff pending agent reconciliation; it never claims the original was saved. Reopening the unchanged original retains the pending handoff.
- Actual Codex/Claude Code chat/project creation, exports, autofill and scheduling depend on the recipient's permitted host tools. No real job application, outreach, account or recurring task was created for package testing.
- Browser/OS combinations and embedded HTML panels require their own actual walkthrough. A successful protocol test is not a compatibility guarantee.

## Acceptance walkthrough

Use a separate fictional folder and the installed skill alone:

1. Ask the agent to set up a fictional candidate, preserving coursework without claiming a degree, unknown compensation/authorization and two source choices.
2. Open index.html, connect that folder, save a note/interest change, close/reopen and confirm the agent reads the same values.
3. Have the agent add a fictional role and change its deadline. Refresh and confirm personal fields remain intact.
4. Cause an external JSON edit while a browser draft is pending. Confirm stale save is refused and the draft survives refresh.
5. Prepare exact resume/cover-letter exports, review and open both detail links. Edit a file/profile/deadline and confirm it needs review again.
6. Mark Applied only as an explicit fictional report. Confirm versions remain unknown until the agent records exact immutable copies.
7. Exercise file-copy mode: a change handoff downloads and the original stays unchanged. Reopening the unchanged original retains the pending handoff. Have the agent reconcile exact before/after fields with newer saved state, then reopen and verify the merged result.
8. Verify unavailable native actions remain guided/pending, and keep Submit untouched in a controlled application fixture.

The reusable package must contain only its listed assets. Candidate profiles, originals, private tracker files, queries and actual chat links belong in separate private folders. Examples are fictional. Review the exact package list and file contents before sharing; choose a distribution license separately.

## Independent acceptance and review

A fresh consumer used the skill/references/templates alone to create a fictional search and refresh a deadline while preserving interest, note, rank and an unknown extension. It prepared a complete role handoff and kept absent review/native actions pending. No implementation reads or browser save were needed for that file-workflow exercise.

Independent review exposed save-mode, pending-handoff, connection-validation, review-flag/hash/label and submission-evidence issues. Regression checks failed before fixes and pass afterward. Exact asset/link checks cover the listed review package. This supplements the protocol checks without qualifying the untested real browser permission flow.

The opening snapshot is populated from the actual saved workspace records. Startup and first-save checks cover snapshot loading, folder identity, newer on-disk data, safe embedded JSON and updating the HTML snapshot after saving. Actual browser display/permission confirmation remains a user walkthrough.

## Local helper

The helper request handler and browser host client are tested against real temporary files without starting a network listener. Checks cover direct saves, backups, preserved notes, stale content/revisions, concurrent edits, token/host/origin guards and document path isolation. Starting the actual helper for the person's private folder requires permission. The approved live browser save and agent readback are recorded below.

All 13 local-helper handler/client checks pass against actual temporary files without a network listener, alongside the 46 existing protocol checks. Additional cases cover a concurrent edit during file flush, verified orphan-lock recovery, the configured bound origin and failed-startup retry status. These pre-start checks were followed by the approved live verification below.

## Live helper verification

On December 9, 2026, after explicit permission, the helper started on loopback for an actual private job-search workspace. The Codex in-app browser displayed the saved roles and connected status. A temporary note on a real role was saved through the UI and read directly from tracker.json by the agent. Reloading preserved it. A second UI save removed the temporary note; direct file readback confirmed restoration, backups and unchanged personal marks. Both saves completed without file-picker dialogs. The workspace data remains outside this package.

This qualifies the approved helper-backed browser/save/readback flow in this macOS/Codex environment. Other hosts/platforms, native scheduling and application submission remain separately qualified.
