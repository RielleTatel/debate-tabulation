import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Command, Id, Round, Tournament } from "../shared/types.js";
import {
  breakSize,
  breakSizeProblem,
  eliminationName,
  eliminationRoundCount,
  isFinal,
} from "../shared/types.js";
import { requireRule } from "./rules.js";
import { standings } from "./standings.js";
import { shuffled } from "./draw.js";
import { winningTeam } from "./scoring.js";

export function generateBreak(t: Tournament, command: Command) {
  requireRule(
    t.rounds.filter(
      (r) => r.stage === "preliminary" && r.status === "completed",
    ).length === t.prelimCount,
    "Complete every preliminary round before generating the break.",
  );
  requireRule(
    !t.rounds.some((r) => r.stage !== "preliminary" && r.status !== "draft"),
    "This break has released matchups. Review and retain it instead of replacing it.",
  );
  const size = breakSize(t);
  // Swing teams keep their standings rank but never break.
  const table = standings(t).teams.filter((row) => !row.swing);
  requireRule(
    table.length >= size,
    `A ${size}-team break needs ${size} teams that are not swing teams; ${table.length} are eligible.`,
  );
  const sharesRank = (i: number) =>
      (i > 0 && table[i - 1].rank === table[i].rank) ||
      table[i + 1]?.rank === table[i].rank,
    tied = table.slice(0, size).some((_, i) => sharesRank(i));
  requireRule(
    !tied || Array.isArray(command.seeds),
    "Resolve tied qualifiers or seeds explicitly and record a reason.",
    409,
  );
  const seeds =
    command.seeds === undefined
      ? table.slice(0, size).map((row) => row.teamId)
      : z.array(z.string().uuid()).length(size).parse(command.seeds);
  requireRule(
    new Set(seeds).size === size,
    `Choose ${size} distinct break teams.`,
  );
  requireRule(
    seeds.every((id) => table.some((row) => row.teamId === id)),
    "Swing teams cannot break.",
  );
  requireRule(
    seeds.every(
      (id, i) => table.find((row) => row.teamId === id)?.rank === table[i].rank,
    ),
    "Break order must respect untied standings; select freely only within an exact tie.",
  );
  const reason = tied
    ? z.string().trim().min(3).parse(command.reason)
    : typeof command.reason === "string"
      ? command.reason.trim()
      : "Generated from preliminary standings.";
  t.break = { seeds, reason, reviewRequired: false };
  t.rounds = t.rounds.filter((r) => r.stage === "preliminary");
}

export function setBreakSize(t: Tournament, command: Command) {
  const size = z.number().int().parse(command.breakSize);
  const problem = breakSizeProblem(t.format, size);
  requireRule(!problem, problem!);
  requireRule(
    !t.rounds.some((r) => r.stage !== "preliminary" && r.status !== "draft"),
    "The break size is fixed once an elimination draw is released.",
  );
  if (size === breakSize(t)) return;
  t.breakSize = size;
  // A break chosen for another size no longer applies.
  delete t.break;
  t.rounds = t.rounds.filter((r) => r.stage === "preliminary");
}

const nextPow2 = (n: number) => 2 ** Math.ceil(Math.log2(n));
// These folds follow Tabbycat's elimination draw generators: the strongest
// remaining team meets the weakest, and BP rooms take one team from each
// quarter of the list.
function fold<T>(items: T[]): T[][] {
  const half = items.length / 2,
    bottom = items.slice(half).reverse();
  return items.slice(0, half).map((item, i) => [item, bottom[i]]);
}
function fourWayFold(teams: Id[]): Id[][] {
  const n = teams.length / 4,
    pools = [0, 1, 2, 3].map((q) => {
      const pool = teams.slice(q * n, (q + 1) * n);
      return q % 2 ? pool.reverse() : pool;
    });
  return pools[0].map((_, i) => pools.map((pool) => pool[i]));
}
function advancing(t: Tournament, round: Round): Id[][] {
  return round.debates.map((d) =>
    t.format === "BP"
      ? d.result!.ballot.advancing!
      : [winningTeam(t, d, d.result!.ballot)],
  );
}
function nextRooms(t: Tournament, previous: Round) {
  if (previous.stage === "preliminary") {
    const seeds = t.break!.seeds,
      n = seeds.length;
    if (t.format === "AP") {
      // A partial first round brings the field down to a power of two.
      const byes = nextPow2(n) - n;
      return { byes: seeds.slice(0, byes), rooms: fold(seeds.slice(byes)) };
    }
    const byes = Number.isInteger(Math.log2(n / 4)) ? 0 : n / 3;
    return {
      byes: seeds.slice(0, byes),
      rooms: fourWayFold(seeds.slice(byes)),
    };
  }
  const through = advancing(t, previous),
    byes = previous.byes ?? [];
  if (t.format === "AP")
    return { byes: [], rooms: fold([...byes, ...through.flat()]) };
  if (byes.length) {
    const half = byes.length / 2,
      bottom = byes.slice(half).reverse();
    return {
      byes: [],
      rooms: byes
        .slice(0, half)
        .map((seed, i) => [seed, bottom[i], ...through[i]]),
    };
  }
  return { byes: [], rooms: fold(through).map((pairs) => pairs.flat()) };
}

export function generateKnockout(t: Tournament) {
  requireRule(
    t.status !== "completed",
    "This tournament already has a champion.",
  );
  requireRule(
    t.break && !t.break.reviewRequired,
    "Generate or review the break first.",
  );
  const existing = t.rounds.at(-1),
    replace = existing?.status === "draft";
  const previous = replace ? t.rounds.at(-2) : existing;
  requireRule(
    previous?.status === "completed",
    "Complete the current round before creating the next draw.",
  );
  requireRule(!isFinal(previous), "The final has already been played.");
  const { byes, rooms } = nextRooms(t, previous),
    played = t.rounds.filter(
      (r) => r.stage === "elimination" && !(replace && r === existing),
    ).length;
  const round: Round = {
    id: randomUUID(),
    index: t.rounds.length + (replace ? 0 : 1),
    stage: "elimination",
    name: eliminationName(
      eliminationRoundCount(t.format, t.break.seeds.length) - played - 1,
    ),
    ...(byes.length ? { byes } : {}),
    status: "draft",
    pointSnapshot: {},
    pullups: [],
    manualChanges: [],
    reviewRequired: false,
    debates: rooms.map((teamIds, i) => ({
      id: randomUUID(),
      room: `Room ${i + 1}`,
      teamIds: shuffled(teamIds),
      judgeIds: [],
      bracket: 0,
      motion: "",
      revisions: [],
    })),
  };
  if (replace) t.rounds[t.rounds.length - 1] = round;
  else t.rounds.push(round);
}
