import type { Command, Tournament } from "../shared/types.js";
import { generatePreliminary, updatePullups } from "./draw.js";
import { requireRule, setupCommand } from "./rules.js";
import { validateBallot, winningTeam } from "./scoring.js";
import { z } from "zod";
import { isDeepStrictEqual } from "node:util";
import type { Ballot } from "../shared/types.js";
import { generateBreak, generateKnockout, setBreakSize } from "./breaks.js";
import { isFinal } from "../shared/types.js";
import { feedbackAssignments, feedbackKey } from "../shared/judgeFeedback.js";
export function applyCommand(t: Tournament, command: Command) {
  if (command.type === "setJudgeBaseScore") {
    const judge = t.judges.find((item) => item.id === command.judgeId);
    requireRule(judge, "Judge not found.", 404);
    const score = z
      .number()
      .min(1)
      .max(10)
      .multipleOf(0.1)
      .nullable()
      .parse(command.score);
    if (score === null) delete judge.baseScore;
    else judge.baseScore = score;
    return;
  }
  if (
    command.type === "setJudgeFeedbackWeight" ||
    command.type === "confirmJudgeBreak"
  ) {
    const round = t.rounds.find((item) => item.id === command.roundId);
    requireRule(round && round.status !== "draft", "Select a released round.");
    if (command.type === "setJudgeFeedbackWeight") {
      round.judgeFeedbackWeight = z
        .number()
        .int()
        .min(0)
        .max(100)
        .parse(command.weight);
      return;
    }
    requireRule(
      round.status === "completed" && round.stage === "preliminary",
      "Select a completed preliminary round to confirm the judge break.",
    );
    const judgeIds = z.array(z.string().uuid()).min(1).parse(command.judgeIds);
    requireRule(
      new Set(judgeIds).size === judgeIds.length &&
        judgeIds.every((id) => t.judges.some((judge) => judge.id === id)),
      "Choose distinct registered judges.",
    );
    t.judgeBreak = { roundId: round.id, judgeIds };
    return;
  }
  if (command.type === "generateRound") {
    requireRule(
      t.status !== "completed",
      "This tournament already has a champion.",
    );
    if (
      t.rounds.filter(
        (r) => r.stage === "preliminary" && r.status === "completed",
      ).length === t.prelimCount
    )
      generateKnockout(t);
    else generatePreliminary(t, command.teamIds);
    return;
  }
  if (command.type === "generateBreak") {
    generateBreak(t, command);
    return;
  }
  if (command.type === "setBreakSize") {
    setBreakSize(t, command);
    return;
  }
  if (command.type === "reviewBreak") {
    requireRule(t.break, "Generate a break first.");
    t.break.reason += ` Review: ${z.string().trim().min(3).parse(command.reason)}`;
    t.break.reviewRequired = false;
    return;
  }
  if (
    [
      "assignDebate",
      "releaseRound",
      "unreleaseRound",
      "saveBallot",
      "confirmBallot",
      "completeRound",
      "reviewRound",
      "setMotion",
      "setOralist",
      "saveJudgeFeedback",
    ].includes(command.type)
  ) {
    const round = t.rounds.find((r) => r.id === command.roundId);
    requireRule(round, "Round not found.", 404);
    const debate = round.debates.find((d) => d.id === command.debateId);
    if (command.type === "assignDebate") {
      requireRule(
        round.status === "draft" && debate,
        "Only an unreleased draw can be edited.",
      );
      const ids = z.array(z.string().uuid()).parse(command.judgeIds);
      requireRule(
        new Set(ids).size === ids.length &&
          ids.every((id) => t.judges.some((j) => j.id === id)),
        "Select distinct registered judges.",
      );
      requireRule(
        !round.debates.some(
          (d) =>
            d.id !== debate.id && d.judgeIds.some((id) => ids.includes(id)),
        ),
        "A judge cannot be assigned to two rooms in the same round.",
      );
      debate.room = z.string().trim().min(1).max(160).parse(command.room);
      requireRule(
        !round.debates.some(
          (d) =>
            d.id !== debate.id &&
            d.room.toLowerCase() === debate.room.toLowerCase(),
        ),
        "Room labels must be distinct in each round.",
      );
      debate.judgeIds = ids;
      debate.chairId =
        typeof command.chairId === "string" ? command.chairId : ids[0];
      requireRule(
        !ids.length || ids.includes(debate.chairId!),
        "The chair must be an assigned judge.",
      );
      if (debate.oralistId && !ids.includes(debate.oralistId))
        delete debate.oralistId;
      if (typeof command.motion === "string")
        debate.motion = command.motion.trim();
      return;
    }
    if (command.type === "setMotion") {
      requireRule(debate, "Debate not found.", 404);
      debate.motion = z.string().max(20000).parse(command.motion).trim();
      return;
    }
    if (command.type === "reviewRound") {
      requireRule(
        round.status === "draft",
        "Only draft draws can be reviewed.",
      );
      round.manualChanges.push(
        `Review: ${z.string().trim().min(3).parse(command.reason)}`,
      );
      round.reviewRequired = false;
      return;
    }
    if (command.type === "releaseRound") {
      requireRule(
        round.status === "draft" && !round.reviewRequired,
        "Review this draft before releasing it.",
      );
      const judges = round.debates.flatMap((d) => d.judgeIds);
      requireRule(
        round.debates.every(
          (d) =>
            d.judgeIds.length % 2 === 1 &&
            d.chairId &&
            d.judgeIds.includes(d.chairId),
        ),
        "Assign one or an odd-numbered panel of judges, including a chair, to every room.",
      );
      requireRule(
        new Set(judges).size === judges.length,
        "A judge cannot be assigned to two rooms.",
      );
      round.status = "released";
      t.status = "running";
      return;
    }
    if (command.type === "unreleaseRound") {
      requireRule(
        round.status === "released",
        "Only a released draw that is not completed can be unreleased.",
      );
      requireRule(
        round.debates.every((d) => !d.draft && !d.result),
        "Ballots have been entered for this round, so its draw stays released.",
      );
      requireRule(
        !round.debates.some((d) => d.judgeFeedback?.length),
        "Judge feedback has been entered for this round, so its draw stays released.",
      );
      // The tournament stays running, so team membership remains fixed.
      round.status = "draft";
      round.manualChanges.push("Draw unreleased for changes");
      return;
    }
    if (command.type === "completeRound") {
      requireRule(
        round.status !== "draft" && round.debates.every((d) => d.result),
        "Confirm every debate result before completing this round.",
      );
      round.status = "completed";
      if (isFinal(round)) {
        t.status = "completed";
        t.winnerId = winningTeam(
          t,
          round.debates[0],
          round.debates[0].result!.ballot,
        );
      }
      return;
    }
    if (command.type === "setOralist" || command.type === "saveJudgeFeedback") {
      requireRule(
        debate && round.status !== "draft",
        "Release the draw before entering judge feedback.",
      );
      if (command.type === "setOralist") {
        const judgeId = z.string().uuid().parse(command.judgeId);
        requireRule(
          debate.judgeIds.includes(judgeId),
          "Choose a judge assigned to this room.",
        );
        if (judgeId === (debate.oralistId ?? debate.chairId)) return;
        requireRule(
          !debate.judgeFeedback?.some(
            (entry) => entry.kind === "team-to-oralist",
          ),
          "The oral adjudicator cannot change after team feedback is entered.",
        );
        debate.oralistId = judgeId;
        return;
      }
      const assignment = feedbackAssignments(debate).find(
        (entry) =>
          entry.kind === command.kind &&
          entry.sourceId === command.sourceId &&
          entry.judgeId === command.judgeId,
      );
      requireRule(assignment, "Choose a feedback assignment from this debate.");
      const score = z.number().int().min(1).max(10).parse(command.score);
      const comment = z
        .string()
        .trim()
        .max(2000)
        .parse(command.comment ?? "");
      const key = feedbackKey(assignment);
      const entries = (debate.judgeFeedback ??= []);
      const index = entries.findIndex((entry) => feedbackKey(entry) === key);
      const record = { ...assignment, score, comment };
      if (index < 0) entries.push(record);
      else entries[index] = record;
      return;
    }
    requireRule(
      debate && round.status !== "draft",
      "Release the draw before entering ballots.",
    );
    if (command.type === "saveBallot") {
      requireRule(
        command.ballot && typeof command.ballot === "object",
        "Enter a ballot.",
      );
      debate.draft = command.ballot as Ballot;
      return;
    }
    const ballot =
      (command.ballot as Ballot | undefined) ??
      debate.draft ??
      debate.result?.ballot;
    requireRule(ballot, "Enter a ballot before confirming.");
    validateBallot(t, round, debate, ballot);
    if (debate.result && isDeepStrictEqual(debate.result.ballot, ballot)) {
      delete debate.draft;
      return;
    }
    if (debate.result) {
      const reason = z.string().trim().min(3).parse(command.reason);
      debate.revisions.push({
        result: debate.result,
        reason,
        correctedAt: new Date().toISOString(),
      });
      for (const later of t.rounds.filter(
        (r) => r.index > round.index && r.status === "draft",
      ))
        later.reviewRequired = true;
      if (round.stage === "preliminary" && t.break)
        t.break.reviewRequired = true;
    }
    debate.result = {
      ballot,
      version: (debate.result?.version ?? 0) + 1,
      confirmedAt: new Date().toISOString(),
    };
    delete debate.draft;
    if (isFinal(round) && round.status === "completed")
      t.winnerId = winningTeam(t, debate, ballot);
    return;
  }
  if (command.type === "swapTeams") {
    const round = t.rounds.find((round) => round.id === command.roundId);
    requireRule(
      round && round.status === "draft",
      "Only an unreleased draw can be edited.",
    );
    requireRule(
      command.teamA !== command.teamB,
      "Select two different teams to swap.",
    );
    const first = round.debates.find((debate) =>
      debate.teamIds.includes(String(command.teamA)),
    );
    const second = round.debates.find((debate) =>
      debate.teamIds.includes(String(command.teamB)),
    );
    const outside = t.teams.find((team) => team.id === command.teamB);
    // A team outside the draw, such as a swing team, takes over a room.
    if (first && !second && outside) {
      const i = first.teamIds.indexOf(String(command.teamA));
      first.teamIds[i] = outside.id;
      round.pointSnapshot[outside.id] ??= 0;
      round.manualChanges.push(
        `Replaced ${t.teams.find((team) => team.id === command.teamA)!.name} with ${outside.name}`,
      );
      updatePullups(round);
      return;
    }
    requireRule(first && second, "Both teams must belong to this draw.");
    const i = first.teamIds.indexOf(String(command.teamA)),
      j = second.teamIds.indexOf(String(command.teamB));
    [first.teamIds[i], second.teamIds[j]] = [
      second.teamIds[j],
      first.teamIds[i],
    ];
    round.manualChanges.push(
      `Swapped ${t.teams.find((team) => team.id === command.teamA)!.name} and ${t.teams.find((team) => team.id === command.teamB)!.name}`,
    );
    updatePullups(round);
    return;
  }
  setupCommand(t, command);
}
