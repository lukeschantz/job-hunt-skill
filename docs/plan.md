# Job Hunt build plan

Follow [the design](design.md). The person uses conversation and the HTML tracker; the agent handles setup and shared JSON files.

1. Prepare a local helper that serves the tracker and reads/writes the selected private workspace. Preserve personal fields, revisions, backups and exact review checks. Verify its request handler against real temporary files before starting a listener.
2. Connect the tracker to that helper so ordinary edits save directly. Keep the HTML view and agent on the same JSON record.
3. Ask the person to approve the specific folder and local helper before starting it. Bind only to loopback, use a free port, and provide the actual tracker URL.
4. Verify with the person's real saved jobs: save an actual edit in the tracker, then read that edit from disk as the agent. Do not call this complete from fixture checks alone.

The reusable package contains the skill, helper and tracker assets. Candidate data remains in a separate private folder. Recipient setup checks the available runtime and asks before installing anything missing. Ordinary tracker edits do not invoke the AI agent.
