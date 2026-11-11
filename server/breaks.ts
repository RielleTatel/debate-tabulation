import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Command, Round, Tournament } from "../shared/types.js";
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
  // Swing teams keep their standings rank but never break.
  const table = standings(t).teams.filter((row) => !row.swing);
  requireRule(
    table.length >= 4,
    "The break needs four teams that are not swing teams.",
  );
  const sharesRank = (i: number) =>
      (i > 0 && table[i - 1].rank === table[i].rank) ||
      table[i + 1]?.rank === table[i].rank,
    tied = table.slice(0, 4).some((_, i) => sharesRank(i));
  requireRule(
    !tied || Array.isArray(command.seeds),
    "Resolve tied qualifiers or seeds explicitly and record a reason.",
    409,
  );
  const seeds =
    command.seeds === undefined
      ? table.slice(0, 4).map((row) => row.teamId)
      : z.array(z.string().uuid()).length(4).parse(command.seeds);
  requireRule(new Set(seeds).size === 4, "Choose four distinct break teams.");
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

export function generateKnockout(t: Tournament) {
  requireRule(
    t.status !== "completed",
    "This tournament already has a champion.",
  );
  requireRule(
    t.break && !t.break.reviewRequired,
    "Generate or review the top-four break first.",
  );
  const existing = t.rounds.at(-1),
    replace = existing?.status === "draft";
  const previous = replace ? t.rounds.at(-2) : existing;
  requireRule(
    previous?.status === "completed",
    "Complete the current round before creating the next draw.",
  );
  requireRule(previous.stage !== "final", "The final has already been played.");
  const stage =
    t.format === "AP" && previous.stage === "preliminary"
      ? "semifinal"
      : "final";
  let rooms: string[][];
  if (t.format === "BP") rooms = [shuffled(t.break.seeds)];
  else if (stage === "semifinal")
    rooms = [
      [t.break.seeds[0], t.break.seeds[3]],
      [t.break.seeds[1], t.break.seeds[2]],
    ].map(shuffled);
  else
    rooms = [
      shuffled(
        previous.debates.map((d) => winningTeam(t, d, d.result!.ballot)),
      ),
    ];
  const round: Round = {
    id: randomUUID(),
    index: t.rounds.length + (replace ? 0 : 1),
    stage,
    status: "draft",
    pointSnapshot: {},
    pullups: [],
    manualChanges: [],
    reviewRequired: false,
    debates: rooms.map((teamIds, i) => ({
      id: randomUUID(),
      room: `Room ${i + 1}`,
      teamIds,
      judgeIds: [],
      bracket: 0,
      motion: "",
      revisions: [],
    })),
  };
  if (replace) t.rounds[t.rounds.length - 1] = round;
  else t.rounds.push(round);
}
