import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import type {
  Command,
  Debate,
  Round,
  Team,
  Tournament,
  Workspace as WorkspaceData,
} from "../shared/types";
import {
  breakSize,
  breakSizeProblem,
  eliminationName,
  eliminationRoundCount,
  positions,
  teamEmoji,
} from "../shared/types";
import { api, field, message, stageName } from "./api";
import Tables from "./Tables";
import BallotEditor from "./BallotEditor";
import RoundResults from "./RoundResults";
import JudgeFeedback from "./JudgeFeedback";
import JudgeStandings from "./JudgeStandings";

export type Run = (command: Command) => Promise<Tournament>;
const invoke = (operation: Promise<unknown>) => {
  void operation.catch(() => {});
};

function TeamSetup({ t, run }: { t: Tournament; run: Run }) {
  const [editing, setEditing] = useState<Team>(),
    [editingJudge, setEditingJudge] = useState<string>();
  const size = t.format === "BP" ? 2 : 3,
    roomSize = t.format === "BP" ? 4 : 2,
    regular = t.teams.filter((team) => !team.swing).length,
    swings = t.teams.length - regular,
    // Swing teams only count when they are needed to complete the last room.
    fill = (roomSize - (regular % roomSize)) % roomSize,
    count = regular + (fill <= swings ? fill : 0),
    rooms = count / roomSize,
    standby = swings - (fill <= swings ? fill : 0);
  const plural = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? "" : "s"}`;
  const fieldCheck =
    regular < breakSize(t)
      ? {
          ready: false,
          text: `Add ${plural(breakSize(t) - regular, "more team")} to reach the ${breakSize(t)}-team break. Swing teams do not count toward it.`,
        }
      : count % roomSize
        ? {
            ready: false,
            text: `Add ${plural(fill - swings, "more team")}, or a swing team, to fill the last room.`,
          }
        : t.judges.length < rooms
          ? {
              ready: false,
              text: `${plural(count, "team")} make ${plural(rooms, "room")}. Register ${plural(rooms - t.judges.length, "more judge")} so every room has one.`,
            }
          : {
              ready: true,
              text: `${plural(count, "team")} make ${plural(rooms, "room")}, with ${plural(t.judges.length, "judge")} registered.${count > regular ? ` Includes ${plural(count - regular, "swing team")}.` : ""}${standby ? ` ${plural(standby, "swing team")} on standby.` : ""}`,
            };
  async function teamSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      values = new FormData(form);
    try {
      await run({
        type: editing ? "editTeam" : "addTeam",
        teamId: editing?.id,
        name: field(values, "name"),
        institution: field(values, "institution"),
        speakers: Array.from({ length: size }, (_, i) =>
          field(values, `speaker${i}`),
        ),
        ...(editing
          ? {}
          : { swing: t.status !== "setup" || values.get("swing") === "on" }),
      });
      form.reset();
      setEditing(undefined);
    } catch {}
  }
  return (
    <div className="setup-layout">
      <section>
        <div className="section-title">
          <h2>
            Teams <span className="count">{t.teams.length}</span>
          </h2>
          <p className="hint">
            {t.format === "BP"
              ? "Two speakers per team; complete rooms of four teams."
              : "Three speakers per team; complete rooms of two teams."}
          </p>
        </div>
        <p
          className={`field-check ${fieldCheck.ready ? "ready" : "pending"}`}
          role="status"
        >
          {fieldCheck.text}
        </p>
        {t.teams.length ? (
          <div className="table-scroll">
            <table className="roster-table">
              <thead>
                <tr>
                  <th>Team</th>
                  <th>Speakers</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {t.teams.map((team) => (
                  <tr key={team.id}>
                    <th scope="row">
                      {team.name}
                      {team.swing && <span className="badge swing">Swing</span>}
                      {team.institution && <small>{team.institution}</small>}
                    </th>
                    <td>
                      {team.speakers.map((s) => (
                        <span className="person" key={s.id}>
                          {s.name}
                        </span>
                      ))}
                    </td>
                    <td>
                      <div className="actions">
                        <button
                          className="text-button"
                          onClick={() => setEditing(team)}
                          aria-label={`Edit ${team.name}`}
                        >
                          Edit
                        </button>
                        {t.status === "setup" && (
                          <button
                            className="text-button danger"
                            onClick={() =>
                              invoke(
                                run({ type: "removeTeam", teamId: team.id }),
                              )
                            }
                            aria-label={`Remove ${team.name}`}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="inline-empty">
            Add your first team using the registration form.
          </p>
        )}
        <section className="judge-section">
          <div className="section-title">
            <h2>
              Judges <span className="count">{t.judges.length}</span>
            </h2>
            <p className="hint">
              Register names here, then assign panels in the draw.
            </p>
          </div>
          <form
            className="inline-form"
            key={editingJudge ?? "add-judge"}
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const name = field(new FormData(form), "name");
              invoke(
                run({
                  type: editingJudge ? "editJudge" : "addJudge",
                  judgeId: editingJudge,
                  name,
                }).then(() => {
                  setEditingJudge(undefined);
                  form.reset();
                }),
              );
            }}
          >
            <label>
              Judge name
              <input
                name="name"
                defaultValue={
                  t.judges.find((j) => j.id === editingJudge)?.name ?? ""
                }
                required
                maxLength={160}
              />
            </label>
            <button>{editingJudge ? "Save judge" : "Add judge"}</button>
            {editingJudge && (
              <button
                type="button"
                className="text-button"
                onClick={() => setEditingJudge(undefined)}
              >
                Cancel
              </button>
            )}
          </form>
          <ul className="judge-list">
            {t.judges.map((judge) => (
              <li key={judge.id}>
                <span>{judge.name}</span>
                <button
                  className="text-button"
                  onClick={() => setEditingJudge(judge.id)}
                  aria-label={`Rename ${judge.name}`}
                >
                  Rename
                </button>
                <button
                  className="text-button danger"
                  onClick={() =>
                    invoke(run({ type: "removeJudge", judgeId: judge.id }))
                  }
                  aria-label={`Remove ${judge.name}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      </section>
      <aside className="setup-form">
        <h2>
          {editing
            ? "Edit team"
            : t.status === "setup"
              ? "Add a team"
              : "Add a swing team"}
        </h2>
        {t.status !== "setup" && !editing && (
          <p className="hint">
            Team membership is fixed after the first draw is released. You can
            still correct names using Edit, or add a swing team to fill a room
            when a team sits out.
          </p>
        )}
        <form key={editing?.id ?? "new"} onSubmit={teamSubmit}>
          <label>
            Team name
            <input
              name="name"
              required
              maxLength={160}
              defaultValue={editing?.name ?? ""}
            />
          </label>
          <label>
            Institution (optional)
            <input
              name="institution"
              maxLength={160}
              defaultValue={editing?.institution ?? ""}
            />
          </label>
          {Array.from({ length: size }, (_, i) => (
            <label key={i}>
              Speaker {i + 1}
              <input
                name={`speaker${i}`}
                required
                maxLength={160}
                defaultValue={editing?.speakers[i].name ?? ""}
              />
            </label>
          ))}
          {!editing && t.status === "setup" && (
            <label className="check-label">
              <input name="swing" type="checkbox" />
              Swing team
              <small>
                Fills a room when a team sits out. Ranked in the standings,
                never in the break.
              </small>
            </label>
          )}
          <button className="primary">
            {editing ? "Save team" : "Add team"}
          </button>
          {editing && (
            <button
              type="button"
              className="text-button"
              onClick={() => setEditing(undefined)}
            >
              Cancel editing
            </button>
          )}
        </form>
      </aside>
    </div>
  );
}

function DebatePanel({
  data,
  round,
  debate,
  run,
  onBallot,
}: {
  data: WorkspaceData;
  round: Round;
  debate: Debate;
  run: Run;
  onBallot: () => void;
}) {
  const t = data.tournament,
    labels = positions(t.format);
  const [judgeIds, setJudgeIds] = useState(debate.judgeIds);
  const [chairId, setChairId] = useState(debate.chairId);
  useEffect(() => {
    setJudgeIds(debate.judgeIds);
    setChairId(debate.chairId);
  }, [debate.judgeIds, debate.chairId]);
  const selectedJudges = t.judges.filter((judge) => judgeIds.includes(judge.id));
  const selectedChair = judgeIds.includes(chairId ?? "")
    ? chairId
    : selectedJudges[0]?.id;
  const savedChair = t.judges.find((judge) => judge.id === debate.chairId);
  return (
    <article className="draw-row" aria-label={`Debate in ${debate.room}`}>
      <div className="draw-room-cell">
        <h3>{debate.room}</h3>
        <span
          className={`badge ${debate.result ? "completed" : round.status === "draft" ? "draft" : "pending"}`}
        >
          {debate.draft
            ? "Draft saved"
            : debate.result
              ? "Confirmed"
              : round.status === "draft"
                ? "Draw draft"
                : "Awaiting ballot"}
        </span>
      </div>
      {debate.teamIds.map((id, i) => {
        const team = t.teams.find((team) => team.id === id)!,
          history = data.histories[id],
          side = i % 2 === 0 ? "government" : "opposition";
        return (
          <div className={`draw-team-cell ${side}`} key={id}>
            <span className="position">{labels[i]}</span>
            <div className="draw-team-copy">
              <div className="draw-team-name matchup">
                <span
                  className="team-mark"
                  aria-hidden="true"
                  title={`${team.name} team marker`}
                >
                  {teamEmoji(t.teams.indexOf(team))}
                </span>
                <strong>{team.name}</strong>
              </div>
              {team.swing && <span className="badge swing">Swing</span>}
              {team.institution && <small>{team.institution}</small>}
              <details className="history">
                <summary>History</summary>
                <p>
                  {labels
                    .map(
                      (label, index) => `${label}: ${history.positions[index]}`,
                    )
                    .join(" / ")}
                </p>
                <p>Prior pullups: {history.pullups}</p>
                <p>
                  Opponents:{" "}
                  {history.opponents.length
                    ? history.opponents
                        .map(
                          (other) =>
                            t.teams.find((team) => team.id === other)?.name,
                        )
                        .join(", ")
                    : "None yet"}
                </p>
              </details>
            </div>
          </div>
        );
      })}
      <div className="draw-judges-cell">
        <span className="draw-cell-label">Judges</span>
        <p className="draw-judges">
          {debate.judgeIds.length
            ? `Judges: ${debate.judgeIds
                .map((id) => t.judges.find((j) => j.id === id)?.name)
                .join(", ")}`
            : "Assign judges before releasing this draw."}
        </p>
        {savedChair && <p className="draw-judges">Chair: {savedChair.name}</p>}
      </div>
      <div className="draw-row-actions">
        {round.status === "draft" ? (
          <details className="assignment">
            <summary>Edit room & judges</summary>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                const ids = values.getAll("judges").map(String);
                invoke(
                  run({
                    type: "assignDebate",
                    roundId: round.id,
                    debateId: debate.id,
                    room: field(values, "room"),
                    judgeIds: ids,
                    chairId: field(values, "chair") || ids[0],
                    motion: field(values, "motion"),
                  }),
                );
              }}
            >
              <label>
                Room label
                <input name="room" defaultValue={debate.room} required />
              </label>
              <fieldset className="judge-choices">
                <legend>Voting judges</legend>
                {t.judges.map((judge) => (
                  <label key={judge.id}>
                    <input
                      name="judges"
                      type="checkbox"
                      value={judge.id}
                      checked={judgeIds.includes(judge.id)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setJudgeIds((previous) =>
                          checked
                            ? [...previous, judge.id]
                            : previous.filter((id) => id !== judge.id),
                        );
                        if (!checked && judge.id === chairId)
                          setChairId(undefined);
                      }}
                      disabled={round.debates.some(
                        (other) =>
                          other.id !== debate.id &&
                          other.judgeIds.includes(judge.id),
                      )}
                    />
                    {judge.name}
                  </label>
                ))}
                {!t.judges.length && (
                  <p className="hint">Add judges in Teams & judges first.</p>
                )}
              </fieldset>
              <label>
                Chair
                <select
                  name="chair"
                  value={selectedChair ?? ""}
                  disabled={!selectedJudges.length}
                  onChange={(event) => setChairId(event.target.value)}
                >
                  {!selectedJudges.length && (
                    <option value="">Select voting judges first</option>
                  )}
                  {selectedJudges.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Motion
                <input name="motion" defaultValue={debate.motion} />
              </label>
              <button>Save room & judges</button>
            </form>
          </details>
        ) : (
          <>
            <button
              className={debate.result ? "" : "primary"}
              onClick={onBallot}
            >
              {debate.result
                ? "Review / correct result"
                : debate.draft
                  ? "Continue ballot"
                  : "Enter ballot"}
            </button>
            <details className="motion-edit">
              <summary>
                {debate.motion
                  ? "View / edit motion"
                  : "Record selected motion"}
              </summary>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  invoke(
                    run({
                      type: "setMotion",
                      roundId: round.id,
                      debateId: debate.id,
                      motion: field(
                        new FormData(event.currentTarget),
                        "motion",
                      ),
                    }),
                  );
                }}
              >
                <label>
                  Motion
                  <textarea
                    name="motion"
                    defaultValue={debate.motion}
                    rows={3}
                  />
                </label>
                <button>Save motion</button>
              </form>
            </details>
          </>
        )}
      </div>
    </article>
  );
}

function RoundProgress({ round }: { round: Round }) {
  const total = round.debates.length,
    confirmed = round.debates.filter((d) => d.result).length,
    unready = round.debates.filter(
      (d) =>
        d.judgeIds.length % 2 !== 1 ||
        !d.chairId ||
        !d.judgeIds.includes(d.chairId),
    ).length;
  const steps = [
    "Draft",
    "Released",
    `Ballots ${confirmed} of ${total}`,
    "Completed",
  ];
  const at =
    round.status === "draft"
      ? 0
      : round.status === "completed"
        ? 4
        : confirmed === total
          ? 3
          : 2;
  const blocker =
    round.status === "draft" && unready
      ? `${unready} of ${total} ${total === 1 ? "room needs" : "rooms need"} an odd judge panel with a chair before you can release this draw.`
      : round.status === "released" && confirmed < total
        ? `Confirm ${total - confirmed} more ${total - confirmed === 1 ? "ballot" : "ballots"} to complete this round.`
        : "";
  return (
    <div className="round-progress">
      <ol className="round-steps" aria-label="Round progress">
        {steps.map((step, i) => (
          <li
            key={i}
            className={i < at ? "done" : i === at ? "current" : undefined}
            aria-current={i === at ? "step" : undefined}
          >
            {step}
          </li>
        ))}
      </ol>
      {blocker && <p className="hint blocker">{blocker}</p>}
    </div>
  );
}

function Rounds({ data, run }: { data: WorkspaceData; run: Run }) {
  const t = data.tournament,
    [search, setSearch] = useSearchParams(),
    [selected, setSelected] = useState(""),
    [ballot, setBallot] = useState<{ roundId: string; debateId: string }>();
  const round = t.rounds.find((r) => r.id === selected) ?? t.rounds.at(-1);
  useEffect(() => {
    setSelected(search.get("round") ?? t.rounds.at(-1)?.id ?? "");
  }, [t.rounds.length, t.rounds.at(-1)?.id, search.get("round")]);
  const active = t.rounds.at(-1),
    canGenerate =
      t.status !== "completed" &&
      (!active || active.status === "completed" || active.status === "draft");
  // Preliminary draws take the organizer's list of who debates; knockouts use the break.
  const nextPrelim =
      canGenerate &&
      (active?.status === "draft"
        ? active.stage === "preliminary"
        : t.rounds.filter(
            (r) => r.stage === "preliminary" && r.status === "completed",
          ).length < t.prelimCount),
    [debating, setDebating] = useState<string[]>(),
    drawn =
      active?.status === "draft"
        ? active.debates.flatMap((d) => d.teamIds)
        : [];
  useEffect(() => setDebating(undefined), [active?.id, drawn.join()]);
  const roomSize = t.format === "BP" ? 4 : 2,
    regular = t.teams.filter((team) => !team.swing).map((team) => team.id),
    // By default every team debates, plus any swing teams the last room needs.
    fill = (roomSize - (regular.length % roomSize)) % roomSize,
    swings = t.teams.filter((team) => team.swing).map((team) => team.id),
    chosen =
      debating ??
      (active?.status === "draft" && active.stage === "preliminary"
        ? active.debates.flatMap((d) => d.teamIds)
        : fill <= swings.length
          ? [...regular, ...swings.slice(0, fill)]
          : regular),
    short = (roomSize - (chosen.length % roomSize)) % roomSize;
  const picked = ballot
      ? t.rounds.find((r) => r.id === ballot.roundId)
      : undefined,
    debate = picked?.debates.find((d) => d.id === ballot?.debateId);
  return (
    <>
      <div className="section-title">
        <div>
          <h2>Rounds & matchups</h2>
          <p className="hint">Review the field before sharing each draw.</p>
        </div>
        {canGenerate && (
          <button
            className="primary"
            onClick={() =>
              invoke(
                run({
                  type: "generateRound",
                  ...(nextPrelim ? { teamIds: chosen } : {}),
                }),
              )
            }
          >
            {active?.status === "draft"
              ? "Regenerate draft draw"
              : active
                ? "Generate next round"
                : "Generate first draw"}
          </button>
        )}
      </div>
      {nextPrelim && (
        <fieldset className="judge-choices round-teams">
          <legend>Teams debating this round</legend>
          <p className="hint">
            Untick a team that is sitting out and tick a swing team to fill its
            room. {chosen.length} selected
            {short
              ? `; add or remove teams to fill the last room of ${roomSize}.`
              : "."}
            {drawn.length > 0 &&
              " Changes here apply when you regenerate the draft draw. To keep this draw, replace a team with Swap teams below."}
          </p>
          {t.teams.map((team) => (
            <label key={team.id}>
              <input
                type="checkbox"
                checked={chosen.includes(team.id)}
                onChange={(event) =>
                  setDebating(
                    event.target.checked
                      ? [...chosen, team.id]
                      : chosen.filter((id) => id !== team.id),
                  )
                }
              />
              {team.name}
              {team.swing && <span className="badge swing">Swing</span>}
            </label>
          ))}
        </fieldset>
      )}
      {!round ? (
        <section className="empty">
          <h3>The floor is waiting</h3>
          <p>
            Register a complete field, add your judges, then generate the first
            draw.
          </p>
        </section>
      ) : (
        <>
          <h2 className="print-only">{stageName(round)}</h2>
          <div className="round-controls">
            <label>
              Round
              <select
                value={round.id}
                onChange={(event) => {
                  setSelected(event.target.value);
                  setSearch({ tab: "rounds", round: event.target.value });
                }}
              >
                {t.rounds.map((r) => (
                  <option value={r.id} key={r.id}>
                    {stageName(r)} — {r.status}
                  </option>
                ))}
              </select>
            </label>
            <div className="round-state">
              <button onClick={() => window.print()}>Print draw</button>
              {round.status !== "draft" && (
                <a
                  className="button"
                  href={`/t/${t.slug}?round=${encodeURIComponent(round.id)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Preview draw
                </a>
              )}
              <span className={`badge ${round.status}`}>
                {round.status === "draft"
                  ? "Private draft"
                  : round.status === "released"
                    ? "Draw released"
                    : "Round completed"}
              </span>
              {round.status === "draft" && !round.reviewRequired && (
                <button
                  className="primary"
                  onClick={() =>
                    invoke(run({ type: "releaseRound", roundId: round.id }))
                  }
                >
                  Release draw
                </button>
              )}
              {round.status === "released" &&
                round.debates.every(
                  (d) => !d.draft && !d.result && !d.judgeFeedback?.length,
                ) && (
                  <button
                    title="Return this draw to a private draft before entering ballots or judge feedback."
                    onClick={() =>
                      invoke(run({ type: "unreleaseRound", roundId: round.id }))
                    }
                  >
                    Unrelease draw
                  </button>
                )}
              {round.status === "released" && (
                <button
                  className="primary"
                  disabled={!round.debates.every((d) => d.result)}
                  onClick={() =>
                    invoke(run({ type: "completeRound", roundId: round.id }))
                  }
                >
                  Complete round
                </button>
              )}
            </div>
          </div>
          <RoundProgress round={round} />
          {round.reviewRequired && (
            <section className="notice">
              <h3>This draft needs review</h3>
              <p>
                An earlier result changed. Regenerate this draw, or explain why
                you are retaining the matchups.
              </p>
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  invoke(
                    run({
                      type: "reviewRound",
                      roundId: round.id,
                      reason: field(
                        new FormData(event.currentTarget),
                        "reason",
                      ),
                    }),
                  );
                }}
              >
                <label>
                  Review reason
                  <input name="reason" minLength={3} required />
                </label>
                <button>Approve existing draw</button>
              </form>
            </section>
          )}
          {round.status === "draft" && (
            <form
              className="swap-form"
              onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                invoke(
                  run({
                    type: "swapTeams",
                    roundId: round.id,
                    teamA: field(values, "a"),
                    teamB: field(values, "b"),
                  }),
                );
              }}
            >
              <label>
                First team
                <select name="a">
                  {round.debates
                    .flatMap((d) => d.teamIds)
                    .map((id) => (
                      <option key={id} value={id}>
                        {t.teams.find((team) => team.id === id)?.name}
                      </option>
                    ))}
                </select>
              </label>
              <span className="swap-symbol" aria-hidden="true">
                ⇄
              </span>
              <label>
                Second team
                <select
                  name="b"
                  defaultValue={round.debates.flatMap((d) => d.teamIds)[1]}
                >
                  {round.debates
                    .flatMap((d) => d.teamIds)
                    .map((id) => (
                      <option key={id} value={id}>
                        {t.teams.find((team) => team.id === id)?.name}
                      </option>
                    ))}
                  {/* A team outside the draw takes the first team's place. */}
                  {t.teams.some(
                    (team) =>
                      !round.debates.some((d) => d.teamIds.includes(team.id)),
                  ) && (
                    <optgroup label="Not in this draw (replaces the first team)">
                      {t.teams
                        .filter(
                          (team) =>
                            !round.debates.some((d) =>
                              d.teamIds.includes(team.id),
                            ),
                        )
                        .map((team) => (
                          <option key={team.id} value={team.id}>
                            {team.name}
                            {team.swing ? " (swing)" : ""}
                          </option>
                        ))}
                    </optgroup>
                  )}
                </select>
              </label>
              <button>Swap teams</button>
            </form>
          )}
          {round.manualChanges.length > 0 && (
            <details className="draw-notes">
              <summary>Draw notes ({round.manualChanges.length})</summary>
              <ul>
                {round.manualChanges.map((note, i) => (
                  <li key={i}>{note}</li>
                ))}
              </ul>
            </details>
          )}
          <div
            className={`draw-table organizer-draw-table ${t.format === "BP" ? "bp-draw" : "ap-draw"}`}
            aria-label={`${stageName(round)} matchups`}
          >
            <div className="draw-table-head">
              <span>Room</span>
              {positions(t.format).map((position) => (
                <span key={position}>{position}</span>
              ))}
              <span>Judges</span>
            </div>
            {round.debates.map((d) => (
              <DebatePanel
                key={d.id}
                data={data}
                round={round}
                debate={d}
                run={run}
                onBallot={() =>
                  setBallot({ roundId: round.id, debateId: d.id })
                }
              />
            ))}
          </div>
        </>
      )}
      {picked && debate && (
        <BallotEditor
          key={`${picked.id}-${debate.id}`}
          t={t}
          round={picked}
          debate={debate}
          run={run}
          onClose={() => setBallot(undefined)}
        />
      )}
    </>
  );
}

// Describes the elimination rounds a break size produces.
function breakPlan(format: Tournament["format"], size: number) {
  const count = eliminationRoundCount(format, size),
    names = Array.from({ length: count }, (_, i) =>
      eliminationName(count - 1 - i),
    ),
    byes =
      format === "AP"
        ? 2 ** Math.ceil(Math.log2(size)) - size
        : Number.isInteger(Math.log2(size / 4))
          ? 0
          : size / 3;
  return `${names.join(" → ")}.${
    byes
      ? ` ${byes === 1 ? "Seed 1 skips" : `Seeds 1–${byes} skip`} the ${names[0].toLowerCase()}.`
      : ""
  }${format === "BP" && names.length > 1 ? " Two teams advance from each room." : ""}`;
}

function BreakSize({
  t,
  run,
  eligible,
}: {
  t: Tournament;
  run: Run;
  eligible: number;
}) {
  const size = breakSize(t),
    sizes = Array.from(
      { length: Math.max(eligible, size) - 1 },
      (_, i) => i + 2,
    ).filter((n) => !breakSizeProblem(t.format, n));
  return (
    <label className="break-size">
      Break size
      <select
        value={size}
        onChange={(event) =>
          invoke(
            run({
              type: "setBreakSize",
              breakSize: Number(event.target.value),
            }),
          )
        }
      >
        {sizes.map((n) => (
          <option key={n} value={n} disabled={n > eligible}>
            {n} teams
          </option>
        ))}
      </select>
      <span className="hint">{breakPlan(t.format, size)}</span>
    </label>
  );
}

function BreakPanel({ data, run }: { data: WorkspaceData; run: Run }) {
  const t = data.tournament,
    size = breakSize(t),
    // Swing teams keep their rank but never break.
    eligible = data.standings.teams.filter((row) => !row.swing),
    [reason, setReason] = useState("");
  const complete =
    t.rounds.filter(
      (r) => r.stage === "preliminary" && r.status === "completed",
    ).length === t.prelimCount;
  const released = t.rounds.some(
    (r) => r.stage !== "preliminary" && r.status !== "draft",
  );
  if (!complete)
    return (
      <section className="notice subtle">
        <h3>The {size}-team break</h3>
        <p>
          Complete all {t.prelimCount} preliminary rounds to select the
          qualifiers and seeds.
        </p>
        <BreakSize t={t} run={run} eligible={eligible.length} />
      </section>
    );
  return (
    <section className="break-panel">
      <div className="section-title">
        <div>
          <h2>{size}-team break</h2>
          <p className="hint">{breakPlan(t.format, size)}</p>
        </div>
        {t.break && (
          <span
            className={`badge ${t.break.reviewRequired ? "pending" : "completed"}`}
          >
            {t.break.reviewRequired ? "Review required" : "Break reviewed"}
          </span>
        )}
      </div>
      {t.break && (
        <>
          <ol className="seed-list">
            {t.break.seeds.map((id) => (
              <li key={id}>{t.teams.find((team) => team.id === id)?.name}</li>
            ))}
          </ol>
          <p className="hint">{t.break.reason}</p>
        </>
      )}
      {released ? (
        <>
          {t.break?.reviewRequired && (
            <form
              className="inline-form"
              onSubmit={(event) => {
                event.preventDefault();
                invoke(run({ type: "reviewBreak", reason }));
              }}
            >
              <label>
                Reason for retaining this released break
                <input
                  value={reason}
                  minLength={3}
                  required
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              <button>Confirm break review</button>
            </form>
          )}
        </>
      ) : (
        <>
          <BreakSize t={t} run={run} eligible={eligible.length} />
          {eligible.length < size ? (
            <p className="error" role="alert">
              Only {eligible.length} teams are eligible. Choose a smaller break.
            </p>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                invoke(
                  run({
                    type: "generateBreak",
                    seeds: Array.from({ length: size }, (_, i) =>
                      field(values, `seed${i}`),
                    ),
                    reason: field(values, "reason"),
                  }),
                );
              }}
            >
              <p>
                Review the seeds below. Exact ties require an explicit choice
                and a reason.
              </p>
              <div className="seed-inputs">
                {Array.from({ length: size }, (_, i) => (
                  <label
                    key={`${size}-${i}-${t.break?.seeds[i] ?? eligible[i].teamId}`}
                  >
                    Seed {i + 1}
                    <select
                      name={`seed${i}`}
                      defaultValue={t.break?.seeds[i] ?? eligible[i].teamId}
                    >
                      {eligible.map((row) => (
                        <option
                          key={row.teamId}
                          value={row.teamId}
                          disabled={row.rank !== eligible[i].rank}
                        >
                          {row.name} (rank {row.rank}
                          {row.tied ? " tied" : ""})
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label>
                Resolution / review reason
                <input
                  name="reason"
                  minLength={3}
                  required={eligible.slice(0, size).some((row) => row.tied)}
                  placeholder="For example: tied seeds resolved by drawing lots"
                />
              </label>
              <button className="primary">
                {t.break
                  ? "Update reviewed break"
                  : `Confirm ${size}-team break`}
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}

function DeleteTournament({ t }: { t: Tournament }) {
  const [open, setOpen] = useState(false),
    [typed, setTyped] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/tournaments/${t.id}`, {}, "DELETE");
      navigate("/");
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <div className="delete-zone">
      <p className="hint">
        Deleting removes this tournament's teams, results and shared page for
        good.
      </p>
      <button type="button" className="danger" onClick={() => setOpen(true)}>
        Delete tournament
      </button>
      {open && (
        <div className="modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="modal compact"
          >
            <button
              type="button"
              className="close"
              aria-label="Close delete tournament"
              onClick={() => {
                setOpen(false);
                setTyped("");
                setError("");
              }}
            >
              ×
            </button>
            <h2 id="delete-title">Delete tournament</h2>
            <form onSubmit={submit}>
              <p>
                This permanently deletes <strong>{t.name}</strong>, including
                its draws, ballots, standings and correction history. Anyone
                with the shared link will no longer be able to open it.
              </p>
              <label>
                Type the tournament name to confirm
                <input
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  autoComplete="off"
                  autoFocus
                />
              </label>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <button
                className="primary danger"
                disabled={busy || typed.trim() !== t.name}
              >
                {busy ? "Deleting…" : "Delete permanently"}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
export default function Workspace() {
  const { id } = useParams(),
    [search, setSearch] = useSearchParams(),
    [data, setData] = useState<WorkspaceData>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const current = useRef<WorkspaceData | undefined>(undefined);
  const tab = search.get("tab") ?? "overview";
  async function load() {
    const value = await api<WorkspaceData>(`/tournaments/${id}`);
    current.current = value;
    setData(value);
  }
  useEffect(() => {
    let active = true;
    setData(undefined);
    setError("");
    void api<WorkspaceData>(`/tournaments/${id}`)
      .then((value) => {
        if (active) {
          current.current = value;
          setData(value);
        }
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [id]);
  const run: Run = async (command) => {
    setBusy(true);
    setError("");
    try {
      const value = await api<WorkspaceData>(`/tournaments/${id}/commands`, {
        version: current.current!.tournament.version,
        ...command,
      });
      current.current = value;
      setData(value);
      setNotice("Saved");
      if (command.type === "generateRound") setSearch({ tab: "rounds" });
      return value.tournament;
    } catch (e) {
      setError(message(e));
      if (message(e).includes("another window")) await load();
      throw e;
    } finally {
      setBusy(false);
    }
  };
  if (!data)
    return (
      <main className="page">
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <p role="status">Opening the tournament…</p>
        )}
      </main>
    );
  const t = data.tournament,
    last = t.rounds.at(-1),
    prelims = t.rounds.filter(
      (r) => r.stage === "preliminary" && r.status === "completed",
    ).length;
  const goto = (value: string) => setSearch({ tab: value });
  if (tab === "feedback" && search.get("print") === "1")
    return <JudgeFeedback tournament={t} run={run} print />;
  return (
    <main className="page workspace">
      <Link className="back-link" to="/">
        All tournaments
      </Link>
      <div className="page-title">
        <div>
          <div className="title-meta">
            <span className="format-tag">
              {t.format === "BP"
                ? "British Parliamentary"
                : "Asian Parliamentary"}
            </span>
            <span className={`badge ${t.status}`}>
              {t.status === "setup"
                ? "In preparation"
                : t.status === "running"
                  ? "In progress"
                  : "Completed"}
            </span>
          </div>
          <h1>{t.name}</h1>
          <p className="muted">
            {t.teams.length} teams / {prelims} of {t.prelimCount} preliminary
            rounds completed
          </p>
        </div>
        <div className="actions">
          <a
            className="button"
            href={`/t/${t.slug}`}
            target="_blank"
            rel="noreferrer"
          >
            Shared page
          </a>
          <button
            onClick={() => {
              void navigator.clipboard
                .writeText(`${location.origin}/t/${t.slug}`)
                .then(() => setNotice("Shared link copied"))
                .catch(() =>
                  setNotice(`Shared link: ${location.origin}/t/${t.slug}`),
                );
            }}
          >
            Copy link
          </button>
        </div>
      </div>
      <nav className="tabs" aria-label="Tournament workspace">
        {[
          ["overview", "Overview"],
          ["teams", "Teams & judges"],
          ["rounds", "Rounds & matchups"],
          ["feedback", "Judge feedback"],
          ["judge-standings", "Judge standings"],
          ["standings", "Standings & break"],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-current={tab === value ? "page" : undefined}
            onClick={() => goto(value)}
          >
            {label}
          </button>
        ))}
      </nav>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="save-status" aria-live="polite">
        {busy ? "Saving…" : notice}
      </div>
      <fieldset className="workspace-content" disabled={busy}>
        {tab === "teams" ? (
          <TeamSetup t={t} run={run} />
        ) : tab === "rounds" ? (
          <Rounds data={data} run={run} />
        ) : tab === "feedback" ? (
          <JudgeFeedback tournament={t} run={run} />
        ) : tab === "judge-standings" ? (
          <JudgeStandings tournament={t} run={run} />
        ) : tab === "standings" ? (
          <>
            <div className="export-bar">
              <span>Exports</span>
              <div className="actions">
                <a
                  className="button"
                  href={`/api/tournaments/${t.id}/export/complete`}
                >
                  Export all tournament data
                </a>
                {[
                  "teams",
                  "speakers",
                  ...(t.format === "AP" ? ["replies"] : []),
                  "results",
                ].map((kind) => (
                  <a
                    key={kind}
                    href={`/api/tournaments/${t.id}/export/${kind}`}
                    className="button"
                  >
                    {kind === "teams"
                      ? "Teams"
                      : kind === "speakers"
                        ? "Speakers"
                        : kind === "replies"
                          ? "Replies"
                          : "Results"}{" "}
                    CSV
                  </a>
                ))}
                <button onClick={() => window.print()}>Print standings</button>
              </div>
            </div>
            <Tables
              data={data.standings}
              format={t.format}
              breakSize={breakSize(t)}
            />
            <RoundResults data={data} run={run} />
            <BreakPanel data={data} run={run} />
          </>
        ) : (
          <>
            <section className="overview-lead">
              <div>
                <p className="muted">
                  {t.status === "completed"
                    ? "The competition is complete"
                    : last
                      ? `${stageName(last)} is ${last.status}`
                      : "Prepare the field"}
                </p>
                <h2>
                  {t.status === "completed"
                    ? `${t.teams.find((team) => team.id === t.winnerId)?.name} take the floor.`
                    : !t.teams.length
                      ? "A good draw starts with your teams."
                      : last?.status === "released"
                        ? "The debates are in motion."
                        : last?.status === "draft"
                          ? "Your next draw is ready to review."
                          : prelims === t.prelimCount && !t.break
                            ? "The preliminary record is complete."
                            : "Ready for the next round."}
                </h2>
                <p>
                  {t.status === "completed"
                    ? "Your champion, final results and individual standings are now on the shared page."
                    : !t.teams.length
                      ? "Add team names and speakers, register your judges, then generate the first draw."
                      : last?.status === "released"
                        ? "Enter and confirm each ballot, then complete the round to share its results."
                        : last?.status === "draft"
                          ? "Review matchups and assign judges and rooms before releasing it to everyone."
                          : prelims === t.prelimCount && !t.break
                            ? `Review the top ${breakSize(t)} and resolve any tied seeds before starting the knockouts.`
                            : "Generate a draw from the confirmed record. You can adjust it before release."}
                </p>
                <div className="actions">
                  {!t.teams.length ? (
                    <button className="primary" onClick={() => goto("teams")}>
                      Add teams & judges
                    </button>
                  ) : last?.status === "draft" ||
                    last?.status === "released" ? (
                    <button className="primary" onClick={() => goto("rounds")}>
                      Open {stageName(last).toLowerCase()}
                    </button>
                  ) : prelims === t.prelimCount && !t.break ? (
                    <button
                      className="primary"
                      onClick={() => goto("standings")}
                    >
                      Review {breakSize(t)}-team break
                    </button>
                  ) : t.status !== "completed" &&
                    t.teams.some((team) => team.swing) ? (
                    <button className="primary" onClick={() => goto("rounds")}>
                      Choose who debates next
                    </button>
                  ) : t.status !== "completed" ? (
                    <button
                      className="primary"
                      onClick={() => invoke(run({ type: "generateRound" }))}
                    >
                      {last ? "Generate next round" : "Generate first draw"}
                    </button>
                  ) : (
                    <button
                      className="primary"
                      onClick={() => goto("standings")}
                    >
                      View final standings
                    </button>
                  )}
                  <button onClick={() => goto("teams")}>Manage teams</button>
                </div>
              </div>
              <aside className="format-note">
                <strong>{t.format}</strong>
                <p>
                  {t.format === "BP"
                    ? "Four teams. Two speakers each. Four distinct preliminary placements."
                    : "Two teams. Three speakers each. A reply from the first or second speaker."}
                </p>
                <span>{breakSize(t)}-team break</span>
              </aside>
            </section>
            {t.rounds.length > 0 && (
              <section className="round-record">
                <h2>The tournament record</h2>
                {t.rounds.map((r) => (
                  <button
                    className="record-row"
                    key={r.id}
                    onClick={() => setSearch({ tab: "rounds", round: r.id })}
                  >
                    <span>{stageName(r)}</span>
                    <span>
                      {r.debates.length}{" "}
                      {r.debates.length === 1 ? "debate" : "debates"}
                    </span>
                    <span className={`badge ${r.status}`}>{r.status}</span>
                  </button>
                ))}
              </section>
            )}
            <details className="settings">
              <summary>Tournament settings</summary>
              <form
                className="inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const values = new FormData(event.currentTarget);
                  invoke(
                    run({
                      type: "configure",
                      name: field(values, "name"),
                      prelimCount: Number(values.get("prelimCount")),
                    }),
                  );
                }}
              >
                <label>
                  Tournament name
                  <input name="name" defaultValue={t.name} required />
                </label>
                <label>
                  Preliminary rounds
                  <input
                    name="prelimCount"
                    type="number"
                    min="1"
                    step="1"
                    defaultValue={t.prelimCount}
                    readOnly={t.status !== "setup"}
                    required
                  />
                </label>
                <button>Save settings</button>
              </form>
              <DeleteTournament t={t} />
            </details>
          </>
        )}
      </fieldset>
    </main>
  );
}
