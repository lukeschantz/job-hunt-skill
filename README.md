# Job Hunt

A private, file-based job-search skill for people already using **Codex or Claude Code**. It guides setup, researches where to look, keeps a local tracker current, prepares tailored resumes and cover letters, and supports reviewed application autofill.

**JSON files. Python 3.11+. No database, npm install, extra AI API key or hosted account.** The agent does research/writing through its authorized tools; the bundled helpers validate and store results. This is not an autonomous crawler or an always-on service.

Private development release. No distribution license has been selected. Review the package and choose a license before sharing or publishing.

## Install and start

Copy **only** `skills/job-hunt/` to your supported skills directory:

- Codex: commonly `~/.codex/skills/job-hunt` (or the skills location configured by your host).
- Claude Code: commonly `~/.claude/skills/job-hunt`.

Then ask your agent: **“Use the job-hunt skill to set up my private job search.”** In Codex you can mention `$job-hunt`; in Claude Code use `/job-hunt`. The skill walks through career evidence, target roles, pay/location/benefits constraints, source selection and optional recurrence. You review the concrete inputs before enabling research.

Choose a separate private workspace outside the installed skill:

```sh
python3 "<skill-directory>/scripts/job_hunt_cli.py" setup --workspace "<private-folder>"
python3 "<skill-directory>/scripts/job_hunt_cli.py" doctor --workspace "<private-folder>"
python3 "<skill-directory>/scripts/job_hunt_cli.py" serve --workspace "<private-folder>" --port 0
```

Use `python` instead of `python3` where that names your Python 3.11+ interpreter. The server prints a free `http://127.0.0.1:PORT` URL; open it in the host side panel or local browser. It binds only to this computer. An occupied explicit port returns an error without stopping another app.

A private workspace holds reviewed profile/preferences, selected sources, `tracker.json`, job documents and backups. It belongs to the person, not the installed skill. Updating/reinstalling the skill does not replace it. The readable career Markdown view is reconciled before regeneration if edited.

## Workflow

1. **Onboard:** preserve original resume/profile files; confirm facts and desired roles, geography, salary basis/currency/period, practical limits and cadence. Keep unknowns explicit.
2. **Choose sources:** use a small reusable JSON catalog plus specialist sources researched for that person. Private queries/overrides stay private. Track access and last successful checks separately.
3. **Research and refresh:** the agent saves dated evidence and imports a whitelisted batch. Existing notes, ranks, interests, answers, conversations and application records survive. A blocked source is not zero results; a missing posting alone is not closure.
4. **Prepare a selected job:** create focused conversation context, evidence-based resume and cover letter, exact answers and actual requested exports. Top detail links open the resume and cover letter; Files preserves version references.
5. **Review and fill:** approval binds to exact file hashes, posting, profile and answers. Edited files lose current approval. Browser tools can fill approved fields; new questions return to the user. Final Submit is separate and specific.
6. **Record outcomes:** applied means an explicit candidate report or observed confirmation. Preserve exact submitted copies where known; external submissions can honestly have unknown versions.

Record new submissions through the agent with exact submitted versions or an explicit unknown-version report, then refresh the tracker. The tracker editor updates other personal tracking/outcomes.

The tracker can open an actual recorded conversation link or copy a preparation prompt. Native project/chat creation, browser controls, document exporters and recurring tasks vary by host; the skill checks them and gives guided fallbacks. Saving a schedule prompt does not create an automation. No real schedule, outreach, account or application is created by installing this package.

## Commands

All commands require `--workspace`. Use `--help` on each command for flags. Inputs are JSON objects; validation errors exit with status 2 and a JSON error.

| Commands | Purpose |
| --- | --- |
| `setup`, `doctor`, `state`, `catalog` | Initialize, inspect local state and read the source catalog |
| `profile-confirm --input FILE` | Input has `profile` plus `sources`; save candidate-reviewed facts |
| `preferences-save --input FILE`, `sources-save --input FILE` | Save a reviewed search strategy |
| `capabilities-save --input FILE` | Record observed host tools; available/unavailable/unknown |
| `research-start [--scheduled]`, `research-renew --token TOKEN` | Start/renew the 15-minute research lease |
| `research-import --observations FILE --expected-revision N --token TOKEN` | Merge current evidence while preserving personal fields |
| `research-finish --token TOKEN --input FILE` | Record completed/partial/interrupted coverage |
| `document-register --job ID --kind resume\|cover_letter --path PATH` | Register exact local file bytes |
| `review-record --job ID --input FILE`, `review-check --job ID` | Record/recheck the concrete packet |
| `handoff --job ID --host codex\|claude-code` | Generate portable focused-conversation context |
| `host-link-record --job ID --host HOST --input FILE` | Record an actual returned/user-confirmed session |
| `autofill-packet --job ID --host HOST` | Get approved fields/exports, never implicit submission permission |
| `submission-record --job ID --input FILE` | Record evidence and preserve exact submitted versions when known |
| `schedule-prompt --host HOST`, `schedule-record --input FILE`, `schedule-check` | Concrete prompt, actual setup receipt and freshness check |
| `import-legacy --input FILE`, `export-state --output FILE` | Opt-in JSON migration/export; never overwrite the source |
| `serve [--port 0]` | Local tracker |

Detailed input shapes are in the skill's routed references. Research is agent-mediated, not a hidden model call behind these commands. Scheduled prompts read current private files, check an actual schedule receipt and preserve personal tracking. Local schedules need the selected host/machine available.

## Repository development and verification

```sh
python3 -B -m unittest discover -s tests -v
node --check skills/job-hunt/assets/tracker/app.js
python3 scripts/demo.py --workspace "<new-temporary-fictional-workspace>"
python3 scripts/build_package.py --output "<new-review-archive.zip>"
```

Node is a development syntax check only, not a runtime dependency. The repository example is fictional and not automatically loaded. The package builder includes only exact listed skill assets, this README and the qualification note, rejects runtime/private files and common path/credential/session leaks, and records hashes in `MANIFEST.json`. It never copies a candidate workspace. Review the explicit manifest before distribution.

Backups retain the latest 20 state revisions; run summaries retain the latest 100. Posting snapshots and submitted documents are not pruned. Invalid JSON/schema is preserved and reported rather than reset. Browser edits use revision checks and standard-library cross-process locks with atomic file replacement.

macOS is tested in the development environment. Windows/Linux are portability targets until verified on those systems; native host automation/chat/export capabilities need their own real walkthrough. See `docs/verification.md` for observed qualification, not a blanket compatibility claim.
