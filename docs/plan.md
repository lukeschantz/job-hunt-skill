# Job Hunt implementation plan

Implement [the design](design.md) in independently testable increments, preserving the full intended workflow. Test and commit each behavior before moving on.

1. Package shell and private, idempotent workspace setup; capability diagnostics.
2. Atomic JSON writes, cross-process locks, revision conflicts, recovery backups and opt-in legacy import.
3. Reviewed candidate facts, correction history, readable career view and explicit preferences.
4. Structured source catalog, private selection/overrides, honest access and yield observations.
5. Stable job identity, immutable posting snapshots, metadata refresh whitelist and renewable run leases.
6. Portable loopback tracker, file allowlists, exact resume/cover-letter links and currency-aware comparisons.
7. Exact document versions, fingerprint-bound reviews, explicit submission evidence and immutable submitted copies.
8. Native-or-guided focused-job conversations and approved-field autofill packets.
9. User-opted native schedule prompts/receipts, freshness checks and run coverage.
10. Independent fictional walkthrough, package privacy manifest, host/OS qualification and private release review.

## Required failure cases

Parallel edits preserve personal data. Interrupted saves preserve valid prior state. Source access failures differ from zero jobs. Syndicated listings merge conservatively, while new requisitions stay separate. Unknown salary units do not become annual-base numbers. Candidate education/ownership corrections persist. Edited documents lose approval. Missing native tools do not produce fake actions or links. No final submission or publication is implicit. Real candidate files never enter the installable package.

## Commands

```sh
python3 -B -m unittest discover -s tests -v
node --check skills/job-hunt/assets/tracker/app.js
python3 scripts/demo.py --workspace "<new-private-temporary-folder>"
python3 scripts/build_package.py --output "<new-review-archive.zip>"
```

See [verification](verification.md) for actual implementation/qualification results and open limits. This repository is local/private development; no remote publication or license selection is implied.
