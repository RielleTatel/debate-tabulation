import type { PublicPage, Tournament } from "../shared/types.js";
import { positions } from "../shared/types.js";
import { standings } from "./standings.js";
import { advancingTeams, countedResult, winningTeam } from "./scoring.js";
import { breakSize, isFinal, teamEmoji } from "../shared/types.js";
import { requireRule } from "./rules.js";

export function publicPage(t: Tournament): PublicPage {
  const emojiByTeam = new Map(
    t.teams.map((team, index) => [team.id, teamEmoji(index)]),
  );
  const visible = t.rounds.filter((round) => round.status !== "draft");
  const table = visible.length
    ? standings(t, true)
    : { teams: [], speakers: [], replies: [] };
  if (t.status !== "completed") {
    table.speakers = [];
    table.replies = [];
  }
  return {
    name: t.name,
    format: t.format,
    slug: t.slug,
    status: t.status,
    breakSize: breakSize(t),
    standings: table,
    champion: t.teams.find((team) => team.id === t.winnerId)?.name,
    rounds: visible.map((round) => ({
      id: round.id,
      index: round.index,
      stage: round.stage,
      ...(round.name ? { name: round.name } : {}),
      final: isFinal(round),
      status: round.status,
      debates: round.debates.map((debate) => ({
        id: debate.id,
        room: debate.room,
        teams: debate.teamIds.map((id, i) => ({
          id,
          name: t.teams.find((team) => team.id === id)!.name,
          position: positions(t.format)[i],
          swing: Boolean(t.teams.find((team) => team.id === id)!.swing),
          emoji: emojiByTeam.get(id)!,
        })),
        judges: debate.judgeIds.map(
          (id) => t.judges.find((judge) => judge.id === id)!.name,
        ),
        ...(round.status === "completed"
          ? {
              motion: debate.motion,
              result:
                t.format === "BP"
                  ? round.stage === "preliminary"
                    ? { ranks: debate.result!.ballot.ranks }
                    : debate.result!.ballot.advancing
                      ? { advancing: debate.result!.ballot.advancing }
                      : { winnerId: debate.result!.ballot.winnerId }
                  : {
                      winnerId: winningTeam(t, debate, debate.result!.ballot),
                      votes: debate.teamIds.map((id) => ({
                        teamId: id,
                        count: debate.result!.ballot.votes!.filter(
                          (vote) => vote.winnerId === id,
                        ).length,
                      })),
                    },
            }
          : {}),
      })),
    })),
  };
}
export function exportCsv(t: Tournament, kind: string): string {
  const table = standings(t);
  let rows: unknown[][];
  if (kind === "teams")
    rows = [
      [
        "Rank",
        "Team",
        "Institution",
        t.format === "BP" ? "Points" : "Wins",
        "Played",
        "Speaker total",
        "Average margin",
        "Firsts",
        "Seconds",
        "Thirds",
        "Opponent points",
      ],
      ...table.teams.map((row) => [
        row.rank,
        row.name,
        row.institution,
        row.points,
        row.played,
        row.speakerTotal,
        row.averageMargin,
        row.firsts,
        row.seconds,
        row.thirds,
        row.opponentPoints,
      ]),
    ];
  else if (kind === "speakers" || kind === "replies")
    rows = [
      [
        "Rank",
        "Speaker",
        "Team",
        kind === "replies" ? "Average reply" : "Substantive total",
        "Speeches",
      ],
      ...table[kind].map((row) => [
        row.rank,
        row.name,
        row.team,
        row.score,
        row.speeches,
      ]),
    ];
  else {
    requireRule(
      kind === "results",
      "Choose teams, speakers, replies or results.",
    );
    rows = [
      [
        "Round",
        "Stage",
        "Room",
        "Team",
        "Position",
        "Placement",
        "Winner",
        "Points",
        "Speaker total",
      ],
    ];
    for (const round of t.rounds)
      for (const debate of round.debates)
        if (debate.result) {
          const b = debate.result.ballot,
            winners = advancingTeams(t, debate, b);
          const counted =
            round.stage === "preliminary" ? countedResult(t, debate, b) : [];
          for (const [i, id] of debate.teamIds.entries()) {
            const result = counted.find((result) => result.teamId === id);
            rows.push([
              round.index,
              round.stage,
              debate.room,
              t.teams.find((team) => team.id === id)!.name,
              positions(t.format)[i],
              result?.place ?? "",
              winners.includes(id) ? "Yes" : "No",
              result
                ? t.format === "BP"
                  ? 4 - result.place
                  : Number(winners.includes(id))
                : "",
              result?.total.value() ?? "",
            ]);
          }
        }
  }
  const cell = (value: unknown) => {
    let text = String(value ?? "");
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text))
      text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return (
    "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n"
  );
}
