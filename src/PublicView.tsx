import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import type { PublicPage } from "../shared/types";
import { api, message, stageName } from "./api";
import Tables from "./Tables";
export default function PublicView() {
  const { slug } = useParams();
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
  const latest = data.rounds.at(-1);
  const needle = query.trim().toLowerCase();
  const matches = (text: string) =>
    !!needle && text.toLowerCase().includes(needle);
  const shown = [...data.rounds].reverse().map((round) => ({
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
            <p className="muted">
              {data.status === "completed"
                ? "Competition completed"
                : latest
                  ? stageName(latest)
                  : "Waiting for the first draw"}
            </p>
          </div>
          {updated && (
            <p className="hint">
              Updated{" "}
              {updated.toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          )}
        </div>
        {data.champion && (
          <section className="champion">
            <p>Champions</p>
            <h2>{data.champion}</h2>
            <span>Congratulations to all teams who took the floor.</span>
          </section>
        )}
        {!latest ? (
          <section className="empty">
            <h2>The draw is not released yet</h2>
            <p>
              Everyone uses this page. Refresh when the organizer releases the
              first round.
            </p>
          </section>
        ) : (
          <>
            <nav className="jump-links" aria-label="On this page">
              <a href="#draw">Draw & results</a>
              <a href="#standings">Standings</a>
              <button className="text-button" onClick={() => window.print()}>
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
                    <div className="public-draw-grid">
                      {round.debates.map((debate) => (
                        <article
                          className="debate public-debate"
                          key={debate.id}
                        >
                          <div className="debate-title">
                            <h3>{debate.room}</h3>
                          </div>
                          <ul className="matchup">
                            {debate.teams.map((team) => (
                              <li
                                key={team.id}
                                className={
                                  matches(team.name) ? "is-match" : undefined
                                }
                              >
                                <span className="position">
                                  {team.position}
                                </span>
                                <strong>{team.name}</strong>
                                {team.swing && (
                                  <span className="badge swing">Swing</span>
                                )}
                                {debate.result &&
                                  (debate.result.ranks ? (
                                    <span className="placing">
                                      {debate.result.ranks.indexOf(team.id) + 1}
                                      {
                                        ["st", "nd", "rd", "th"][
                                          debate.result.ranks.indexOf(team.id)
                                        ]
                                      }
                                    </span>
                                  ) : debate.result.advancing?.includes(
                                      team.id,
                                    ) ? (
                                    <span className="winner-label">
                                      Advances
                                    </span>
                                  ) : debate.result.winnerId === team.id ? (
                                    <span className="winner-label">
                                      {round.final ? "Champion" : "Winner"}
                                    </span>
                                  ) : null)}
                              </li>
                            ))}
                          </ul>
                          <p className="hint">
                            Judges: {debate.judges.join(", ")}
                          </p>
                          {debate.result?.votes && (
                            <p className="hint">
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
                            <p className="motion">{debate.motion}</p>
                          )}
                        </article>
                      ))}
                    </div>
                  </section>
                ))}
            </div>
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
      </main>
      <footer className="footer">
        Floor · A clear record of the competition.
      </footer>
    </>
  );
}
