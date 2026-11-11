# Parliamentary tabulator MVP plan

Status: **Approved by the user, including the implementation defaults. No application implementation has started.**

This plan consolidates the planning interview and the user's final approval. The public-page decision supersedes the earlier proposal for participant-specific links. Defaults originally presented for review are now approved.

## Intended application

A private web workspace for one organizer to run a parliamentary debating tournament: register teams, generate and adjust matchups, enter ballots, calculate standings, and finish the competition. Each tournament also has **one shared, read-only page for everyone**, accessible without an account.

Use **React and Vite** for the frontend and **PostgreSQL** for persistent storage. Internet access is assumed. Preserve multiple tournaments and their past results.

There is **no fixed application limit on team numbers**. The earlier 8–10-team range was an example. Validate complete rooms: BP requires a multiple of four teams; AP requires an even number. Both formats need at least four teams for the approved top-four break. Generate room counts from the field size.

## Approved scope

| Area | Decision |
| --- | --- |
| Formats | British Parliamentary and Asian Parliamentary; one format per tournament. |
| Operator | One organizer manages setup, matchups and result entry. |
| Team details | Team name, speaker names and optional institution, entered manually. |
| Team composition | Two speakers per BP team; three per AP team. |
| Preliminary rounds | Organizer chooses the number; default is three. |
| Break | Top four teams. BP goes directly to a four-team final; AP has semifinals and a final. |
| Judge panels | One or a larger odd number of voting judges per debate; default is one. |
| BP adjudication | One agreed panel result and agreed speech marks. |
| AP adjudication | Individual judge ballots; majority vote decides the winning team. |
| Draws | Random first preliminary round; subsequent rounds use records and format-specific balancing rules. Organizer can review and adjust matchups. |
| Individual standings | Substantive speaker standings and a separate AP reply standing, using preliminary rounds only. |
| Corrections | Retain prior result values, recalculate standings, and preserve already-published matchups. |
| Attendance | The organizer chooses which teams debate each preliminary round; swing teams fill rooms when a team sits out or the field is short. Swing teams are ranked in the standings but never break. |
| Motions | Store motion text and AP's selected motion per debate; vetoes and timing occur outside the app. |
| Sharing | One public page per tournament for all participants; no participant-specific links or accounts. |
| Exports | CSV exports and print-friendly draws and standings. |

## Organizer workflow and screens

1. **Tournament list:** create a tournament or reopen an existing one.
2. **Setup:** choose format and preliminary-round count; enter teams and speakers. Add judge names and room labels.
3. **Round workspace:** generate a draft draw, review side/position histories, swap teams or positions, and assign judges and rooms.
4. **Ballot entry:** identify the speakers in each speech position, enter the format's ballot, review validation, and confirm the result.
5. **Standings:** inspect team, substantive speaker and AP reply tables; export or print them.
6. **Break:** generate the top four, resolve any necessary ties, review the knockout matchups, and enter advancement/winner decisions.
7. **Completed tournament:** retain the champion, results, standings and correction history.

A team swap must preserve unique participation and valid room positions. The draw editor should make manual changes straightforward without requiring drag-and-drop. Judge assignment is manual; automatically optimizing adjudicator panels and collecting judge feedback are outside this version.

The single organizer reviews and confirms results. Tabbycat's two-person data-entry verification is not part of this application's workflow.

## Shared page and release behavior

All teams use the same tournament URL. The page contains the released draw, completed-round results, team standings and, at the end, the individual standings. It provides no editing or ballot-submission controls.

**Approved implementation defaults:**

- A generated draw stays private until the organizer selects **Release draw**.
- Draft ballots stay private. Selecting **Complete round** exposes that round's confirmed results and updated team standings.
- Substantive speaker and AP reply standings become public when the tournament is completed. They remain visible to the organizer throughout.
- Motion text is included in completed-round records; this app does not run timed motion releases.
- Before anything is released, the public page displays a waiting state.
- Public API responses contain only data for that public page, excluding draft ballots, raw individual judge ballots and correction history.

This uses ordinary round actions rather than a separate publication-management interface.

## Scoring and standings

### BP

- Each preliminary debate has four distinct placements, worth **3, 2, 1 and 0 team points**.
- Each substantive speech receives a whole-number mark from **50 to 100**.
- The sum of a team's two marks must strictly agree with the panel's placement order; tied team totals are invalid in preliminary ballots.
- Rank teams by total team points, total speaker marks, counts of firsts then seconds then thirds, and aggregate opponents' preliminary team points.
- The final selects one champion; the other three teams need not be ranked.

### AP

- Each judge scores six substantive speeches at **67–83 whole points**, plus two replies at **33.5–41.5 in half-point increments**.
- A reply must be delivered by that team's first or second substantive speaker in the debate.
- Each judge declares a winning team. Their scores, including each reply once, must give that team a higher total.
- Use all voting judges to determine the majority winner.
- For preliminary score aggregates, use only judges who voted for that majority winner. Average their marks for **both teams**, including substantive and reply scores. Retain every judge's raw ballot.
- Rank teams by wins, total team speaker score and average margin. Each team's round total includes its three substantive speeches and reply once. Margins are positive for wins and negative for losses.

This AP aggregation and team precedence follow the verified fresh-tournament Tabbycat UADC preset, rather than a claim about every AP event. [UADC preset](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/options/presets.py#L355-L385), [aggregation code](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/results/result.py#L1205-L1261).

### Individual standings and remaining ties

Rank substantive speakers by their total preliminary substantive marks, excluding reply marks. Rank AP reply speakers by average preliminary reply mark, displaying the number of replies delivered. Keep equal individual scores at shared ranks; there are no additional award-eligibility categories or minimum-reply thresholds in this version.

Teams equal on all configured standings metrics retain shared standings ranks. If a tie affects the break cutoff, the organizer chooses the qualifier and records why. Use the same explicit resolution when a remaining tie affects knockout seeding; do not silently seed by database order.

Store raw marks precisely. Do not round aggregate values before comparing standings or tie-breaks; round only their display.

## Pairing and elimination rules

### Preliminary draws

- **BP:** bracket by team points, fill rooms with four teams using pullups where needed, prioritize fewer previous pullups, then balance OG/OO/CG/CO histories. Randomize equivalent assignments. Speaker marks, previous opponents and shared institutions must not influence preliminary team allocation.
- **AP:** bracket by wins, resolve odd brackets, and use slide pairing with side balance and repeat-opponent avoidance where possible. The default method should use the researched intermediate-bracket/bubble-up-bubble-down approach rather than inventing an unrelated pairing algorithm.
- Manual edits remain available before release. Show relevant history and flag departures from the automatic draw so that the organizer can make an informed decision.
- Block advancing to the next preliminary draw while required previous-round results remain unconfirmed.

The BP rule distinction is sourced in the [WUDC Constitution, §36](https://docs.google.com/document/d/19Hk8imODwOIr6zLCUUwqpAhSamoSqmL0ZdoeemY_XD0/edit); implementation references are documented in the [research notes](../research/parliamentary-debate-formats-and-tabbycat.md).

### Break and knockout defaults

Generate the top-four break after all preliminary results are confirmed. Preserve the selected qualifiers and their resolved seeds as a reviewed break record.

**Approved implementation defaults:**

- AP semifinal pairings are **seed 1 vs 4** and **seed 2 vs 3**; their winners meet in the final.
- BP final positions and AP knockout sides are randomized initially and can be adjusted before release.
- Knockout ballots record decisions only: BP's consensus champion, or AP's individual judge votes and majority advancement. Knockout speech marks are not required because individual standings use preliminary rounds only.
- There is no third-place playoff or extra break category.

## Corrections and integrity

- Save a revision whenever a confirmed result changes, including its prior values, timestamp and correction reason.
- Recalculate standings from the latest confirmed preliminary results.
- Do not automatically change a released matchup after a correction.
- Mark any affected draft draw or unplayed break for organizer review before it can be released. A changed standings table must not silently replace an already-reviewed qualifier.
- Use database transactions for confirmation, corrections and round completion.
- Reject duplicate team assignments, duplicate room positions, invalid speech assignments and a judge assigned to two debates in the same round.
- Completing a round requires every required result to be valid and confirmed.

**Approved setup default:** format, field membership and speaker membership become fixed when the first draw is released. Names and labels can be corrected. Swing teams may be added at any time, and each preliminary round's participants are chosen before its draw; other substitutions remain outside the attendance model.

## Minimal technical architecture

**Approved engineering defaults:** TypeScript throughout; a small **Node.js + Express** API; the **node-postgres (`pg`)** driver; versioned SQL migrations; a supported PostgreSQL major version, using PostgreSQL 17 as the development baseline.

Serve Vite's production build and the API from the same Node application. React calls the API; database credentials stay on the server. This produces one deployable web service plus PostgreSQL, with no separate real-time service or Redis requirement. [Vite production deployment](https://vite.dev/guide/static-deploy), [Express static serving](https://expressjs.com/en/starter/static-files/), [Vite environment variables](https://vite.dev/guide/env-and-mode), [PostgreSQL support policy](https://www.postgresql.org/support/versioning/).

```mermaid
flowchart LR
  Organizer[Private organizer workspace] --> API[Node / Express API]
  Public[One shared page per tournament] --> ReadAPI[Public read endpoints]
  ReadAPI --> API
  API --> DB[(PostgreSQL)]
```

Use one provisioned organizer login, a hashed password and server-side sessions stored in PostgreSQL. There is no public signup. Enforce organizer authorization on all write endpoints, regardless of what the UI displays. The production session store must persist outside application memory. [Express session documentation](https://expressjs.com/en/resources/middleware/session/).

Suggested repository shape:

```text
src/          React screens and components
server/       API, authentication, database and tabulation modules
shared/       Shared request/response schemas and types
migrations/   Versioned database migrations
tests/        Scoring, pairing, integration and workflow checks
```

Keep scoring, standings, pairing and advancement as testable modules behind the API. Keep a tournament's format and rule version with its records so later rule changes do not silently reinterpret older events.

The main stored concepts are the organizer, tournament, teams, speakers, judges, rounds, debates, positions/speech assignments, ballots, confirmed result revisions and break selection. Room labels can remain simple editable debate data; venue inventory and availability management are unnecessary for this version.

## Verification and delivery sequence

1. Scaffold React/Vite and the API; create database migrations and organizer authentication.
2. Implement tournament, team, speaker and judge setup.
3. Implement and verify ballot validation, aggregation and standings.
4. Implement and verify both draw generators and manual matchup editing.
5. Add the top-four break, knockout decisions and correction history.
6. Add the single shared page, release behavior, CSV exports and printing; exercise complete tournaments in both formats.

Meaningful checks include:

- AP majority voting and exclusion of dissenting scores for **both** teams, with reply scores counted once.
- BP points, score/rank consistency, position balance and pullup priority; no team-history or institution avoidance leaking into WUDC pairing.
- Correct formation of complete rooms at different valid field sizes, with no hardcoded 8- or 10-team assumptions.
- Correct team and individual standings, exact ties, manual break resolution and AP semifinal advancement.
- Corrected results retaining history without rearranging released matchups.
- Private draft data and raw ballots remaining absent from public responses; unauthenticated writes being rejected.
- An end-to-end BP event and AP event, including final results, shared views and exports.

## Outside this version

Judge submission links, participant accounts, team-specific links, public signup, spreadsheet imports, automatic judge-panel optimization, adjudicator feedback, custom rule builders, extra break/eligibility categories, individual substitutions, composite swing teams, iron-person participation, forfeit scoring, speech timers, automated motion vetoes and offline synchronization.

Cloud account provisioning and deployment credentials are setup work; the application design remains compatible with an ordinary Node host and PostgreSQL. No hosting purchase or external deployment is part of this planning work.
