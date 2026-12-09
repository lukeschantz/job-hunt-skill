# Fictional development example

Morgan Example, all candidate facts, documents and job observations are synthetic. These files are development inputs, not a candidate workspace or verified job recommendations. No real profiles are needed.

From the repository root:

```sh
python3 scripts/demo.py --workspace "<new-private-temporary-folder>"
python3 skills/job-hunt/scripts/job_hunt_cli.py serve --workspace "<same-folder>" --port 0
```

The first command creates working Markdown drafts. They are deliberately not upload-ready exports. Use the host's document tools to export, inspect and register PDF/DOCX versions before reviewed autofill. The demo does not fetch jobs, create an automation, open a native conversation or submit an application.
