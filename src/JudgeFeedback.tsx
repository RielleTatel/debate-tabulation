import { Link, useSearchParams } from "react-router-dom";
import {
  averageFeedback,
  feedbackByJudge,
  feedbackAssignments,
  feedbackDirections,
  feedbackKey,
  judgeScoreScale,
} from "../shared/judgeFeedback";
import { type JudgeFeedbackAssignment, type Tournament } from "../shared/types";
import { field, numberText, stageName } from "./api";
import type { Run } from "./Workspace";

export default function JudgeFeedback({
  tournament,
  run,
  print = false,
}: {
  tournament: Tournament;
  run: Run;
  print?: boolean;
}) {
  const [search, setSearch] = useSearchParams();
  const rounds = tournament.rounds.filter((round) => round.status !== "draft");
  const roundId = search.get("round");
  const round = roundId
    ? rounds.find((item) => item.id === roundId)
    : rounds.at(-1);
  const teamNames = new Map(tournament.teams.map(({ id, name }) => [id, name]));
  const judgeNames = new Map(
    tournament.judges.map(({ id, name }) => [id, name]),
  );
  const sourceName = (item: JudgeFeedbackAssignment) =>
    (item.kind === "team-to-oralist" ? teamNames : judgeNames).get(
      item.sourceId,
    );

  if (!round)
    return (
      <section className="empty">
        <h2>Judge feedback</h2>
        <p>
          {roundId
            ? "This round is unavailable for feedback."
            : "Release a draw to prepare judge feedback forms."}
        </p>
        {roundId && <Link to="?tab=feedback">Choose a released round</Link>}
      </section>
    );

  if (print)
    return (
      <main className="page feedback-print">
        <div className="section-title feedback-print-controls">
          <h1>Judge feedback forms</h1>
          <button className="primary" onClick={() => window.print()}>
            Print feedback forms
          </button>
        </div>
        {round.debates.flatMap((debate) =>
          feedbackAssignments(debate).map((item) => (
            <article
              className="feedback-sheet"
              key={`${debate.id}:${feedbackKey(item)}`}
            >
              <h2>{feedbackDirections[item.kind].label}</h2>
              <p>
                {tournament.name} / {stageName(round)} / {debate.room}
              </p>
              <dl>
                <div>
                  <dt>From</dt>
                  <dd>{sourceName(item)}</dd>
                </div>
                <div>
                  <dt>Judge being rated</dt>
                  <dd>{judgeNames.get(item.judgeId)}</dd>
                </div>
              </dl>
              <p>{feedbackDirections[item.kind].prompt}</p>
              <p>
                <strong>Overall score</strong> _____ / 10
              </p>
              <ul className="feedback-print-scale">
                {judgeScoreScale.map((band) => (
                  <li key={band}>{band}</li>
                ))}
              </ul>
              <p>
                <strong>Comments</strong>
              </p>
              <div className="feedback-writing-lines" aria-hidden="true" />
              <p>Return the completed form to the tab room.</p>
            </article>
          )),
        )}
      </main>
    );

  const ratings = feedbackByJudge(rounds);
  const average = (scores: number[]) => {
    const value = averageFeedback(scores);
    return value === undefined ? "—" : numberText(value);
  };

  return (
    <section className="judge-feedback">
      <div className="section-title">
        <h2>Judge feedback</h2>
        <a
          className="button"
          href={`?tab=feedback&round=${encodeURIComponent(round.id)}&print=1`}
          target="_blank"
          rel="noreferrer"
        >
          Print feedback forms
        </a>
      </div>
      <label className="feedback-round">
        Round
        <select
          value={round.id}
          onChange={(event) =>
            setSearch({ tab: "feedback", round: event.target.value })
          }
        >
          {rounds.map((item) => (
            <option key={item.id} value={item.id}>
              {stageName(item)}
            </option>
          ))}
        </select>
      </label>
      <details className="feedback-scale">
        <summary>Judge rating scale</summary>
        <ul>
          {judgeScoreScale.map((band) => (
            <li key={band}>{band}</li>
          ))}
        </ul>
      </details>
      {round.debates.map((debate) => {
        const assignments = feedbackAssignments(debate);
        const entries = new Map(
          (debate.judgeFeedback ?? []).map((entry) => [
            feedbackKey(entry),
            entry,
          ]),
        );
        const oralist = debate.oralistId ?? debate.chairId;
        const hasTeamFeedback = debate.judgeFeedback?.some(
          (entry) => entry.kind === "team-to-oralist",
        );
        return (
          <details key={debate.id} className="feedback-room">
            <summary>
              {debate.room}{" "}
              <span className="hint">
                {entries.size} of {assignments.length} entered
              </span>
            </summary>
            <label className="feedback-oralist">
              Oral adjudicator
              <select
                value={oralist}
                disabled={hasTeamFeedback}
                onChange={(event) => {
                  void run({
                    type: "setOralist",
                    roundId: round.id,
                    debateId: debate.id,
                    judgeId: event.target.value,
                  }).catch(() => {});
                }}
              >
                {debate.judgeIds.map((id) => (
                  <option key={id} value={id}>
                    {judgeNames.get(id)}
                    {id === debate.chairId ? " (chair)" : ""}
                  </option>
                ))}
              </select>
            </label>
            {hasTeamFeedback && (
              <p className="hint">
                Team ratings are recorded for this oral adjudicator.
              </p>
            )}
            {assignments.map((item) => {
              const key = feedbackKey(item);
              const entry = entries.get(key);
              const direction = feedbackDirections[item.kind];
              return (
                <form
                  key={key}
                  className="feedback-entry"
                  aria-label={`${direction.label}: ${sourceName(item)} to ${judgeNames.get(item.judgeId)}`}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const values = new FormData(event.currentTarget);
                    void run({
                      type: "saveJudgeFeedback",
                      roundId: round.id,
                      debateId: debate.id,
                      ...item,
                      score: Number(field(values, "score")),
                      comment: field(values, "comment"),
                    }).catch(() => {});
                  }}
                >
                  <div>
                    <h3>{direction.label}</h3>
                    <p>
                      {sourceName(item)} → {judgeNames.get(item.judgeId)}
                    </p>
                    <p className="hint">{direction.prompt}</p>
                  </div>
                  <label>
                    Score (1–10)
                    <input
                      type="number"
                      name="score"
                      min={1}
                      max={10}
                      step={1}
                      required
                      defaultValue={entry?.score}
                    />
                  </label>
                  <label>
                    Comments
                    <textarea
                      name="comment"
                      rows={2}
                      maxLength={2000}
                      defaultValue={entry?.comment}
                    />
                  </label>
                  <button type="submit">
                    {entry ? "Update feedback" : "Save feedback"}
                  </button>
                </form>
              );
            })}
          </details>
        );
      })}
      <section className="table-section feedback-ratings">
        <h2>Tournament judge ratings</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Judge</th>
                <th scope="col">Team average</th>
                <th scope="col">Team responses</th>
                <th scope="col">Panel average</th>
                <th scope="col">Panel responses</th>
              </tr>
            </thead>
            <tbody>
              {tournament.judges.map((judge) => {
                const team = ratings.get(judge.id)?.team ?? [];
                const panel = ratings.get(judge.id)?.panel ?? [];
                return (
                  <tr key={judge.id}>
                    <th scope="row">{judge.name}</th>
                    <td>{average(team)}</td>
                    <td>{team.length}</td>
                    <td>{average(panel)}</td>
                    <td>{panel.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
