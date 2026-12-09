# Job Hunt build plan

Follow [the design](design.md). The person uses conversation and the HTML tracker; the agent handles their private files.

1. Define shared JSON records, browser file access, stale-save protection and direct personal tracking. Verify these with browser-executed tests, including failure cases.
2. Adapt the tracker to open a private folder, edit its JSON, preserve drafts and open role documents. Supply an honest file-copy fallback where folder access is unavailable.
3. Rewrite the skill references around agent-led setup, research, exact application review, native-or-guided conversations and optional host scheduling. Include empty templates and fictional examples.
4. Exercise the browser tracker and a fresh consumer workflow. Review privacy, stale writes, factual corrections and submission history. Document observed browser/host limits and preserve the resulting work in Git.

Acceptance: direct file opening; editable tracker; no personal data in reusable assets; agent can read the same saved changes; stale writes and invalid JSON preserve existing data; edited/unchecked documents do not appear currently approved; fallback downloads are clearly pending agent reconciliation; unsupported host actions remain visibly incomplete.
