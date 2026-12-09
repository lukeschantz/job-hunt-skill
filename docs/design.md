# Job Hunt

A reusable skill for a person who already uses Codex or Claude Code. They talk to their agent and use an interactive HTML tracker. The agent handles setup, research, document preparation and file maintenance. The person supplies facts/preferences, reviews applications and controls submission.

## Shared memory

The person's private folder holds tracker.json, candidate facts/preferences, selected sources, evidence, drafts and submitted copies. The tracker and agent use the same JSON records.

The skill includes a small local helper that serves the HTML tracker and saves permitted edits. The agent checks the available runtime and asks before any missing installation. Before starting the helper, obtain explicit permission for the selected folder and explain its read/write scope. The person does not manage commands.

The helper binds to loopback on a free port. Each process has a random session token; requests must use the expected local host and same origin. User edits are restricted to personal fields and reordering. Compare the current revision and content fingerprint, back up the prior state, and replace JSON atomically. A write lock coordinates helper processes. The agent follows the same save/refresh handoff and lock when writing.

Only recorded documents within the approved folder and the current candidate profile are readable through the helper. No general filesystem endpoint is exposed. Candidate originals, credentials and unrelated folders are not published. The installed skill remains candidate-free.

## Workflow

1. The person asks the agent to set up or continue Job Hunt. Resume, confirmed facts, targets and practical constraints are reviewed conversationally.
2. The agent selects appropriate sources and presents the strategy.
3. With permission, the agent opens the local tracker link. Jobs appear from saved JSON. Notes, interest, priorities and outcomes save directly.
4. The person saves edits before handing work to the agent. Research refreshes posting facts and pending leads while preserving personal records; the tracker refreshes afterward.
5. Each selected role has focused conversation context and direct document links. The agent creates supported drafts and exports, checks exact content and formatting, and records human review against file/profile/posting hashes.
6. Browser-assisted application filling uses only reviewed values and files. Final submission is separate and specific. Known submitted copies are preserved; unknown versions are labelled honestly.

Native projects/chats, browser tools, document export and recurring research vary by host. Use actual tools and receipts or guided alternatives; never invent successful setup. A saved schedule prompt is pending until native creation succeeds. Research does not authorize accounts, outreach, submission or publication.

The skill may retain an optional standalone HTML snapshot for viewing. The approved local tracker link is the direct-saving experience.
