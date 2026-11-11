import { randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Round, Tournament } from "../shared/types.js";
import { breakSize } from "../shared/types.js";
import { requireRule } from "./rules.js";
import { histories, standings } from "./standings.js";

export function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Minimum-cost assignment. Rows are teams; columns are eligible room positions.
function assignment(cost: number[][]): number[] {
  const n = cost.length,
    u = Array(n + 1).fill(0),
    v = Array(n + 1).fill(0),
    p = Array(n + 1).fill(0),
    way = Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const min = Array(n + 1).fill(Infinity),
      used = Array(n + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity,
        j1 = 0;
      for (let j = 1; j <= n; j++)
        if (!used[j]) {
          const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < min[j]) {
            min[j] = cur;
            way[j] = j0;
          }
          if (min[j] < delta) {
            delta = min[j];
            j1 = j;
          }
        }
      for (let j = 0; j <= n; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else min[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0 !== 0);
  }
  const result = Array(n).fill(0);
  for (let j = 1; j <= n; j++) result[p[j] - 1] = j - 1;
  return result;
}

// Teams debating this round: every registered non-swing team unless the organizer
// lists the round's teams, which lets teams sit out and swing teams fill rooms.
export function generatePreliminary(t: Tournament, teamIds?: unknown): Round {
  const size = t.format === "BP" ? 4 : 2;
  const ids =
    teamIds === undefined
      ? t.teams.filter((team) => !team.swing).map((team) => team.id)
      : z.array(z.string()).parse(teamIds);
  requireRule(
    new Set(ids).size === ids.length &&
      ids.every((id) => t.teams.some((team) => team.id === id)),
    "Choose distinct registered teams for this round.",
  );
  const regular = t.teams.filter((team) => !team.swing).length;
  requireRule(
    regular >= breakSize(t),
    `Register at least ${breakSize(t)} teams that are not swing teams for the ${breakSize(t)}-team break; ${regular} are registered.`,
  );
  requireRule(
    ids.length >= 4 && ids.length % size === 0,
    `This round needs at least four teams and a ${t.format === "BP" ? "multiple of four" : "complete even number of"} teams; ${ids.length} selected. Add a swing team or change who debates.`,
  );
  const existing = t.rounds.at(-1);
  const replace = existing?.status === "draft";
  requireRule(
    !existing || existing.status === "completed" || replace,
    "Complete and confirm the current round before creating the next draw.",
  );
  const index = t.rounds.length + (replace ? 0 : 1);
  requireRule(
    index <= t.prelimCount,
    "All preliminary rounds have been generated. Generate the break next.",
  );
  const table = standings(t).teams;
  const points = Object.fromEntries(
    table.map((row) => [row.teamId, row.points]),
  );
  const history = histories(t);
  let rooms: string[][] = [];
  const levels: number[] = [];
  if (t.format === "BP") {
    const sorted = shuffled(ids).sort((a, b) => points[b] - points[a]);
    // WUDC "anywhere" pullups (Tabbycat _define_rooms_anywhere): every room in a
    // bracket accepts the bracket's own teams and the teams pulled up into it.
    const counts = new Map<number, number>();
    for (const id of sorted)
      counts.set(points[id], (counts.get(points[id]) ?? 0) + 1);
    const allowedPoints: Set<number>[] = [];
    let bracketPoints = new Set<number>(),
      level: number | undefined,
      size = 0,
      needed = 0;
    const closeBracket = () => {
      for (let i = 0; i < size / 4; i++) {
        allowedPoints.push(bracketPoints);
        levels.push(level!);
      }
    };
    for (const p of [...counts.keys()].sort((a, b) => b - a)) {
      let count = counts.get(p)!;
      if (needed < count) {
        if (needed) {
          bracketPoints.add(p);
          count -= needed;
          size += needed;
        }
        closeBracket();
        bracketPoints = new Set();
        level = undefined;
        size = 0;
      }
      bracketPoints.add(p);
      level ??= p;
      size += count;
      needed = (4 - (size % 4)) % 4;
    }
    closeBracket();
    rooms = Array.from({ length: sorted.length / 4 }, () => Array(4).fill(""));
    const rows = shuffled(sorted),
      slots = shuffled(
        sorted.map((_, i) => ({ room: Math.floor(i / 4), position: i % 4 })),
      );
    const maxPosition = Math.max(
      1,
      ...rows.flatMap((id) =>
        history[id].positions.map(
          (count) => (count - Math.min(...history[id].positions)) ** 4,
        ),
      ),
    );
    const pullupWeight = rows.length * maxPosition + 1;
    const costs = rows.map((id) =>
      slots.map((slot) => {
        if (!allowedPoints[slot.room].has(points[id])) return 1e100;
        const h = history[id];
        return (
          (h.positions[slot.position] - Math.min(...h.positions)) ** 4 +
          (points[id] < levels[slot.room] ? h.pullups * pullupWeight : 0)
        );
      }),
    );
    assignment(costs).forEach((column, i) => {
      const slot = slots[column];
      rooms[slot.room][slot.position] = rows[i];
    });
  } else {
    const score = Object.fromEntries(
      table.map((row) => [row.teamId, row.speakerTotal]),
    );
    const sorted = shuffled(ids).sort(
      (a, b) => points[b] - points[a] || score[b] - score[a],
    );
    const groups: string[][] = [];
    for (const id of sorted) {
      if (!groups.length || points[groups.at(-1)![0]] !== points[id])
        groups.push([]);
      groups.at(-1)!.push(id);
    }
    let pending: string | undefined;
    for (const original of groups) {
      const group = [...original];
      if (pending) {
        rooms.push([pending, group.shift()!]);
        pending = undefined;
      }
      if (group.length % 2) pending = group.pop();
      const half = group.length / 2;
      if (half) {
        const left = group.slice(0, half),
          right = group.slice(half);
        const costs = left.map((id, i) =>
          right.map(
            (opponent, j) =>
              (history[id].opponents.includes(opponent) ? (half + 1) ** 3 : 0) +
              Math.abs(i - j),
          ),
        );
        assignment(costs).forEach((j, i) => rooms.push([left[i], right[j]]));
      }
    }
    // Bubble an intermediate pairing into an adjacent room only when both win-bracket profiles remain intact.
    const conflict = (pair: string[]) =>
      Number(history[pair[0]].opponents.includes(pair[1]));
    const profile = (pair: string[]) =>
      pair
        .map((id) => points[id])
        .sort((a, b) => a - b)
        .join(",");
    for (let i = 0; i < rooms.length; i++)
      if (conflict(rooms[i])) {
        for (const j of [i - 1, i + 1].filter(
          (j) => j >= 0 && j < rooms.length,
        )) {
          for (const a of [0, 1])
            for (const b of [0, 1]) {
              const first = [...rooms[i]],
                second = [...rooms[j]];
              [first[a], second[b]] = [second[b], first[a]];
              if (
                profile(first) === profile(rooms[i]) &&
                profile(second) === profile(rooms[j]) &&
                conflict(first) + conflict(second) <
                  conflict(rooms[i]) + conflict(rooms[j])
              ) {
                rooms[i] = first;
                rooms[j] = second;
              }
            }
        }
      }
    rooms = rooms.map((pair) => {
      const [a, b] = pair;
      return history[a].government > history[b].government ||
        (history[a].government === history[b].government && randomInt(2))
        ? [b, a]
        : pair;
    });
    levels.push(
      ...rooms.map((pair) => Math.max(...pair.map((id) => points[id]))),
    );
  }
  const round: Round = {
    id: randomUUID(),
    index,
    stage: "preliminary",
    status: "draft",
    pointSnapshot: points,
    pullups: [],
    manualChanges: [],
    reviewRequired: false,
    debates: rooms.map((teamIds, i) => ({
      id: randomUUID(),
      room: `Room ${i + 1}`,
      teamIds,
      judgeIds: [],
      bracket: levels[i],
      motion: "",
      revisions: [],
    })),
  };
  updatePullups(round);
  if (replace) t.rounds[t.rounds.length - 1] = round;
  else t.rounds.push(round);
  return round;
}
export function updatePullups(round: Round) {
  round.pullups = round.debates.flatMap((debate) =>
    debate.teamIds.filter((id) => round.pointSnapshot[id] < debate.bracket),
  );
}
