import type { Ballot, Debate, Round, Tournament } from "../shared/types.js";
import { isFinal, speechKeys } from "../shared/types.js";
import { requireRule } from "./rules.js";
function gcd(a: bigint, b: bigint): bigint {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
}
export class Fraction {
  readonly n: bigint;
  readonly d: bigint;
  constructor(n: bigint | number = 0, d: bigint | number = 1) {
    const a = BigInt(n),
      b = BigInt(d),
      factor = gcd(a, b);
    this.n = a / factor;
    this.d = b / factor;
  }
  add(b: Fraction) {
    return new Fraction(this.n * b.d + b.n * this.d, this.d * b.d);
  }
  subtract(b: Fraction) {
    return new Fraction(this.n * b.d - b.n * this.d, this.d * b.d);
  }
  divide(by: number) {
    return new Fraction(this.n, this.d * BigInt(by));
  }
  compare(b: Fraction) {
    const difference = this.n * b.d - b.n * this.d;
    return difference < 0n ? -1 : difference > 0n ? 1 : 0;
  }
  value() {
    return Number(this.n) / Number(this.d);
  }
}
const mark = (value: number) => new Fraction(Math.round(value * 2), 2);
const sum = (values: Fraction[]) =>
  values.reduce((a, b) => a.add(b), new Fraction());
function validMark(
  value: unknown,
  min: number,
  max: number,
  increment: number,
  label: string,
): asserts value is number {
  requireRule(
    typeof value === "number" &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max &&
      Number.isInteger(value / increment),
    `${label} must be ${min}–${max} in ${increment === 1 ? "whole" : "half"} points.`,
  );
}
// The teams a confirmed result sends forward: one winner, or the two
// advancing teams of a BP elimination room before the final.
export function advancingTeams(t: Tournament, d: Debate, b: Ballot): string[] {
  return b.advancing ?? [winningTeam(t, d, b)];
}
export function winningTeam(t: Tournament, d: Debate, b: Ballot): string {
  if (t.format === "BP") return b.winnerId ?? b.ranks![0];
  return d.teamIds
    .map((id) => ({
      id,
      votes: b.votes!.filter((v) => v.winnerId === id).length,
    }))
    .sort((a, b) => b.votes - a.votes)[0].id;
}
function validateVotes(d: Debate, b: Ballot) {
  requireRule(
    Array.isArray(b.votes) &&
      b.votes.every((v) => v && typeof v === "object") &&
      b.votes.length === d.judgeIds.length &&
      d.judgeIds.length % 2 === 1 &&
      new Set(b.votes.map((v) => v.judgeId)).size === d.judgeIds.length,
    "Enter one ballot for every assigned voting judge.",
  );
  requireRule(
    b.votes.every(
      (v) => d.judgeIds.includes(v.judgeId) && d.teamIds.includes(v.winnerId),
    ),
    "Each ballot needs an assigned judge and a team from this debate.",
  );
}
export function validateBallot(
  t: Tournament,
  round: Round,
  d: Debate,
  b: Ballot,
) {
  requireRule(
    b && typeof b === "object" && !Array.isArray(b),
    "Enter a ballot before confirming.",
  );
  if (round.stage !== "preliminary") {
    if (t.format === "AP") validateVotes(d, b);
    else if (isFinal(round))
      requireRule(d.teamIds.includes(b.winnerId ?? ""), "Select the champion.");
    else
      requireRule(
        Array.isArray(b.advancing) &&
          b.advancing.length === 2 &&
          new Set(b.advancing).size === 2 &&
          b.advancing.every((id) => d.teamIds.includes(id)),
        "Select the two teams that advance from this room.",
      );
    return;
  }
  requireRule(
    b.speakers && typeof b.speakers === "object",
    "Assign the substantive speakers.",
  );
  requireRule(
    b.iron === undefined ||
      (Array.isArray(b.iron) && b.iron.every((id) => d.teamIds.includes(id))),
    "Iron speeches must belong to teams in this debate.",
  );
  const people: string[] = [];
  for (const teamId of d.teamIds) {
    const team = t.teams.find((team) => team.id === teamId)!,
      ids = b.speakers[teamId],
      registered =
        Array.isArray(ids) &&
        ids.length === team.speakers.length &&
        ids.every((id) => team.speakers.some((s) => s.id === id));
    if (b.iron?.includes(teamId))
      requireRule(
        registered && new Set(ids).size === ids.length - 1,
        `One speaker must give two speeches for ${team.name}'s iron speech, with a different registered speaker in every other position.`,
      );
    else
      requireRule(
        registered && new Set(ids).size === ids.length,
        `Assign every registered speaker once for ${team.name}.`,
      );
    people.push(...speechKeys(ids));
  }
  if (t.format === "BP") {
    requireRule(
      Array.isArray(b.ranks) &&
        b.ranks.length === 4 &&
        new Set(b.ranks).size === 4 &&
        b.ranks.every((id) => d.teamIds.includes(id)),
      "Give each BP team a distinct first-to-fourth placement.",
    );
    requireRule(
      b.winnerId === undefined || b.winnerId === b.ranks[0],
      "A BP preliminary winner must agree with first place.",
    );
    requireRule(
      b.scores && Object.keys(b.scores).length === people.length,
      "Enter all eight substantive marks.",
    );
    for (const id of people)
      validMark(b.scores[id], 50, 100, 1, "BP speech marks");
    const totals = b.ranks.map((id) =>
      speechKeys(b.speakers![id]).reduce(
        (total, key) => total + b.scores![key],
        0,
      ),
    );
    requireRule(
      totals.every((value, i) => i === 0 || totals[i - 1] > value),
      "Team score totals must strictly agree with the BP placement order.",
    );
    return;
  }
  validateVotes(d, b);
  for (const vote of b.votes!) {
    requireRule(
      vote.scores && Object.keys(vote.scores).length === people.length,
      "Every AP judge needs six substantive marks.",
    );
    for (const id of people)
      validMark(vote.scores[id], 67, 83, 1, "AP substantive marks");
    for (const teamId of d.teamIds) {
      const reply = vote.replies?.[teamId];
      requireRule(
        reply && b.speakers[teamId].slice(0, 2).includes(reply.speakerId),
        "The AP reply must be delivered by the first or second substantive speaker.",
      );
      validMark(reply.score, 33.5, 41.5, 0.5, "AP reply marks");
    }
    const totals = d.teamIds.map((id) =>
      speechKeys(b.speakers![id]).reduce(
        (total, key) => total + vote.scores![key],
        vote.replies![id].score,
      ),
    );
    const winner = d.teamIds.indexOf(vote.winnerId);
    requireRule(
      totals[winner] > totals[1 - winner],
      "Each AP judge’s marks must give their declared winner the higher team total.",
    );
  }
  for (const id of d.teamIds)
    requireRule(
      b.votes!.every(
        (v) => v.replies![id].speakerId === b.votes![0].replies![id].speakerId,
      ),
      "All judges must record the same reply speaker for each team.",
    );
}
export function countedResult(t: Tournament, d: Debate, b: Ballot) {
  const winnerId = winningTeam(t, d, b);
  return d.teamIds.map((teamId) => {
    const people = b.speakers![teamId],
      keys = speechKeys(people),
      majority =
        t.format === "AP"
          ? b.votes!.filter((v) => v.winnerId === winnerId)
          : [];
    const speeches = keys.map((key, i) => ({
      id: people[i],
      score:
        t.format === "BP"
          ? mark(b.scores![key])
          : sum(majority.map((v) => mark(v.scores![key]))).divide(
              majority.length,
            ),
      duplicate: false,
    }));
    // As in Tabbycat, the lower of an iron person's two speeches is the
    // duplicate: it counts for the team but not in the speaker tab.
    const repeat = keys.findIndex((key, i) => key !== people[i]);
    if (repeat >= 0) {
      const first = people.indexOf(people[repeat]);
      speeches[
        speeches[first].score.compare(speeches[repeat].score) < 0
          ? first
          : repeat
      ].duplicate = true;
    }
    const reply =
      t.format === "AP"
        ? {
            id: majority[0].replies![teamId].speakerId,
            score: sum(
              majority.map((v) => mark(v.replies![teamId].score)),
            ).divide(majority.length),
          }
        : undefined;
    return {
      teamId,
      speeches,
      reply,
      total: sum([
        ...speeches.map((s) => s.score),
        ...(reply ? [reply.score] : []),
      ]),
      place:
        t.format === "BP"
          ? b.ranks!.indexOf(teamId) + 1
          : teamId === winnerId
            ? 1
            : 2,
    };
  });
}
