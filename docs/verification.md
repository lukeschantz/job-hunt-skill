# Verification

Private sharing build, December 9, 2026. The helper-backed flow is qualified below for the tested macOS/Codex environment; historical file-access checks and other platform limits remain explicit.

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

## Synthetic customer audit and schema clarification

Three parallel consumer simulations used fresh isolated installations and ten fictional roles each: UK program operations, Colorado skilled trades and Canadian product design. Parent browser checks verified note/interest saves, reload and priority changes in all three trackers. A two-tab conflict check rejected the stale write and retained the unsaved draft through refresh. PDF exports were rendered and inspected; tracker attachment opening was blocked by the automated browser's security policy and remains unqualified.

API/file benchmarks covered 10, 100 and 1,000 records per persona. All 90 expected conflicting-write pairs were handled, persistence was verified for all nine datasets, and no unexpected benchmark failures occurred. These measurements do not qualify large-list browser rendering, real job-site throughput or human usability. Native Claude execution was unavailable; its isolated skill-folder layout was checked only. No real applications or recurring tasks were created.

Two reference ambiguities exposed by the simulations are clarified in [the shared schema](../skills/job-hunt/references/schema.md): `materials` is an array of file-reference objects, while submission `documents` is an object keyed by document kind and is `{}` when copies are unknown. Complete JSON examples preserve unknown dates, answers and versions. Both examples were parsed and accepted together by the actual helper against temporary files.

For this documentation update, all 13 helper checks and 46 protocol checks pass, and skill validation and package-link checks pass. Archive rebuilding checks the explicit package list, hashes every included file, scans for private data and keeps candidate templates empty. The package contains no customer-audit workspaces or personal records. Actual recipient-browser attachment opening and native Claude execution remain separate checks.

## Inline interest editing

Each role row now has an interest dropdown that saves only that field through the existing save protocol. A helper-backed browser check in a separate fictional workspace verified same-role and other-role saves, immediate JSON readback, reload persistence and preservation of an unsaved note without silently saving it. A two-tab stale-edit check retained both the interest draft and unsaved note through conflict/refresh; explicit reconciliation saved them. Selecting Pass hid the role, and Show passed restored its row with the saved value. The dropdown appearance was also visually checked. No real candidate tracking fields were changed for these checks.

## Posted pay and deadlines

The role list displays the saved posted-pay wording even when normalized compensation fields are incomplete. Annual filtering and numeric comparisons still require explicit compatible units. Deadline cells show saved wording, including time details, or the full recorded date with its year; missing details read Unknown. Pay and deadline cells wrap, and narrow panels stack the list and details to keep the values readable.

Seven renderer regression checks in `tests/ui/presentation.test.cjs` cover incomplete compensation metadata, hourly/OTE/uncertain source wording, numeric annual fallback, deadline wording/date/year, explicit unknowns and the annual-filter boundary. The missing-display cases failed before the fix and pass afterward. A live browser check verified populated pay cells and all recorded deadline values without changing candidate records.
