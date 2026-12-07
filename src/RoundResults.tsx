import { useState } from "react";
import {
  positions,
  type Debate,
  type Round,
  type Workspace,
} from "../shared/types";
import { numberText, stageName } from "./api";
import BallotEditor from "./BallotEditor";
import type { Run } from "./Workspace";

type ResultRow = Workspace["roundResults"][number];

function ResultBadge({ place, bp }: { place: number; bp: boolean }) {
  const decision = place === 1 ? "Win" : "Loss";
  return (
    <span className="result-badge" data-outcome={bp ? place : decision}>
      {bp ? ["1st", "2nd", "3rd", "4th"][place - 1] : decision}
    </span>
  );
}

function RoundResult({
  round,
  results,
  tournament,
  run,
}: {
  round: Round;
  results: ResultRow[];
  tournament: Workspace["tournament"];
  run: Run;
}) {
  const [view, setView] = useState<"debate" | "team">("debate");
  const [query, setQuery] = useState("");
  const [ballotId, setBallotId] = useState<string>();
  const ballot = round.debates.find((debate) => debate.id === ballotId);
  const bp = tournament.format === "BP";
  const labels = positions(tournament.format);
  const teamNames = new Map(
    tournament.teams.map((team) => [team.id, team.name]),
  );
  const judgeNames = new Map(
    tournament.judges.map((judge) => [judge.id, judge.name]),
  );
  const resultsByDebate = new Map<string, Map<string, ResultRow>>();
  for (const result of results) {
    const roomResults =
      resultsByDebate.get(result.debateId) ?? new Map<string, ResultRow>();
    roomResults.set(result.teamId, result);
    resultsByDebate.set(result.debateId, roomResults);
  }
  const needle = query.trim().toLowerCase();
  const matches = (name: string) => name.toLowerCase().includes(needle);
  const matchesRoom = (debate: Debate) =>
    matches(debate.room) ||
    debate.judgeIds.some((id) => matches(judgeNames.get(id) ?? ""));
  const debates = round.debates.filter((debate) =>
    resultsByDebate.has(debate.id),
  );
  const shown = debates.filter(
    (debate) =>
      matchesRoom(debate) ||
      debate.teamIds.some((id) => matches(teamNames.get(id) ?? "")),
  );
  const roundName = stageName(round);

  return (
    <details className="round-results">
      <summary>
        {roundName} — {round.status}
      </summary>
      {!debates.length ? (
        <p className="hint">No confirmed results yet.</p>
      ) : (
        <>
          <div className="round-results-controls">
            <div
              className="result-view-options"
              role="group"
              aria-label={`${roundName} results view`}
            >
              <button
                type="button"
                aria-pressed={view === "debate"}
                onClick={() => setView("debate")}
              >
                By debate
              </button>
              <button
                type="button"
                aria-pressed={view === "team"}
                onClick={() => setView("team")}
              >
                By team
              </button>
            </div>
            <label>
              Search results
              <input
                type="search"
                placeholder="Team, room or judge"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>
          {shown.length === 0 ? (
            <p className="hint" role="status">
              No results match “{query.trim()}”.
            </p>
          ) : (
            <div
              className="table-scroll result-table-scroll"
              role="region"
              aria-label={`${roundName} results`}
              tabIndex={0}
            >
              {view === "debate" ? (
                <table className="debate-results-table">
                  <thead>
                    <tr>
                      <th scope="col">Room</th>
                      {labels.map((position) => (
                        <th scope="col" key={position}>
                          {position}
                        </th>
                      ))}
                      <th scope="col">Judges</th>
                      <th scope="col" className="result-ballot">
                        Ballot
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((debate) => (
                      <tr key={debate.id}>
                        <th scope="row">{debate.room}</th>
                        {debate.teamIds.map((id) => {
                          const result = resultsByDebate
                            .get(debate.id)
                            ?.get(id);
                          const votes = debate.result?.ballot.votes?.filter(
                            (vote) => vote.winnerId === id,
                          ).length;
                          return (
                            <td key={id}>
                              <strong>{teamNames.get(id)}</strong>
                              {result && (
                                <div className="debate-outcome">
                                  <ResultBadge place={result.place} bp={bp} />
                                  {votes !== undefined && (
                                    <span>
                                      {votes} {votes === 1 ? "vote" : "votes"}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                          );
                        })}
                        <td className="result-judges">
                          {debate.judgeIds.map((id) => (
                            <div key={id}>
                              {judgeNames.get(id)}
                              {id === debate.chairId && (
                                <span className="result-chair">Chair</span>
                              )}
                            </div>
                          ))}
                        </td>
                        <td className="result-ballot">
                          <button
                            type="button"
                            className="text-button"
                            aria-label={`View ballot for ${debate.room}`}
                            onClick={() => setBallotId(debate.id)}
                          >
                            View ballot
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Team</th>
                      <th scope="col">Room</th>
                      <th scope="col">Position</th>
                      <th scope="col">{bp ? "Placement" : "Decision"}</th>
                      <th scope="col">{bp ? "Points" : "Wins"}</th>
                      <th scope="col">Speaker total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.flatMap((debate) =>
                      Array.from(resultsByDebate.get(debate.id)!.values())
                        .filter(
                          (row) =>
                            matchesRoom(debate) ||
                            matches(teamNames.get(row.teamId) ?? ""),
                        )
                        .map((row) => (
                          <tr key={row.teamId}>
                            <th scope="row">{teamNames.get(row.teamId)}</th>
                            <td>{debate.room}</td>
                            <td>
                              {labels[debate.teamIds.indexOf(row.teamId)]}
                            </td>
                            <td>
                              <ResultBadge place={row.place} bp={bp} />
                            </td>
                            <td>{row.points}</td>
                            <td>{numberText(row.speakerTotal)}</td>
                          </tr>
                        )),
                    )}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </>
      )}
      {ballot?.result && (
        <BallotEditor
          readOnly
          t={tournament}
          round={round}
          debate={ballot}
          run={run}
          onClose={() => setBallotId(undefined)}
        />
      )}
    </details>
  );
}

export default function RoundResults({
  data,
  run,
}: {
  data: Workspace;
  run: Run;
}) {
  const resultsByRound = new Map<string, ResultRow[]>();
  for (const row of data.roundResults) {
    const rows = resultsByRound.get(row.roundId) ?? [];
    rows.push(row);
    resultsByRound.set(row.roundId, rows);
  }
  return (
    <section className="table-section">
      <div className="section-title">
        <h2>Round results</h2>
        <p className="hint">
          Current confirmed preliminary results behind the totals.
        </p>
      </div>
      {data.tournament.rounds
        .filter((round) => round.stage === "preliminary")
        .map((round) => (
          <RoundResult
            key={round.id}
            round={round}
            results={resultsByRound.get(round.id) ?? []}
            tournament={data.tournament}
            run={run}
          />
        ))}
    </section>
  );
}
