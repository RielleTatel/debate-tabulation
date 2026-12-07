import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { positions, type PublicPage } from "../shared/types";
import { api, message, stageName } from "./api";
import Tables from "./Tables";
export default function PublicView() {
  const { slug } = useParams();
  const [search] = useSearchParams();
  const roundId = search.get("round");
  const [data, setData] = useState<PublicPage>(),
    [error, setError] = useState(""),
    [updated, setUpdated] = useState<Date>(),
    [query, setQuery] = useState("");
  const load = () => {
    void api<PublicPage>(`/public/${slug}`)
      .then((value) => {
        setData(value);
        setError("");
        setUpdated(new Date());
      })
      .catch((e) => setError(message(e)));
  };
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [slug]);
  if (error)
    return (
      <main className="page">
        <h1>Tournament unavailable</h1>
        <p role="alert">{error}</p>
        <button onClick={load}>Try again</button>
      </main>
    );
  if (!data)
    return (
      <p className="loading" role="status">
        Opening the tournament…
      </p>
    );
  const allRounds = roundId === null;
  const rounds = allRounds
    ? data.rounds
    : data.rounds.filter((round) => round.id === roundId);
  const latest = rounds.at(-1);
  const needle = allRounds ? query.trim().toLowerCase() : "";
  const matches = (text: string) =>
    !!needle && text.toLowerCase().includes(needle);
  const shown = [...rounds].reverse().map((round) => ({
    ...round,
    debates: needle
      ? round.debates.filter(
          (debate) =>
            matches(debate.room) ||
            debate.teams.some((team) => matches(team.name)) ||
            debate.judges.some(matches),
        )
      : round.debates,
  }));
  return (
    <>
      <header className="app-header public-header">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          Floor<span className="brand-caption">Shared tournament page</span>
        </span>
        <button onClick={load}>Refresh</button>
      </header>
      <main className="page public-page">
        <div className="page-title">
          <div>
            <p className="muted">
              {data.format === "BP" ? "British" : "Asian"} Parliamentary
            </p>
            <h1>{data.name}</h1>
            {allRounds && (
              <p className="muted">
                {data.status === "completed"
                  ? "Competition completed"
                  : latest
                    ? stageName(latest)
                    : "Waiting for the first draw"}
              </p>
            )}
          </div>
          {allRounds && updated && (
            <p className="hint">
              Updated{" "}
              {updated.toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </div>
        {allRounds && data.champion && (
          <section className="champion">
            <p>Champions</p>
            <h2>{data.champion}</h2>
            <span>Congratulations to all teams who took the floor.</span>
          </section>
        )}
        {!latest && !allRounds ? (
          <section className="empty">
            <h2>This draw is unavailable</h2>
            <p>The organizer may need to release it again.</p>
            <Link to={`/t/${data.slug}`}>All rounds & standings</Link>
          </section>
        ) : !latest ? (
          <section className="empty">
            <h2>The draw is not released yet</h2>
            <p>
              Everyone uses this page. Refresh when the organizer releases the
              first round.
            </p>
          </section>
        ) : (
          <>
            {allRounds && (
              <>
                <nav className="jump-links" aria-label="On this page">
                  <a href="#draw">Draw & results</a>
                  <a href="#standings">Standings</a>
                  <button
                    className="text-button"
                    onClick={() => window.print()}
                  >
                    Print this page
                  </button>
                </nav>
                <div className="find">
                  <label>
                    Find your room
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Team, judge or room"
                    />
                  </label>
                  {needle && !shown.some((round) => round.debates.length) && (
                    <p className="hint" role="status">
                      No team, judge or room matches “{query.trim()}”.
                    </p>
                  )}
                </div>
              </>
            )}
            <div id="draw">
              {shown
                .filter((round) => round.debates.length)
                .map((round) => (
                  <section className="round-section" key={round.id}>
                    <div className="section-title">
                      <h2>{stageName(round)}</h2>
                      <span className={`badge ${round.status}`}>
                        {round.status === "completed"
                          ? "Results"
                          : "Draw released"}
                      </span>
                    </div>
                    <div className="public-draw-table-scroll">
                      <table className="public-draw-table">
                        <thead>
                          <tr>
                            <th scope="col">Room</th>
                            {positions(data.format).map((position) => (
                              <th scope="col" key={position}>
                                {position}
                              </th>
                            ))}
                            <th scope="col">Judges</th>
                          </tr>
                        </thead>
                        <tbody>
                          {round.debates.map((debate) => {
                            const teams = positions(data.format).map(
                              (position) =>
                                debate.teams.find(
                                  (team) => team.position === position,
                                ),
                            );
                            return (
                              <tr key={debate.id}>
                                <th scope="row" className="draw-room-cell">
                                  {debate.room}
                                </th>
                                {teams.map((team, index) => {
                                  if (!team)
                                    return (
                                      <td
                                        className="draw-team-cell missing"
                                        key={positions(data.format)[index]}
                                      >
                                        —
                                      </td>
                                    );
                                  const place =
                                      debate.result?.ranks?.indexOf(team.id) ??
                                      -1,
                                    side =
                                      index % 2 === 0
                                        ? "government"
                                        : "opposition";
                                  return (
                                    <td
                                      className={`draw-team-cell ${side}${matches(team.name) ? " is-match" : ""}`}
                                      key={team.id}
                                    >
                                      <div className="draw-team">
                                        <span
                                          className="position"
                                          aria-label={team.position}
                                        >
                                          {team.position}
                                        </span>
                                        <div className="draw-team-copy">
                                          <div className="draw-team-name matchup">
                                            <span
                                              className="team-mark"
                                              aria-hidden="true"
                                              title={`${team.name} team marker`}
                                            >
                                              {team.emoji}
                                            </span>
                                            <strong>{team.name}</strong>
                                          </div>
                                          {team.swing && (
                                            <span className="badge swing">
                                              Swing
                                            </span>
                                          )}
                                          {debate.result &&
                                            (place >= 0 ? (
                                              <span className="placing">
                                                {place + 1}
                                                {["st", "nd", "rd", "th"][
                                                  place
                                                ] ?? "th"}
                                              </span>
                                            ) : debate.result.advancing?.includes(
                                                team.id,
                                              ) ? (
                                              <span className="winner-label">
                                                Advances
                                              </span>
                                            ) : debate.result.winnerId ===
                                              team.id ? (
                                              <span className="winner-label">
                                                {round.final
                                                  ? "Champion"
                                                  : "Winner"}
                                              </span>
                                            ) : null)}
                                        </div>
                                      </div>
                                    </td>
                                  );
                                })}
                                <td className="draw-judges-cell">
                                  <p className="draw-judges">
                                    {debate.judges.length
                                      ? debate.judges.join(", ")
                                      : "No judges assigned"}
                                  </p>
                                  {debate.result?.votes && (
                                    <p className="draw-result-detail">
                                      Votes:{" "}
                                      {debate.result.votes
                                        .map(
                                          (v) =>
                                            `${debate.teams.find((team) => team.id === v.teamId)?.name} ${v.count}`,
                                        )
                                        .join(" / ")}
                                    </p>
                                  )}
                                  {debate.motion && (
                                    <p className="draw-motion">
                                      {debate.motion}
                                    </p>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))}
            </div>
            {allRounds && (
              <>
                <div id="standings">
                  <Tables
                    data={data.standings}
                    format={data.format}
                    breakSize={data.breakSize}
                    individual={data.status === "completed"}
                  />
                </div>
                {data.status !== "completed" && (
                  <p className="hint">
                    Individual standings are released when the tournament is
                    completed.
                  </p>
                )}
              </>
            )}
          </>
        )}
      </main>
      <footer className="footer">
        Floor · A clear record of the competition.
      </footer>
    </>
  );
}
