import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Command, Tournament } from "../shared/types.js";
export function requireRule(
  condition: unknown,
  message: string,
  status = 400,
): asserts condition {
  if (!condition) throw Object.assign(new Error(message), { status });
}
export const tournamentInput = z.object({
  name: z.string().trim().min(1).max(160),
  format: z.enum(["BP", "AP"]),
  prelimCount: z.number().int().positive(),
});
export function newTournament(input: unknown): Tournament {
  const value = tournamentInput.parse(input);
  const id = randomUUID();
  return {
    ...value,
    id,
    slug: `${
      value.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "tournament"
    }-${id.slice(0, 8)}`,
    version: 0,
    ruleVersion:
      value.format === "BP"
        ? "wudc-2027-floor-1"
        : "uadc-2025-tabbycat-2.12.1-floor-1",
    status: "setup",
    teams: [],
    judges: [],
    rounds: [],
    createdAt: new Date().toISOString(),
  };
}
const nameValue = (value: unknown) =>
  z.string().trim().min(1).max(160).parse(value);
export function setupCommand(t: Tournament, command: Command) {
  switch (command.type) {
    case "configure": {
      const name = nameValue(command.name);
      const count = z.number().int().positive().parse(command.prelimCount);
      requireRule(
        t.status === "setup" || count === t.prelimCount,
        "The preliminary schedule is fixed after the tournament starts.",
      );
      t.name = name;
      t.prelimCount = count;
      return;
    }
    case "addTeam": {
      const swing = command.swing === true;
      requireRule(
        t.status === "setup" || swing,
        "Team membership is fixed after the first draw is released. Add a swing team to fill a room instead.",
      );
      const name = nameValue(command.name);
      requireRule(
        !t.teams.some((team) => team.name.toLowerCase() === name.toLowerCase()),
        "Choose a distinct team name.",
      );
      const speakers = z
        .array(z.string().trim().min(1).max(160))
        .length(t.format === "BP" ? 2 : 3)
        .parse(command.speakers);
      t.teams.push({
        id: randomUUID(),
        name,
        institution:
          typeof command.institution === "string"
            ? command.institution.trim().slice(0, 160)
            : "",
        speakers: speakers.map((name) => ({ id: randomUUID(), name })),
        ...(swing ? { swing } : {}),
      });
      // A swing team joins a draw only when chosen, so a draft can stay.
      if (t.status === "setup" && !swing) t.rounds = [];
      return;
    }
    case "editTeam": {
      const team = t.teams.find((team) => team.id === command.teamId);
      requireRule(team, "Team not found.", 404);
      const name = nameValue(command.name);
      requireRule(
        !t.teams.some(
          (other) =>
            other.id !== team.id &&
            other.name.toLowerCase() === name.toLowerCase(),
        ),
        "Choose a distinct team name.",
      );
      const speakers = z
        .array(z.string().trim().min(1).max(160))
        .length(team.speakers.length)
        .parse(command.speakers);
      team.name = name;
      team.institution =
        typeof command.institution === "string"
          ? command.institution.trim().slice(0, 160)
          : "";
      team.speakers.forEach((speaker, index) => {
        speaker.name = speakers[index];
      });
      return;
    }
    case "removeTeam": {
      requireRule(
        t.status === "setup",
        "Team membership is fixed after the first draw is released.",
      );
      requireRule(
        t.teams.some((team) => team.id === command.teamId),
        "Team not found.",
        404,
      );
      t.teams = t.teams.filter((team) => team.id !== command.teamId);
      t.rounds = [];
      return;
    }
    case "addJudge":
      t.judges.push({ id: randomUUID(), name: nameValue(command.name) });
      return;
    case "editJudge": {
      const judge = t.judges.find((judge) => judge.id === command.judgeId);
      requireRule(judge, "Judge not found.", 404);
      judge.name = nameValue(command.name);
      return;
    }
    case "removeJudge": {
      requireRule(
        !t.judgeBreak?.judgeIds.includes(String(command.judgeId)),
        "This judge is in the confirmed adjudicator break.",
      );
      requireRule(
        !t.rounds.some((round) =>
          round.debates.some((debate) =>
            debate.judgeIds.includes(String(command.judgeId)),
          ),
        ),
        "This judge is already assigned to a debate.",
      );
      t.judges = t.judges.filter((judge) => judge.id !== command.judgeId);
      return;
    }
    default:
      requireRule(false, "Unknown tournament operation.");
  }
}
