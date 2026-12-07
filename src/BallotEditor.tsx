import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Ballot, Debate, Round, Tournament, Vote } from "../shared/types";
import { isFinal, positions, speechKeys } from "../shared/types";
import type { Run } from "./Workspace";
import { message, numberText, stageName } from "./api";

function blankBallot(t: Tournament, r: Round, d: Debate): Ballot {
  if (r.stage !== "preliminary")
    return t.format === "BP"
      ? isFinal(r)
        ? { winnerId: "" }
        : { advancing: [] }
      : { votes: d.judgeIds.map((judgeId) => ({ judgeId, winnerId: "" })) };
  const speakers = Object.fromEntries(
    d.teamIds.map((id) => [
      id,
      t.teams.find((team) => team.id === id)!.speakers.map((s) => s.id),
    ]),
  );
  return t.format === "BP"
    ? { speakers, ranks: ["", "", "", ""], scores: {} }
    : {
        speakers,
        votes: d.judgeIds.map((judgeId) => ({
          judgeId,
          winnerId: "",
          scores: {},
          replies: Object.fromEntries(
            d.teamIds.map((id) => [
              id,
              { speakerId: speakers[id][0], score: 0 },
            ]),
          ),
        })),
      };
}
export default function BallotEditor({
  t,
  round,
  debate,
  run,
  onClose,
  readOnly = false,
}: {
  t: Tournament;
  round: Round;
  debate: Debate;
  run: Run;
  onClose: () => void;
  readOnly?: boolean;
}) {
  const [ballot, setBallot] = useState<Ballot>(() =>
      structuredClone(
        (readOnly
          ? debate.result?.ballot
          : (debate.draft ?? debate.result?.ballot)) ??
          blankBallot(t, round, debate),
      ),
    ),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLElement>(null);
  const preliminary = round.stage === "preliminary",
    labels = positions(t.format),
    teamName = (id: string) =>
      t.teams.find((team) => team.id === id)?.name ?? "Team",
    personName = (key: string) =>
      t.teams
        .flatMap((team) => team.speakers)
        .find((s) => s.id === key.replace(/:iron$/, ""))?.name ?? "Speaker",
    speechName = (key: string) =>
      key.endsWith(":iron")
        ? `${personName(key)} (second speech)`
        : personName(key),
    registered = (teamId: string) =>
      t.teams.find((team) => team.id === teamId)!.speakers.map((s) => s.id);
  useEffect(() => {
    const previous = document.activeElement;
    const el = dialog.current;
    el?.querySelector<HTMLElement>("select,input,button")?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "Tab" && el) {
        const elements = Array.from(
          el.querySelectorAll<HTMLElement>(
            "button:enabled,input:enabled,select:enabled,textarea:enabled,summary",
          ),
        );
        const first = elements[0],
          last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  async function save(confirm: boolean) {
    setSaving(true);
    setError("");
    try {
      await run({
        type: confirm ? "confirmBallot" : "saveBallot",
        roundId: round.id,
        debateId: debate.id,
        ballot,
        reason,
      });
      onClose();
    } catch (e) {
      setError(message(e));
    } finally {
      setSaving(false);
    }
  }
  function score(id: string, value: string, judge?: number) {
    setBallot((previous) => {
      const next = structuredClone(previous);
      const scores =
        judge === undefined
          ? (next.scores ??= {})
          : (next.votes![judge].scores ??= {});
      if (value === "") delete scores[id];
      else scores[id] = Number(value);
      return next;
    });
  }
  function voteWinner(index: number, id: string) {
    setBallot((previous) => {
      const next = structuredClone(previous);
      next.votes![index].winnerId = id;
      return next;
    });
  }
  function keepReply(next: Ballot, teamId: string) {
    const ids = next.speakers![teamId];
    for (const vote of next.votes ?? []) {
      const reply = vote.replies?.[teamId];
      if (reply && !ids.slice(0, 2).includes(reply.speakerId))
        reply.speakerId = ids[0];
    }
  }
  // Marks follow their speech position when an iron team's speakers change.
  function place(next: Ballot, teamId: string, ids: string[]) {
    const before = speechKeys(next.speakers![teamId]),
      after = speechKeys(ids);
    for (const scores of [
      next.scores,
      ...(next.votes ?? []).map((v) => v.scores),
    ])
      if (scores) {
        const moved = before.map((key) => scores[key]);
        before.forEach((key) => delete scores[key]);
        after.forEach((key, i) => {
          if (moved[i] !== undefined) scores[key] = moved[i];
        });
      }
    next.speakers![teamId] = ids;
    keepReply(next, teamId);
  }
  function order(teamId: string, index: number, id: string) {
    setBallot((previous) => {
      const next = structuredClone(previous),
        ids = [...next.speakers![teamId]];
      if (next.iron?.includes(teamId)) {
        ids[index] = id;
        place(next, teamId, ids);
      } else {
        const other = ids.indexOf(id);
        [ids[index], ids[other]] = [ids[other], ids[index]];
        next.speakers![teamId] = ids;
        keepReply(next, teamId);
      }
      return next;
    });
  }
  function ironSpeech(teamId: string, on: boolean) {
    setBallot((previous) => {
      const next = structuredClone(previous),
        ids = [...next.speakers![teamId]];
      if (on) {
        next.iron = [...(next.iron ?? []), teamId];
        ids[ids.length - 1] = ids[0];
      } else {
        next.iron = next.iron?.filter((id) => id !== teamId);
        if (!next.iron?.length) delete next.iron;
        const missing = registered(teamId).filter((id) => !ids.includes(id));
        ids.forEach((id, i) => {
          if (ids.indexOf(id) !== i) ids[i] = missing.shift()!;
        });
      }
      place(next, teamId, ids);
      return next;
    });
  }
  function replyPerson(teamId: string, id: string) {
    setBallot((previous) => {
      const next = structuredClone(previous);
      for (const vote of next.votes ?? []) vote.replies![teamId].speakerId = id;
      return next;
    });
  }
  function replyScore(judge: number, teamId: string, value: string) {
    setBallot((previous) => {
      const next = structuredClone(previous);
      next.votes![judge].replies![teamId].score =
        value === "" ? 0 : Number(value);
      return next;
    });
  }
  const options = debate.teamIds.map((id) => (
    <option key={id} value={id}>
      {teamName(id)}
    </option>
  ));
  function total(teamId: string, vote?: Vote) {
    return speechKeys(ballot.speakers?.[teamId] ?? []).reduce(
      (sum, id) => sum + (vote?.scores?.[id] ?? ballot.scores?.[id] ?? 0),
      vote?.replies?.[teamId]?.score ?? 0,
    );
  }
  return (
    <div className="modal-backdrop">
      <section
        ref={dialog}
        className="modal ballot-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ballot-title"
      >
        <button
          className="close"
          type="button"
          aria-label="Close ballot"
          onClick={onClose}
        >
          ×
        </button>
        <p className="muted">
          {stageName(round)} / {debate.room}
        </p>
        <h2 id="ballot-title">
          {readOnly
            ? "Confirmed ballot"
            : debate.result
              ? "Review / correct result"
              : "Enter ballot"}
        </h2>
        {readOnly ? (
          debate.motion && <p className="motion">{debate.motion}</p>
        ) : (
          <p className="hint">
            {t.format === "BP"
              ? "One agreed panel decision."
              : preliminary
                ? "Enter every voting judge’s ballot. Marks from the majority judges count for both teams."
                : "Record each judge’s vote. Knockout speech marks are not required."}
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            if (!readOnly) void save(true);
          }}
        >
          <fieldset disabled={saving || readOnly} className="ballot-fields">
            {preliminary && (
              <section className="speech-order">
                <h3>Speaker order</h3>
                <div className="ballot-team-grid">
                  {debate.teamIds.map((id, i) => (
                    <div key={id}>
                      <h4>
                        <span className="position">{labels[i]}</span>
                        {teamName(id)}
                      </h4>
                      {ballot.speakers![id].map((person, index) => (
                        <label key={index}>
                          Speech {index + 1}
                          <select
                            aria-label={`Speech ${index + 1} for ${teamName(id)}`}
                            value={person}
                            onChange={(event) =>
                              order(id, index, event.target.value)
                            }
                          >
                            {t.teams
                              .find((team) => team.id === id)!
                              .speakers.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                          </select>
                        </label>
                      ))}
                      <label className="check-label">
                        <input
                          type="checkbox"
                          aria-label={`Iron speech for ${teamName(id)}`}
                          checked={ballot.iron?.includes(id) ?? false}
                          onChange={(event) =>
                            ironSpeech(id, event.target.checked)
                          }
                        />
                        Iron speech
                      </label>
                      {ballot.iron?.includes(id) && (
                        <p className="hint">
                          Choose who speaks twice. Both speeches count for the
                          team; the lower one is a duplicate and stays out of
                          the speaker tab.
                        </p>
                      )}
                      {t.format === "AP" && (
                        <label>
                          Reply speaker
                          <select
                            aria-label={`Reply speaker for ${teamName(id)}`}
                            value={ballot.votes![0].replies![id].speakerId}
                            onChange={(event) =>
                              replyPerson(id, event.target.value)
                            }
                          >
                            {[...new Set(ballot.speakers![id].slice(0, 2))].map(
                              (person) => (
                                <option key={person} value={person}>
                                  {personName(person)}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
            {t.format === "BP" ? (
              preliminary ? (
                <>
                  <section className="placements">
                    <h3>Panel placements</h3>
                    <div className="placement-grid">
                      {[
                        "First place",
                        "Second place",
                        "Third place",
                        "Fourth place",
                      ].map((label, index) => (
                        <label key={label}>
                          {label}
                          <select
                            value={ballot.ranks![index]}
                            required
                            onChange={(event) =>
                              setBallot((previous) => ({
                                ...previous,
                                ranks: previous.ranks!.map((id, i) =>
                                  i === index ? event.target.value : id,
                                ),
                              }))
                            }
                          >
                            <option value="">Select team</option>
                            {options}
                          </select>
                        </label>
                      ))}
                    </div>
                  </section>
                  <section>
                    <h3>
                      Substantive marks <small>50–100, whole points</small>
                    </h3>
                    <div className="ballot-team-grid">
                      {debate.teamIds.map((id) => (
                        <fieldset className="score-team" key={id}>
                          <legend>{teamName(id)}</legend>
                          {speechKeys(ballot.speakers![id]).map((person) => (
                            <label className="score-row" key={person}>
                              {speechName(person)}
                              <input
                                aria-label={`${speechName(person)} mark`}
                                type="number"
                                min="50"
                                max="100"
                                step="1"
                                required
                                value={ballot.scores?.[person] ?? ""}
                                onChange={(event) =>
                                  score(person, event.target.value)
                                }
                              />
                            </label>
                          ))}
                          <p className="entered-total">
                            Entered total{" "}
                            <strong>{numberText(total(id))}</strong>
                          </p>
                        </fieldset>
                      ))}
                    </div>
                  </section>
                </>
              ) : !isFinal(round) ? (
                <fieldset className="advancing">
                  <legend>Teams that advance</legend>
                  {debate.teamIds.map((id) => {
                    const chosen = ballot.advancing?.includes(id) ?? false;
                    return (
                      <label className="check-label" key={id}>
                        <input
                          type="checkbox"
                          checked={chosen}
                          disabled={
                            !chosen && (ballot.advancing?.length ?? 0) >= 2
                          }
                          onChange={(event) =>
                            setBallot((previous) => ({
                              ...previous,
                              advancing: event.target.checked
                                ? [...(previous.advancing ?? []), id]
                                : (previous.advancing ?? []).filter(
                                    (other) => other !== id,
                                  ),
                            }))
                          }
                        />
                        {teamName(id)}
                      </label>
                    );
                  })}
                  <p className="hint">Select exactly two teams.</p>
                </fieldset>
              ) : (
                <label>
                  Champion
                  <select
                    required
                    value={ballot.winnerId ?? ""}
                    onChange={(event) =>
                      setBallot((previous) => ({
                        ...previous,
                        winnerId: event.target.value,
                      }))
                    }
                  >
                    <option value="">Select champion</option>
                    {options}
                  </select>
                </label>
              )
            ) : (
              <div className="judge-ballots">
                {ballot.votes!.map((vote, index) => {
                  const name = t.judges.find(
                    (judge) => judge.id === vote.judgeId,
                  )!.name;
                  return (
                    <fieldset className="judge-ballot" key={vote.judgeId}>
                      <legend>
                        {name}
                        {debate.chairId === vote.judgeId ? " — chair" : ""}
                      </legend>
                      <label>
                        Winning team
                        <select
                          aria-label={`Winner for ${name}`}
                          required
                          value={vote.winnerId}
                          onChange={(event) =>
                            voteWinner(index, event.target.value)
                          }
                        >
                          <option value="">Select winner</option>
                          {options}
                        </select>
                      </label>
                      {preliminary && (
                        <div className="ballot-team-grid">
                          {debate.teamIds.map((id) => (
                            <section className="score-team" key={id}>
                              <h4>{teamName(id)}</h4>
                              {speechKeys(ballot.speakers![id]).map(
                                (person) => (
                                  <label className="score-row" key={person}>
                                    {speechName(person)}
                                    <input
                                      aria-label={`${name}: ${speechName(person)} substantive`}
                                      type="number"
                                      min="67"
                                      max="83"
                                      step="1"
                                      required
                                      value={vote.scores?.[person] ?? ""}
                                      onChange={(event) =>
                                        score(person, event.target.value, index)
                                      }
                                    />
                                  </label>
                                ),
                              )}
                              <label className="score-row reply-mark">
                                Reply: {personName(vote.replies![id].speakerId)}
                                <input
                                  aria-label={`${name}: ${teamName(id)} reply`}
                                  type="number"
                                  min="33.5"
                                  max="41.5"
                                  step="0.5"
                                  required
                                  value={vote.replies![id].score || ""}
                                  onChange={(event) =>
                                    replyScore(index, id, event.target.value)
                                  }
                                />
                              </label>
                              <p className="entered-total">
                                Entered total{" "}
                                <strong>{numberText(total(id, vote))}</strong>
                              </p>
                            </section>
                          ))}
                        </div>
                      )}
                    </fieldset>
                  );
                })}
              </div>
            )}
            {!readOnly && debate.result && (
              <label className="correction-reason">
                Correction reason
                <textarea
                  minLength={3}
                  required
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Explain what changed and why."
                />
              </label>
            )}
            {!readOnly && (
              <div className="modal-actions">
                <button className="primary" type="submit">
                  {debate.result ? "Confirm correction" : "Confirm result"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void save(false);
                  }}
                >
                  Save draft
                </button>
                <button type="button" className="text-button" onClick={onClose}>
                  Cancel
                </button>
              </div>
            )}
          </fieldset>
        </form>
        {debate.revisions.length > 0 && (
          <section className="revision-history">
            <h3>Correction history</h3>
            {debate.revisions.map((revision) => (
              <details key={revision.result.version}>
                <summary>
                  Version {revision.result.version}: {revision.reason}{" "}
                  <small>
                    {new Date(revision.correctedAt).toLocaleString()}
                  </small>
                </summary>
                {revision.result.ballot.ranks ? (
                  <ol>
                    {revision.result.ballot.ranks.map((id) => (
                      <li key={id}>
                        {teamName(id)}:{" "}
                        {speechKeys(revision.result.ballot.speakers?.[id] ?? [])
                          .map(
                            (person) =>
                              `${speechName(person)} ${revision.result.ballot.scores?.[person]}`,
                          )
                          .join(", ")}
                      </li>
                    ))}
                  </ol>
                ) : revision.result.ballot.votes ? (
                  <ul>
                    {revision.result.ballot.votes.map((vote) => (
                      <li key={vote.judgeId}>
                        {t.judges.find((j) => j.id === vote.judgeId)?.name}:{" "}
                        {teamName(vote.winnerId)}
                        {vote.scores && (
                          <p>
                            {Object.entries(vote.scores)
                              .map(
                                ([id, value]) => `${speechName(id)} ${value}`,
                              )
                              .join(", ")}
                          </p>
                        )}
                        {vote.replies && (
                          <p>
                            Replies:{" "}
                            {Object.values(vote.replies)
                              .map(
                                (reply) =>
                                  `${personName(reply.speakerId)} ${reply.score}`,
                              )
                              .join(", ")}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    {revision.result.ballot.advancing
                      ? `Advanced: ${revision.result.ballot.advancing.map(teamName).join(", ")}`
                      : `Champion: ${teamName(revision.result.ballot.winnerId!)}`}
                  </p>
                )}
              </details>
            ))}
          </section>
        )}
      </section>
    </div>
  );
}
