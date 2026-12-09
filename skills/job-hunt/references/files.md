# Private files and tracker

Use the host's existing file tools. Keep each person's workspace separate from the installed skill and other searches. Preserve originals and current edits.

## Setup and permission

Create the private folder and copy empty JSON templates to the schema-defined destinations. Assign one stable workspace ID and the chosen name/path in tracker.json. Create candidate/originals, search, jobs, runs and backups as needed. Never replace an initialized workspace with templates.

Confirm that the agent can read/write the chosen folder and that the person's browser can reach the helper's loopback address in the same execution environment. Do not assume a remotely running agent shares the person's computer or browser access. If access is unavailable, explain the limitation and keep tracker setup guided/pending; preserve prepared files and offer the supported standalone fallback when usable.

Prepare the current profile, preferences, source strategy and tracker, then ask the person to approve starting the local helper for this exact folder. Explain that it reads the tracker/current profile/recorded job documents, writes tracker.json/backups and its lock/temp files, and listens only on the computer running it. Routine edits use that grant; do not request a new approval per checkbox or note.

Check Node.js 20+ through available host tools. If absent, ask before installing/providing a runtime; never send the nontechnical person a command list as setup. The packaged entrypoint is `scripts/tracker-server.cjs` with `--workspace` set to the approved absolute private folder and optional `--port 0` for a free port. After approval, the agent starts it, retains the process/session and opens the actual printed loopback URL. Do not stop another service to claim a fixed port. Do not expose the helper on a public interface or add automatic startup without separate authorization.

Use the localhost tracker link for normal editing. Verify actual browser access and a saved edit/readback before calling setup ready. It reads saved JSON immediately and saves changes directly. Stop only this helper's identified process when requested. If it is not running later, obtain/preserve the person's authorized scope and reopen it through supported host actions.

The optional standalone tracker can view a folder, file or saved snapshot. Its browser edits export a structured pending change handoff for agent reconciliation; they never directly replace tracker.json or open a folder picker at save time. Explain that the saved files remain unchanged until reconciliation. Use the coordinated agent write turn below to merge exact before/after fields with current JSON, preserve newer conflicts and verify the result before clearing the pending handoff.

## Agent write turn

1. Ask the person to save browser drafts. Read the actual current tracker, profile and relevant sources. Validate schemas, IDs/ranks and expected revision. Preserve unknown fields. Corrupt/future data is preserved and reported.
2. Gather research outside the brief write turn. Coordinate agent runs; a token/expiry may indicate active work. Never import with an expired/replaced token.
3. Respect `.tracker-write.lock`: the helper creates it exclusively during each save with pid and startedAt. The agent uses the same exclusive lock for its write, backs up current JSON and rereads before committing. Do not blindly delete an existing lock. Helper startup recovers a lock only after its recorded PID is established as absent; a live or unidentifiable owner is preserved. An orphaned recovery guard also requires owner inspection before cleanup.
4. Merge only intended fields, preserve personal tracking, advance revision and use the host's safest atomic replacement. Reread and verify. Retain 20 recent state backups; do not prune posting evidence or submitted copies as routine cleanup.
5. Tell the person to refresh saved files. The live tracker also refreshes when there are no pending drafts. Stale browser saves retain the draft and request refresh/review.

Research owns employer/posting facts and dated observations. Preserve notes, rank, interest, answers, outcomes, conversations, document versions and submitted history. See Schema for exact shapes.

## Documents and review

Paths are relative to the private folder. Keep working drafts under jobs/<id>/working, evidence under postings and immutable submitted copies under submitted/<submission-id>/<kind>. Register actual file hashes. The helper serves only recorded references that resolve inside the approved folder. Posting HTML is displayed as text.

Current approval requires matching exact candidate-profile bytes, effective posting terms, answers, document IDs and file bytes. Explicit reviewNeeded remains until a renewed review clears it. Without sufficient evidence or access, leave the packet pending. See Applications.

For any downloaded handoff, reconcile its exact before/after personal fields against the latest JSON using the cooperative lock and agent write turn above. Preserve newer conflicting fields and ask about specific conflicts rather than overwriting the whole tracker.
