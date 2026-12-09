# Discover where this person should search

Read their confirmed role families and practical constraints. Inspect `assets/source-catalog.json` for useful starting points, then research specialist associations, boards, recruiter pages and actual employer boards appropriate to that person. The catalog is deliberately small and is not a complete job-search strategy. Propose additional private records as needed.

Public catalog entries never hold candidate queries, preferences or results. Private `search/sources.json` contains:

```json
{"schemaVersion":1,"confirmed":true,"selections":[{"sourceId":"vc-platform","enabled":true,"priority":1,"query":"program operations","reason":"User selected this family"}],"privateSources":[]}
```

Show the user the proposed sources, queries, geography, access needs and gaps before `sources-save`. Source records need stable `id`, name/URL, kind, role-family/industry/region lists, employer scope, access, retrieval, query hints and verification date/note. Use the actual catalog schema as the reference for additional private sources. Do not guess an ATS feed slug or execute generated scraper code.

Distinguish a fund hiring its own platform staff from portfolio-company software jobs. General discovery sites locate leads; employer originals verify terms. Label public-page, API, login, membership and manual-only access honestly. A catalog verification date is not verification that today's role is open.

During each run report source outcomes as success (with actual count, including zero), blocked, error, unavailable or manual_only. A blocked request never means zero jobs. Retain last success separately from last attempt. Keep approved role-family coverage even when some sources have higher yield. No account, subscription or membership is created automatically.
