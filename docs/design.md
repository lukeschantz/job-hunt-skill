# Job Hunt

A reusable skill for a person who already uses Codex or Claude Code. They talk to their agent and use an interactive HTML tracker. The agent handles workspace setup, job research, document preparation and file maintenance. The person supplies career facts and preferences, reviews applications and controls submission.

## The person's experience

1. Ask the agent to set up Job Hunt, provide a current resume and discuss desired work, compensation, geography and practical constraints.
2. Review the candidate facts and source strategy the agent prepares.
3. Open the tracker supplied by the agent. Connect the private Job Hunt folder through the browser's folder chooser. Review roles, set interest, reorder priorities, write notes and record outcomes.
4. Ask the agent to refresh the search or prepare a selected role. Save tracker edits before handing work to the agent; refresh when it finishes.
5. Open tailored resume and cover-letter files beside the posting. Review the actual application packet before approved-field autofill. Submit remains a separate user decision.

## Files

The skill contains instructions, templates, a small public source catalog and standard HTML, CSS and browser JavaScript assets. Each person has a separate private folder with `index.html`, supporting browser assets, `tracker.json`, candidate facts/preferences, selected sources and job documents. The agent copies assets and creates the person's files with its existing file tools.

The HTML tracker reads and writes the selected folder through browser file-access permission. A browser with folder access is the preferred experience. A file-only fallback opens JSON and downloads a change handoff for the agent. The handoff includes the saved baseline identity and exact before/after values. The agent reconciles those changes with current records; the person is never told to overwrite a newer tracker with an old full-file copy. A download leaves the saved tracker unchanged. Browser-only storage is not the durable record.

The tracker and agent share the same JSON schema. Browser saves compare the current on-disk content with the loaded baseline and refuse stale writes. Personal fields survive research. Agent updates use backups, the latest revision and a coordinated save/refresh handoff with the person; file access is not a cross-process transaction. Preserve unknown fields, stable IDs, note/interest/rank/answer/outcome history and submitted copies.

## Agent workflow

Use current candidate-confirmed career facts and corrections. Keep unknown salary units, authorization, travel, credentials and requirements explicit. Research sources for the person's job families, record dated evidence and distinguish blocked access from zero results. Refresh interested roles and pending leads as well as discovering jobs.

For each selected role, prepare a complete focused-chat handoff. Create a project/chat only through actual supported host actions and the person's authorization; otherwise provide the full context for a guided conversation. Inspect content and rendered exports; reviews identify exact document hashes, answers, candidate facts and posting terms. Subsequent changes require review again.

The tracker records explicit user reports of outcomes. Marking Applied records submitted document versions as unknown unless an actual immutable submission record identifies them. The agent preserves exact submitted copies when known and never guesses which working draft was sent.

Recurring research uses the recipient's supported host scheduling controls after they choose cadence, timezone and effort. Record actual setup receipts and coverage. A written prompt alone is pending setup. Research never authorizes submission, outreach or account creation.

## Distribution

The package contains reusable assets only. Candidate originals, private queries, tracker state, documents and actual chat links stay in the person's folder. Demonstrations use fictional data. Distribution and license selection are separate decisions.
