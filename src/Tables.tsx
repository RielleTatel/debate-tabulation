import type { Format, Standings } from "../shared/types";
import { numberText } from "./api";
export default function Tables({
  data,
  format,
  individual = true,
  breakSize,
}: {
  data: Standings;
  format: Format;
  individual?: boolean;
  breakSize: number;
}) {
  // The break line falls after the last qualifier that is not a swing team.
  const qualifiers = data.teams
    .filter((row) => !row.swing)
    .slice(0, breakSize)
    .map((row) => row.teamId);
  const breaks = data.teams.filter((row) => !row.swing).length > breakSize;
  return (
    <>
      <section className="table-section">
        <div className="section-title">
          <h2>Team standings</h2>
          <p className="hint">
            {format === "BP"
              ? "Points, speaker totals, placement countback, opponent points"
              : "Wins, speaker totals, average margin"}
          </p>
        </div>
        <div className="table-scroll">
          <table className={`team-table${breaks ? " has-break" : ""}`}>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Team</th>
                <th>{format === "BP" ? "Points" : "Wins"}</th>
                <th>Played</th>
                <th>Speaker total</th>
                {format === "AP" ? (
                  <th>Average margin</th>
                ) : (
                  <>
                    <th>1st / 2nd / 3rd</th>
                    <th>Opponent points</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {data.teams.map((row) => (
                <tr
                  key={row.teamId}
                  className={
                    qualifiers.includes(row.teamId)
                      ? row.teamId === qualifiers[3]
                        ? "qualifies break-line"
                        : "qualifies"
                      : undefined
                  }
                >
                  <td className="rank">
                    {row.rank}
                    {row.tied && <span title="Shared rank">=</span>}
                  </td>
                  <th scope="row">
                    {row.name}
                    {row.swing && <span className="badge swing">Swing</span>}
                    {row.institution && <small>{row.institution}</small>}
                  </th>
                  <td className="strong-number">{row.points}</td>
                  <td>{row.played}</td>
                  <td>{numberText(row.speakerTotal)}</td>
                  {format === "AP" ? (
                    <td>{numberText(row.averageMargin)}</td>
                  ) : (
                    <>
                      <td>
                        {row.firsts} / {row.seconds} / {row.thirds}
                      </td>
                      <td>{row.opponentPoints}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!data.teams.length && (
            <p className="table-empty">
              Standings will appear after teams are registered.
            </p>
          )}
        </div>
        {breaks && (
          <p className="break-key">
            {data.teams.some((row) => row.swing)
              ? `The gold rule marks the ${breakSize}-team break. Swing teams are ranked but never break.`
              : `The gold rule follows place ${breakSize}, the ${breakSize}-team break.`}
          </p>
        )}
      </section>
      {individual &&
        (
          ["speakers", ...(format === "AP" ? ["replies"] : [])] as (
            "speakers" | "replies"
          )[]
        ).map((kind) => (
          <section className="table-section" key={kind}>
            <div className="section-title">
              <h2>
                {kind === "speakers" ? "Speaker standings" : "Reply standings"}
              </h2>
              <p className="hint">
                {kind === "speakers"
                  ? "Preliminary substantive marks only"
                  : "Average preliminary reply mark; all delivered replies count"}
              </p>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Speaker</th>
                    <th>Team</th>
                    <th>{kind === "speakers" ? "Total" : "Average"}</th>
                    {kind === "speakers" && <th>Average</th>}
                    <th>Std dev</th>
                    <th>Speeches</th>
                  </tr>
                </thead>
                <tbody>
                  {data[kind].map((row) => (
                    <tr key={row.speakerId}>
                      <td className="rank">{row.rank}</td>
                      <th scope="row">{row.name}</th>
                      <td>{row.team}</td>
                      <td className="strong-number">{numberText(row.score)}</td>
                      {kind === "speakers" && (
                        <td>{numberText(row.average)}</td>
                      )}
                      <td>{numberText(row.stdev)}</td>
                      <td>{row.speeches}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data[kind].length && (
                <p className="table-empty">
                  Confirm preliminary ballots to see these standings.
                </p>
              )}
            </div>
          </section>
        ))}
    </>
  );
}
