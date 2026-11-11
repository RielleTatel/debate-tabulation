# Implementation plan and goal-loop contract

The user authorized implementation on 2026-11-10 and requested a goal loop until project metrics pass. The approved MVP specification remains the scope. Tracker configuration is independent of delivery and does not block implementation. The existing application-boundary test proposal is the acceptance seam for this loop.

## Delivery order

1. Establish a runnable React/Vite/TypeScript frontend, Node/Express API, PostgreSQL migrations, and a provisioned organizer session.
2. Complete one tested vertical slice: create a tournament, register its teams and judges, retrieve it through the API, and display it in the organizer workspace.
3. Add BP and AP preliminary draws, manual swaps, assignments and release validation. Test actual API results against independent rule examples.
4. Add ballot drafts, confirmation, exact score aggregation and standings. Test each consequential scoring rule before implementing it.
5. Add round completion, top-four break resolution, knockout decisions, correction revisions and dependent-stage review.
6. Complete the shared public page, CSV exports and print views; test publication and authorization boundaries.
7. Exercise complete BP and AP events through the browser and real PostgreSQL. Review the implementation against all 88 stories, fix observed defects, and rerun affected checks.
8. Record final evidence and operating instructions. Mark the goal complete only when all mandatory metrics pass.

## Metrics

| ID | Acceptance metric | Pass condition |
| --- | --- | --- |
| M1 | Reproducible project | Dependency lockfile, documented environment, migration/provisioning commands, development start and production start work. |
| M2 | Types and production build | Typecheck and production build both exit successfully with zero errors. |
| M3 | Real-database acceptance | All application-boundary tests pass against real PostgreSQL, without substituting an in-memory database or mocked tabulation modules. |
| M4 | Scoring correctness | Independent BP and AP examples verify placement points, speech/reply ranges, majority-only AP aggregates for both teams, signed margins, exact ranking comparisons and reply eligibility. |
| M5 | Draw and progression correctness | Tests verify full fields, room positions, BP pullup priorities, AP side/history behavior, safe editing, complete-result gates, top-four qualification, explicit tie resolution and knockout advancement. |
| M6 | Corrections and access | Tests verify retained revisions, no double counting, unchanged released matchups, dependent review, unauthenticated-write rejection and exclusion of private data from public responses. |
| M7 | Complete user journeys | One complete BP tournament and one complete AP tournament pass browser workflows including organizer input, public sharing and championship results. Record unavailable browser infrastructure as an unmet metric, not a pass. |
| M8 | Story traceability | All 88 stories map to delivered behavior and a named verification scenario. No story is marked delivered solely because its UI button exists. |
| M9 | Useful outputs | CSV values match accepted standings/results; print views are usable; README covers setup, login provisioning, backup and Node/PostgreSQL deployment. |
| M10 | Field-size independence | Valid fields larger than the original 8–10 example pass draw/participation checks; no arbitrary team-count maximum exists. |

No percentage coverage score substitutes for these behavior metrics. Test counts are evidence of scenarios, not a target to inflate.

## Loop

For each slice: state the observable requirement, run a failing acceptance case, implement the slice, rerun the case and typecheck, then update the evidence ledger. After the whole application works, run the complete suite and browser journeys, inspect failures and fix their causes. Continue until M1–M10 pass. Do not mark unavailable or unrun checks successful.

## Technical structure

Use a PostgreSQL transaction boundary around each tournament mutation. A versioned tournament aggregate may be stored in JSONB, with organizer accounts, sessions and revision records persisted in PostgreSQL; this keeps the single-organizer application coherent without distributing one command over multiple services. API validation and row locking protect compound state changes. Exact rational score calculations remain server-side. Public responses are explicit projections, not redacted copies of private state.

Use the approved same-origin Node/Express deployment. External hosting and paid provisioning remain outside this implementation loop. The Sites runtime does not support the approved Node/TCP PostgreSQL deployment; use its repository/local-development guidance without registering an incompatible hosted Site.

## Visual direction

Build an organizer's tournament desk named **Floor**. Use a quiet blue-and-white work surface: white #FFFFFF, mist #EDF2F6, ink #203646, blue #315D78, teal #26796C and amber #A96D17. Use humanist system sans-serif for forms and tables, Georgia for restrained tournament headings, and tabular numerals for marks. The main workspace is a spacious draw table with visible positions and editable matchups; rounds and standings sit in task-based tabs. Public information uses the same vocabulary and hierarchy. Avoid decorative dashboards, irrelevant imagery and synthetic statistics. Keep keyboard focus, labels, mobile layouts and print styles part of the first implementation.
