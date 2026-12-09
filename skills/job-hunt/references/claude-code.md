# Claude Code host integration

Install the same skill folder in the user's supported Claude Code skills directory, commonly `~/.claude/skills/job-hunt`, and invoke `/job-hunt`. Use Python 3.11+ (`python` on some Windows installations, `python3` elsewhere). Do not assume Codex app tools or browser extensions exist here.

Run setup/doctor against the selected private folder. Inspect the active session's permitted research, browser, export and scheduling capabilities; record observations with `capabilities-save`. Keep unavailable features visibly incomplete. No additional AI API account is required by these helpers.

Use `handoff --job ID --host claude-code` for each selected application. Use supported native project/session controls when exposed. Otherwise guide the person to open the private Job Hunt folder in Claude Code and start a new focused session with the complete handoff. Record an actual returned or user-confirmed session ID with `host-link-record`; a CLI session ID does not imply a universal clickable web URL. Reopening a session depends on the installed host's supported controls.

Follow [research](research.md) and [applications](applications.md), using only the tools the person has authorized. Available browser tools may fill approved fields/exports; the skill does not silently install a browser/MCP integration. New mandatory/sensitive questions and account challenges go to the person. Final submission is separate and specific.

Claude Code Desktop documents local scheduled tasks. If that surface exposes supported schedule creation, obtain the concrete cadence/timezone/effort and opt-in, generate `schedule-prompt`, create the native task and record the actual receipt. Otherwise provide the prompt and guided UI steps, with status pending. Do not write host internals or install an OS scheduler implicitly. A local task needs the desktop app open and computer awake; a local JSON workspace is not automatically cloud-accessible.

Official references: [skills](https://code.claude.com/docs/en/skills), [Desktop scheduled tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks). Validate against the actual installed version.
