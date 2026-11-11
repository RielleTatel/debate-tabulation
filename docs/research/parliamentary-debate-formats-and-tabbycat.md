# Parliamentary debate formats and Tabbycat research

Research date: **2026-11-10**. Covers British Parliamentary (BP), Asian Parliamentary (AP), and Tabbycat's documented tabulation workflow. Sources were read online. Requirements below are engineering inferences, distinguished from tournament rules.

## Findings that affect the product

- BP requires **four independently ranked teams of two** in each debate. AP normally requires **two teams of three**, with a substantive speech from each speaker and a reply delivered by an existing speaker.
- Debate outcomes, speaker marks, team standings, individual standings, and break eligibility are different concepts. A score total can be required to agree with a judge's decision without being the process by which that judge decides who won.
- Use named, versioned format presets plus tournament settings. Timing, scoring scale, adjudication procedure, standings tiebreaks, and break rules cannot all be inferred from the label “parliamentary.” These conclusions follow from the different rules below.

## Sources and authority

| Source | Version and scope |
| --- | --- |
| [World Universities Debating Council: WUDC Manual](https://www.worlddebating.org/wudc-manual) and [Ottawa WUDC Debating & Judging Manual](https://drive.google.com/file/d/1IvBju1RDN1WH_lK-8DxSsVFQuEurq0pN/view) | Council identifies the Ottawa **2027 edition** as its latest manual. The official Ottawa event [resource list](https://linktr.ee/OttawaWUDC2027) links this PDF. File modification metadata: 2026-06-08; that is not necessarily its publication date. Principal BP authority used here. |
| [WUDC Constitution — Live](https://docs.google.com/document/d/19Hk8imODwOIr6zLCUUwqpAhSamoSqmL0ZdoeemY_XD0/edit) | Official event resource list links this live document; Council also [embeds a live constitution](https://www.worlddebating.org/constitution). File modification metadata: 2026-10-14. Used for WUDC tournament structure and tabulation, principally §§35–38 and 52. |
| [Guangzhou UADC 2025 Handbook](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit) | Written by the 2025 UADC adjudication core and linked by the [official 2025 tournament tab](https://edudrift.calicotab.com/uadc2025/). Live document last modified 2026-04-23. A strong first-party AP implementation, not an assertion of universal AP rules. |
| [CIMSA, Universitas Gadjah Mada: Asian Parliamentary Debate](https://cimsa.fk.ugm.ac.id/medebate/asian-parliamentary-debate/) | University-hosted competition guidance; no clear edition date. Independently supports the usual AP team structure, order, 7/4-minute timing, and reply eligibility. |
| [CHRIST University Peitho Cup rules](https://christuniversity.in/uploads/userfiles/file/Events%20Lavasa/Rules%20and%20Regulations%20-%20Peitho%20Cup-%20NTER-UNIVERSITY%20ASIAN%20PARLIAMENTARY%20DEBATE%20CHAMPIONSHIP.pdf) | Official rules for its September **2025** competition. Evidence of local AP scoring and timing variants, not UADC-wide authority. |
| [Tabbycat user guide](https://tabbycat.readthedocs.io/en/stable/), [v2.12.1 source](https://github.com/TabbycatDebate/tabbycat/tree/v2.12.1) and [release](https://github.com/TabbycatDebate/tabbycat/releases/tag/v2.12.1) | Stable documentation identified itself as **2.12.1**, released **19 October 2026**. Selected source files were subsequently read online to verify AP aggregation and preset defaults. No installation or runtime audit was performed. |

### “ASEAN” versus “Asian Parliamentary”

The verified UADC format is **Asian Parliamentary**. The consulted primary sources do not establish a separate, universally governed “ASEAN Parliamentary” format. An ASEAN-branded event can adopt AP: the first-party [Great ASEAN Eco-Debates action plan](https://seayen.org/events/gaed-projectoutline.pdf), planned in 2013 for 2014, explicitly specifies Asian Parliamentary, two teams of three, seven-minute speeches and four-minute replies. This historical example establishes terminology in that event only. Treat “ASEAN Parliamentary” as an organizer's label requiring its actual rules before choosing a preset.

## British Parliamentary: debate rules

Each room has Opening Government (OG), Opening Opposition (OO), Closing Government (CG), and Closing Opposition (CO). Government and Opposition are benches, each containing two competing teams. A result belongs to each team, not just to its bench. Each of the eight speakers gives one speech; there are no additional reply speeches in this sequence. [Ottawa manual, §1.1](https://drive.google.com/file/d/1IvBju1RDN1WH_lK-8DxSsVFQuEurq0pN/view)

| Order | Team | Speech |
| --- | --- | --- |
| 1 | OG | Prime Minister (PM) |
| 2 | OO | Leader of the Opposition (LO) |
| 3 | OG | Deputy Prime Minister (DPM) |
| 4 | OO | Deputy Leader of the Opposition (DLO) |
| 5 | CG | Member of Government (MG) |
| 6 | CO | Member of Opposition (MO) |
| 7 | CG | Government Whip (GW) |
| 8 | CO | Opposition Whip (OW) |

The opening teams establish their respective cases and engage the other side. MG and MO add an extension: a contribution beyond their own opening team's material. It can be new argumentation, rebuttal, explanation, framing, or other substantive development; merely having an extension does not establish superiority. Whips compare and consolidate their team's contribution. They may add responsive material and develop existing material, but cannot introduce a new, non-responsive direction that significantly changes their member's case. Avoid reducing this to an absolute ban on every new sentence or example. [Ottawa manual, §§2.8–2.12](https://drive.google.com/file/d/1IvBju1RDN1WH_lK-8DxSsVFQuEurq0pN/view)

- **Preparation:** one motion and draw are announced 15 minutes before the debate. Preparation is with one's partner only. The manual restricts research, outside assistance and electronic devices, subject to tournament technology and access policies.
- **Speech time:** seven minutes; the usual finishing allowance is 15 seconds. Judges disregard material beyond 7:15; the chair calls order if speech continues past 7:30.
- **POIs:** opposing-bench speakers may proactively offer points from 1:00 to 6:00; accepted points last at most 15 seconds. **Ottawa 2027 permits a speaker explicitly to invite POIs during protected time.** POIs cannot be accepted or given after 7:00. The manual expects each speaker to accept at least one when there were sufficient opportunities, with failure assessed through engagement and persuasiveness rather than an automatic last place.

Sources: [Ottawa manual, §§1.2–1.4](https://drive.google.com/file/d/1IvBju1RDN1WH_lK-8DxSsVFQuEurq0pN/view).

### BP adjudication and marks

Judges compare the teams' persuasive contributions and decide a unique order, first through fourth: no tied places. They deliberate toward consensus. If necessary, they vote on disputed pairwise comparisons; the chair breaks tied votes. The Ottawa manual specifies Ranked Pairs for cyclic pairwise outcomes. This is different from simply adding all judges' individual speaker scores. [Ottawa manual, §§3.1–3.2](https://drive.google.com/file/d/1IvBju1RDN1WH_lK-8DxSsVFQuEurq0pN/view)

**Ranking comes before speaker marks.** The panel then agrees scores on the **50–100** scale. Each team's two scores must sum to a total greater than the team immediately below it, with at least a one-point difference. The scale is a holistic guide; this manual does not prescribe separate 40/40/20 fields. A very strong individual can belong to a lower-ranked team. Preliminary team points are **3, 2, 1, 0** for first through fourth. [Ottawa manual, §3.4 and Appendix A](https://drive.google.com/file/d/1IvBju1RDN1WH_lK-8DxSsVFQuEurq0pN/view); [Constitution, §35](https://docs.google.com/document/d/19Hk8imODwOIr6zLCUUwqpAhSamoSqmL0ZdoeemY_XD0/edit)

## Asian Parliamentary: UADC-style baseline

AP has one Government team and one Opposition team, each with three speakers. All six give substantive speeches. Each team's first or second speaker also gives its reply. Thus **eight speech records correspond to six people**, not eight. [UADC 2025 handbook, §§2.1–2.3](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit); [UGM competition guide](https://cimsa.fk.ugm.ac.id/medebate/asian-parliamentary-debate/)

| Order | Side | Speech | Baseline duration |
| --- | --- | --- | --- |
| 1 | Government | Prime Minister | 7 min |
| 2 | Opposition | Leader of the Opposition | 7 min |
| 3 | Government | Deputy Prime Minister | 7 min |
| 4 | Opposition | Deputy Leader of the Opposition | 7 min |
| 5 | Government | Government Whip | 7 min |
| 6 | Opposition | Opposition Whip | 7 min |
| 7 | Opposition | Reply, delivered by LO or DLO | 4 min |
| 8 | Government | Reply, delivered by PM or DPM | 4 min |

PM frames and supports the Government case; LO answers it and establishes Opposition's case. Deputies rebut, rebuild and develop their team's arguments. Whips compare the principal clashes; the 2025 handbook permits developments traceable to earlier material rather than a completely separate argument. Replies give a comparative assessment favoring their own team, without new argumentative or responsive material. The ordinary reply eligibility rule excludes the whip; the live handbook also mentions an exceptional team left with only its whip, so exceptional substitutions require organizer handling. [UADC 2025 handbook, §§2.3–2.3.2](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit)

The 2025 handbook provides **30 minutes' preparation**, including up to five minutes for choosing from three motions and travel to the room. Teams rank the motions; each veto excludes a motion. If both veto the same motion and disagree over the remaining preference, a coin toss resolves selection. These are UADC-style motion-selection rules to make configurable. POIs last at most 15 seconds, are offered between 1:00 and 6:00 of substantive speeches, and are barred throughout replies. The first and last substantive minutes are protected. [UADC 2025 handbook, §§2.5–2.7](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit)

### AP adjudication and marks

UADC 2025 requires judges to decide independently, without conferring, and submit individual ballots. It expects an odd number of voting judges; an even split is resolved by the chair's vote. Trainees do not vote. A judge first decides which team's aggregate contribution was better, then awards all eight speech scores. A winning team's sum must exceed its opponent's on that ballot; the highest-scoring individual may still be on the losing team. [UADC 2025 handbook, §§2.1 and 2.8](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit)

| Example rule set | Substantive marks | Reply marks | Scope |
| --- | --- | --- | --- |
| UADC 2025 | **67–83**, whole numbers | **33.5–41.5**, half-point increments | A holistic descriptive scale; the reply scale is half the substantive scale. |
| Peitho Cup 2025 | Matter 40 + Manner 40 + Method 20 | Matter 20 + Manner 20 + Method 10 | Local component rubric; reply marks count toward the team total but not its Best Speaker award. |

Sources: [UADC handbook, §2.8.2 and Appendix A](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit); [Peitho Cup, §11, PDF p.8](https://christuniversity.in/uploads/userfiles/file/Events%20Lavasa/Rules%20and%20Regulations%20-%20Peitho%20Cup-%20NTER-UNIVERSITY%20ASIAN%20PARLIAMENTARY%20DEBATE%20CHAMPIONSHIP.pdf).

These are alternatives, not equivalent universal inputs. Peitho also varies speech duration by stage. A numeric range, a component rubric, and the ranking scale used for awards should be explicit settings. [Peitho Cup, §§10–11](https://christuniversity.in/uploads/userfiles/file/Events%20Lavasa/Rules%20and%20Regulations%20-%20Peitho%20Cup-%20NTER-UNIVERSITY%20ASIAN%20PARLIAMENTARY%20DEBATE%20CHAMPIONSHIP.pdf)

## Standings, draws and elimination policy

For **WUDC specifically**, the live Constitution specifies nine preliminary rounds. Points pools drive later draws; pullups fill pools to multiples of four. Minimizing previous pullups takes precedence over balancing speaking positions. **Speaker scores, same-institution pairings and prior encounters must not influence preliminary debate allocation** under §36.3. Judge conflicts are a separate matter. Do not apply a generic “avoid rematches/institution clashes” rule to a WUDC preset. These are tournament draw rules, not a definition of every BP event. Its final team tiebreak sequence is:

1. Aggregate team points.
2. Aggregate team speaker scores.
3. Counts of firsts, then seconds, then thirds.
4. Aggregate opponents' team points across preliminary rounds.
5. A playoff if necessary to determine elimination qualification; otherwise drawing lots.

Sources: [WUDC Constitution, §§34–37](https://docs.google.com/document/d/19Hk8imODwOIr6zLCUUwqpAhSamoSqmL0ZdoeemY_XD0/edit). Its speaker tab permits shared ranks when total scores tie (§52); debate places and award ranks therefore need different tie handling.

The UADC 2025 handbook describes a random first draw, later power pairing by wins, **eight** preliminary rounds, and breaking teams ranked by wins and total speaker points. It refers break size to the UADU Constitution. This source does **not** settle every later tiebreak or the precise inclusion/averaging of dissenting judges' scores. Those require the selected tournament's policy. [UADC handbook, §2.4](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit)

In WUDC's BP elimination rounds, **two teams advance from each non-final debate**; a final selects one winner and leaves three runners-up unranked. The current Open break is 48, including a partial double-octofinal stage; ESL/EFL sizes depend on eligible entrant counts, and a team cannot compete in multiple breaks. In AP elimination debates, one team advances and the loser is eliminated. Break size, category eligibility, institutional caps, byes, and seeding belong to tournament policy. [WUDC Constitution, §§37–41](https://docs.google.com/document/d/19Hk8imODwOIr6zLCUUwqpAhSamoSqmL0ZdoeemY_XD0/edit); [UADC handbook, §§2.4 and 2.10](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit)

## How Tabbycat tabulates tournaments

### Tournament setup and the round lifecycle

Tabbycat imports institutions, teams, speakers, adjudicators, rounds and venues through several routes, including a simple importer, CSV-based command, API and participant registration. It applies named tournament presets and exposes editable rule settings. Conflicts and category eligibility require explicit data; a team name alone is insufficient. [Importing data](https://tabbycat.readthedocs.io/en/stable/use/importing-data.html); [Starting a tournament](https://tabbycat.readthedocs.io/en/stable/use/starting-a-tournament.html).

Its documented round sequence is:

1. Mark teams, adjudicators and venues available.
2. Generate and review a draft draw; confirm it.
3. Allocate adjudicators and venues, reviewing conflicts.
4. Release the draw and motions at the intended times.
5. Run debates and collect results and feedback.
6. Confirm results, then complete the round and advance.

Availability is round-specific. Check-in records attendance at a time; it can populate availability but is a separate concept. [Running a tournament](https://tabbycat.readthedocs.io/en/stable/use/running-a-tournament.html); [Check-ins](https://tabbycat.readthedocs.io/en/stable/features/check-ins.html).

### Two-team draws: brackets, pairings and sides

For conventional power pairing, Tabbycat groups teams by wins, resolves odd brackets, pairs within the resulting brackets, applies configured conflict handling, then assigns sides. An intermediate bracket pairs a lower team from the upper bracket with an upper team from the next bracket. The 2.12 release notes say AP uses **bubble-up-bubble-down** to resolve conflicts in intermediate brackets. [Draw generation](https://tabbycat.readthedocs.io/en/stable/features/draw-generation.html); [2.12 changes](https://tabbycat.readthedocs.io/en/stable/about/changelog.html).

Within an eight-team bracket, **slide** means 1–5, 2–6, 3–7, 4–8; **fold** means 1–8, 2–7, 3–6, 4–5. Adjacent and random pairing are also available. Side balance favors giving a team the side it has had less often. Conflict handling can use local swaps or minimum-cost matching with Blossom; preallocated sides reduce the latter problem to bipartite matching. These are selectable capabilities, not a claim that every option is the UADC default. [Draw generation](https://tabbycat.readthedocs.io/en/stable/features/draw-generation.html).

### BP draws: assign four positions within points brackets

BP uses a different draw generator. Brackets must fill rooms of four, using pullups when necessary. Tabbycat models assignment of teams to OG/OO/CG/CO slots as a cost matrix; out-of-bracket assignments are restricted. It minimizes total position imbalance using the **Hungarian algorithm**. Preshuffling rows and columns randomizes selection among optimal assignments without sacrificing the selected cost objective. [BP draw generation](https://tabbycat.readthedocs.io/en/stable/features/draw-generation-bp.html).

Available position costs include a simple history count, entropy and population variance. A prior-pullup penalty is added when a team moves above its points bracket; the documented WUDC preset uses **100000** to prioritize fewer previous pullups. The guide identifies grouping all pullups into one room and omitting preshuffling as incompatible with WUDC rules. This explains why AP's slide/fold and team-conflict options should not be reused for a WUDC BP draw. [BP draw generation](https://tabbycat.readthedocs.io/en/stable/features/draw-generation-bp.html).

### Adjudicator allocation is a separate operation

After forming debates, Tabbycat matches panel strength to debate priority, informed by bracket or break liveness. It tries to avoid personal/institutional judge conflicts and repeat judge–team encounters, assigns eligible trainees, and permits manual adjustments. Its documentation explicitly says unavoidable constraints can result in conflicts: an automatic allocation does not guarantee every constraint was satisfied. [Adjudicator allocation](https://tabbycat.readthedocs.io/en/stable/features/adjudicator-allocation.html).

An adjudicator's allocation rating blends their base score and average feedback using a round-specific weight:

`allocation rating = (1 − weight) × base score + weight × average feedback`

This rating concerns judge assignment, not team points or speaker marks. [Adjudicator feedback](https://tabbycat.readthedocs.io/en/stable/features/adjudicator-feedback.html#how-is-an-adjudicator-s-score-determined).

Preformed panels can be prepared before the real draw. Direct allocation transposes panels in order; Smart Allocate matches priorities while considering conflicts and history. [Preformed panels](https://tabbycat.readthedocs.io/en/stable/features/preformed-panels.html).

### Ballot collection and verification

Tabbycat's assistant workflow separates entering a ballot from checking it: a second person confirms or rejects the entry and cannot edit it during verification. Rejection restarts the process. Administrative overrides bypass that safeguard. Participant-specific private links permit online submission for assigned debates. Marking duplicate speeches supports exclusion from individual speaker standings. [Entering ballots and feedback](https://tabbycat.readthedocs.io/en/stable/features/data-entry.html).

Consensus and voting ballot modes can be configured separately for preliminary and elimination rounds; individual submissions can also be merged. The exact adopted policy for averaging scores and including dissenters must be checked rather than inferred from the format label. [Ballot-mode and merging changes](https://tabbycat.readthedocs.io/en/stable/about/changelog.html).

**Verified UADC preset behavior in v2.12.1:** `UADCPreferences` sets `margin_includes_dissenters=False`. The result calculation chooses the majority winner, then selects judges who voted for that winner. That same set supplies **both teams'** substantive marks, reply marks and team totals. Despite its name, this preference affects speaker aggregates as well as the margin. Fresh-tournament defaults use mean speech aggregation; UADC does not explicitly reset that preference, so existing tournament overrides can differ. [Preset](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/options/presets.py#L355-L385); [judge selection](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/results/result.py#L555-L597); [aggregation](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/results/result.py#L1205-L1261); [defaults](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/options/preferences.py#L88-L128).

Each judge's AP team total includes three substantive marks plus the reply mark **once**; reply marks are already on their smaller scale. Team aggregates use arithmetic mean. Including all judges instead can produce a majority winner whose average score is lower than its opponent's; excluding dissenters avoids that discrepancy when each individual ballot's scores agree with its vote. [Speech positions](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/tournaments/models.py#L90-L111); [team total](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/results/scoresheet.py#L105-L109); [aggregate calculation](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/results/result.py#L1205-L1261).

### Standings are ordered metrics

Tabbycat's **team standings precedence** is an ordered list of metrics. It affects the displayed tab, power pairing and break computation, although the format's draw algorithm determines which aspects matter to pairing. Supported metrics include wins/points, speaker totals, margins, opponent strength, placement counts and limited head-to-head comparison. Display-only extra metrics do not break ties. Teams equal on all selected metrics retain the same rank. [Standings rules](https://tabbycat.readthedocs.io/en/stable/features/standings-rules.html).

Speaker standings have separate criteria, including totals, averages, trimmed means and standard deviation. A reply tab is available separately. Team and speaker award rankings therefore require separate calculations. [Standings rules](https://tabbycat.readthedocs.io/en/stable/features/standings-rules.html); [Finishing a tournament](https://tabbycat.readthedocs.io/en/stable/use/finishing-a-tournament.html).

The v2.12.1 UADC preset explicitly orders teams by **wins, total speaker score, then average margin**. This is a verified software preset, not proof that every AP tournament adopts that precedence. [UADC preset](https://github.com/TabbycatDebate/tabbycat/blob/v2.12.1/tabbycat/options/presets.py#L355-L385).

### Breaks and public release

Tabbycat supports named break categories, qualification rules and team eligibility. Break lists are explicitly generated or regenerated, rather than continuously updating like standings. Elimination draws use break seeds, then previous advancement and room ranks; partial elimination rounds accommodate non-power-of-two break sizes. The 2.12.1 release specifically corrected BP advancement when elimination speech scores are enabled, including selecting one final winner. [Breaks](https://tabbycat.readthedocs.io/en/stable/features/breaks.html); [2.12.1 changes](https://github.com/TabbycatDebate/tabbycat/releases/tag/v2.12.1).

Draw, motion, round-result and final-tab release have separate controls. Silent rounds withhold results until release is enabled. Final team, substantive speaker, reply and category tabs can be published selectively. [Running a tournament](https://tabbycat.readthedocs.io/en/stable/use/running-a-tournament.html); [Tab release](https://tabbycat.readthedocs.io/en/stable/use/finishing-a-tournament.html#tab-release).

Tabbycat also exposes a JSON API with authenticated administration and public read access governed by publication settings. Instance-specific schemas are available at `/api/schema/redoc/`. This provides an integration route if a future tool should work alongside an existing tab. [API documentation](https://tabbycat.readthedocs.io/en/stable/features/api.html).

## Software requirements inferred from the rules

These are proposed design implications, not additional debate rules.

| Capability | Required distinction |
| --- | --- |
| Format presets | Store room team count, speakers per team, bench/position identifiers, ordered speech slots, reply eligibility, timings and source edition. Permit tournament overrides. |
| Roster and participation | Separate a person from a speech slot. Record actual round speakers, reply assignments, absences, swing teams and authorized iron-person participation. |
| Ballot validation | BP: four distinct preliminary ranks and compatible team totals. UADC-style AP: six substantive plus two reply marks, eligible reply speakers, score precision/ranges, and a clear per-ballot winning margin. Exceptional outcomes need an authorized override with a reason. |
| Judge workflow | Support consensus panel results and independent ballots as separate procedures. Record chair, voting panelists and non-voting trainees. Do not silently turn a consensus BP panel into independent-score averaging. |
| Result model | Keep judge decision/vote, team placement, advancement, match points, speech marks and team score totals as separate values with defined derivations. An elimination ballot may record only advancement. |
| Standings | Version the ordered tiebreak policy. Keep raw scores so totals, averages, exclusions and separate reply awards can be recomputed. Resolve genuine break ties by the event's policy rather than an arbitrary database ID. |
| Draws | Separate draw algorithms from format structure; handle point/win brackets, pullups, side/position balance, judge conflicts, availability and venue capacity. Repeat-opponent and institution rules must follow the selected policy. Explain manual overrides. |
| Breaks | Track category eligibility, eligible/actual qualifiers, caps, seeds, partial stages/byes and advancement count per debate. BP must support two advancing teams. |
| Publication | Distinguish entered, checked and released results. Closed rounds and unreleased speaker scores need access controls. Preserve correction history and publish standings/breaks from the accepted result version. |
| Motions and timers | Support one round-wide motion and room-level selection from a set, infoslides, veto records and release timestamps. If timing is included, version POI/protected-time rules rather than assuming all editions match. |

Relevant rule bases: [Ottawa manual, §§1, 3.4–3.6](https://drive.google.com/file/d/1IvBju1RDN1WH_lK-8DxSsVFQuEurq0pN/view); [WUDC Constitution, §§35–38 and 52](https://docs.google.com/document/d/19Hk8imODwOIr6zLCUUwqpAhSamoSqmL0ZdoeemY_XD0/edit); [UADC handbook, §§2.4–2.10](https://docs.google.com/document/d/1JoJa0oqDfW06vAQb3eBcAX37oG9p2g0hRO44vvCHv_Q/edit).

## Limits and unresolved policy

- The newest AP handbook verified here is the **2025** edition. The [official Bali UADC 2026 tab](https://edudrift.calicotab.com/uadc2026/) confirms that tournament, but does not itself establish a new handbook's rules. No current primary UADU Constitution was verified; do not copy a secondary-hosted 2010 constitution as current policy.
- Live Google Docs can change after their named event. The AP handbook's current wording differs from some circulated copies. Presets should retain the precise adopted edition and tournament amendments.
- The WUDC Constitution's Schedule 1 contains older wording that differs from the latest manual, including POI guidance. Use the current manual for the debating rules described above and the identified constitutional clauses for tournament policy; any conflict material to an actual event should be resolved by its adjudication core, not guessed by the application.
- AP event-specific aggregation, later standings tiebreaks, speaker-award calculations and “ASEAN” local modifications require that event's rules. Tabbycat's verified UADC preset supplies a concrete baseline for aggregation and team precedence, as described above.
- Tabbycat documentation can retain outdated details. For example, its API page describes an API-disable preference, while the 2.11 changelog says that option was removed. Use the installed version's schema and actual settings to settle integration behavior. [API page](https://tabbycat.readthedocs.io/en/stable/features/api.html); [2.11 release notes](https://tabbycat.readthedocs.io/en/stable/about/changelog.html).
