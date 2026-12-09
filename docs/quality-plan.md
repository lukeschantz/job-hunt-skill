# Functionality and UX acceptance plan

December 9, 2026. Audience: one person using Codex or Claude Code, with their own resume and a private local tracker.

## Design direction

Keep the existing HTML tracker and shared JSON workflow. Appearance defaults to Dark with a sun/moon button and a remembered Light choice. Improve readable type, row controls, spacing, focus, narrow layouts, and the distinction between saved changes, pending drafts, unknown facts and inaccessible sources.

Approaches considered: a palette-only change leaves workflow failures unaddressed; replacing the application architecture adds setup and migration work. A focused visual pass plus feature-based acceptance testing preserves the familiar flow and directly addresses the reported failures.

## Technical acceptance

- [x] Fresh archive installation, startup, empty and populated workspaces, restart and failed connection recovery.
- [x] Search, every filter, clear/reset, every sort, unknown and mixed pay units, dates, and zero matches.
- [x] Selection, list/detail consistency, keyboard navigation, priority controls, passed roles and pending drafts.
- [x] Notes, interest, stages, outcome dates, saved submitted versions and reload/disk readback.
- [x] Conflicting browser/agent changes, coordinated research locks, failed writes, backups and malformed input.
- [x] Document access isolation, actual file bytes, changed approval inputs, unanswered questions and submission evidence.
- [x] Analytics counts, pending-role navigation, empty states and unknown outcome handling.
- [x] Onboarding/source/research/application references match the helper and schema; unavailable native actions remain pending.
- [x] Dark default, sun/moon toggle, remembered choice, keyboard focus, text contrast and narrow/desktop layouts. Native zoom remains separately unqualified.
- [x] Real browser checks in a separate synthetic workspace; actual form filling uses a local controlled fixture, never a real application.
- [x] Large-list browser load and API persistence are measured separately.
- [ ] Exact archive members, committed hashes, empty templates and privacy scan after fixes.

Record each result as passed, failed or blocked with evidence. Existing unit/API counts do not substitute for visible browser behavior. Native host integrations and browser actions that cannot be exercised retain explicit qualification limits. Keep real candidate files and private audit evidence out of the sharing archive.

## Implementation order

1. Independently audit UI logic, helper/storage and consumer workflows. Reproduce findings before fixing them.
2. Add focused regression coverage, then fix demonstrated failures while retaining current records and the save protocol.
3. Add a small theme controller and shared color tokens; refine the existing list/detail interface.
4. Run the acceptance matrix through actual browser interactions and independent file checks. Review the resulting screens.
5. Record remaining limits, update the current verification guide, commit the changes, and rebuild/check a fresh sharing archive.

## Review priorities

Unknown compensation must not silently look like a working comparison. Inline saves must preserve unrelated drafts. Filters must not make a chosen role appear unavailable when navigating from analytics. Failed saves must retain drafts and never claim success. Appearance changes must preserve readable state distinctions and ordinary keyboard operation.

## Qualification limits

Manual tracker-document opening, native Claude execution, recipient permissions, real host scheduling/application submission, native zoom and screen-reader use remain unqualified in this environment. They are tracked as explicit recipient/host checks in the verification record, rather than inferred from passing unit tests.
