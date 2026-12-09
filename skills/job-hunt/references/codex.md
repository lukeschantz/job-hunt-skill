# Codex host integration

Use the tools actually exposed in the recipient's Codex surface. The installed skill is not an app connector and does not grant browser, project, chat or automation APIs. Record observed capabilities with `capabilities-save`; accepted values are available/unavailable/unknown. Do not probe credentials or unrelated local chats to discover capabilities.

For setup, use an explicit private folder and run `doctor`. Native app project tools may create/select a Job Hunt project when requested. When the user selects a job for preparation, call `handoff --job ID --host codex`, create a focused native conversation with that exact context if supported, and save the actual returned ID/URL with `host-link-record`. If no tool is available, guide creation in the app and provide the copyable handoff. The HTML tracker opens existing links; it does not itself create agent chats.

Research runs use available authorized web/browser tools and [the research protocol](research.md). For local recurring research use the host's supported automation creation/management tool, after the user chooses the concrete prompt, cadence, timezone and effort. Use `schedule-prompt` to generate the current-file-based prompt; after successful native creation use `schedule-record` with its actual ID/receipt. If setup is manual/pending, label it pending. Creating the skill or writing a prompt does not create a schedule. Local files require the app/machine and workspace to be available. Do not modify raw host configuration as a workaround.

For applications, obtain `autofill-packet`, use supported browser controls and the actual form, and follow [the review/submission boundary](applications.md). Missing browser/export tools are explicit limitations. No extra API key, default provider/model change, automatic outreach or unattended submission is required.

Official references: [skills](https://learn.chatgpt.com/docs/build-skills), [scheduled tasks](https://learn.chatgpt.com/docs/automations?surface=app). Verify the user's actual surface/version; do not treat this installation's tool names as universal.
