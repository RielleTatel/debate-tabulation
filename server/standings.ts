import type {
  SpeakerStanding,
  Standings,
  TeamHistory,
  Tournament,
  Workspace,
} from "../shared/types.js";
import { countedResult, Fraction } from "./scoring.js";
export function standings(t: Tournament, published = false): Standings {
  const rows = t.teams.map((team) => ({
    teamId: team.id,
    name: team.name,
    institution: team.institution,
    rank: 1,
    points: 0,
    wins: 0,
    played: 0,
    total: new Fraction(),
    margin: new Fraction(),
    firsts: 0,
    seconds: 0,
    thirds: 0,
    opponentPoints: 0,
    tied: false,
    swing: Boolean(team.swing),
    opponents: [] as string[],
  }));
  const byTeam = new Map(rows.map((row) => [row.teamId, row]));
  const people = t.teams.flatMap((team) =>
    team.speakers.map((s) => ({
      speakerId: s.id,
      name: s.name,
      team: team.name,
      rank: 1,
      total: new Fraction(),
      speeches: 0,
      marks: [] as Fraction[],
    })),
  );
  const byPerson = new Map(people.map((row) => [row.speakerId, row])),
    replies = new Map<string, (typeof people)[number]>();
  for (const round of t.rounds.filter(
    (r) =>
      r.stage === "preliminary" && (!published || r.status === "completed"),
  ))
    for (const debate of round.debates)
      if (debate.result) {
        const counted = countedResult(t, debate, debate.result.ballot);
        for (const result of counted) {
          const row = byTeam.get(result.teamId)!;
          row.played++;
          row.points +=
            t.format === "BP" ? 4 - result.place : Number(result.place === 1);
          row.wins += Number(result.place === 1);
          row.total = row.total.add(result.total);
          row.firsts += Number(result.place === 1);
          row.seconds += Number(result.place === 2);
          row.thirds += Number(result.place === 3);
          row.opponents.push(
            ...debate.teamIds.filter((id) => id !== result.teamId),
          );
          if (t.format === "AP")
            row.margin = row.margin.add(
              result.total.subtract(
                counted.find((other) => other.teamId !== result.teamId)!.total,
              ),
            );
          for (const speech of result.speeches.filter((s) => !s.duplicate)) {
            const p = byPerson.get(speech.id)!;
            p.total = p.total.add(speech.score);
            p.speeches++;
            p.marks.push(speech.score);
          }
          if (result.reply) {
            const base = byPerson.get(result.reply.id)!,
              p = replies.get(base.speakerId) ?? {
                ...base,
                total: new Fraction(),
                speeches: 0,
                marks: [],
              };
            p.total = p.total.add(result.reply.score);
            p.speeches++;
            p.marks.push(result.reply.score);
            replies.set(base.speakerId, p);
          }
        }
      }
  for (const row of rows)
    row.opponentPoints = row.opponents.reduce(
      (sum, id) => sum + byTeam.get(id)!.points,
      0,
    );
  const compare = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
    b.points - a.points ||
    b.total.compare(a.total) ||
    (t.format === "BP"
      ? b.firsts - a.firsts ||
        b.seconds - a.seconds ||
        b.thirds - a.thirds ||
        b.opponentPoints - a.opponentPoints
      : b.margin.divide(b.played || 1).compare(a.margin.divide(a.played || 1)));
  rows.sort((a, b) => compare(a, b) || a.name.localeCompare(b.name));
  rows.forEach((row, i) => {
    row.rank = i && compare(rows[i - 1], row) === 0 ? rows[i - 1].rank : i + 1;
    row.tied =
      (i > 0 && compare(rows[i - 1], row) === 0) ||
      (i < rows.length - 1 && compare(row, rows[i + 1]) === 0);
  });
  function individual(
    input: typeof people,
    average: boolean,
  ): SpeakerStanding[] {
    const value = (row: (typeof people)[number]) =>
      average ? row.total.divide(row.speeches || 1) : row.total;
    const result = [...input]
      .filter((row) => row.speeches)
      .sort(
        (a, b) => value(b).compare(value(a)) || a.name.localeCompare(b.name),
      );
    return result.map((row, i) => {
      // Population standard deviation, as in Tabbycat's speaker metrics.
      const mean = row.total.divide(row.speeches).value(),
        variance =
          row.marks.reduce((sum, m) => sum + (m.value() - mean) ** 2, 0) /
          row.speeches;
      row.rank =
        i && value(result[i - 1]).compare(value(row)) === 0
          ? result[i - 1].rank
          : i + 1;
      return {
        speakerId: row.speakerId,
        name: row.name,
        team: row.team,
        rank: row.rank,
        score: value(row).value(),
        average: mean,
        stdev: Math.sqrt(variance),
        speeches: row.speeches,
      };
    });
  }
  return {
    teams: rows.map(({ total, margin, opponents: _opponents, ...row }) => ({
      ...row,
      speakerTotal: total.value(),
      averageMargin: margin.divide(row.played || 1).value(),
    })),
    speakers: individual(people, false),
    replies: individual([...replies.values()], true),
  };
}
export function histories(t: Tournament): Record<string, TeamHistory> {
  const result: Record<string, TeamHistory> = Object.fromEntries(
    t.teams.map((team) => [
      team.id,
      {
        positions: Array(t.format === "BP" ? 4 : 2).fill(0),
        government: 0,
        opponents: [],
        pullups: 0,
      },
    ]),
  );
  for (const round of t.rounds.filter((round) => round.status !== "draft"))
    for (const debate of round.debates)
      debate.teamIds.forEach((id, position) => {
        const h = result[id];
        h.positions[position]++;
        if (position === 0 || (t.format === "BP" && position === 2))
          h.government++;
        h.opponents.push(...debate.teamIds.filter((other) => other !== id));
        if (round.pullups.includes(id)) h.pullups++;
      });
  return result;
}
export function workspace(t: Tournament): Workspace {
  return {
    tournament: t,
    standings: standings(t),
    histories: histories(t),
    roundResults: t.rounds
      .filter((round) => round.stage === "preliminary")
      .flatMap((round) =>
        round.debates.flatMap((debate) =>
          debate.result
            ? countedResult(t, debate, debate.result.ballot).map((result) => ({
                roundId: round.id,
                debateId: debate.id,
                teamId: result.teamId,
                place: result.place,
                points:
                  t.format === "BP"
                    ? 4 - result.place
                    : Number(result.place === 1),
                speakerTotal: result.total.value(),
              }))
            : [],
        ),
      ),
  };
}
