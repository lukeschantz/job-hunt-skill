# Job Hunt

A skill for people who already use **Codex or Claude Code**. Talk to your agent about your search, then use an interactive HTML tracker to review jobs, set priorities, keep notes and record outcomes.

## Get started

Open Codex or Claude Code and give your agent this request:

> Install the Job Hunt skill from https://github.com/lukeschantz/job-hunt-skill (the skill is in skills/job-hunt), then walk me through setting up my job search.

Your agent retrieves the repository and installs the skill for your host. You do not need to download a ZIP or run setup commands.

The agent walks through your current resume, the work you want, compensation and practical constraints. It creates your private Job Hunt folder and researches appropriate sources.

After you approve access to that folder, the agent starts the local tracker helper and gives you a link. Open it and use the tracker normally. **Save changes** writes directly to your private JSON files, which the agent can read. Reopening the link reads your current saved records. Save your edits before asking the agent to update the search; refresh afterward.

The direct-saving tracker needs an agent that can read and write your Job Hunt folder and a browser that can reach the helper on the same computer. The helper accepts connections only from that computer. Setup checks this access and the available runtime, and asks before installing anything missing. If a remote or restricted environment cannot provide that access, the agent explains what remains pending and guides you through available alternatives. The agent handles startup and technical commands. Ask it to reopen the tracker or stop the helper when needed.

## Use it your way

- **Talk to your agent:** change targets, discover specialist sites, refresh stale roles and pending leads, or prepare a selected application.
- **Use the tracker:** filter/sort jobs, change interest directly in each row, reorder priorities, write notes, record outcomes and view progress. In the helper-backed tracker, row interest changes save immediately; other edits use **Save changes**. The optional standalone view exports changes for your agent to reconcile with the saved files.
- **Export research:** choose **Export CSV** for saved roles in the current filter and sort order. Clear filters and enable **Show passed** to include every role. The dated CSV includes posting/source URLs, links found in saved posting files, pay/deadline details and personal tracking. Local snapshot paths are labeled separately; unread files are flagged in the export. Unsaved edits are excluded.
- **Review one role:** open posting, resume and cover letter together. Copy preparation context for a focused conversation; native project/chat creation follows the host's actual capabilities.
- **Prepare applications:** the agent maps requirements to confirmed facts, creates tailored documents and exports, and presents exact versions for human review. Autofill uses the host's available browser tools and stops before submission unless specifically authorized.
- **Choose a schedule:** the agent uses supported host scheduling after you choose timing, timezone and effort. Actual setup and run coverage are recorded.

The tracker starts in dark mode. Use the sun/moon button to switch appearance; your browser remembers the choice for that tracker address.

Your private folder holds candidate records, search preferences, jobs, documents and backups, separately from the reusable package. The package contains the skill, local helper, public source catalog and tracker assets. Your agent host processes material you supply under its own settings; storing files locally does not mean that processing is offline.

## Review and sharing

Share [this repository](https://github.com/lukeschantz/job-hunt-skill) and the setup request above. The agent handles retrieval, installation and onboarding. Keep candidate records, tracker workspaces and application documents in the separate private Job Hunt folder.

See the [design](docs/design.md), [plan](docs/plan.md), [verification record](docs/verification.md) and [package list](package-files.txt). Published for use with an agent; see the verification record for tested workflows and remaining host-specific checks. A software license has not yet been selected.
