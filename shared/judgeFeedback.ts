import type {
  Debate,
  JudgeFeedbackAssignment,
  Round,
  Tournament,
} from "./types.js";

export function feedbackAssignments(debate: Debate): JudgeFeedbackAssignment[] {
  const chair = debate.chairId;
  if (!chair) return [];
  const oralist = debate.oralistId ?? chair;
  const assignments: JudgeFeedbackAssignment[] = debate.teamIds.map((team) => ({
    kind: "team-to-oralist",
    sourceId: team,
    judgeId: oralist,
  }));
  for (const panellist of debate.judgeIds) {
    if (panellist === chair) continue;
    assignments.push(
      { kind: "panellist-to-chair", sourceId: panellist, judgeId: chair },
      { kind: "chair-to-panellist", sourceId: chair, judgeId: panellist },
    );
  }
  return assignments;
}

export const feedbackKey = ({
  kind,
  sourceId,
  judgeId,
}: JudgeFeedbackAssignment) => `${kind}:${sourceId}:${judgeId}`;

export const feedbackDirections = {
  "team-to-oralist": {
    label: "Team to oral adjudicator",
    prompt:
      "Rate how clearly the judge explained the result, weighed the key clashes, and represented both sides.",
  },
  "panellist-to-chair": {
    label: "Panellist to chair",
    prompt:
      "Rate how the chair included the panel, managed disagreement, and justified the decision.",
  },
  "chair-to-panellist": {
    label: "Chair to panellist",
    prompt:
      "Rate the panellist’s reasoning, comparisons, and contribution to the discussion.",
  },
};

export const judgeScoreScale = [
  "1 · No coherent assessment",
  "2 · Serious misunderstandings",
  "3 · Major gaps in reasoning",
  "4 · Important issues missed",
  "5 · Basic assessment",
  "6 · Some sound comparisons",
  "7 · Clear and generally sound",
  "8 · Thorough and well justified",
  "9 · Precise and insightful",
  "10 · Exceptional",
];

export function feedbackByJudge(rounds: Round[]) {
  const byJudge = new Map<string, { team: number[]; panel: number[] }>();
  for (const round of rounds) {
    if (round.status === "draft") continue;
    for (const debate of round.debates)
      for (const entry of debate.judgeFeedback ?? []) {
        const scores = byJudge.get(entry.judgeId) ?? { team: [], panel: [] };
        scores[entry.kind === "team-to-oralist" ? "team" : "panel"].push(
          entry.score,
        );
        byJudge.set(entry.judgeId, scores);
      }
  }
  return byJudge;
}

const total = (scores: number[]) =>
  scores.reduce((sum, score) => sum + score, 0);
export const averageFeedback = (scores: number[]) =>
  scores.length ? total(scores) / scores.length : undefined;

export function judgeStandings(
  tournament: Tournament,
  through: Round | undefined,
) {
  const rounds = through
    ? tournament.rounds.slice(
        0,
        tournament.rounds.findIndex((round) => round.id === through.id) + 1,
      )
    : [];
  const feedback = feedbackByJudge(rounds);
  const weight = through?.judgeFeedbackWeight ?? 100;
  const rows = tournament.judges.map((judge) => {
    const { team, panel } = feedback.get(judge.id) ?? { team: [], panel: [] };
    const count = team.length + panel.length;
    const sum = total(team) + total(panel);
    const base =
      judge.baseScore === undefined
        ? undefined
        : Math.round(judge.baseScore * 10);
    // Preserve exact ties when the averages have different denominators.
    const rating = count
      ? base === undefined
        ? { numerator: sum, denominator: count }
        : {
            numerator: base * (100 - weight) * count + 10 * weight * sum,
            denominator: 1000 * count,
          }
      : base === undefined
        ? undefined
        : { numerator: base, denominator: 10 };
    return {
      judge,
      rating,
      count,
      team,
      panel,
      feedbackAverage: count ? sum / count : undefined,
    };
  });
  const compare = (a: (typeof rows)[number], b: (typeof rows)[number]) => {
    if (!a.rating) return b.rating ? 1 : 0;
    if (!b.rating) return -1;
    return (
      b.rating.numerator * a.rating.denominator -
      a.rating.numerator * b.rating.denominator
    );
  };
  rows.sort(
    (a, b) => compare(a, b) || a.judge.name.localeCompare(b.judge.name),
  );
  let rank = 0;
  return rows.map((row, index) => {
    if (index === 0 || compare(rows[index - 1], row)) rank = index + 1;
    return {
      ...row,
      rank: row.rating ? rank : undefined,
      overall: row.rating
        ? row.rating.numerator / row.rating.denominator
        : undefined,
    };
  });
}
