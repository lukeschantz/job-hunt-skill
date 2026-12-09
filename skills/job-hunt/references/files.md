# Private files and tracker

Use the host's existing file tools. Create a separate private folder for this person, never inside the reusable skill or another person's search. Restrict access to that person where the host provides file permissions. Preserve originals and existing edits.

## Setup

Copy `assets/tracker/index.html`, `styles.css`, `storage.js` and `app.js` into the private folder. Copy `assets/templates/tracker.json`, `profile.json`, `preferences.json` and `sources.json` to their schema-defined destinations. Assign one new workspace ID, set the private workspace's chosen name/path in tracker.json, and preserve it thereafter. Create `candidate/originals`, `jobs`, `search`, `runs` and `backups` as needed. Never overwrite an initialized workspace with empty or fictional templates.

Give the person the local `index.html` link. Ask them to open it and choose **Open Job Hunt folder**, selecting this private folder. Explain the folder grant as local read/write access for their tracker and documents. Verify actual saving in their browser with a harmless note. A permission picker needs the person's interaction; do not claim it has been granted merely because the file exists.

Local HTML preview and folder permissions vary by browser/host. If an agent side panel only shows source or cannot open local HTML, guide the person to open index.html in their normal browser. A browser exposing folder access is the preferred direct-save experience. If the tracker offers file-copy mode, a downloaded copy must replace tracker.json before agent work resumes; the original remains authoritative until then. Browser storage is not the durable record.

## Shared update turn

1. Ask the person to save tracker edits before your update. Check whether a downloaded copy is pending replacement. Keep their browser drafts intact.
2. Read the current JSON and relevant candidate/source/document files. Validate the schema, unique stable IDs/ranks and expected revision. Preserve unknown fields. On corrupt/future data, preserve the file and report the problem.
3. Keep a dated backup of the current tracker before changing it. Research writes only research-owned fields. User notes and outcomes remain user-owned. See [schema](schema.md).
4. Reread the on-disk revision/content immediately before saving. If it changed, reconcile your field-level updates into the new content; do not merely bump the stale revision. Coordinate writes with the person and other agent runs. Browser and host file operations do not provide a shared transaction.
5. Write the full valid merged JSON at revision +1 using the host's safest available file replacement. Reopen it, validate it and verify personal fields survived. A failed write is not success. Retain the prior backup for recovery.
6. Tell the person to **Refresh saved files**. Browser saves also compare loaded content with the current file and retain drafts when a newer file is found. Retain 20 recent tracker backups; never prune posting evidence or submitted documents as routine cleanup.

Long research happens before the brief write turn. A dated `activeResearchRun` token/expiry can indicate coordinated agent work and prevent overlapping imports. Clear only your own completed token. Save partial coverage after interruption; stale tokens cannot authorize late updates.

## Document links and review

Document paths are relative to the private folder. Keep drafts under `jobs/<id>/working`, posting snapshots under `jobs/<id>/postings`, and submitted copies under unique `jobs/<id>/submitted/<submission-id>/<kind>/` folders. Register actual file hashes. Never overwrite a submitted copy.

The tracker opens files through the selected folder. Posting HTML is shown as source text. With only a JSON file selected, it asks for folder connection or agent assistance to open documents. It never guesses a different folder's path.

The tracker verifies reviews against actual candidate profile bytes, posting terms, exact answers and document bytes when folder access is available. An unchecked or changed packet is labelled for review. See [applications](applications.md) for recording actual review and submission evidence.
