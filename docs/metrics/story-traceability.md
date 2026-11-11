# MVP story traceability

The 94 stories in [the specification](../specs/parliamentary-tabulator-mvp.md) are implemented. This map separates executable acceptance scenarios from source/visual reviews; it does not equate a visible control with delivery. The current run results and operating limits are in [acceptance.md](acceptance.md).

## Verification scenarios

API scenarios run through authenticated/public HTTP operations against real PostgreSQL in [application.test.ts](../../tests/application.test.ts). These short names identify the following test titles or groups:

| Code | Executable scenario |
| --- | --- |
| AUTH | `organizer access`: valid/invalid login, public write rejection and configured-origin checks. |
| SESSION | `session state survives a new application instance and sign-out revokes access`. |
| SETUP | `an organizer can create and retrieve a saved tournament with separate team rosters`. |
| ISOLATION | `stale edits are rejected and separate tournaments retain their own rosters`. |
| FIELD | Parameterized incomplete-field and larger-field tests: BP 24/64, AP 20/32. |
| EDIT | `a larger BP field fills every position once and accepts a team swap`. |
| PULLUP | `BP pullups prefer teams with fewer earlier pullups before position balance`. |
| POSITIONS | `four unconstrained BP rounds balance all positions and preserve exact countback ties`. |
| SIDES | `AP balances unequal side histories and avoids a feasible repeat`. |
| ODD | `AP resolves two odd win brackets with one intermediate debate`. |
| BP | `BP agreed placements award 3/2/1/0 and speech totals to the right people`. |
| AP | `AP counts only majority judges for both teams and includes each reply once`; also checks all four CSV outputs and per-round totals. |
| VALIDATE | Parameterized BP/AP invalid-ballot tests; rejected BP changes leave the stored result unconfirmed. |
| GATES | `setup locks, stage gates and duplicate judge assignments are enforced`. |
| PRECISION | `exact AP means distinguish reply ranks even when display rounding ties them`. |
| DRAFT | `an incomplete ballot stays private and actual speech order controls reply eligibility`; also checks identity-preserving name correction and distinct AP motions in completed records. |
| PUBLIC | `only released draws and completed-round results become public`. |
| BREAK-AP | `AP resolves tied seeds explicitly and advances semifinal winners to a champion`. |
| CUTOFF | `an exact tie across the fourth-place cutoff requires explicit qualifiers`: eight exactly tied BP teams, four selected qualifiers and preserved seeds. |
| FINAL-BP | `BP finalists produce one champion and individual marks stay preliminary-only`. |
| CORRECT | `corrections retain earlier values, require draft review and preserve released matchups`. |
| REVIEW | `a corrected preliminary ballot requires break review before knockout generation`. |
| BROWSER-BP / BROWSER-AP | The two complete tournament journeys in [workflows.spec.ts](../../tests/browser/workflows.spec.ts): registration, swap, assignment, release, ballots, round completion, round details beside standings, reasoned break, CSV download, knockout decisions, public champion/awards, mobile overflow and print checks. |
| BROWSER-SETUP | Browser sign-in/create scenario verifies the default of three preliminaries. |
| SWING | `swing teams` group: a swing team fills an opted-out team's room, keeps its leaderboard rank while the break skips it, joins after release without resetting rounds, completes a short field at registration, and does not count toward the four break teams.; a swing team added after the draft replaces a no-show in its room. |
| BROWSER-SWING | Browser scenario `a swing team replaces a team that sits out a round`.; a late swing team replaces a drawn team through Swap teams. |
| UNRELEASE | `unreleasing a draw` group: a ballot-free released draw returns to a private draft, keeps judges, leaves the shared page, can be regenerated and keeps the roster lock; saved, confirmed or completed rounds stay released. The BP/AP browser journeys unrelease and re-release their first draw. |
| IRON | `iron-person speeches` group: BP and AP iron speeches count both marks for the team, keep only the higher speech (AP by majority average) in the speaker tab, omit the absent speaker and allow the reply; a repeat without the toggle, the toggle without a repeat, and one AP speaker giving all three speeches are rejected. The AP browser journey enters an iron speech and checks the absent debater is not listed.
| DELETE | `tournament deletion` group: deletion removes the workspace, list entry and shared page only for that event; anonymous deletion is rejected. Browser scenario `organizer deletes a tournament only after typing its name`. |
| PRODUCTION | [verify-production.mjs](../../scripts/verify-production.mjs): built UI/assets, PostgreSQL health, configured organizer, secure cookie, authenticated access and logout. |

The following reviews supplement the executable cases. They are explicit source/visual observations, not additional automated-test claims:

- **DRAW-REVIEW:** Read `server/draw.ts`. First-round equivalent assignments use crypto Fisher–Yates randomization. BP allocation consumes team points, position counts and prior pullups; it never consumes speaker totals, opponent history or institution. AP uses wins/score brackets, slide matching, intermediate pairings, side histories and rematch penalties; repeats remain permitted when unavoidable. Knockout generation in `server/breaks.ts` shuffles initial positions/sides and uses the same draft-only swap command. `generatePreliminary` replaces an existing draft rather than appending a duplicate round.
- **STANDINGS-REVIEW:** Read `server/standings.ts` and `server/scoring.ts`. BP comparison is points → exact team marks → firsts → seconds → thirds → opponents' points. AP is wins → exact team marks → exact average signed margin. Individual comparisons use rational totals/averages, preserve shared competition ranks, and count only preliminary speeches. Reply speech counts increment once per actual reply, independent of panel size.
- **RECORDS-REVIEW:** Read `server/rules.ts`, `server/tournament.ts`, `server/breaks.ts` and the workspace controls. Roster sizes and UUID identities are validated; names can change while identities remain stable. Draft replacement preserves unique participants. Draw edits are rejected after release. Retained break seeds require explicit review after a correction; an already-released knockout cannot be silently replaced. Each prior result, reason and correction time remains in the private revision record.
- **SHARING-REVIEW:** Read the public projection and routes, plus workspace copy-link behavior. Exactly one `/t/:slug` route serves every viewer of an event. No participant-specific routes exist. Public output is constructed from named safe fields. Motion text is included with completed-round records. Clipboard failure exposes the same shared URL for manual copying.
- **VISUAL-REVIEW:** Inspected browser screenshots of the organizer draw, public champion/tables and 390px mobile shared page. Labels, marks, team positions and headings remain legible. Print media hides editing/navigation controls and retains tournament/round names, rooms, positions and standings. Wide tables scroll within their own container on mobile.

## Story map

| Story | Delivered behavior | Verification |
| --- | --- | --- |
| 1 | Provisioned organizer login and private workspace. | AUTH, BROWSER-SETUP |
| 2 | PostgreSQL-backed session across app instances. | SESSION, PRODUCTION |
| 3 | Session destruction on sign-out. | SESSION, PRODUCTION |
| 4 | Saved named tournament records. | SETUP, BROWSER-BP |
| 5 | BP and AP format presets. | BP, AP, both browser journeys |
| 6 | Configurable positive preliminaries; default three. | BROWSER-SETUP, POSITIONS, RECORDS-REVIEW |
| 7 | Saved tournament list and retrievable records. | SETUP, FINAL-BP, BREAK-AP |
| 8 | Separate event state and authoritative versions. | ISOLATION |
| 9 | Dynamically sized complete fields. | FIELD |
| 10 | Incomplete/too-small field errors. | FIELD |
| 11 | Manual team entry. | SETUP, both browser journeys |
| 12 | Optional institution labels. | SETUP, both browser journeys, VISUAL-REVIEW |
| 13 | Two-person BP roster. | BP, VALIDATE, BROWSER-BP |
| 14 | Three-person AP roster. | AP, DRAFT, BROWSER-AP |
| 15 | Name corrections retain result identities. | DRAFT |
| 16 | Membership locks on first release. | GATES, RECORDS-REVIEW |
| 17 | Registered judge names. | both browser journeys |
| 18 | Editable room labels. | PUBLIC, both browser journeys |
| 19 | Single-judge assignment and default chair. | BP, AP, PUBLIC |
| 20 | Odd voting panels. | AP (three), PRECISION (201), GATES |
| 21 | Manual judge and chair assignment. | AP, both browser journeys |
| 22 | Simultaneous duplicate judge rejection. | GATES |
| 23 | Random first draw. | DRAW-REVIEW; EDIT/FIELD verify structural validity |
| 24 | Later draws use confirmed results. | PULLUP, SIDES, ODD |
| 25 | Every team appears exactly once. | EDIT, FIELD, ODD |
| 26 | Four BP positions per room. | EDIT, POSITIONS, BROWSER-BP |
| 27 | Government and Opposition per AP room. | SIDES, BROWSER-AP |
| 28 | BP position balance and prior-pullup priority. | PULLUP, POSITIONS |
| 29 | BP allocation independent of marks/opponents/institution. | DRAW-REVIEW; POSITIONS permits repeated opponents |
| 30 | AP side balance and feasible repeat avoidance. | SIDES, DRAW-REVIEW |
| 31 | Complete rooms from odd AP win brackets. | ODD |
| 32 | Private, reviewable draw. | PUBLIC, both browser journeys |
| 33 | Manual team/position swaps. | EDIT, both browser journeys |
| 34 | Position, side, pullup and opponent history. | POSITIONS, SIDES, VISUAL-REVIEW |
| 35 | Swaps preserve distinct participation. | EDIT, RECORDS-REVIEW |
| 36 | Regeneration replaces only an unreleased draft. | DRAW-REVIEW, RECORDS-REVIEW |
| 37 | Explicit release with required assignments. | GATES, PUBLIC, both browser journeys |
| 38 | Missing results block next draw. | GATES |
| 39 | Recorded motion text. | DRAFT, SHARING-REVIEW |
| 40 | Independent selected AP motions per debate. | DRAFT |
| 41 | Actual substantive order and identity-based marks. | DRAFT, VALIDATE |
| 42 | One agreed BP panel ballot. | BP, BROWSER-BP |
| 43 | Unique placements and 3/2/1/0 points. | BP, VALIDATE |
| 44 | BP mark range/increment and rank consistency. | VALIDATE |
| 45 | Stored independent AP judge ballots. | AP, PRECISION |
| 46 | Separate AP substantive/reply increments. | AP, VALIDATE |
| 47 | Reply from actual first or second speaker. | DRAFT, VALIDATE |
| 48 | Per-judge winning total consistency. | VALIDATE |
| 49 | Majority of all AP votes chooses winner. | AP, BREAK-AP |
| 50 | Majority-only marks for both teams. | AP |
| 51 | Reply contributes once to team total. | AP |
| 52 | Private, uncounted incomplete ballot draft. | DRAFT |
| 53 | Valid confirmation before counting. | VALIDATE, DRAFT, both browser journeys |
| 54 | Reconfirming identical values does not duplicate totals. | CORRECT |
| 55 | Complete-round gate requires every result. | GATES, both browser journeys |
| 56 | BP precedence and opponent strength. | POSITIONS, STANDINGS-REVIEW |
| 57 | AP wins/marks/average signed-margin precedence. | AP, STANDINGS-REVIEW |
| 58 | Cumulative standings with expandable per-round results. | BP, AP, both browser journeys |
| 59 | Preliminary substantive totals, excluding reply/knockouts. | AP, FINAL-BP, BREAK-AP |
| 60 | Separate reply-average standings. | AP, PRECISION, BROWSER-AP |
| 61 | Actual reply speech count beside average. | PRECISION, BREAK-AP, STANDINGS-REVIEW |
| 62 | Shared ranks for exact ties. | POSITIONS, BREAK-AP |
| 63 | Exact comparisons before display rounding. | PRECISION |
| 64 | Break only after complete preliminaries. | GATES, BREAK-AP |
| 65 | Ties affecting qualification/seeding require action. | CUTOFF, POSITIONS, BREAK-AP, both browser journeys |
| 66 | Manual seeds plus recorded reason. | CUTOFF, BREAK-AP, both browser journeys |
| 67 | Stored reviewed seeds, with explicit later review. | REVIEW, RECORDS-REVIEW |
| 68 | BP top-four final. | FINAL-BP, BROWSER-BP |
| 69 | AP 1v4 and 2v3 semifinals. | BREAK-AP |
| 70 | Randomized, draft-editable knockout positions/sides. | DRAW-REVIEW, RECORDS-REVIEW, both browser journeys |
| 71 | BP final single consensus champion. | FINAL-BP, BROWSER-BP |
| 72 | AP knockout votes without marks. | BREAK-AP, BROWSER-AP |
| 73 | Semifinal winners form AP final. | BREAK-AP |
| 74 | Persisted event champion and final record. | FINAL-BP, BREAK-AP, both browser journeys |
| 75 | Corrections require a reason. | CORRECT |
| 76 | Private prior values, reason and correction times. | CORRECT, RECORDS-REVIEW |
| 77 | Latest revision replaces counted values. | CORRECT |
| 78 | Released matchups stay unchanged. | CORRECT |
| 79 | Affected draft/break requires review. | CORRECT, REVIEW |
| 80 | One copyable shared event URL. | SHARING-REVIEW, both browser journeys |
| 81 | Anonymous viewing. | PUBLIC, both browser journeys |
| 82 | Waiting state before release. | PUBLIC, both browser journeys |
| 83 | Public rooms, positions and judges after release. | PUBLIC, both browser journeys, VISUAL-REVIEW |
| 84 | Completed results and published team table together. | PUBLIC, both browser journeys |
| 85 | Champion and individual awards at event completion. | FINAL-BP, BREAK-AP, both browser journeys |
| 86 | No drafts, raw ballots or revisions in public data. | PUBLIC, DRAFT, SHARING-REVIEW |
| 87 | Team, substantive, reply and results CSV. | AP, PUBLIC, both browser journeys |
| 88 | Print-friendly draws and standings. | both browser journeys, VISUAL-REVIEW |
| 89 | Swing teams registered before or after release. | SWING, BROWSER-SWING |
| 90 | Per-round choice of debating teams. | SWING, BROWSER-SWING |
| 91 | Swing debates counted normally; swing teams ranked but never break. | SWING |
| 92 | Confirmed tournament deletion. | DELETE |
| 93 | Unrelease a draw before ballots are entered. | UNRELEASE, both browser journeys |
| 94 | Record an iron-person speech. | IRON, AP browser journey |

There is no arbitrary team-count maximum. The tested larger fields establish independence from the original 8–10-team example, not an unlimited-scale performance guarantee.
