import { afterAll, beforeAll, describe, expect, test } from "vitest";
import request from "supertest";
import { database, migrate } from "../server/db.js";
import { provisionOrganizer } from "../server/auth.js";
import { createApp } from "../server/app.js";
import type {
  Ballot,
  Debate,
  Format,
  PublicPage,
  Tournament,
  Workspace,
} from "../shared/types.js";
import { breakSize, isFinal } from "../shared/types.js";
import { judgeStandings } from "../shared/judgeFeedback.js";

const pool = database(
  process.env.TEST_DATABASE_URL ??
    "postgresql://floor@127.0.0.1:55432/floor_test",
);
const app = createApp(pool, {
  secret: "acceptance-only-secret-at-least-32-characters",
});
const agent = request.agent(app);
async function send(
  t: Tournament,
  command: Record<string, unknown>,
): Promise<Workspace> {
  const response = await agent
    .post(`/api/tournaments/${t.id}/commands`)
    .send({ version: t.version, ...command });
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return response.body as Workspace;
}
async function event(format: Format, count: number, prelimCount = 3) {
  let t = (
    await agent
      .post("/api/tournaments")
      .send({ name: `${format} ${count} teams`, format, prelimCount })
  ).body.tournament as Tournament;
  for (let i = 0; i < count; i++)
    t = (
      await send(t, {
        type: "addTeam",
        name: `Team ${i + 1}`,
        speakers: Array.from(
          { length: format === "BP" ? 2 : 3 },
          (_, j) => `Speaker ${i + 1}-${j + 1}`,
        ),
      })
    ).tournament;
  for (let i = 0; i < count; i++)
    t = (await send(t, { type: "addJudge", name: `Judge ${i + 1}` }))
      .tournament;
  return t;
}
async function released(format: Format, panel = false, prelimCount = 1) {
  let t = await event(format, 4, prelimCount);
  t = (await send(t, { type: "generateRound" })).tournament;
  let offset = 0;
  for (const [i, debate] of t.rounds[0].debates.entries()) {
    const judgeIds = t.judges
      .slice(offset, offset + (panel && i === 0 ? 3 : 1))
      .map((judge) => judge.id);
    offset += judgeIds.length;
    t = (
      await send(t, {
        type: "assignDebate",
        roundId: t.rounds[0].id,
        debateId: debate.id,
        room: debate.room,
        judgeIds,
        chairId: judgeIds[0],
        motion: "This House would expand access to education.",
      })
    ).tournament;
  }
  return (await send(t, { type: "releaseRound", roundId: t.rounds[0].id }))
    .tournament;
}
function exampleBallot(
  t: Tournament,
  roundIndex: number,
  debateIndex: number,
): Ballot {
  const debate = t.rounds[roundIndex].debates[debateIndex];
  const speakers = Object.fromEntries(
    debate.teamIds.map((id) => [
      id,
      t.teams.find((team) => team.id === id)!.speakers.map((s) => s.id),
    ]),
  );
  if (t.rounds[roundIndex].stage !== "preliminary")
    return t.format === "BP"
      ? isFinal(t.rounds[roundIndex])
        ? { winnerId: debate.teamIds[0] }
        : { advancing: debate.teamIds.slice(0, 2) }
      : {
          votes: debate.judgeIds.map((judgeId) => ({
            judgeId,
            winnerId: debate.teamIds[0],
          })),
        };
  if (t.format === "BP")
    return {
      speakers,
      ranks: debate.teamIds,
      scores: Object.fromEntries(
        Object.values(speakers)
          .flat()
          .map((id, i) => [id, [80, 80, 78, 77, 75, 75, 73, 72][i]]),
      ),
    };
  return {
    speakers,
    votes: debate.judgeIds.map((judgeId) => ({
      judgeId,
      winnerId: debate.teamIds[0],
      scores: Object.fromEntries(
        debate.teamIds.flatMap((id, index) =>
          speakers[id].map((person) => [person, index === 0 ? 75 : 74]),
        ),
      ),
      replies: Object.fromEntries(
        debate.teamIds.map((id, index) => [
          id,
          { speakerId: speakers[id][0], score: index === 0 ? 38 : 37 },
        ]),
      ),
    })),
  };
}
async function assignAndRelease(t: Tournament) {
  const round = t.rounds.at(-1)!;
  for (const [i, debate] of round.debates.entries())
    t = (
      await send(t, {
        type: "assignDebate",
        roundId: round.id,
        debateId: debate.id,
        room: debate.room,
        judgeIds: [t.judges[i].id],
      })
    ).tournament;
  return (await send(t, { type: "releaseRound", roundId: round.id }))
    .tournament;
}
async function confirmAndComplete(t: Tournament) {
  const round = t.rounds.at(-1)!,
    index = t.rounds.length - 1;
  for (const [i, debate] of round.debates.entries())
    t = (
      await send(t, {
        type: "confirmBallot",
        roundId: round.id,
        debateId: debate.id,
        ballot: exampleBallot(t, index, i),
      })
    ).tournament;
  return (await send(t, { type: "completeRound", roundId: round.id }))
    .tournament;
}
beforeAll(async () => {
  const name = (await pool.query("SELECT current_database() AS name")).rows[0]
    .name as string;
  if (!name.endsWith("_test"))
    throw new Error("Acceptance tests require a database ending in _test.");
  await migrate(pool);
  await pool.query("TRUNCATE tournaments,organizers,session");
  await provisionOrganizer(
    pool,
    "organizer@example.test",
    "acceptance-password-only",
  );
  const login = await agent.post("/api/auth/login").send({
    email: "organizer@example.test",
    password: "acceptance-password-only",
  });
  if (login.status !== 200)
    throw new Error("Could not provision the acceptance organizer session.");
});

describe("preliminary draws", () => {
  test("BP pullups prefer teams with fewer earlier pullups before position balance", async () => {
    let t = await event("BP", 8, 3);
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await confirmAndComplete(await assignAndRelease(t));
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await assignAndRelease(t);
    const round = t.rounds[1];
    for (const [i, debate] of round.debates.entries()) {
      const idsAt = (points: number) =>
        debate.teamIds.filter((id) => round.pointSnapshot[id] === points);
      const high = idsAt(debate.bracket),
        low = idsAt(debate.bracket - 1);
      const ranks =
        debate.bracket === 3
          ? [high[1], low[1], low[0], high[0]]
          : [low[0], high[0], high[1], low[1]];
      const ballot = exampleBallot(t, 1, i);
      ballot.ranks = ranks;
      ballot.scores = Object.fromEntries(
        ranks.flatMap((id, j) =>
          ballot.speakers![id].map((person, k) => [
            person,
            [
              [80, 80],
              [78, 77],
              [75, 75],
              [73, 72],
            ][j][k],
          ]),
        ),
      );
      t = (
        await send(t, {
          type: "confirmBallot",
          roundId: round.id,
          debateId: debate.id,
          ballot,
        })
      ).tournament;
    }
    t = (await send(t, { type: "completeRound", roundId: round.id }))
      .tournament;
    const before = (await agent.get(`/api/tournaments/${t.id}`))
      .body as Workspace;
    const candidates = before.standings.teams
      .filter((row) => row.points === 3)
      .map((row) => row.teamId);
    expect(candidates).toHaveLength(4);
    const preferred = candidates.filter(
      (id) => before.histories[id].pullups === 0,
    );
    expect(preferred).toHaveLength(2);
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(
      new Set(t.rounds[2].pullups.filter((id) => candidates.includes(id))),
    ).toEqual(new Set(preferred));
  });
  test("BP pullups may join any room of the bracket above, not only its lowest room", async () => {
    let t = await event("BP", 24, 3);
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await confirmAndComplete(await assignAndRelease(t));
    // Six teams on each of 3, 2, 1 and 0 points: the 3-point bracket spans two
    // rooms and needs two pullups from the 2-point bracket.
    let pulledIntoTopRoom = false;
    for (let attempt = 0; attempt < 12 && !pulledIntoTopRoom; attempt++) {
      t = (await send(t, { type: "generateRound" })).tournament;
      const round = t.rounds[1];
      const top = round.debates.filter((debate) => debate.bracket === 3);
      expect(top).toHaveLength(2);
      const pullups = top.flatMap((debate) =>
        debate.teamIds.filter((id) => round.pointSnapshot[id] === 2),
      );
      expect(pullups).toHaveLength(2);
      expect(new Set(pullups)).toEqual(
        new Set(round.pullups.filter((id) => pullups.includes(id))),
      );
      pulledIntoTopRoom = top[0].teamIds.some((id) => pullups.includes(id));
    }
    expect(pulledIntoTopRoom).toBe(true);
  });
  test("AP balances unequal side histories and avoids a feasible repeat", async () => {
    let t = await released("AP", false, 2);
    const first = t.rounds[0];
    for (const [i, debate] of first.debates.entries()) {
      const ballot = exampleBallot(t, 0, i);
      if (i === 1) {
        const [a, b] = debate.teamIds;
        ballot.votes![0].winnerId = b;
        for (const id of ballot.speakers![a]) ballot.votes![0].scores![id] = 74;
        for (const id of ballot.speakers![b]) ballot.votes![0].scores![id] = 75;
        ballot.votes![0].replies![a].score = 37;
        ballot.votes![0].replies![b].score = 38;
      }
      t = (
        await send(t, {
          type: "confirmBallot",
          roundId: first.id,
          debateId: debate.id,
          ballot,
        })
      ).tournament;
    }
    t = (await send(t, { type: "completeRound", roundId: first.id }))
      .tournament;
    const before = (await agent.get(`/api/tournaments/${t.id}`))
      .body as Workspace;
    t = (await send(t, { type: "generateRound" })).tournament;
    for (const debate of t.rounds[1].debates) {
      expect(before.histories[debate.teamIds[0]].government).toBe(0);
      expect(before.histories[debate.teamIds[1]].government).toBe(1);
      expect(before.histories[debate.teamIds[0]].opponents).not.toContain(
        debate.teamIds[1],
      );
    }
  });
  test("AP resolves two odd win brackets with one intermediate debate", async () => {
    let t = await event("AP", 10, 2);
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await confirmAndComplete(await assignAndRelease(t));
    t = (await send(t, { type: "generateRound" })).tournament;
    const round = t.rounds[1];
    expect(round.debates).toHaveLength(5);
    expect(new Set(round.debates.flatMap((d) => d.teamIds)).size).toBe(10);
    expect(
      round.debates.filter(
        (d) =>
          round.pointSnapshot[d.teamIds[0]] !==
          round.pointSnapshot[d.teamIds[1]],
      ),
    ).toHaveLength(1);
  });
  test("a larger BP field fills every position once and accepts a team swap", async () => {
    let t = await event("BP", 12);
    t = (await send(t, { type: "generateRound" })).tournament;
    const round = t.rounds[0];
    expect(round.debates).toHaveLength(3);
    expect(
      new Set(round.debates.flatMap((debate) => debate.teamIds)).size,
    ).toBe(12);
    const [first, second] = round.debates;
    const a = first.teamIds[0],
      b = second.teamIds[1];
    t = (
      await send(t, {
        type: "swapTeams",
        roundId: round.id,
        teamA: a,
        teamB: b,
      })
    ).tournament;
    expect(t.rounds[0].debates[0].teamIds[0]).toBe(b);
    expect(t.rounds[0].debates[1].teamIds[1]).toBe(a);
    expect(t.rounds[0].manualChanges).toHaveLength(1);
  });
});
afterAll(async () => {
  await pool.end();
});

describe("organizer access", () => {
  test("a configured frontend origin can sign in while other origins cannot", async () => {
    const proxied = createApp(pool, {
      secret: "acceptance-only-secret-at-least-32-characters",
      origin: "https://floor.example.test",
    });
    const allowed = await request(proxied)
      .post("/api/auth/login")
      .set("Origin", "https://floor.example.test")
      .send({
        email: "organizer@example.test",
        password: "acceptance-password-only",
      });
    expect(allowed.status).toBe(200);
    const denied = await request(proxied)
      .post("/api/auth/login")
      .set("Origin", "https://other.example.test")
      .send({
        email: "organizer@example.test",
        password: "acceptance-password-only",
      });
    expect(denied.status).toBe(403);
  });
  test("a public viewer cannot write tournament data", async () => {
    expect(
      (
        await request(app)
          .post("/api/tournaments")
          .send({ name: "Private event", format: "BP", prelimCount: 3 })
      ).status,
    ).toBe(401);
  });
  test("wrong credentials do not create a session", async () => {
    const anonymous = request.agent(app);
    expect(
      (
        await anonymous
          .post("/api/auth/login")
          .send({ email: "organizer@example.test", password: "wrong" })
      ).status,
    ).toBe(401);
    expect((await anonymous.get("/api/auth/session")).status).toBe(401);
  });
  test("the provisioned organizer can sign in and retrieve their session", async () => {
    expect(
      (
        await agent.post("/api/auth/login").send({
          email: "organizer@example.test",
          password: "acceptance-password-only",
        })
      ).status,
    ).toBe(200);
    expect((await agent.get("/api/auth/session")).body.organizer.email).toBe(
      "organizer@example.test",
    );
  });
});

describe("tournament setup", () => {
  test("an organizer can create and retrieve a saved tournament with separate team rosters", async () => {
    const created = await agent
      .post("/api/tournaments")
      .send({ name: "Campus Open", format: "BP", prelimCount: 3 });
    expect(created.status).toBe(201);
    const id = created.body.tournament.id as string;
    const added = await agent.post(`/api/tournaments/${id}/commands`).send({
      version: created.body.tournament.version,
      type: "addTeam",
      name: "North",
      institution: "Campus",
      speakers: ["Ada", "Bea"],
    });
    expect(added.status).toBe(200);
    const loaded = await agent.get(`/api/tournaments/${id}`);
    expect(loaded.body.tournament.teams[0]).toMatchObject({
      name: "North",
      speakers: [{ name: "Ada" }, { name: "Bea" }],
    });
    expect((await agent.get("/api/tournaments")).body.tournaments).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id, name: "Campus Open" }),
      ]),
    );
  });
});

describe("tournament deletion", () => {
  test("deleting a tournament removes its workspace, list entry and shared page but not other events", async () => {
    const doomed = await released("BP"),
      kept = await event("AP", 4);
    const deleted = await agent
      .delete(`/api/tournaments/${doomed.id}`)
      .send({});
    expect(deleted.status, JSON.stringify(deleted.body)).toBe(200);
    expect((await agent.get(`/api/tournaments/${doomed.id}`)).status).toBe(404);
    expect((await request(app).get(`/api/public/${doomed.slug}`)).status).toBe(
      404,
    );
    const ids = (await agent.get("/api/tournaments")).body.tournaments.map(
      (t: { id: string }) => t.id,
    );
    expect(ids).not.toContain(doomed.id);
    expect(ids).toContain(kept.id);
    expect(
      (await agent.get(`/api/tournaments/${kept.id}`)).body.tournament.teams,
    ).toEqual(kept.teams);
    expect(
      (await agent.delete(`/api/tournaments/${doomed.id}`).send({})).status,
    ).toBe(404);
  });
  test("a public viewer cannot delete a tournament", async () => {
    const t = await event("BP", 4);
    expect(
      (await request(app).delete(`/api/tournaments/${t.id}`).send({})).status,
    ).toBe(401);
    expect((await agent.get(`/api/tournaments/${t.id}`)).status).toBe(200);
  });
});

describe("unreleasing a draw", () => {
  test("a released draw without ballots returns to a private draft that can be regenerated", async () => {
    const t = await released("BP");
    const round = t.rounds[0];
    const back = await send(t, { type: "unreleaseRound", roundId: round.id });
    const draft = back.tournament.rounds[0];
    expect(draft.status).toBe("draft");
    expect(draft.debates.map((d) => d.judgeIds)).toEqual(
      round.debates.map((d) => d.judgeIds),
    );
    expect(draft.manualChanges.at(-1)).toMatch(/unreleased/i);
    expect(
      ((await request(app).get(`/api/public/${t.slug}`)).body as PublicPage)
        .rounds,
    ).toEqual([]);
    const again = await send(back.tournament, { type: "generateRound" });
    expect(again.tournament.rounds).toHaveLength(1);
    expect(again.tournament.rounds[0].id).not.toBe(round.id);
    expect(
      (
        await agent.post(`/api/tournaments/${t.id}/commands`).send({
          version: again.tournament.version,
          type: "addTeam",
          name: "Late regular",
          speakers: ["A", "B"],
        })
      ).status,
    ).toBe(400);
  });
  test.each(["saved", "confirmed", "completed"] as const)(
    "a draw with a %s ballot cannot be unreleased",
    async (stage) => {
      let t = await released("BP");
      const round = t.rounds[0];
      if (stage === "saved")
        t = (
          await send(t, {
            type: "saveBallot",
            roundId: round.id,
            debateId: round.debates[0].id,
            ballot: { speakers: {} },
          })
        ).tournament;
      else
        t = (
          await send(t, {
            type: "confirmBallot",
            roundId: round.id,
            debateId: round.debates[0].id,
            ballot: exampleBallot(t, 0, 0),
          })
        ).tournament;
      if (stage === "completed")
        t = (await send(t, { type: "completeRound", roundId: round.id }))
          .tournament;
      const res = await agent.post(`/api/tournaments/${t.id}/commands`).send({
        version: t.version,
        type: "unreleaseRound",
        roundId: round.id,
      });
      expect(res.status, JSON.stringify(res.body)).toBe(400);
      expect(
        (await agent.get(`/api/tournaments/${t.id}`)).body.tournament.rounds[0]
          .status,
      ).toBe(stage === "completed" ? "completed" : "released");
    },
  );
});

describe("swing teams", () => {
  const swing = (t: Tournament, name: string) =>
    send(t, {
      type: "addTeam",
      name,
      swing: true,
      speakers: Array.from(
        { length: t.format === "BP" ? 2 : 3 },
        (_, j) => `${name} speaker ${j + 1}`,
      ),
    });
  function apBallot(
    t: Tournament,
    debate: Debate,
    winnerId: string,
    marks: Record<string, number>,
  ): Ballot {
    const speakers = Object.fromEntries(
      debate.teamIds.map((id) => [
        id,
        t.teams.find((team) => team.id === id)!.speakers.map((s) => s.id),
      ]),
    );
    return {
      speakers,
      votes: debate.judgeIds.map((judgeId) => ({
        judgeId,
        winnerId,
        scores: Object.fromEntries(
          debate.teamIds.flatMap((id) =>
            speakers[id].map((person) => [person, marks[id]]),
          ),
        ),
        replies: Object.fromEntries(
          debate.teamIds.map((id) => [
            id,
            { speakerId: speakers[id][0], score: id === winnerId ? 38 : 37 },
          ]),
        ),
      })),
    };
  }
  test("a swing team fills the room of a registered team that opts out of a round", async () => {
    let t = await event("AP", 4, 2);
    t = (await swing(t, "Swing One")).tournament;
    const swingTeam = t.teams.find((team) => team.name === "Swing One")!;
    expect(swingTeam.swing).toBe(true);
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(t.rounds[0].debates.flatMap((d) => d.teamIds).sort()).toEqual(
      t.teams
        .filter((team) => !team.swing)
        .map((team) => team.id)
        .sort(),
    );
    t = await confirmAndComplete(await assignAndRelease(t));
    const absent = t.teams[0].id,
      present = t.teams.slice(1).map((team) => team.id);
    t = (await send(t, { type: "generateRound", teamIds: present })).tournament;
    expect(t.rounds[1].debates.flatMap((d) => d.teamIds).sort()).toEqual(
      [...present].sort(),
    );
    t = await confirmAndComplete(await assignAndRelease(t));
    const ws = (await agent.get(`/api/tournaments/${t.id}`)).body as Workspace;
    const row = (id: string) =>
      ws.standings.teams.find((value) => value.teamId === id)!;
    expect(row(absent)).toMatchObject({ played: 1, swing: false });
    expect(row(swingTeam.id)).toMatchObject({ played: 1, swing: true });
    expect(ws.standings.speakers.some((s) => s.team === "Swing One")).toBe(
      true,
    );
    const shared = (await request(app).get(`/api/public/${t.slug}`))
      .body as PublicPage;
    expect(
      shared.standings.teams.find((value) => value.teamId === swingTeam.id)
        ?.swing,
    ).toBe(true);
  });
  test("a swing team keeps its leaderboard rank while the break skips it", async () => {
    let t = await event("AP", 4, 1);
    t = (await swing(t, "Swing Two")).tournament;
    const [sitsOut, ...rest] = t.teams
      .filter((team) => !team.swing)
      .map((team) => team.id);
    const s = t.teams.find((team) => team.swing)!.id;
    t = (await send(t, { type: "generateRound", teamIds: [...rest, s] }))
      .tournament;
    t = await assignAndRelease(t);
    const round = t.rounds[0];
    let beatenBySwing = "",
      otherWinner = "",
      otherLoser = "";
    for (const debate of round.debates) {
      let winnerId: string, marks: Record<string, number>;
      if (debate.teamIds.includes(s)) {
        beatenBySwing = debate.teamIds.find((id) => id !== s)!;
        winnerId = s;
        marks = { [s]: 76, [beatenBySwing]: 74 };
      } else {
        [otherWinner, otherLoser] = debate.teamIds;
        winnerId = otherWinner;
        marks = { [otherWinner]: 75, [otherLoser]: 73 };
      }
      t = (
        await send(t, {
          type: "confirmBallot",
          roundId: round.id,
          debateId: debate.id,
          ballot: apBallot(t, debate, winnerId, marks),
        })
      ).tournament;
    }
    t = (await send(t, { type: "completeRound", roundId: round.id }))
      .tournament;
    const ws = await send(t, { type: "generateBreak" });
    expect(ws.standings.teams.map((row) => [row.teamId, row.rank])).toEqual([
      [s, 1],
      [otherWinner, 2],
      [beatenBySwing, 3],
      [otherLoser, 4],
      [sitsOut, 5],
    ]);
    expect(ws.tournament.break!.seeds).toEqual([
      otherWinner,
      beatenBySwing,
      otherLoser,
      sitsOut,
    ]);
    expect(
      (
        await agent.post(`/api/tournaments/${t.id}/commands`).send({
          version: ws.tournament.version,
          type: "generateBreak",
          seeds: [s, otherWinner, beatenBySwing, otherLoser],
          reason: "Attempt to seed the swing team",
        })
      ).status,
    ).toBe(400);
  });
  test("a swing team added after the draft replaces a no-show team in its room", async () => {
    let t = await event("AP", 4, 2);
    t = (await send(t, { type: "generateRound" })).tournament;
    const draft = t.rounds[0],
      [room] = draft.debates,
      noShow = room.teamIds[1];
    t = (
      await send(t, {
        type: "assignDebate",
        roundId: draft.id,
        debateId: room.id,
        room: "Hall A",
        judgeIds: [t.judges[0].id],
      })
    ).tournament;
    t = (await swing(t, "Late Swing")).tournament;
    const late = t.teams.find((team) => team.name === "Late Swing")!.id;
    t = (
      await send(t, {
        type: "swapTeams",
        roundId: draft.id,
        teamA: noShow,
        teamB: late,
      })
    ).tournament;
    const replaced = t.rounds[0].debates[0];
    expect(replaced.teamIds).toEqual([room.teamIds[0], late]);
    expect(replaced).toMatchObject({
      room: "Hall A",
      judgeIds: [t.judges[0].id],
    });
    expect(t.rounds[0].debates.flatMap((d) => d.teamIds).includes(noShow)).toBe(
      false,
    );
    expect(t.rounds[0].manualChanges.at(-1)).toBe(
      `Replaced ${t.teams.find((team) => team.id === noShow)!.name} with Late Swing`,
    );
  });
  test("a swing team can join after a draw is released without resetting rounds", async () => {
    const t = await released("BP");
    const ws = await swing(t, "Late Swing");
    expect(ws.tournament.rounds).toHaveLength(1);
    expect(ws.tournament.rounds[0].status).toBe("released");
    expect(ws.tournament.teams.at(-1)).toMatchObject({
      name: "Late Swing",
      swing: true,
    });
    expect(
      (
        await agent.post(`/api/tournaments/${t.id}/commands`).send({
          version: ws.tournament.version,
          type: "addTeam",
          name: "Late regular",
          speakers: ["A", "B"],
        })
      ).status,
    ).toBe(400);
  });
  test("a swing team added at registration completes a short field", async () => {
    let t = await event("BP", 7);
    t = (await swing(t, "Setup Swing")).tournament;
    const all = t.teams.map((team) => team.id);
    const attempt = (teamIds?: string[]) =>
      agent
        .post(`/api/tournaments/${t.id}/commands`)
        .send({ version: t.version, type: "generateRound", teamIds });
    expect((await attempt()).status).toBe(400);
    expect(
      (await attempt([...all.slice(1), "00000000-0000-4000-8000-000000000000"]))
        .status,
    ).toBe(400);
    expect((await attempt([...all.slice(1), all[1]])).status).toBe(400);
    const drawn = await send(t, { type: "generateRound", teamIds: all });
    expect(drawn.tournament.rounds[0].debates).toHaveLength(2);
    expect(
      drawn.tournament.rounds[0].debates.flatMap((d) => d.teamIds).sort(),
    ).toEqual([...all].sort());
  });
  test("swing teams do not count toward the four teams the break needs", async () => {
    let t = await event("AP", 3);
    t = (await swing(t, "Fourth Swing")).tournament;
    expect(
      (
        await agent.post(`/api/tournaments/${t.id}/commands`).send({
          version: t.version,
          type: "generateRound",
          teamIds: t.teams.map((team) => team.id),
        })
      ).status,
    ).toBe(400);
  });
});

describe("iron-person speeches", () => {
  function registered(t: Tournament, debate: Debate) {
    return Object.fromEntries(
      debate.teamIds.map((id) => [
        id,
        t.teams.find((team) => team.id === id)!.speakers.map((s) => s.id),
      ]),
    );
  }
  test.each([
    [80, 76, 80],
    [74, 79, 79],
  ])(
    "a BP iron speech counts both marks for the team while the speaker tab keeps the higher (%i, %i)",
    async (first, second, kept) => {
      const t = await released("BP");
      const debate = t.rounds[0].debates[0],
        speakers = registered(t, debate),
        og = debate.teamIds[0],
        [iron, absent] = speakers[og];
      speakers[og] = [iron, iron];
      const scores: Record<string, number> = {
        [iron]: first,
        [`${iron}:iron`]: second,
      };
      [72, 71, 70, 69, 68, 67].forEach((mark, i) => {
        scores[debate.teamIds.slice(1).flatMap((id) => speakers[id])[i]] = mark;
      });
      const result = await send(t, {
        type: "confirmBallot",
        roundId: t.rounds[0].id,
        debateId: debate.id,
        ballot: { speakers, iron: [og], ranks: debate.teamIds, scores },
      });
      expect(
        result.standings.teams.find((row) => row.teamId === og)?.speakerTotal,
      ).toBe(first + second);
      expect(
        result.standings.speakers.find((row) => row.speakerId === iron),
      ).toMatchObject({ score: kept, speeches: 1 });
      expect(
        result.standings.speakers.some((row) => row.speakerId === absent),
      ).toBe(false);
    },
  );
  test("an AP iron speech is judged by majority averages and still allows the reply", async () => {
    const t = await released("AP", true);
    const debate = t.rounds[0].debates[0],
      speakers = registered(t, debate),
      [government, opposition] = debate.teamIds,
      [iron, second, absent] = speakers[government];
    speakers[government] = [iron, second, iron];
    const marks = [
      [76, 75, 73],
      [78, 75, 74],
      [70, 70, 80],
    ];
    const ballot: Ballot = {
      speakers,
      iron: [government],
      votes: marks.map((m, i) => ({
        judgeId: debate.judgeIds[i],
        winnerId: i < 2 ? government : opposition,
        scores: {
          [iron]: m[0],
          [second]: m[1],
          [`${iron}:iron`]: m[2],
          ...Object.fromEntries(
            speakers[opposition].map((id) => [id, i < 2 ? 72 : 78]),
          ),
        },
        replies: {
          [government]: { speakerId: iron, score: 38 },
          [opposition]: { speakerId: speakers[opposition][0], score: 37 },
        },
      })),
    };
    const result = await send(t, {
      type: "confirmBallot",
      roundId: t.rounds[0].id,
      debateId: debate.id,
      ballot,
    });
    expect(
      result.standings.teams.find((row) => row.teamId === government),
    ).toMatchObject({ wins: 1, speakerTotal: 77 + 75 + 73.5 + 38 });
    expect(
      result.standings.speakers.find((row) => row.speakerId === iron),
    ).toMatchObject({ score: 77, speeches: 1 });
    expect(
      result.standings.replies.find((row) => row.speakerId === iron)?.score,
    ).toBe(38);
    expect(
      result.standings.speakers.some((row) => row.speakerId === absent),
    ).toBe(false);
  });
  test.each([
    [
      "a repeated speaker without the iron toggle",
      false,
      (a: string, b: string) => [a, a],
      "Assign every registered speaker once",
    ],
    [
      "the iron toggle without a repeated speaker",
      true,
      (a: string, b: string) => [a, b],
      "One speaker must give two speeches",
    ],
  ])("BP ballots reject %s", async (_label, toggle, order, error) => {
    const t = await released("BP");
    const debate = t.rounds[0].debates[0],
      speakers = registered(t, debate),
      og = debate.teamIds[0],
      [a, b] = speakers[og];
    speakers[og] = order(a, b);
    const scores = Object.fromEntries(
      Object.values(speakers)
        .flat()
        .map((id, i) => [id, 80 - i]),
    );
    scores[`${a}:iron`] = 70;
    const response = await agent
      .post(`/api/tournaments/${t.id}/commands`)
      .send({
        version: t.version,
        type: "confirmBallot",
        roundId: t.rounds[0].id,
        debateId: debate.id,
        ballot: {
          speakers,
          ...(toggle ? { iron: [og] } : {}),
          ranks: debate.teamIds,
          scores,
        },
      });
    expect(response.status).toBe(400);
    expect(response.body.error).toContain(error);
  });
  test("an AP team cannot have one speaker give all three speeches", async () => {
    const t = await released("AP");
    const debate = t.rounds[0].debates[0],
      speakers = registered(t, debate),
      government = debate.teamIds[0],
      iron = speakers[government][0];
    speakers[government] = [iron, iron, iron];
    const response = await agent
      .post(`/api/tournaments/${t.id}/commands`)
      .send({
        version: t.version,
        type: "saveBallot",
        roundId: t.rounds[0].id,
        debateId: debate.id,
        ballot: { speakers, iron: [government] },
      });
    expect(response.status).toBe(200);
    const confirm = await agent.post(`/api/tournaments/${t.id}/commands`).send({
      version: response.body.tournament.version,
      type: "confirmBallot",
      roundId: t.rounds[0].id,
      debateId: debate.id,
      ballot: { speakers, iron: [government] },
    });
    expect(confirm.status).toBe(400);
    expect(confirm.body.error).toContain("One speaker must give two speeches");
  });
});

describe("confirmed scoring", () => {
  test("exact AP means distinguish reply ranks even when display rounding ties them", async () => {
    let t = await event("AP", 4, 1);
    for (let i = t.judges.length; i < 202; i++)
      t = (await send(t, { type: "addJudge", name: `Panel judge ${i + 1}` }))
        .tournament;
    t = (await send(t, { type: "generateRound" })).tournament;
    const round = t.rounds[0];
    for (const [i, d] of round.debates.entries())
      t = (
        await send(t, {
          type: "assignDebate",
          roundId: round.id,
          debateId: d.id,
          room: d.room,
          judgeIds: t.judges
            .slice(i === 0 ? 0 : 201, i === 0 ? 201 : 202)
            .map((j) => j.id),
        })
      ).tournament;
    t = (await send(t, { type: "releaseRound", roundId: round.id })).tournament;
    const d = t.rounds[0].debates[0],
      ballot = exampleBallot(t, 0, 0),
      [a, b] = d.teamIds;
    for (const [i, vote] of ballot.votes!.entries()) {
      if (i === 0) vote.replies![a].score = 38.5;
      if (i >= 101) {
        vote.winnerId = b;
        for (const person of ballot.speakers![a]) vote.scores![person] = 67;
        for (const person of ballot.speakers![b]) vote.scores![person] = 83;
        vote.replies![a].score = 33.5;
        vote.replies![b].score = 41.5;
      }
    }
    // A's reply mean is 38 + 0.5/101. B's is 37; make another valid debate's reply 38.
    const data = await send(t, {
      type: "confirmBallot",
      roundId: round.id,
      debateId: d.id,
      ballot,
    });
    t = data.tournament;
    const other = t.rounds[0].debates[1],
      otherBallot = exampleBallot(t, 0, 1);
    const result = await send(t, {
      type: "confirmBallot",
      roundId: round.id,
      debateId: other.id,
      ballot: otherBallot,
    });
    const higher = result.standings.replies.find(
      (row) => row.speakerId === ballot.speakers![a][0],
    )!;
    const lower = result.standings.replies.find(
      (row) => row.speakerId === otherBallot.speakers![other.teamIds[0]][0],
    )!;
    expect(higher.score.toFixed(2)).toBe(lower.score.toFixed(2));
    expect(higher.score).toBeGreaterThan(lower.score);
    expect(higher.rank).toBeLessThan(lower.rank);
    expect(
      result.tournament.rounds[0].debates[0].result!.ballot.votes,
    ).toHaveLength(201);
  });
  test("BP agreed placements award 3/2/1/0 and speech totals to the right people", async () => {
    let t = await released("BP");
    const debate = t.rounds[0].debates[0];
    const speakers = Object.fromEntries(
      debate.teamIds.map((id) => [
        id,
        t.teams.find((team) => team.id === id)!.speakers.map((s) => s.id),
      ]),
    );
    const marks = [80, 80, 78, 77, 75, 75, 73, 72];
    const scores = Object.fromEntries(
      Object.values(speakers)
        .flat()
        .map((id, i) => [id, marks[i]]),
    );
    const result = await send(t, {
      type: "confirmBallot",
      roundId: t.rounds[0].id,
      debateId: debate.id,
      ballot: { speakers, ranks: debate.teamIds, scores },
    });
    expect(result.roundResults.map((row) => row.speakerTotal)).toEqual([
      160, 155, 150, 145,
    ]);
    expect(result.standings.teams.map((row) => row.points)).toEqual([
      3, 2, 1, 0,
    ]);
    expect(result.standings.teams.map((row) => row.speakerTotal)).toEqual([
      160, 155, 150, 145,
    ]);
    expect(
      result.standings.speakers.filter((row) => row.score === 80),
    ).toHaveLength(2);
  });
  test("the speaker tab reports each speaker's average and population standard deviation", async () => {
    let t = await event("BP", 4, 2);
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await confirmAndComplete(await assignAndRelease(t));
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await assignAndRelease(t);
    const ballot = exampleBallot(t, 1, 0);
    ballot.scores = Object.fromEntries(
      Object.values(ballot.speakers!)
        .flat()
        .map((id, i) => [id, [79, 76, 74, 71, 70, 69, 68, 67][i]]),
    );
    const result = await send(t, {
      type: "confirmBallot",
      roundId: t.rounds[1].id,
      debateId: t.rounds[1].debates[0].id,
      ballot,
    });
    const first = t.rounds[0].debates[0].result!.ballot.scores!;
    expect(result.standings.speakers).toHaveLength(8);
    for (const row of result.standings.speakers) {
      const [a, b] = [first[row.speakerId], ballot.scores[row.speakerId]];
      expect(row).toMatchObject({ score: a + b, average: (a + b) / 2 });
      expect(row.stdev).toBeCloseTo(Math.abs(a - b) / 2, 10);
    }
  });
  test("AP counts only majority judges for both teams and includes each reply once", async () => {
    const t = await released("AP", true);
    const debate = t.rounds[0].debates[0],
      [government, opposition] = debate.teamIds;
    const speakers = Object.fromEntries(
      debate.teamIds.map((id) => [
        id,
        t.teams.find((team) => team.id === id)!.speakers.map((s) => s.id),
      ]),
    );
    const examples = [
      {
        g: [75, 75, 75],
        o: [74, 74, 74],
        gr: 38,
        or: 37,
        winnerId: government,
      },
      {
        g: [77, 75, 76],
        o: [74, 75, 74],
        gr: 39,
        or: 37.5,
        winnerId: government,
      },
      {
        g: [67, 67, 67],
        o: [83, 83, 83],
        gr: 33.5,
        or: 41.5,
        winnerId: opposition,
      },
    ];
    const ballot: Ballot = {
      speakers,
      votes: examples.map((example, i) => ({
        judgeId: debate.judgeIds[i],
        winnerId: example.winnerId,
        scores: Object.fromEntries([
          ...speakers[government].map((id, i) => [id, example.g[i]]),
          ...speakers[opposition].map((id, i) => [id, example.o[i]]),
        ]),
        replies: {
          [government]: {
            speakerId: speakers[government][0],
            score: example.gr,
          },
          [opposition]: {
            speakerId: speakers[opposition][0],
            score: example.or,
          },
        },
      })),
    };
    const result = await send(t, {
      type: "confirmBallot",
      roundId: t.rounds[0].id,
      debateId: debate.id,
      ballot,
    });
    expect(
      result.standings.teams.find((row) => row.teamId === government),
    ).toMatchObject({ wins: 1, speakerTotal: 265, averageMargin: 5.25 });
    expect(
      result.standings.teams.find((row) => row.teamId === opposition),
    ).toMatchObject({ wins: 0, speakerTotal: 259.75, averageMargin: -5.25 });
    expect(
      result.standings.speakers.find(
        (row) => row.speakerId === speakers[government][0],
      )?.score,
    ).toBe(76);
    expect(
      result.standings.replies.find(
        (row) => row.speakerId === speakers[government][0],
      )?.score,
    ).toBe(38.5);
    expect(
      result.tournament.rounds[0].debates[0].result?.ballot.votes,
    ).toHaveLength(3);
    expect(result.roundResults.map((row) => row.speakerTotal)).toEqual([
      265, 259.75,
    ]);
    for (const [kind, expected] of [
      ["teams", "265"],
      ["speakers", "76"],
      ["replies", "38.5"],
      ["results", "259.75"],
    ]) {
      const csv = await agent.get(`/api/tournaments/${t.id}/export/${kind}`);
      expect(csv.status).toBe(200);
      expect(csv.headers["content-type"]).toContain("text/csv");
      expect(csv.text).toContain(`"${expected}"`);
    }
  });
});

test("judge feedback follows room assignments and stays private", async () => {
  let t = await released("AP", true);
  const round = t.rounds[0];
  const debate = round.debates[0];
  const [chair, panellist] = debate.judgeIds;
  const context = { roundId: round.id, debateId: debate.id };
  t = (await send(t, { type: "setOralist", ...context, judgeId: panellist }))
    .tournament;
  const teamFeedback = {
    type: "saveJudgeFeedback",
    ...context,
    kind: "team-to-oralist",
    sourceId: debate.teamIds[0],
    judgeId: panellist,
    comment: "Clear oral adjudication",
  };
  const invalidTarget = await agent
    .post(`/api/tournaments/${t.id}/commands`)
    .send({ ...teamFeedback, version: t.version, score: 7, judgeId: chair });
  expect(invalidTarget.status).toBe(400);
  const invalidScore = await agent
    .post(`/api/tournaments/${t.id}/commands`)
    .send({ ...teamFeedback, version: t.version, score: 11 });
  expect(invalidScore.status).toBe(400);
  t = (await send(t, { ...teamFeedback, score: 7 })).tournament;
  t = (await send(t, { ...teamFeedback, score: 8 })).tournament;
  t = (
    await send(t, {
      type: "saveJudgeFeedback",
      ...context,
      kind: "panellist-to-chair",
      sourceId: panellist,
      judgeId: chair,
      score: 9,
    })
  ).tournament;
  t = (
    await send(t, {
      type: "saveJudgeFeedback",
      ...context,
      kind: "chair-to-panellist",
      sourceId: chair,
      judgeId: panellist,
      score: 6,
    })
  ).tournament;
  const locked = await agent
    .post(`/api/tournaments/${t.id}/commands`)
    .send({ type: "unreleaseRound", roundId: round.id, version: t.version });
  expect(locked.status).toBe(400);
  const saved = await agent.get(`/api/tournaments/${t.id}`);
  expect(
    saved.body.tournament.rounds[0].debates[0].judgeFeedback.map(
      (entry: { score: number }) => entry.score,
    ),
  ).toEqual([8, 9, 6]);
  const audience = await request(app).get(`/api/public/${t.slug}`);
  expect(audience.body.rounds[0].debates[0]).not.toHaveProperty(
    "judgeFeedback",
  );
  expect(audience.body.rounds[0].debates[0]).not.toHaveProperty("oralistId");
  t = (
    await send(t, { type: "setJudgeBaseScore", judgeId: panellist, score: 8.5 })
  ).tournament;
  const unrated = debate.judgeIds[2];
  t = (
    await send(t, { type: "setJudgeBaseScore", judgeId: unrated, score: 6.3 })
  ).tournament;
  t = (
    await send(t, {
      type: "setJudgeFeedbackWeight",
      roundId: round.id,
      weight: 60,
    })
  ).tournament;
  const standings = judgeStandings(t, t.rounds[0]);
  expect(
    standings
      .slice(0, 3)
      .map(({ judge, rank, overall }) => [judge.id, rank, overall]),
  ).toEqual([
    [chair, 1, 9],
    [panellist, 2, 7.6],
    [unrated, 3, 6.3],
  ]);
  const premature = await agent.post(`/api/tournaments/${t.id}/commands`).send({
    type: "confirmJudgeBreak",
    version: t.version,
    roundId: round.id,
    judgeIds: [panellist],
  });
  expect(premature.status).toBe(400);
  t = await confirmAndComplete(t);
  t = (
    await send(t, {
      type: "confirmJudgeBreak",
      roundId: round.id,
      judgeIds: [panellist],
    })
  ).tournament;
  expect(t.judgeBreak).toEqual({ roundId: round.id, judgeIds: [panellist] });
  expect(
    (await request(app).get(`/api/public/${t.slug}`)).body,
  ).not.toHaveProperty("judgeBreak");
  const exportPath = `/api/tournaments/${t.id}/export/complete`;
  const exported = await agent.get(exportPath).expect(200);
  expect(exported.headers["content-type"]).toMatch(/^application\/json/);
  const disposition = exported.headers["content-disposition"];
  expect(disposition).toMatch(/^attachment;/);
  expect(disposition).toContain(`${t.slug}-complete.json`);
  expect(exported.body).toEqual({ formatVersion: 1, tournament: t });
  await request(app).get(exportPath).expect(401);
});

describe("shared public page", () => {
  test("an incomplete ballot stays private and actual speech order controls reply eligibility", async () => {
    let t = await released("AP");
    const round = t.rounds[0],
      d = round.debates[0];
    t = (
      await send(t, {
        type: "saveBallot",
        roundId: round.id,
        debateId: d.id,
        ballot: { speakers: {}, votes: [] },
      })
    ).tournament;
    const draft = (await agent.get(`/api/tournaments/${t.id}`))
      .body as Workspace;
    expect(draft.standings.teams.every((row) => row.played === 0)).toBe(true);
    expect(draft.tournament.rounds[0].debates[0].draft).toBeTruthy();
    const exported = await agent
      .get(`/api/tournaments/${t.id}/export/complete`)
      .expect(200);
    expect(exported.body.tournament.rounds[0].debates[0].draft).toEqual({
      speakers: {},
      votes: [],
    });
    expect(
      JSON.stringify((await request(app).get(`/api/public/${t.slug}`)).body),
    ).not.toMatch(/"draft"|"ballot"|"revisions"/);
    const ballot = exampleBallot(t, 0, 0);
    for (const id of d.teamIds) {
      const people = ballot.speakers![id];
      [people[0], people[2]] = [people[2], people[0]];
      ballot.votes![0].replies![id].speakerId = people[0];
    }
    const saved = await send(t, {
      type: "confirmBallot",
      roundId: round.id,
      debateId: d.id,
      ballot,
    });
    expect(saved.tournament.rounds[0].debates[0].draft).toBeUndefined();
    expect(
      saved.standings.replies.find(
        (row) => row.speakerId === ballot.speakers![d.teamIds[0]][0],
      )?.score,
    ).toBe(38);
    t = saved.tournament;
    const team = t.teams.find((team) => team.id === d.teamIds[0])!;
    const ids = team.speakers.map((person) => person.id);
    const renamed = await send(t, {
      type: "editTeam",
      teamId: team.id,
      name: "Corrected team",
      institution: "Corrected college",
      speakers: ["Corrected first", "Corrected second", "Corrected third"],
    });
    expect(
      renamed.tournament.teams
        .find((value) => value.id === team.id)!
        .speakers.map((person) => person.id),
    ).toEqual(ids);
    expect(
      renamed.standings.speakers.find((row) => row.speakerId === ids[0])?.name,
    ).toBe("Corrected first");
    t = renamed.tournament;
    for (const [i, debate] of t.rounds[0].debates.entries())
      t = (
        await send(t, {
          type: "setMotion",
          roundId: round.id,
          debateId: debate.id,
          motion: `Selected AP motion ${i + 1}`,
        })
      ).tournament;
    const other = t.rounds[0].debates[1];
    t = (
      await send(t, {
        type: "confirmBallot",
        roundId: round.id,
        debateId: other.id,
        ballot: exampleBallot(t, 0, 1),
      })
    ).tournament;
    t = (await send(t, { type: "completeRound", roundId: round.id }))
      .tournament;
    expect(
      (
        await request(app).get(`/api/public/${t.slug}`)
      ).body.rounds[0].debates.map(
        (debate: { motion: string }) => debate.motion,
      ),
    ).toEqual(["Selected AP motion 1", "Selected AP motion 2"]);
  });
  test("only released draws and completed-round results become public", async () => {
    let t = await event("BP", 4, 1);
    expect(
      (await request(app).get(`/api/public/${t.slug}`)).body.rounds,
    ).toEqual([]);
    t = (await send(t, { type: "generateRound" })).tournament;
    const round = t.rounds[0],
      debate = round.debates[0];
    t = (
      await send(t, {
        type: "assignDebate",
        roundId: round.id,
        debateId: debate.id,
        room: "Lecture hall",
        judgeIds: [t.judges[0].id],
      })
    ).tournament;
    t = (await send(t, { type: "releaseRound", roundId: round.id })).tournament;
    const speakers = Object.fromEntries(
      debate.teamIds.map((id) => [
        id,
        t.teams.find((team) => team.id === id)!.speakers.map((s) => s.id),
      ]),
    );
    const marks = [80, 80, 78, 77, 75, 75, 73, 72];
    const ballot = {
      speakers,
      ranks: debate.teamIds,
      scores: Object.fromEntries(
        Object.values(speakers)
          .flat()
          .map((id, i) => [id, marks[i]]),
      ),
    };
    t = (
      await send(t, {
        type: "confirmBallot",
        roundId: round.id,
        debateId: debate.id,
        ballot,
      })
    ).tournament;
    let response = await request(app).get(`/api/public/${t.slug}`);
    expect(response.body.rounds).toHaveLength(1);
    expect(response.body.rounds[0].debates[0].result).toBeUndefined();
    expect(
      response.body.standings.teams.every(
        (row: { points: number }) => row.points === 0,
      ),
    ).toBe(true);
    t = (await send(t, { type: "completeRound", roundId: round.id }))
      .tournament;
    response = await request(app).get(`/api/public/${t.slug}`);
    expect(
      response.body.standings.teams.map(
        (row: { points: number }) => row.points,
      ),
    ).toEqual([3, 2, 1, 0]);
    expect(response.body.standings.speakers).toEqual([]);
    expect(JSON.stringify(response.body)).not.toMatch(
      /"draft"|"revisions"|"ballot"|"scores"/,
    );
    const csv = await agent.get(`/api/tournaments/${t.id}/export/teams`);
    expect(csv.status).toBe(200);
    expect(csv.text).toContain("Speaker total");
    expect(csv.text).toContain("160");
  });
});

describe("championship progression", () => {
  test("AP resolves tied seeds explicitly and advances semifinal winners to a champion", async () => {
    let t = await confirmAndComplete(await released("AP"));
    const tied = await agent
      .post(`/api/tournaments/${t.id}/commands`)
      .send({ version: t.version, type: "generateBreak" });
    expect(tied.status).toBe(409);
    const table = (await agent.get(`/api/tournaments/${t.id}`)).body.standings;
    const seeds = table.teams.map((row: { teamId: string }) => row.teamId);
    t = (
      await send(t, {
        type: "generateBreak",
        seeds,
        reason: "Resolved tied seeds by drawing lots.",
      })
    ).tournament;
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(t.rounds[1].name).toBe("Semifinals");
    expect(new Set(t.rounds[1].debates[0].teamIds)).toEqual(
      new Set([seeds[0], seeds[3]]),
    );
    expect(new Set(t.rounds[1].debates[1].teamIds)).toEqual(
      new Set([seeds[1], seeds[2]]),
    );
    t = await confirmAndComplete(await assignAndRelease(t));
    const winners = t.rounds[1].debates.map(
      (d) => d.result!.ballot.votes![0].winnerId,
    );
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(new Set(t.rounds[2].debates[0].teamIds)).toEqual(new Set(winners));
    t = await confirmAndComplete(await assignAndRelease(t));
    expect(t.status).toBe("completed");
    const page = (await request(app).get(`/api/public/${t.slug}`)).body;
    expect(page.champion).toBe(
      t.teams.find((team) => team.id === t.winnerId)!.name,
    );
    expect(page.standings.speakers).toHaveLength(12);
    expect(
      page.standings.speakers.every(
        (row: { speeches: number }) => row.speeches === 1,
      ),
    ).toBe(true);
    expect(page.standings.replies).toHaveLength(4);
  });
});

describe("configurable break size", () => {
  // Plays every preliminary round, then breaks in standings order.
  async function broken(format: Format, count: number, size: number) {
    let t = await event(format, count, 1);
    t = (await send(t, { type: "setBreakSize", breakSize: size })).tournament;
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await confirmAndComplete(await assignAndRelease(t));
    const table = (await agent.get(`/api/tournaments/${t.id}`)).body
      .standings as Workspace["standings"];
    const seeds = table.teams.slice(0, size).map((row) => row.teamId);
    t = (
      await send(t, {
        type: "generateBreak",
        seeds,
        reason: "Tied seeds resolved by drawing lots.",
      })
    ).tournament;
    return { t, seeds };
  }
  const teams = (t: Tournament, round: number) =>
    t.rounds[round].debates.map((d) => new Set(d.teamIds));
  async function play(t: Tournament) {
    t = (await send(t, { type: "generateRound" })).tournament;
    return confirmAndComplete(await assignAndRelease(t));
  }

  test("a new tournament keeps the top-four break by default", async () => {
    const t = await event("AP", 4);
    expect(breakSize(t)).toBe(4);
  });

  test("AP 8-team break folds 1v8 to 4v5 and re-folds winners by room", async () => {
    let { t, seeds: s } = await broken("AP", 8, 8);
    expect(t.break!.seeds).toHaveLength(8);
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(t.rounds[1]).toMatchObject({
      stage: "elimination",
      name: "Quarterfinals",
    });
    expect(teams(t, 1)).toEqual([
      new Set([s[0], s[7]]),
      new Set([s[1], s[6]]),
      new Set([s[2], s[5]]),
      new Set([s[3], s[4]]),
    ]);
    t = await confirmAndComplete(await assignAndRelease(t));
    const qf = t.rounds[1].debates.map(
      (d) => d.result!.ballot.votes![0].winnerId,
    );
    t = await play(t);
    expect(t.rounds[2].name).toBe("Semifinals");
    expect(teams(t, 2)).toEqual([
      new Set([qf[0], qf[3]]),
      new Set([qf[1], qf[2]]),
    ]);
    t = await play(t);
    expect(t.rounds[3].name).toBe("Grand Final");
    expect(t.status).toBe("completed");
    expect(t.winnerId).toBe(
      t.rounds[3].debates[0].result!.ballot.votes![0].winnerId,
    );
  });

  test("AP 6-team break gives the top two seeds a bye through a partial round", async () => {
    let { t, seeds: s } = await broken("AP", 6, 6);
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(t.rounds[1].name).toBe("Quarterfinals");
    expect(t.rounds[1].byes).toEqual([s[0], s[1]]);
    expect(teams(t, 1)).toEqual([new Set([s[2], s[5]]), new Set([s[3], s[4]])]);
    t = await confirmAndComplete(await assignAndRelease(t));
    const qf = t.rounds[1].debates.map(
      (d) => d.result!.ballot.votes![0].winnerId,
    );
    t = await play(t);
    expect(t.rounds[2].name).toBe("Semifinals");
    expect(teams(t, 2)).toEqual([
      new Set([s[0], qf[1]]),
      new Set([s[1], qf[0]]),
    ]);
    t = await play(t);
    expect(t.rounds[3].name).toBe("Grand Final");
    expect(t.status).toBe("completed");
  });

  test("BP 8-team break four-way folds, and two teams advance from each room", async () => {
    let { t, seeds: s } = await broken("BP", 8, 8);
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(t.rounds[1].name).toBe("Semifinals");
    expect(teams(t, 1)).toEqual([
      new Set([s[0], s[3], s[4], s[7]]),
      new Set([s[1], s[2], s[5], s[6]]),
    ]);
    t = await assignAndRelease(t);
    const room = t.rounds[1].debates[0];
    for (const advancing of [
      [room.teamIds[0]],
      [room.teamIds[0], room.teamIds[0]],
    ])
      expect(
        (
          await agent.post(`/api/tournaments/${t.id}/commands`).send({
            version: t.version,
            type: "confirmBallot",
            roundId: t.rounds[1].id,
            debateId: room.id,
            ballot: { advancing },
          })
        ).status,
      ).toBe(400);
    t = await confirmAndComplete(t);
    const advanced = t.rounds[1].debates.flatMap(
      (d) => d.result!.ballot.advancing!,
    );
    t = await play(t);
    expect(t.rounds[2].name).toBe("Grand Final");
    expect(teams(t, 2)).toEqual([new Set(advanced)]);
    expect(t.status).toBe("completed");
    const page = (await request(app).get(`/api/public/${t.slug}`))
      .body as PublicPage;
    expect(page.rounds[1].debates[0].result!.advancing).toEqual(
      t.rounds[1].debates[0].result!.ballot.advancing,
    );
    expect(page.rounds.map((r) => r.final)).toEqual([false, false, true]);
    const csv = await agent.get(`/api/tournaments/${t.id}/export/results`);
    expect(csv.status).toBe(200);
  });

  test("BP 12-team break skips the top third through a partial round", async () => {
    let { t, seeds: s } = await broken("BP", 12, 12);
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(t.rounds[1].name).toBe("Quarterfinals");
    expect(t.rounds[1].byes).toEqual(s.slice(0, 4));
    expect(teams(t, 1)).toEqual([
      new Set([s[4], s[7], s[8], s[11]]),
      new Set([s[5], s[6], s[9], s[10]]),
    ]);
    t = await confirmAndComplete(await assignAndRelease(t));
    const adv = t.rounds[1].debates.map((d) => d.result!.ballot.advancing!);
    t = await play(t);
    expect(t.rounds[2].name).toBe("Semifinals");
    expect(teams(t, 2)).toEqual([
      new Set([s[0], s[3], ...adv[0]]),
      new Set([s[1], s[2], ...adv[1]]),
    ]);
    t = await play(t);
    expect(t.rounds[3].name).toBe("Grand Final");
    expect(t.status).toBe("completed");
  });

  test("break sizes are validated against the format and the eligible field", async () => {
    let t = await event("BP", 8, 1);
    for (const size of [1, 2, 10, 20])
      expect(
        (
          await agent
            .post(`/api/tournaments/${t.id}/commands`)
            .send({ version: t.version, type: "setBreakSize", breakSize: size })
        ).status,
      ).toBe(400);
    t = (await send(t, { type: "setBreakSize", breakSize: 16 })).tournament;
    // Too few teams for a 16-team break: the draw explains the shortfall.
    expect(
      (
        await agent
          .post(`/api/tournaments/${t.id}/commands`)
          .send({ version: t.version, type: "generateRound" })
      ).status,
    ).toBe(400);
    t = (await send(t, { type: "setBreakSize", breakSize: 4 })).tournament;
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await confirmAndComplete(await assignAndRelease(t));
    t = (await send(t, { type: "setBreakSize", breakSize: 8 })).tournament;
    expect(
      (
        await agent
          .post(`/api/tournaments/${t.id}/commands`)
          .send({ version: t.version, type: "generateBreak", seeds: [] })
      ).status,
    ).toBe(400);
    const table = (await agent.get(`/api/tournaments/${t.id}`)).body
      .standings as Workspace["standings"];
    t = (
      await send(t, {
        type: "generateBreak",
        seeds: table.teams.map((row) => row.teamId),
        reason: "Tied seeds resolved by drawing lots.",
      })
    ).tournament;
    t = await assignAndRelease(
      (await send(t, { type: "generateRound" })).tournament,
    );
    const locked = await agent
      .post(`/api/tournaments/${t.id}/commands`)
      .send({ version: t.version, type: "setBreakSize", breakSize: 4 });
    expect(locked.status).toBe(400);
    expect(locked.body.error).toMatch(/released/);
    expect(breakSize(t)).toBe(8);
  });
});

describe("validation and field sizes", () => {
  test.each([
    ["BP", 5],
    ["BP", 10],
    ["AP", 5],
    ["AP", 2],
  ] as const)(
    "%s rejects an incomplete field of %i teams",
    async (format, count) => {
      const t = await event(format, count);
      const res = await agent
        .post(`/api/tournaments/${t.id}/commands`)
        .send({ version: t.version, type: "generateRound" });
      expect(res.status).toBe(400);
    },
  );
  test.each([
    ["BP", 24],
    ["BP", 64],
    ["AP", 20],
    ["AP", 32],
  ] as const)(
    "%s supports %i teams without a fixed small-event cap",
    async (format, count) => {
      const t = await event(format, count);
      const value = await send(t, { type: "generateRound" }),
        round = value.tournament.rounds[0];
      expect(round.debates).toHaveLength(count / (format === "BP" ? 4 : 2));
      expect(new Set(round.debates.flatMap((d) => d.teamIds)).size).toBe(count);
    },
  );
  test.each([
    "fractional",
    "out of range",
    "duplicate placement",
    "tied totals",
    "reversed totals",
    "duplicate speaker",
    "contradictory auxiliary winner",
  ] as const)(
    "BP rejects %s and leaves the stored result unconfirmed",
    async (kind) => {
      const t = await released("BP"),
        r = t.rounds[0],
        d = r.debates[0],
        b = exampleBallot(t, 0, 0),
        people = Object.values(b.speakers!).flat();
      if (kind === "fractional") b.scores![people[0]] = 80.5;
      if (kind === "out of range") b.scores![people[0]] = 101;
      if (kind === "duplicate placement") b.ranks![1] = b.ranks![0];
      if (kind === "contradictory auxiliary winner") b.winnerId = b.ranks![1];
      if (kind === "tied totals") {
        b.scores![people[2]] = 80;
        b.scores![people[3]] = 80;
      }
      if (kind === "reversed totals") {
        b.scores![people[0]] = 50;
        b.scores![people[1]] = 50;
      }
      if (kind === "duplicate speaker")
        b.speakers![d.teamIds[0]][1] = people[0];
      const response = await agent
        .post(`/api/tournaments/${t.id}/commands`)
        .send({
          version: t.version,
          type: "confirmBallot",
          roundId: r.id,
          debateId: d.id,
          ballot: b,
        });
      expect(response.status).toBe(400);
      const actual = (await agent.get(`/api/tournaments/${t.id}`)).body;
      expect(actual.tournament.rounds[0].debates[0].result).toBeUndefined();
      expect(
        actual.standings.teams.every(
          (row: { points: number }) => row.points === 0,
        ),
      ).toBe(true);
    },
  );
  test.each([
    "fractional substantive",
    "invalid reply step",
    "whip reply",
    "missing vote",
    "contradictory winner",
    "malformed vote",
  ] as const)("AP rejects %s", async (kind) => {
    const t = await released("AP"),
      r = t.rounds[0],
      d = r.debates[0],
      b = exampleBallot(t, 0, 0),
      person = b.speakers![d.teamIds[0]][0];
    if (kind === "fractional substantive") b.votes![0].scores![person] = 75.5;
    if (kind === "invalid reply step")
      b.votes![0].replies![d.teamIds[0]].score = 37.25;
    if (kind === "whip reply")
      b.votes![0].replies![d.teamIds[0]].speakerId =
        b.speakers![d.teamIds[0]][2];
    if (kind === "missing vote") b.votes = [];
    if (kind === "contradictory winner") b.votes![0].winnerId = d.teamIds[1];
    if (kind === "malformed vote") b.votes = [null as never];
    expect(
      (
        await agent.post(`/api/tournaments/${t.id}/commands`).send({
          version: t.version,
          type: "confirmBallot",
          roundId: r.id,
          debateId: d.id,
          ballot: b,
        })
      ).status,
    ).toBe(400);
  });
  test("setup locks, stage gates and duplicate judge assignments are enforced", async () => {
    let t = await event("AP", 4, 2);
    t = (await send(t, { type: "generateRound" })).tournament;
    const r = t.rounds[0];
    expect(
      (
        await agent
          .post(`/api/tournaments/${t.id}/commands`)
          .send({ version: t.version, type: "generateBreak" })
      ).status,
    ).toBe(400);
    expect(
      (
        await agent
          .post(`/api/tournaments/${t.id}/commands`)
          .send({ version: t.version, type: "releaseRound", roundId: r.id })
      ).status,
    ).toBe(400);
    t = (
      await send(t, {
        type: "assignDebate",
        roundId: r.id,
        debateId: r.debates[0].id,
        room: r.debates[0].room,
        judgeIds: [t.judges[0].id],
      })
    ).tournament;
    expect(
      (
        await agent.post(`/api/tournaments/${t.id}/commands`).send({
          version: t.version,
          type: "assignDebate",
          roundId: r.id,
          debateId: r.debates[1].id,
          room: r.debates[1].room,
          judgeIds: [t.judges[0].id],
        })
      ).status,
    ).toBe(400);
    t = await assignAndRelease(t);
    for (const cmd of [
      { type: "generateRound" },
      { type: "completeRound", roundId: r.id },
      { type: "addTeam", name: "Late", speakers: ["A", "B", "C"] },
      { type: "removeTeam", teamId: t.teams[0].id },
    ])
      expect(
        (
          await agent
            .post(`/api/tournaments/${t.id}/commands`)
            .send({ version: t.version, ...cmd })
        ).status,
      ).toBe(400);
  });
  test("stale edits are rejected and separate tournaments retain their own rosters", async () => {
    const first = await event("BP", 4),
      second = await event("BP", 4);
    const updated = await send(first, {
      type: "addJudge",
      name: "A new judge",
    });
    expect(
      (
        await agent.post(`/api/tournaments/${first.id}/commands`).send({
          version: first.version,
          type: "configure",
          name: "Stale edit",
          prelimCount: 3,
        })
      ).status,
    ).toBe(409);
    expect(
      (await agent.get(`/api/tournaments/${first.id}`)).body.tournament.version,
    ).toBe(updated.tournament.version);
    expect(
      (await agent.get(`/api/tournaments/${second.id}`)).body.tournament.teams,
    ).toEqual(second.teams);
  });
});

describe("corrections and championship integrity", () => {
  test("an exact tie across the fourth-place cutoff requires explicit qualifiers", async () => {
    let t = await event("BP", 8, 4);
    const ids = t.teams.map((team) => team.id);
    for (let i = 0; i < 4; i++) {
      t = (await send(t, { type: "generateRound" })).tournament;
      for (let room = 0; room < 2; room++)
        for (let position = 0; position < 4; position++) {
          const round = t.rounds[i],
            current = round.debates[room].teamIds[position],
            desired = ids[room * 4 + position];
          if (current !== desired)
            t = (
              await send(t, {
                type: "swapTeams",
                roundId: round.id,
                teamA: current,
                teamB: desired,
              })
            ).tournament;
        }
      t = await assignAndRelease(t);
      const round = t.rounds[i];
      for (const [room, debate] of round.debates.entries()) {
        const base = ids.slice(room * 4, room * 4 + 4),
          ranks = [...base.slice(i), ...base.slice(0, i)],
          ballot = exampleBallot(t, i, room);
        ballot.ranks = ranks;
        ballot.scores = Object.fromEntries(
          ranks.flatMap((id, j) =>
            ballot.speakers![id].map((person, k) => [
              person,
              [
                [80, 80],
                [78, 77],
                [75, 75],
                [73, 72],
              ][j][k],
            ]),
          ),
        );
        t = (
          await send(t, {
            type: "confirmBallot",
            roundId: round.id,
            debateId: debate.id,
            ballot,
          })
        ).tournament;
      }
      t = (await send(t, { type: "completeRound", roundId: round.id }))
        .tournament;
    }
    const table = (await agent.get(`/api/tournaments/${t.id}`)).body.standings
      .teams;
    expect(table.every((row: { rank: number }) => row.rank === 1)).toBe(true);
    expect(
      (
        await agent
          .post(`/api/tournaments/${t.id}/commands`)
          .send({ version: t.version, type: "generateBreak" })
      ).status,
    ).toBe(409);
    const seeds = [ids[7], ids[2], ids[6], ids[1]];
    t = (
      await send(t, {
        type: "generateBreak",
        seeds,
        reason: "All eight teams tied; qualifiers and seed order drawn by lot.",
      })
    ).tournament;
    expect(t.break!.seeds).toEqual(seeds);
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(new Set(t.rounds[4].debates[0].teamIds)).toEqual(new Set(seeds));
  });
  test("a corrected preliminary ballot requires break review before knockout generation", async () => {
    let t = await confirmAndComplete(await released("BP"));
    t = (await send(t, { type: "generateBreak" })).tournament;
    const originalSeeds = [...t.break!.seeds];
    const ballot = exampleBallot(t, 0, 0);
    ballot.scores![ballot.speakers![ballot.ranks![0]][0]] = 81;
    t = (
      await send(t, {
        type: "confirmBallot",
        roundId: t.rounds[0].id,
        debateId: t.rounds[0].debates[0].id,
        ballot,
        reason: "Verified the first mark against the signed sheet.",
      })
    ).tournament;
    expect(t.break).toMatchObject({
      seeds: originalSeeds,
      reviewRequired: true,
    });
    expect(
      (
        await agent
          .post(`/api/tournaments/${t.id}/commands`)
          .send({ version: t.version, type: "generateRound" })
      ).status,
    ).toBe(400);
    t = (
      await send(t, {
        type: "reviewBreak",
        reason: "The corrected mark leaves all qualifiers and seeds unchanged.",
      })
    ).tournament;
    expect(t.break!.seeds).toEqual(originalSeeds);
    t = (await send(t, { type: "generateRound" })).tournament;
    expect(t.rounds[1].name).toBe("Grand Final");
  });
  test("corrections retain earlier values, require draft review and preserve released matchups", async () => {
    let t = await confirmAndComplete(await released("BP", false, 2));
    const original = t.rounds[0],
      d = original.debates[0];
    t = (await send(t, { type: "generateRound" })).tournament;
    const secondId = t.rounds[1].id,
      matchups = t.rounds[1].debates.map((d) => d.teamIds);
    const b = exampleBallot(t, 0, 0);
    b.ranks = [...d.teamIds].reverse();
    b.scores = Object.fromEntries(
      b.ranks.flatMap((id, i) =>
        b.speakers![id].map((person, j) => [
          person,
          [
            [80, 80],
            [78, 77],
            [75, 75],
            [73, 72],
          ][i][j],
        ]),
      ),
    );
    t = (
      await send(t, {
        type: "confirmBallot",
        roundId: original.id,
        debateId: d.id,
        ballot: b,
        reason: "Verified reversed placements against paper ballot.",
      })
    ).tournament;
    expect(t.rounds[0].debates[0].revisions).toHaveLength(1);
    expect(t.rounds[0].debates[0].revisions[0].result.ballot.ranks).toEqual(
      d.teamIds,
    );
    expect(t.rounds[1].reviewRequired).toBe(true);
    expect(t.rounds[1].debates.map((d) => d.teamIds)).toEqual(matchups);
    t = (
      await send(t, {
        type: "reviewRound",
        roundId: secondId,
        reason: "Retain the reviewed matchups.",
      })
    ).tournament;
    t = await assignAndRelease(t);
    const next = structuredClone(b);
    next.scores![next.speakers![next.ranks![0]][0]] = 81;
    t = (
      await send(t, {
        type: "confirmBallot",
        roundId: original.id,
        debateId: d.id,
        ballot: next,
        reason: "Corrected the first speaker mark.",
      })
    ).tournament;
    expect(t.rounds[1].status).toBe("released");
    expect(t.rounds[1].debates.map((d) => d.teamIds)).toEqual(matchups);
    expect(t.rounds[0].debates[0].revisions).toHaveLength(2);
    const repeated = await send(t, {
      type: "confirmBallot",
      roundId: original.id,
      debateId: d.id,
      ballot: next,
    });
    expect(repeated.tournament.rounds[0].debates[0].result!.version).toBe(3);
    expect(
      repeated.standings.teams.reduce((sum, row) => sum + row.points, 0),
    ).toBe(6);
  });
  test("BP finalists produce one champion and individual marks stay preliminary-only", async () => {
    let t = await confirmAndComplete(await released("BP"));
    t = (await send(t, { type: "generateBreak" })).tournament;
    t = (await send(t, { type: "generateRound" })).tournament;
    t = await confirmAndComplete(await assignAndRelease(t));
    expect(t.status).toBe("completed");
    const page = (await request(app).get(`/api/public/${t.slug}`)).body;
    expect(page.standings.speakers).toHaveLength(8);
    expect(
      page.standings.speakers.every(
        (row: { speeches: number }) => row.speeches === 1,
      ),
    ).toBe(true);
    expect(page.rounds[1].debates[0].result.ranks).toBeUndefined();
    expect(page.champion).toBeTruthy();
  });
  test("four unconstrained BP rounds balance all positions and preserve exact countback ties", async () => {
    let t = await event("BP", 4, 4);
    for (let i = 0; i < 4; i++) {
      t = (await send(t, { type: "generateRound" })).tournament;
      t = await confirmAndComplete(await assignAndRelease(t));
    }
    const data = (await agent.get(`/api/tournaments/${t.id}`))
      .body as Workspace;
    expect(
      Object.values(data.histories).every(
        (h) => JSON.stringify(h.positions) === "[1,1,1,1]",
      ),
    ).toBe(true);
    expect(
      data.standings.teams.every(
        (row) =>
          row.points === 6 &&
          row.speakerTotal === 610 &&
          row.opponentPoints === 72 &&
          row.rank === 1 &&
          row.tied,
      ),
    ).toBe(true);
    expect(
      (
        await agent
          .post(`/api/tournaments/${t.id}/commands`)
          .send({ version: t.version, type: "generateBreak" })
      ).status,
    ).toBe(409);
  });
  test("session state survives a new application instance and sign-out revokes access", async () => {
    const browser = request.agent(app);
    const login = await browser.post("/api/auth/login").send({
      email: "organizer@example.test",
      password: "acceptance-password-only",
    });
    const restarted = createApp(pool, {
      secret: "acceptance-only-secret-at-least-32-characters",
    });
    expect(
      (
        await request(restarted)
          .get("/api/auth/session")
          .set("Cookie", login.headers["set-cookie"])
      ).status,
    ).toBe(200);
    await browser.post("/api/auth/logout").send({});
    expect((await browser.get("/api/auth/session")).status).toBe(401);
  });
});
