# Job Hunt

A skill for people who already use **Codex or Claude Code**. Talk to your agent about your search, then use an interactive HTML tracker to review jobs, set priorities, keep notes and record outcomes.

## Get started

Give this package to your agent and ask:

> Install Job Hunt and walk me through setting up my job search.

The agent walks you through your current resume, the work you want, compensation and practical constraints. It creates a private Job Hunt folder, researches suitable places to search and opens your tracker.

Open `index.html` in that private folder to see your saved roles immediately. The first time you save, select the Job Hunt folder when the browser asks. The tracker and agent use the same saved JSON files. Save your changes before asking the agent to update the search, then choose **Refresh saved files** when it finishes.

Browser folder access provides direct saving and document opening. Where only file opening is available, Save changes downloads `tracker-changes.json`. Give that handoff to your agent to reconcile with the current tracker. Its before/after values let the agent preserve newer edits. The connection message keeps pending changes visible until reconciled or explicitly discarded.

## Use it your way

- **Talk to your agent:** change targets, discover specialist job sites, refresh stale roles and pending leads, or prepare a selected application.
- **Use the tracker:** search/filter/sort roles, set interest, reorder priorities, write notes, record application outcomes and view progress.
- **Review one role:** open the posting, resume and cover letter together. Copy a preparation prompt for a focused conversation. Native chat/project creation follows the host's actual capabilities.
- **Prepare applications:** the agent maps requirements to confirmed facts, creates tailored drafts and exports, and presents the exact packet for review. Approved-field autofill stops before submission unless you explicitly authorize that application.
- **Choose a schedule:** the agent uses supported host scheduling after you choose timing, timezone and effort. Actual setup and run coverage are recorded.

Your private folder holds your profile, search preferences, source selection, jobs, drafts and submitted copies. The reusable skill holds instructions, templates, a public source catalog and the HTML tracker assets. Personal candidate files belong only in the private folder.

## Review and sharing

Read the [design](docs/design.md), [plan](docs/plan.md) and [verification record](docs/verification.md). The [browser checks](tests/browser/index.html) exercise the shared-file protocol with fictional records. The [package list](package-files.txt) identifies the reusable files for a review archive.

This is a private development package. License selection and publication remain separate decisions.
