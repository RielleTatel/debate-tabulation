# Acceptance evidence

All M1–M10 acceptance metrics passed on 2026-11-10. The goal loop implemented the approved MVP, fixed observed failures and reran the affected checks. The criteria are defined in [the implementation plan](../plans/implementation-plan.md); individual requirements are mapped in [the 88-story traceability table](story-traceability.md).

| Metric | State | Evidence |
| --- | --- | --- |
| M1 | Pass | Lockfile install verified with `npm ci --offline` (304 packages). `db:local`, `setup:local`, migrations and organizer provisioning succeeded. Browser tests started the Vite/Express development servers. `test:production` verified the compiled Node service, built React/assets, database health, provisioned login, secure cookie and logout. |
| M2 | Pass | `npm run typecheck` and final `npm run build` exited 0. The build includes frontend typechecking, Vite production assets and compiled server/shared code. |
| M3 | Pass | Final `npm test`: **44/44 tests passed**, one test file, using a real isolated PostgreSQL database. Scorer, pairing, standings and persistence modules were not mocked. |
| M4 | Pass | Independent BP totals 160/155/150/145 yield 3/2/1/0. A split AP panel gives majority-only team totals 265 and 259.75 with margins ±5.25; dissenting marks remain stored. Invalid marks/replies/contradictory votes are rejected. A 201-judge case distinguishes reply averages 38 + 0.5/101 and 38 even though both display 38.00. |
| M5 | Pass | API scenarios cover BP pullup priority, four-round position balance, AP side balance/feasible rematch avoidance and odd win brackets; unique fields and safe swaps; missing-result gates; an eight-way tie across the fourth-place cutoff with explicit qualifiers; BP final, AP 1v4/2v3 semifinals and correct advancement. Source reviews verify randomization, BP allocation independence and draft regeneration policy. |
| M6 | Pass | API tests retain correction values/reasons/times, count only current revisions, make identical confirmation harmless, preserve released matchups, require draft/break review, reject stale edits and unauthenticated writes, and inspect public JSON for private-field exclusions. PostgreSQL session persistence and logout passed. |
| M7 | Pass | Final `npm run test:browser`: **3/3 journeys passed**, including complete BP and AP events from registration through the public champion, plus organizer sign-in/create. Separate anonymous contexts verify publication and access. Mobile overflow and print-media checks passed. |
| M8 | Pass | All **88 unique numbered stories** have delivered behavior and named verification in the traceability table. A document integrity check confirmed exactly IDs 1–88 without gaps or duplicates. Automated scenarios and supplemental source/visual reviews are identified separately. |
| M9 | Pass | API checks verify values and content type in team/speaker/reply/result CSV; browser downloads contain accepted table data. Print draw screenshot inspected; browser print controls hide while round/room headings remain. README documents setup, organizer provisioning, corrections, exports, production environment and backups. A custom-format backup restored successfully into `floor_restore_check_test`; restored schema contained one migration and one organizer, matching the source local database's empty tournament state. |
| M10 | Pass | Complete-field participation checks passed for BP 24/64 and AP 20/32, beyond the original example. Team count is derived dynamically; no arbitrary maximum is imposed. |

## Final observed checks

| Check | Result |
| --- | --- |
| `npm ci --offline` | Exit 0; lockfile install from the local package cache. |
| `npm run typecheck` | Exit 0. |
| `npm test` | 44 passed; final run started at 20:13 Asia/Manila. |
| `npm run test:browser` | 3 passed; final run took 20.4 seconds. |
| `npm run build` | Exit 0; Vite transformed 47 modules and server compilation succeeded. |
| `npm run test:production` | Database health, built assets, login, secure session and logout verified. |
| `npm run db:backup -- .local/backups/acceptance.dump` | Dump created; `pg_restore --exit-on-error` completed successfully in an isolated verification database. |
| Story mapping integrity | 88 sequential unique IDs verified. |

## Verification boundary

- Observed environment: Node **24.4.1**, native PostgreSQL **14.18**, installed Google Chrome, macOS. PostgreSQL 17 remains the recommended baseline and is configured in `compose.yaml`; its container image and the application Docker image were **not** run because the Docker daemon was unavailable. The passing database checks above used PostgreSQL 14.18.
- Production startup was checked locally with a simulated trusted HTTPS proxy header. No external deployment, DNS, real reverse proxy or hosting purchase was performed.
- Browser verification used Chrome. Other browsers and assistive technologies were not separately certified. Print was inspected using browser print media, not a physical printer.
- Larger fields establish independence from the original example. They do not promise unbounded performance: the BP assignment algorithm and a versioned tournament aggregate have finite memory/processing costs.
- The traceability table explicitly names manual source/visual reviews where they supplement automated cases. It does not claim an automated test for every possible rule combination.
