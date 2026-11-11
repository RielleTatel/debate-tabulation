# Parliamentary debate tabulator MVP

## Problem Statement

An organizer needs a straightforward web application to run a British Parliamentary or Asian Parliamentary debating tournament. They need to configure matchups, record judges' decisions and speech marks, calculate standings, determine a top-four break, and retain the competition's results without maintaining the calculations manually.

The organizer's example was a competition with eight to ten teams, but that range is not a product limit. The application must handle valid field sizes dynamically. Its workflows should remain simple: one organizer enters and manages the data, while everyone else can see the released information on one shared page per tournament.

Debate formats differ materially in room composition, adjudication, score aggregation, pairing and advancement. Treating them as interchangeable risks incorrect results even in a small event. Results must also remain correct after a correction, without silently changing matchups that have already been released.

## Solution

Provide a private organizer workspace with saved tournaments, manual team registration, automatic and editable preliminary draws, format-specific ballot entry, standings, a top-four break and final results. Add CSV exports and print-friendly draws and standings.

Each tournament has one shared, read-only page accessible without signing in. All participants use the same page. Draws become visible when the organizer releases them; round results become visible when the organizer completes the round. Individual standings become public when the tournament is completed.

Use the approved BP and AP rules as fixed, versioned presets. Preserve raw judge ballots and confirmed-result history so the organizer can explain and correct the calculations. Support multiple saved tournaments with no arbitrary team-count cap, subject to complete-room requirements and the top-four competition structure.

## User Stories

1. As an organizer, I want to sign in to my private workspace, so that only I can change tournament data.
2. As an organizer, I want my login to remain valid across ordinary page navigation and server restarts, so that I can keep working during an event.
3. As an organizer, I want to sign out, so that a shared device does not retain my editing access.
4. As an organizer, I want to create a tournament with a name and debate format, so that each competition has its own records and rules.
5. As an organizer, I want to choose BP or AP for each tournament, so that I can run either format with the same application.
6. As an organizer, I want to choose the number of preliminary rounds, with three offered by default, so that I can fit the event's schedule.
7. As an organizer, I want to see my saved tournaments, so that I can return to an active event or inspect a previous competition.
8. As an organizer, I want each tournament's teams, ballots and standings kept separate, so that working on one event does not alter another.
9. As an organizer, I want valid team counts to work without a fixed maximum, so that the application is useful beyond the original eight-to-ten-team example.
10. As an organizer, I want the application to explain incomplete rooms or a field too small for the top-four break, so that I can fix setup before releasing a draw.
11. As an organizer, I want to enter team names manually, so that I can prepare a tournament without a separate registration system.
12. As an organizer, I want to enter an optional institution for each team, so that the draw and results can identify teams clearly.
13. As an organizer, I want each BP team to have two registered speakers, so that its ballot has the correct people and speech positions.
14. As an organizer, I want each AP team to have three registered speakers, so that its substantive speeches and reply assignment can be recorded correctly.
15. As an organizer, I want to correct team and speaker names, so that spelling mistakes do not remain in the results.
16. As an organizer, I want to finish team and roster changes before the first draw is released, so that later results refer to a stable field of participants.
17. As an organizer, I want to enter judge names, so that I can record who adjudicates each debate.
18. As an organizer, I want to give each debate an editable room label, so that participants know where to go without requiring venue-management features.
19. As an organizer, I want one voting judge per debate by default, so that a small event is quick to set up.
20. As an organizer, I want to assign a larger odd number of voting judges when needed, so that I can use panels for selected debates.
21. As an organizer, I want to assign judges manually and identify the chair, so that I control panel composition.
22. As an organizer, I want conflicting simultaneous judge assignments to be rejected, so that one judge cannot be sent to two rooms in the same round.
23. As an organizer, I want a randomized first preliminary draw, so that the event does not depend on registration or database order.
24. As an organizer, I want later draws to use confirmed results, so that teams meet others with similar records.
25. As an organizer, I want each registered team to appear exactly once in a preliminary draw, so that nobody is omitted or scheduled twice.
26. As an organizer, I want every BP debate to contain OG, OO, CG and CO, so that all four positions are filled correctly.
27. As an organizer, I want every AP debate to contain Government and Opposition, so that both sides are filled correctly.
28. As an organizer, I want BP draws to balance speaking positions and previous pullups using the approved priorities, so that the automatic draw follows the selected format's rules.
29. As an organizer, I want BP preliminary pairings to remain independent of speaker marks, previous opponents and shared institutions, so that the application does not apply two-team conflict rules to WUDC-style pairing.
30. As an organizer, I want AP draws to balance sides and avoid repeated opponents where possible, so that the competition does not unnecessarily repeat matchups.
31. As an organizer, I want odd win brackets in AP to be resolved into complete debates, so that a valid even-sized field can continue after results divide it into uneven groups.
32. As an organizer, I want to inspect a generated draw before release, so that I can review matchups, positions, rooms and panels.
33. As an organizer, I want to swap teams or positions before release, so that I can configure a matchup when the event requires it.
34. As an organizer, I want useful side, position and opponent history beside matchup editing, so that I can understand the effect of a manual change.
35. As an organizer, I want manual edits to preserve valid rooms and unique participation, so that adjusting a draw does not corrupt its structure.
36. As an organizer, I want to regenerate an unreleased draw, so that I can reconsider the automatic allocation before committing to it.
37. As an organizer, I want to release a reviewed draw explicitly, so that everyone sees it only when it is ready.
38. As an organizer, I want the next preliminary draw blocked until required prior results are confirmed, so that unfinished ballots cannot produce misleading pairings.
39. As an organizer, I want to record motion text, so that the tournament retains a useful debate record.
40. As an organizer, I want to identify the motion selected for each AP debate, so that the record reflects the choice made outside the application.
41. As an organizer, I want to identify who delivered each substantive speech in a debate, so that speaker marks are credited to the correct person even when speech order changes between rounds.
42. As an organizer, I want to enter one agreed BP panel ballot, so that the application reflects the panel's final decision.
43. As an organizer, I want to assign four distinct BP preliminary placements, so that each team receives the correct 3, 2, 1 or 0 points.
44. As an organizer, I want BP speech marks checked against the approved range and placement order, so that incompatible scores cannot be confirmed.
45. As an organizer, I want to enter each AP judge's ballot separately, so that every vote and its original marks are retained.
46. As an organizer, I want AP substantive and reply marks checked against their different ranges and increments, so that data entry follows the selected scoring preset.
47. As an organizer, I want the AP reply assignment restricted to that team's first or second substantive speaker, so that an ineligible reply speaker cannot be recorded.
48. As an organizer, I want each AP judge's declared winner checked against that judge's total marks, so that a contradictory ballot is caught before confirmation.
49. As an organizer, I want the AP winner determined by the majority of all voting judges, so that speech averages do not replace the judges' decision.
50. As an organizer, I want AP aggregate marks for both teams calculated from judges who voted for the majority winner, so that the application follows the approved Tabbycat UADC calculation.
51. As an organizer, I want each AP reply mark included once in its team's total, so that reply marks are not accidentally halved again or counted twice.
52. As an organizer, I want incomplete ballots saved privately before confirmation, so that I can finish entering the results as information arrives.
53. As an organizer, I want to review and confirm each debate result, so that draft or invalid entries do not count toward standings.
54. As an organizer, I want repeated confirmation requests not to count a result twice, so that ordinary retries cannot inflate the standings.
55. As an organizer, I want to complete a round only when its required results are valid and confirmed, so that subsequent stages use a complete record.
56. As an organizer, I want BP team standings ordered by points and the approved tie-breaks, so that I can identify the correct break qualifiers.
57. As an organizer, I want AP team standings ordered by wins, total team speaker score and average margin, so that the table follows the approved preset.
58. As an organizer, I want cumulative team totals and round results visible together, so that I can check how the table was produced.
59. As an organizer, I want substantive speakers ranked by total preliminary substantive marks, so that reply scores and knockout decisions do not distort their standings.
60. As an organizer, I want AP reply speakers ranked separately by their average reply mark, so that their performances can be compared independently of substantive speeches.
61. As an organizer, I want the number of replies delivered shown beside each reply average, so that I can interpret an average based on fewer speeches.
62. As an organizer, I want exact ties to remain visible as shared ranks, so that the application does not invent an unapproved tie-break.
63. As an organizer, I want close aggregate scores compared before display rounding, so that formatting cannot change who ranks higher.
64. As an organizer, I want to generate the top-four break after all preliminary results are confirmed, so that qualification uses the full preliminary record.
65. As an organizer, I want a tie affecting qualification or knockout seeding brought to my attention, so that I can resolve it deliberately.
66. As an organizer, I want to record the outcome and reason for a manual break-tie resolution, so that the selected qualifiers and seeds can be explained.
67. As an organizer, I want to review and preserve the selected break and seeds, so that the application does not silently replace them later.
68. As an organizer, I want the top four BP teams placed in one final, so that the approved BP tournament structure produces a champion.
69. As an organizer, I want AP semifinals paired first seed against fourth and second against third, so that the knockout bracket follows the approved seeding.
70. As an organizer, I want knockout positions or sides randomized initially and editable before release, so that I can review the final matchups.
71. As an organizer, I want BP's final consensus winner recorded without requiring a first-to-fourth ranking, so that the other finalists can remain unranked.
72. As an organizer, I want AP knockout winners decided from individual judge votes without requiring speech marks, so that advancing the bracket does not require scores unused by the awards.
73. As an organizer, I want AP semifinal winners placed in the final, so that the championship matchup is derived correctly.
74. As an organizer, I want the completed tournament to retain its champion and final results, so that I can revisit and share the outcome.
75. As an organizer, I want to correct a confirmed result with a reason, so that an entry mistake can be fixed transparently.
76. As an organizer, I want previous result values and correction times retained, so that I can trace how a result changed.
77. As an organizer, I want standings recalculated from the latest confirmed results after a correction, so that obsolete values no longer count.
78. As an organizer, I want released matchups preserved after a correction, so that a round people have already seen or started is not rearranged automatically.
79. As an organizer, I want an affected draft draw or unplayed break marked for review, so that a correction cannot silently invalidate a future stage.
80. As an organizer, I want to copy one shared tournament URL, so that I can give everyone the same destination for released information.
81. As a public viewer, I want to open the shared page without an account, so that following the tournament is straightforward.
82. As a public viewer, I want a clear waiting state before a draw is released, so that I understand why matchups are not visible yet.
83. As a public viewer, I want to see the released draw with team positions, rooms and assigned judges, so that I know who is debating where.
84. As a public viewer, I want completed-round results and current published team standings on the same page, so that I can follow the competition without visiting separate team pages.
85. As a public viewer, I want to see the champion and preliminary individual standings when the tournament finishes, so that I can see the final outcome and awards.
86. As an organizer, I want draft ballots, raw individual judge ballots and correction history excluded from public responses, so that sharing the tournament page exposes only the approved information.
87. As an organizer, I want CSV exports of round results and team, substantive-speaker and AP reply standings, so that I can retain or analyze the records elsewhere.
88. As an organizer, I want print-friendly draws and standings, so that the event can use readable paper copies when useful.
89. As an organizer, I want to register swing teams before or during the tournament, so that a room can be filled when the field is short or a team cannot debate.
90. As an organizer, I want to choose which teams debate each preliminary round, so that a team can sit out and a swing team can take its room.
91. As an organizer, I want swing-team debates judged and counted like any other debate, with swing teams ranked in the standings but never selected for the break, so that substitutes do not distort results or take a qualifying place.
92. As an organizer, I want to delete a tournament after confirming its name, so that test or abandoned events do not stay in my list.
93. As an organizer, I want to unrelease a draw before any ballot is entered for it, so that I can fix or regenerate a draw I released by mistake.
94. As an organizer, I want to record an iron-person speech when a debater is missing, so that the team's result stands while the repeated speech does not inflate the speaker tab.

## Implementation Decisions

- **Implementation context:** This specification was written for a new repository. The implementation now includes the application, migrations and application-boundary acceptance tests. Use the approved vocabulary: tournament, team, speaker, judge, round, debate, draw, ballot, result, standings, break, seed and champion. Delivery evidence is tracked in [the acceptance ledger](../metrics/acceptance.md).
- **Stack:** Use React and Vite for the frontend, TypeScript throughout, a small Node.js/Express API and PostgreSQL. Use the node-postgres driver with a connection pool and versioned SQL migrations. PostgreSQL 17 is the approved development baseline.
- **Deployment shape:** Serve the built frontend and API from the same Node application, with PostgreSQL as a separate persistent service. Keep database credentials on the server. Require an internet connection. Do not add a separate real-time service or Redis dependency.
- **Authentication:** Provision one organizer account with a hashed password. Use server-side sessions persisted in PostgreSQL and authenticated write operations. Public viewers do not sign in. Do not add public signup or participant accounts.
- **Module boundaries:** Separate organizer access and tournament management, draw generation/editing, ballot/result handling, standings/break calculations, and public/export projections. Keep these behind the application API rather than exposing calculation helpers to the browser as an authority for saved results.
- **Stored concepts:** Persist the organizer account, tournaments and rule versions, teams, speakers, judges, rounds, debates, team positions, speech assignments, judge assignments, motions, ballots and confirmed-result revisions, and reviewed break selections. Room labels are simple editable debate data rather than a separate venue-inventory system.
- **Tournament isolation and history:** Every event owns its participants and competition data. Retain completed events, their champion and result history. A new event does not reset an earlier event's data.
- **Field and roster validation:** Do not impose an arbitrary team maximum. BP requires a multiple of four teams; AP requires an even field. Both need at least as many non-swing teams as the break size, which defaults to four. Require exactly two registered speakers per BP team and three per AP team. Format, team membership and speaker membership become fixed when the first draw is released; names and labels remain correctable. Swing teams are the exception: they may be added at any time without resetting rounds.
- **Swing teams and round participation:** A swing team is a registered team marked as a substitute. Each preliminary draw uses the organizer's list of teams for that round; by default every non-swing team, plus any swing teams needed to complete the last room. A team left out of a round has no result for it. Swing-team debates use the normal ballots, and every team's points, wins and marks count as usual. Swing teams appear in team and individual standings with ordinary ranks, but break qualification and seeding consider only non-swing teams, and swing teams cannot be seeded. At least four non-swing teams are required. Adding a swing team keeps an existing draft. In a draft, a team outside the draw (such as a swing team) can replace a drawn team in its room, keeping the room, judges and motion and noting the change. This follows Tabbycat's round-specific availability and its practice of keeping swing teams out of break eligibility.
- **Unreleasing a draw:** The organizer may return a released, uncompleted round to a private draft only while none of its debates has a saved or confirmed ballot. Judges and rooms are kept, the change is recorded in the round's notes, and the round leaves the shared page until it is released again. The tournament stays started, so team membership remains fixed. This is an organizer decision, distinct from the rule that corrections never rearrange released matchups automatically.
- **Iron-person speeches:** On a preliminary ballot a team may be marked as having an iron speech: one registered speaker gives exactly two speeches and every other position has a different registered speaker. The second speech is marked under its own key. Both speeches count toward the team total and the result. As in Tabbycat, the lower of the two speeches (by the mark, or by the majority judges' average in AP) is a duplicate and is left out of the speaker tab; equal speeches make the later one the duplicate. The absent speaker records no speech for that debate. The AP reply rule is unchanged.
- **Deletion:** An organizer may permanently delete a tournament after typing its name. Its workspace, records and shared page are removed; other tournaments are unaffected.
- **Organizer interface:** Provide tournament selection, setup, a round workspace, format-specific ballot entry, standings and exports, break review and knockout results, and completed-event history. Manual matchup changes must not require drag-and-drop. Enter judge names and assign judges and rooms manually; prevent a judge from being assigned to multiple debates within the same round.
- **Application contracts:** Expose authenticated operations to create/configure tournaments, manage draft setup, generate/edit/release draws, assign judges and rooms, save/review/confirm ballots, complete rounds, calculate standings, review/resolve breaks, enter knockout decisions, correct results and export records. Return structured validation failures that identify the affected field or competition rule. State changes return the current authoritative result or stage, not a client-calculated replacement.
- **Public contract:** Supply one tournament-level read projection for the shared page. Include released matchups, completed-round results, published team standings, and completed-tournament champion and individual standings. Exclude draft data, raw individual judge ballots and correction history. Public endpoints must not allow state changes or expose those private records through additional fields.
- **Release lifecycle:** A generated draw is a private draft until released. A saved ballot is private and does not count until confirmed. Completing a round requires all required results to be valid and confirmed, exposes that round's results and updates public team standings. Individual substantive and AP reply standings become public when the tournament is completed. An unreleased event has a public waiting state. Store motions for completed-round records; timed motion release is outside this application.
- **Preliminary schedule:** Let the organizer choose a positive number of preliminary rounds, defaulting to three. Use a randomized first draw. Do not generate a subsequent preliminary draw while required previous-round results remain unconfirmed.
- **BP draw policy:** Group teams by team points and fill four-team rooms with pullups as necessary. Prioritize fewer previous pullups ahead of position balance. Balance OG/OO/CG/CO history and randomize equivalent assignments. Preliminary team allocation must not use speaker marks, previous opponents or shared institutions. Preserve that distinction when reusing draw-editing and history displays across formats.
- **AP draw policy:** Power-pair by wins, resolve odd brackets using the researched intermediate-bracket/bubble-up-bubble-down approach, use slide pairing within resolved brackets, balance Government/Opposition history, and avoid repeat opponents where possible. Unavoidable repeats must not make an otherwise valid field impossible to draw. Any draw remains reviewable and editable before release.
- **Draw integrity:** Derive room counts from field size. Every preliminary team appears once; every room has all required distinct positions. Validate swaps and assignments before saving. Record manual departures from the generated draw and show relevant position, side and opponent history to the organizer.
- **Speech assignments:** Record the actual substantive speaker order for each debate and use the same assignments across that debate's AP judge ballots. Registered speakers may change speech order between rounds. AP's reply is delivered by the first or second substantive speaker from that debate; it is another speech record for an existing person.
- **BP preliminary ballots:** Save one agreed panel ballot with four unique placements and eight substantive marks. Marks are whole numbers from 50 to 100. Each team's two-mark total must strictly follow the final placement order; ties or a total favoring a lower-ranked team are invalid. Award 3, 2, 1 and 0 team points to first through fourth.
- **AP preliminary ballots:** Save one ballot for every assigned voting judge. Each contains six substantive marks, two reply marks, reply-speaker assignments and the judge's declared winning team. Substantive marks are whole numbers from 67 to 83; replies are 33.5 to 41.5 in half-point increments. Each judge's winning team must have a strictly higher total on that ballot. Include the three substantive marks and reply once when calculating each team's total.
- **AP decision and aggregation:** Support one or a larger odd number of voting judges. Use all votes to choose the majority winner. For score aggregates, select only judges who voted for that majority winner and average that same set's marks for both teams, including substantive marks, reply marks and team totals. Preserve the other raw ballots without counting their marks in those aggregates. This is the approved Tabbycat UADC baseline, not a selectable custom scoring rule.
- **Precision:** Store raw marks precisely, including AP half points. Derive averages, cumulative totals and margins without display rounding affecting comparisons. Round only displayed values; exact standings ties must not be broken by formatting or incidental database order.
- **Team standings:** Count only current confirmed preliminary results. BP precedence is total team points, total team speaker marks, first-place count, second-place count, third-place count, and aggregate opponents' preliminary team points. AP precedence is wins, total team speaker score including replies, and average signed margin. An AP win has a positive margin and its opponent a corresponding negative margin. Knockout decisions do not add to these preliminary tables.
- **Individual standings:** Rank substantive speakers by their total preliminary substantive marks, excluding replies. Rank AP reply speakers by average preliminary reply marks and display their number of replies. Preserve shared ranks when all applicable marks are equal. There are no extra award categories or minimum-reply thresholds in this version.
- **Break qualification and seeding:** Generate a top-four break only after all preliminary results are confirmed. Preserve a reviewed break record and its seeds. Teams tied on all standings criteria retain shared standings ranks; require the organizer to choose and explain a resolution when a tie affects qualification or knockout seeding. Do not silently select by identifier or registration order.
- **Break size:** The organizer sets the break size until an elimination draw is released; it defaults to four. Following Tabbycat v2.12.1, an AP break may be any size of two or more, and a BP break must be four or six times a power of two (4, 6, 8, 12, 16, 24…). Changing the size discards an unreleased break and knockout draft.
- **Knockout structure:** This follows Tabbycat v2.12.1's elimination draw generators. Elimination rounds are named from the final back (Grand Final, Semifinals, Quarterfinals, Octofinals, Double-Octofinals, Triple-Octofinals). AP folds the seeds (1 v N, 2 v N−1…); when the break is not a power of two, the top seeds skip a partial first round so the field reaches the next power of two, and later rounds re-fold the bye seeds followed by the winners in room order. BP four-way folds the seeds (for 16: rooms 1-8-9-16, 2-7-10-15…), and two teams advance from every room before the final; a 6×2ⁿ break sends the top third through a partial round, then pairs those seeds (first with last) with each partial room's advancing teams. Later BP rounds join the advancing pairs of room 1 and the last room, room 2 and the next-to-last, and so on. Initially randomize knockout positions and sides, permitting edits before release. There is no third-place playoff or other break category.
- **Knockout decisions:** Do not require knockout speech marks. Record BP's single consensus champion without ranking the other three finalists. Record individual AP judge votes, use their majority to advance semifinal winners and select the champion, and preserve the decisions with the event history.
- **Corrections:** Revising a confirmed result requires a correction reason and a retained history of prior values and times. Recompute standings from the latest confirmed revision, without double-counting superseded results. Preserve released matchups. Mark any affected draft draw or unplayed break as requiring organizer review before release; a recalculation must not silently replace a reviewed qualifier.
- **Atomicity:** Confirming results, applying corrections and completing stages must leave either the complete valid change or the previous valid state. Guard uniqueness and relationships at the database boundary as well as in forms. Repeated saves or confirmations must not produce duplicate counted results or duplicate participation.
- **Exports and printing:** Export round results and the applicable team, substantive-speaker and reply standings as CSV. Provide print-friendly draw and standings views. Use the same accepted data and calculations as the organizer tables; do not implement separate export ranking logic.
- **Rules provenance:** Retain the format and rule version with each tournament. Later changes to the application defaults must not silently reinterpret past events. Source research informs these fixed product presets; it does not introduce every optional feature supported by Tabbycat.

## Testing Decisions

- **Primary seam used for the authorized implementation goal:** Test the running application boundary backed by a real, isolated PostgreSQL database. Drive workflows through authenticated/public HTTP operations and observe returned state, exported data and rendered pages. Use browser journeys for interactions and release visibility. This keeps scoring, pairing, persistence and access checks behind the same application boundary instead of creating separate test seams for private helpers.
- **Good-test standard:** Assert externally observable rules and outcomes. Do not mock the internal scorer, matcher, standings calculator or database and then assert that a helper was called. Keep fixtures small and understandable, with expected points, means, margins and rankings calculated independently. For randomized draws, assert valid participation and rule priorities instead of snapshotting one arbitrary ordering.
- **Prior art:** No earlier application test suite or fixtures existed when planning began. The approved plan calls for calculation, persistence, authorization and complete BP/AP workflow checks; the application boundary consolidates those checks into one primary seam. There is no glossary or ADR imposing a competing test convention.
- **Behavior under test:** Organizer authentication, tournament/setup operations, draw generation and editing, ballot confirmation and aggregation, standings and break selection, knockout advancement, corrections, public projections and exports. Exercise their behavior through application contracts, not implementation-specific function signatures.
- **BP scoring cases:** Check 3/2/1/0 points, valid whole-number ranges, distinct placements, and strictly descending team score totals. Reject tied placements, tied team totals, out-of-range or fractional marks, and score totals contradicting the declared ranking. Check a consensus final with one champion and three unranked finalists.
- **AP scoring cases:** Cover one judge and larger odd panels, valid half-point replies, reply eligibility based on actual speech order, per-judge winner/score consistency, complete judge-ballot requirements, and a 2–1 decision whose dissenting judge gives very different marks. Assert that both teams' counted marks use only the majority judges, all raw ballots remain stored, and replies contribute exactly once. Check vote-only semifinal and final decisions.
- **Precision and standings cases:** Verify BP countback and opponent strength, AP wins/score/average-margin precedence, negative margins for losses, substantive totals excluding replies, reply averages with different speech counts, and shared individual ranks. Include a close mean comparison that would tie if rounded for display. Assert that knockout decisions never enter preliminary award totals.
- **Field and draw cases:** Cover valid sizes above the original example as well as smaller fields, including BP fields such as 4, 8, 12 and 24 and AP fields such as 4, 6, 10 and 20. Reject incomplete rooms and fewer than four teams. Assert unique team participation, filled positions, valid room counts, and safe manual swaps. Include uneven points/win brackets, previous pullups, uneven position/side histories, feasible rematch avoidance and unavoidable repeats.
- **Pairing-rule cases:** Verify BP pullup priority over position balance and independence from speaker marks, shared institutions and opponent history. Verify AP's bracket resolution and side balance. Use controlled competition histories to compare observable results and constraints, without requiring a specific private matching algorithm or testing a copy of that algorithm as the oracle.
- **Stage and break cases:** Reject a next-round draw with missing required prior results, reject completion with incomplete/invalid ballots, and reject break generation before preliminary completion. Cover exact ties at the cutoff and within seeding, reasoned manual resolution, the preserved top-four record, AP's 1–4/2–3 semifinals, and correct final participants and champion.
- **Correction and persistence cases:** Confirm a result, correct it, and verify the previous values and reason remain retrievable to the organizer. Assert that standings count only the current revision, existing released matchups remain unchanged, and affected draft draws or unplayed breaks require review. Check atomic failures and repeat confirmation requests. Reload the application and use a new database connection to verify persistence across requests.
- **Access and publication cases:** Verify that unauthenticated clients cannot write or read organizer-only data. Fetch public responses directly, rather than relying only on hidden UI controls. Check the waiting state, draw release, round completion, and individual standings visibility only after tournament completion. Assert that draft ballots, raw judge ballots and correction history are absent from public data.
- **Browser journeys:** Run a complete BP event and a complete AP event, including setup, a manual matchup change, ballot entry, completion, standings, the break and champion. Use the shared page without login to confirm all participants see the same released information. Check CSV exports and print views against the accepted displayed results, plus ordinary organizer sign-in and sign-out behavior.
- **Verification evidence and limits:** See [the acceptance ledger](../metrics/acceptance.md) and [all 88 story mappings](../metrics/story-traceability.md) for observed checks. A large-scale performance guarantee is not implied by the absence of a hardcoded team limit. External deployment is outside this implementation goal.

## Out of Scope

- Participant accounts, public signup, team-specific links and judge ballot-submission links.
- Multiple organizer roles, institutional self-registration or a registration portal.
- Spreadsheet imports, contact-detail collection and participant eligibility categories.
- Automatic adjudicator-panel optimization, adjudicator ratings and feedback collection.
- Custom scoring rubrics, a custom rule builder, extra break categories, reserve teams and AIDA break rules.
- Composite swing teams drawn from several teams' speakers, individual speaker substitutions, byes and forfeit scoring. Swing teams and per-round participation are supported as described above.
- Speech timers, automated motion selection/vetoes and timed motion release.
- Knockout speech-score collection, a third-place playoff and ranking BP's three losing finalists.
- Offline operation or synchronization, and a separate real-time messaging service.
- Venue inventories, availability tracking and venue accessibility allocation.
- Hosting purchases, cloud account provisioning and external deployment as part of producing this specification.
- Implementation file layouts, private function contracts and unapproved infrastructure features.

## Further Notes

- The consolidated plan and its engineering defaults are approved. Public sharing uses one shared page per tournament for everyone. There are no participant-specific links, and the example eight-to-ten-team range is not a limit.
- The product's AP aggregation and team precedence follow the verified [Tabbycat v2.12.1 UADC preset](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/options/presets.py#L355-L385) and [aggregation implementation](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/results/result.py#L1205-L1261). They are deliberate product choices, not a claim that every AP tournament uses the same settings.
- BP's distinction between team allocation and judge conflicts follows the researched [WUDC Constitution](https://docs.google.com/document/d/19Hk8imODwOIr6zLCUUwqpAhSamoSqmL0ZdoeemY_XD0/edit). Source editions and approved product simplifications should remain explicit when implementation begins.
- The later implementation-goal instruction authorized work against this specification. The [implementation plan](../plans/implementation-plan.md) defines its completion metrics; external hosting remains outside that goal.
