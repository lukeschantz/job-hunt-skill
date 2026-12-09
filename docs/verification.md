# Verification

December 9, 2026. The normal tracker is qualified here in the macOS Codex in-app browser with the packaged loopback helper. Native Claude execution and the recipient's own browser/host still require their own smoke checks. This record separates automated checks, actual browser journeys and remaining limits.

## Automated checks

All **114 checks pass**:

| Suite | Checks | What it exercises |
| --- | ---: | --- |
| Helper handler/client | 13 | Actual temporary-file saves, backups, stale/concurrent writes, retry, origin/token/path boundaries |
| Backend regressions | 8 | Exact document provenance, ODT review, identifiable versions, safe standalone handoffs and reconciliation |
| UI interactions | 25 | Actual application handlers with DOM/file boundaries doubled: filters, sorts, drafts, selection, analytics, refresh races and connection status |
| CSV export | 7 | Unicode/quoting, raw hourly pay, exact current/historical URLs, posting-file sources, read failures, spreadsheet formula protection and ordering |
| Row presentation | 7 | Source pay, compatible units, deadline text/date/year and explicit unknowns |
| Appearance | 6 | Dark default, sun/moon toggle, remembered choice, storage failure and cross-tab updates |
| Palette contrast | 2 | Text/state-label contrast of at least 4.5:1 and control boundaries of at least 3:1 in both palettes |
| Shared-file protocol | 46 | Validation, personal-field preservation, safe paths, review fingerprints, outcome evidence, snapshots and pending handoffs |

The protocol checks run under the available JavaScript engine using file-handle doubles. They do not establish recipient-browser permission behavior. Tests are in `tests/helper/`, `tests/ui/` and `tests/browser/`. Contrast targets follow [WCAG contrast guidance](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html); these targeted checks are not a claim of complete accessibility conformance.

A fresh independent review found additional refresh, provenance, history and state-consistency failures after the original suites passed. Regression cases failed before their corrections and pass afterward. Standalone folder edits now produce structured handoffs; only the helper performs coordinated direct writes.

## Actual browser acceptance

These journeys ran through the real tracker in a separate synthetic workspace, with actual saved files independently read back:

| Area | Observed result |
| --- | --- |
| Search and filters | Search, no matches, clear/reset, interest, job group, role type, stage, arrangement, location, office days, currency/pay and date ranges passed |
| Sorting | All seven modes passed; annual base pay is grouped by currency, and incompatible/unknown terms are excluded from comparisons |
| Editing | Notes, interest, outcome dates, source and stages survived save/reload; list interest saves only that field; detail-form changes require Save changes |
| Drafts and selection | List/editor interest stay synchronized; reset restores both; passing a selected role advances to a visible role unless a draft needs preservation |
| Conflicts | Two tabs produced a rejected stale save; refresh retained the draft and the newer saved interest; explicit reconciliation persisted both |
| Priority | Move controls saved order, survived reload and restored the original order |
| Analytics | Counts matched the fixture; shortcuts revealed jobs hidden by filters/pass state; a withdrawn unknown-date application retained its historical submission count |
| Failure and recovery | Offline refresh showed disconnected status and retained data/drafts; failed save left the JSON unchanged; helper restart plus reopening restored saved data |
| Appearance and layout | Dark default and sun/moon control, keyboard activation, remembered choice, 375/768/1280-pixel layouts, visible focus and keyboard horizontal table scrolling passed; both palettes were visually inspected |
| Empty state | No fake records appeared; empty tracker and analytics loaded, with explicit first-search guidance |
| Application preparation | Copy-preparation UI confirmed a handoff; a controlled local form accepted known fictional fields and the exact fixture attachment, while unknown authorization and human review remained unanswered; Submit was untouched |
| Large list | 1,000 roles rendered, searched and sorted in the actual browser |

The measured 1,000-role navigation-to-ready interval was **945 ms**; the agent-driven search plus observation took **402 ms**. These include browser-tool overhead and describe one local sample, not a service-level guarantee. API/filesystem performance is separate. The earlier three-persona API benchmark verified persistence at 10/100/1,000 records and handled 90/90 expected conflict pairs without unexpected failures.

Actual PDF exports from the earlier synthetic journeys were rendered and inspected. The tracker serves only registered documents inside the approved folder; inspection and submitted-version claims require exact kind, ID, path, hash and evidence. An explicit Applied report preserves unknown submission dates and versions rather than inferring the current draft.

This is engineering acceptance and a visual/keyboard design pass. It is not an independent nontechnical-human usability study.

## Real-data CSV acceptance

The actual browser downloaded the current 66-role list, a one-role search and the full 80-role list sorted by company. An independent CSV reader checked row count/order, saved pay/deadline/notes/interest/stage and every primary posting URL against the private tracker. The full export contains 322 per-role source URL entries and 99 saved posting snapshot references, with no unread snapshots. Employer/capture-source metadata from those snapshots was also checked against the exported links. The JSON remained at its prior revision and exact content hash. Personal CSV files and acceptance evidence stay outside the package.

## Remaining qualification limits

- **Tracker document opening:** link presence and exact served bytes are checked. The automated browser blocked opening the document target; a normal recipient-browser click through Resume and Cover letter remains a manual check.
- **Native Claude:** portable skill layout and shared instructions are checked. The local native launcher is unavailable, so native execution was not qualified or repaired.
- **Host actions:** real per-job chats/projects, scheduled execution, real employer form behavior, accounts and final applications depend on the host's permitted tools. The controlled fixture does not qualify every employer site. No real application, outreach, account or recurring task was created.
- **Standalone browser fallback:** it can view folders/files/snapshots and export pending changes for agent reconciliation. It never directly replaces the shared JSON. Native folder permission and downloaded-handoff interaction still require recipient-browser checks; all six tracker assets listed in the schema are needed.
- **Appearance and accessibility:** preferences persist for the same browser/helper address when browser storage is available. Storage failure still allows toggling for the current page. Native browser zoom, screen-reader use, other operating systems and other embedded browsers are not fully qualified.
- **Incomplete imported compensation:** source wording remains visible. Comparisons require confirmed currency, period and base-pay metadata; controls explain missing coverage rather than implying a working comparison.

## Recipient smoke check

Ask the installed skill to prepare the person's private folder, verify shared filesystem/browser access, and request permission for the helper. Open the actual printed link, save a note and interest, reload, and have the agent read the same JSON values. Open Resume and Cover letter, inspect the exact files, and verify any intended host integration before enabling it. Unavailable actions remain guided/pending.

## Package checks

The release archive is rebuilt from the explicit package list, compared against committed file hashes and verified from a fresh extraction. Candidate templates stay empty. Privacy checks exclude personal records, machine paths, private chat links and audit workspaces. A checked archive does not remove the recipient/host limits above.
