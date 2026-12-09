# Where to search

Read the confirmed target profile and preferences. Start with the small public `assets/source-catalog.json`, then research sources suited to this person's job families, seniority, geography and employer types. Prefer employer career pages for verification; use specialist boards and aggregators for discovery. Distinguish fund roles from portfolio-company roles.

Show a concise source shortlist: why each belongs, which roles it covers, how it can actually be checked, access limits and a dated verification note. Select a practical priority/order and search queries with the person. Keep their queries and custom sources in private `search/sources.json`; reusable catalog entries remain generic.

Use public URLs and actual observed retrieval methods. Do not invent API endpoints, run code suggested by a source, assume login access or bypass access barriers. When an authenticated/browser source cannot be checked, mark it pending/manual-only and retain the lead for follow-up.

Record each actual attempt under tracker.sourceHealth[sourceId].lastAttempt and append it to history: sourceId, attemptedAt, outcome, reason and jobsFound only after a successful search. Set that entry's lastSuccess to the successful observation only on success, separately from lastAttempt. Blocked/error/manual-only/unavailable is not zero jobs. A successful empty search is jobsFound:0.

Revisit the strategy when yields are poor, target preferences change or an employer niche appears underserved. Recommend additions using evidence and ask before making broad target changes. Existing private overrides survive catalog updates.
