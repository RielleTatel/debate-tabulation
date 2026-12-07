import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { averageFeedback, judgeStandings } from "../shared/judgeFeedback";
import type { Tournament } from "../shared/types";
import { field, numberText, stageName } from "./api";
import type { Run } from "./Workspace";

const display = (score: number | undefined) =>
  score === undefined ? "—" : numberText(score);

export default function JudgeStandings({
  tournament,
  run,
}: {
  tournament: Tournament;
  run: Run;
}) {
  const [search, setSearch] = useSearchParams();
  const [selection, setSelection] = useState<string[]>();
  const rounds = tournament.rounds.filter((round) => round.status !== "draft");
  const round =
    rounds.find((item) => item.id === search.get("round")) ?? rounds.at(-1);
  const rows = judgeStandings(tournament, round);
  const confirmed = tournament.judgeBreak?.judgeIds ?? [];
  const selected = selection ?? confirmed;
  const nominees = selected.filter((id) =>
    rows.some((row) => row.judge.id === id),
  );
  const canConfirm =
    round?.status === "completed" && round.stage === "preliminary";
  const confirmedRound = tournament.rounds.find(
    (item) => item.id === tournament.judgeBreak?.roundId,
  );

  return (
    <section className="table-section">
      <h2>Judge standings</h2>
      <div className="judge-standings-controls">
        {round && (
          <>
            <label>
              Ratings through
              <select
                value={round.id}
                onChange={(event) =>
                  setSearch({
                    tab: "judge-standings",
                    round: event.target.value,
                  })
                }
              >
                {rounds.map((item) => (
                  <option key={item.id} value={item.id}>
                    {stageName(item)}
                  </option>
                ))}
              </select>
            </label>
            <form
              key={`${round.id}:${round.judgeFeedbackWeight}`}
              onSubmit={(event) => {
                event.preventDefault();
                const weight = Number(
                  field(new FormData(event.currentTarget), "weight"),
                );
                void run({
                  type: "setJudgeFeedbackWeight",
                  roundId: round.id,
                  weight,
                }).catch(() => {});
              }}
            >
              <label>
                Feedback weight (%)
                <input
                  name="weight"
                  type="number"
                  required
                  min={0}
                  max={100}
                  step={1}
                  defaultValue={round.judgeFeedbackWeight ?? 100}
                />
              </label>
              <button>Save weight</button>
            </form>
          </>
        )}
      </div>
      <p className="hint">
        The overall rating blends the base score with the average of all
        feedback through the selected round. If only one score is available,
        Floor uses that score.
      </p>
      <div
        className="table-scroll"
        role="region"
        aria-label="Judge standings"
        tabIndex={0}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Judge</th>
              <th scope="col">Base score</th>
              <th scope="col">Team average</th>
              <th scope="col">Panel average</th>
              <th scope="col">Feedback average</th>
              <th scope="col">Responses</th>
              <th scope="col">Overall rating</th>
              <th scope="col">Select for break</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(
              ({
                judge,
                rank,
                overall,
                count,
                team,
                panel,
                feedbackAverage,
              }) => (
                <tr key={judge.id}>
                  <td>{rank ?? "—"}</td>
                  <th scope="row">
                    {judge.name}
                    {confirmed.includes(judge.id) && (
                      <span className="badge completed">Breaking</span>
                    )}
                  </th>
                  <td>
                    <form
                      className="judge-base-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const value = field(
                          new FormData(event.currentTarget),
                          "score",
                        );
                        void run({
                          type: "setJudgeBaseScore",
                          judgeId: judge.id,
                          score: value ? Number(value) : null,
                        }).catch(() => {});
                      }}
                    >
                      <input
                        aria-label={`Base score for ${judge.name}`}
                        name="score"
                        type="number"
                        min={1}
                        max={10}
                        step={0.1}
                        defaultValue={judge.baseScore}
                        key={judge.baseScore}
                      />
                      <button aria-label={`Save base score for ${judge.name}`}>
                        Save
                      </button>
                    </form>
                  </td>
                  <td>{display(averageFeedback(team))}</td>
                  <td>{display(averageFeedback(panel))}</td>
                  <td>{display(feedbackAverage)}</td>
                  <td>{count}</td>
                  <td className="strong-number">{display(overall)}</td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${judge.name} for the break`}
                      checked={selected.includes(judge.id)}
                      onChange={(event) =>
                        setSelection(
                          event.target.checked
                            ? [...selected, judge.id]
                            : selected.filter((id) => id !== judge.id),
                        )
                      }
                    />
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
        {!rows.length && (
          <p className="table-empty">
            Add judges to see them in the standings.
          </p>
        )}
      </div>
      <section className="judge-break-actions">
        <h3>Judge break</h3>
        {confirmedRound && (
          <p>
            Confirmed after {stageName(confirmedRound)} for {confirmed.length}{" "}
            {confirmed.length === 1 ? "judge" : "judges"}.
          </p>
        )}
        <p className="hint">
          {canConfirm
            ? "Select the judges approved by the adjudication core."
            : "Select a completed preliminary round to confirm the judge break."}
        </p>
        <button
          className="primary"
          disabled={!canConfirm || !nominees.length}
          onClick={() => {
            void run({
              type: "confirmJudgeBreak",
              roundId: round?.id,
              judgeIds: nominees,
            })
              .then(() => setSelection(undefined))
              .catch(() => {});
          }}
        >
          {confirmed.length ? "Update judge break" : "Confirm judge break"}
        </button>
      </section>
    </section>
  );
}
