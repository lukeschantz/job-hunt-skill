---
name: job-hunt
description: Use when a person wants a private job-search workspace, recurring vacancy research, a job tracker, tailored resumes and cover letters, or human-reviewed application assistance in Codex or Claude Code.
---

# Job Hunt

Keep the reusable skill separate from the person's private search workspace. Use the current resume, later confirmed corrections and chosen search terms; never inherit another person's records.

Run helpers with Python 3.11 or later:

```sh
python3 "<skill-directory>/scripts/job_hunt_cli.py" --help
```

Every command takes an explicit `--workspace`. Use a folder outside this installed skill. Read the relevant reference when entering a mode:

| Request | Read | Outcome |
| --- | --- | --- |
| Set up or change targets | [Onboarding](references/onboarding.md) | Confirmed career facts/preferences and a private workspace |
| Find where to search | [Sources](references/sources.md) | Personal source shortlist with honest access/coverage |
| Search, refresh, schedule | [Research](references/research.md) | Dated observations merged without changing personal tracking |
| Prepare, review, fill a form | [Applications](references/applications.md) | Exact document versions, reviewed answers and a focused handoff |
| Host tools or new job conversation | [Codex](references/codex.md) or [Claude Code](references/claude-code.md) | Actual capability checks and supported native actions |

Use the supplied helpers for state changes, not whole-file regeneration. Preserve interest, rank, notes, application outcomes, saved answers, submitted documents and conversation links during research. List source failures separately from searches that returned no jobs; missing pages do not alone prove closure.

The agent does the research and writing with the user's available tools. The Python helper validates and stores results; it is not an autonomous crawler or a background AI service. An unavailable browser/export/schedule tool is an incomplete capability, not a successful operation.

For a selected job, map requirements to confirmed facts; preserve current ownership and education wording. Prepare editable resume and cover letter drafts. Review content and actual PDF/DOCX exports before ready status. Review approval is tied to file hashes, answers, profile and posting; an edited file needs renewed review.

Autofill only approved fields and exact approved exports. Hand off unknown answers and account challenges. Leave final submission to the user by default. An explicit instruction to submit applies only to that reviewed application, never to a scheduled run. Record `applied` only from observed confirmation or the candidate's explicit report.

Use fictional examples for demonstrations. Do not install services, contact people, create accounts, publish data or change global settings as a side effect of setup.
