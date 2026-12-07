import { expect, test, type Page } from "@playwright/test";
test("organizer signs in and creates a tournament from the browser", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Email").fill("browser@example.test");
  await page.getByLabel("Password").fill("browser-acceptance-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your tournaments" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "New tournament", exact: true })
    .click();
  await page.getByLabel("Tournament name").fill("Campus Invitational");
  await expect(page.getByLabel("Preliminary rounds")).toHaveValue("3");
  await page
    .getByRole("button", { name: "Create tournament", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Campus Invitational", exact: true }),
  ).toBeVisible();
});

async function signIn(page: Page) {
  await page.goto("/");
  await page.getByLabel("Email").fill("browser@example.test");
  await page.getByLabel("Password").fill("browser-acceptance-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your tournaments" }),
  ).toBeVisible();
}

test("a swing team replaces a team that sits out a round", async ({ page }) => {
  await signIn(page);
  await page
    .getByRole("button", { name: "New tournament", exact: true })
    .click();
  await page.getByLabel("Tournament name").fill("Swing Cup");
  await page.getByLabel("Debating format").selectOption("AP");
  await page
    .getByRole("button", { name: "Create tournament", exact: true })
    .click();
  for (const [team, swing] of [
    ["Alpha", false],
    ["Bravo", false],
    ["Charlie", false],
    ["Delta", false],
    ["Spare Swing", true],
  ] as const) {
    await page.getByLabel("Team name", { exact: true }).fill(team);
    for (let j = 1; j <= 3; j++)
      await page
        .getByLabel(`Speaker ${j}`, { exact: true })
        .fill(`${team} ${j}`);
    if (swing) await page.getByLabel("Swing team").check();
    await page.getByRole("button", { name: "Add team", exact: true }).click();
    await expect(
      page.getByRole("rowheader", { name: new RegExp(`^${team}`) }),
    ).toHaveCount(1);
  }
  await expect(
    page.getByRole("rowheader", { name: /^Spare Swing/ }),
  ).toContainText("Swing");
  await page
    .getByRole("button", { name: "Rounds & matchups", exact: true })
    .click();
  const choices = page.getByRole("group", {
    name: "Teams debating this round",
  });
  await expect(choices.getByLabel("Alpha")).toBeChecked();
  await expect(choices.getByLabel(/Spare Swing/)).not.toBeChecked();
  await choices.getByLabel("Alpha").uncheck();
  await choices.getByLabel(/Spare Swing/).check();
  await page
    .getByRole("button", { name: "Generate first draw", exact: true })
    .click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(
    page.getByRole("article").filter({ hasText: "Spare Swing" }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("article").filter({ hasText: "Alpha" }),
  ).toHaveCount(0);
  // A late swing team keeps the draft and takes a no-show's place.
  await page
    .getByRole("button", { name: "Teams & judges", exact: true })
    .click();
  await page.getByLabel("Team name", { exact: true }).fill("Late Swing");
  for (let j = 1; j <= 3; j++)
    await page
      .getByLabel(`Speaker ${j}`, { exact: true })
      .fill(`Late Swing ${j}`);
  await page.getByLabel("Swing team").check();
  await page.getByRole("button", { name: "Add team", exact: true }).click();
  await expect(
    page.getByRole("rowheader", { name: /^Late Swing/ }),
  ).toHaveCount(1);
  await page
    .getByRole("button", { name: "Rounds & matchups", exact: true })
    .click();
  await expect(page.getByRole("article")).toHaveCount(2);
  await page
    .getByRole("combobox", { name: "First team", exact: true })
    .selectOption({ label: "Bravo" });
  await page
    .getByRole("combobox", { name: "Second team", exact: true })
    .selectOption({ label: "Late Swing (swing)" });
  await page.getByRole("button", { name: "Swap teams", exact: true }).click();
  await expect(
    page.getByRole("article").filter({ hasText: "Late Swing" }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("article").filter({ hasText: "Bravo" }),
  ).toHaveCount(0);
  await expect(page.getByText("Draw notes (1)", { exact: true })).toBeVisible();
});

test("organizer deletes a tournament only after typing its name", async ({
  page,
}) => {
  await signIn(page);
  await page
    .getByRole("button", { name: "New tournament", exact: true })
    .click();
  await page.getByLabel("Tournament name").fill("Practice Scrimmage");
  await page
    .getByRole("button", { name: "Create tournament", exact: true })
    .click();
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await page.getByText("Tournament settings").click();
  await page
    .getByRole("button", { name: "Delete tournament", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Delete tournament" });
  const confirm = dialog.getByRole("button", {
    name: "Delete permanently",
    exact: true,
  });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel("Type the tournament name").fill("Practice");
  await expect(confirm).toBeDisabled();
  await dialog
    .getByLabel("Type the tournament name")
    .fill("Practice Scrimmage");
  await confirm.click();
  await expect(
    page.getByRole("heading", { name: "Your tournaments" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Practice Scrimmage", exact: true }),
  ).toHaveCount(0);
});

for (const format of ["BP", "AP"] as const) {
  test(`${format} tournament runs from registration through a public champion`, async ({
    page,
    browser,
  }, testInfo) => {
    await signIn(page);
    await page
      .getByRole("button", { name: "New tournament", exact: true })
      .click();
    await page.getByLabel("Tournament name").fill(`${format} Browser Open`);
    await page.getByLabel("Debating format").selectOption(format);
    await page.getByLabel("Preliminary rounds").fill("1");
    await page
      .getByRole("button", { name: "Create tournament", exact: true })
      .click();
    const names = new Map<string, string[]>();
    for (let i = 1; i <= (format === "BP" ? 8 : 4); i++) {
      const team = `${format} Team ${i}`,
        people = Array.from(
          { length: format === "BP" ? 2 : 3 },
          (_, j) => `${format} Debater ${i}-${j + 1}`,
        );
      names.set(team, people);
      await page.getByLabel("Team name", { exact: true }).fill(team);
      await page.getByLabel("Institution (optional)").fill("Campus Society");
      for (const [j, name] of people.entries())
        await page.getByLabel(`Speaker ${j + 1}`, { exact: true }).fill(name);
      await page.getByRole("button", { name: "Add team", exact: true }).click();
      await expect(
        page.getByRole("row").filter({
          has: page.getByRole("rowheader", { name: new RegExp(`^${team}`) }),
        }),
      ).toHaveCount(1);
    }
    for (let i = 1; i <= 2; i++) {
      await page
        .getByLabel("Judge name", { exact: true })
        .fill(`Browser Judge ${i}`);
      await page
        .getByRole("button", { name: "Add judge", exact: true })
        .click();
      await expect(
        page.getByRole("button", {
          name: `Rename Browser Judge ${i}`,
          exact: true,
        }),
      ).toBeVisible();
    }
    const sharedHref = await page
      .getByRole("link", { name: "Shared page", exact: true })
      .getAttribute("href");
    const viewerContext = await browser.newContext();
    const viewer = await viewerContext.newPage();
    await viewer.goto(new URL(sharedHref!, page.url()).href);
    await expect(
      viewer.getByRole("heading", { name: "The draw is not released yet" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Rounds & matchups", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Generate first draw", exact: true })
      .click();
    await expect(page.getByRole("article")).toHaveCount(2);
    await page
      .getByRole("combobox", { name: "First team", exact: true })
      .selectOption({ label: `${format} Team 1` });
    await page
      .getByRole("combobox", { name: "Second team", exact: true })
      .selectOption({ label: `${format} Team 2` });
    await page.getByRole("button", { name: "Swap teams", exact: true }).click();
    await expect(
      page.getByText("Draw notes (1)", { exact: true }),
    ).toBeVisible();

    const firstRoom = page.getByRole("article").first();
    const assignment = firstRoom.getByText("Edit room & judges", {
      exact: true,
    });
    await assignment.click();
    const chairPicker = firstRoom.getByRole("combobox", {
      name: "Chair",
      exact: true,
    });
    await expect(chairPicker).toBeDisabled();
    await firstRoom.getByLabel("Browser Judge 1", { exact: true }).check();
    await expect(chairPicker.getByRole("option")).toHaveCount(1);
    const secondJudge = firstRoom.getByLabel("Browser Judge 2", {
      exact: true,
    });
    await secondJudge.check();
    await chairPicker.selectOption({ label: "Browser Judge 2" });
    await expect(chairPicker.locator("option:checked")).toHaveText(
      "Browser Judge 2",
    );
    await secondJudge.uncheck();
    await expect(chairPicker.locator("option:checked")).toHaveText(
      "Browser Judge 1",
    );
    await assignment.click();

    async function prepareRound(expectedRooms: number) {
      const articles = page.getByRole("article");
      await expect(articles).toHaveCount(expectedRooms);
      const count = expectedRooms;
      for (let i = 0; i < count; i++) {
        const article = articles.nth(i);
        await article.getByText("Edit room & judges", { exact: true }).click();
        await article
          .getByLabel(`Browser Judge ${i + 1}`, { exact: true })
          .check();
        await article
          .getByRole("combobox", { name: "Chair", exact: true })
          .selectOption({ label: `Browser Judge ${i + 1}` });
        await article
          .getByRole("button", { name: "Save room & judges", exact: true })
          .click();
        await expect(
          article.getByText(`Judges: Browser Judge ${i + 1}`, { exact: true }),
        ).toBeVisible();
      }
      await page
        .getByRole("button", { name: "Release draw", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Complete round", exact: true }),
      ).toBeVisible();
      for (let i = 0; i < count; i++)
        await expect(
          articles
            .nth(i)
            .getByText(`Chair: Browser Judge ${i + 1}`, { exact: true }),
        ).toBeVisible();
    }
    let absent = "";
    async function scoreRound(preliminary: boolean) {
      const articles = page.getByRole("article");
      const count = await articles.count();
      let winner = "";
      for (let i = 0; i < count; i++) {
        const article = articles.nth(i),
          teams = await article.locator(".matchup strong").allTextContents();
        winner = teams[0];
        await article
          .getByRole("button", { name: "Enter ballot", exact: true })
          .click();
        const dialog = page.getByRole("dialog");
        if (format === "BP") {
          if (preliminary) {
            for (const [j, label] of [
              "First place",
              "Second place",
              "Third place",
              "Fourth place",
            ].entries())
              await dialog
                .getByRole("combobox", { name: label, exact: true })
                .selectOption({ label: teams[j] });
            for (const [j, team] of teams.entries())
              for (const [k, person] of names.get(team)!.entries())
                await dialog.getByLabel(`${person} mark`, { exact: true }).fill(
                  String(
                    [
                      [80, 80],
                      [78, 77],
                      [75, 75],
                      [73, 72],
                    ][j][k],
                  ),
                );
          } else if (
            await dialog
              .getByRole("group", { name: "Teams that advance" })
              .count()
          )
            for (const team of teams.slice(0, 2))
              await dialog
                .getByRole("checkbox", { name: team, exact: true })
                .check();
          else
            await dialog
              .getByRole("combobox", { name: "Champion", exact: true })
              .selectOption({ label: winner });
        } else {
          const judge = `Browser Judge ${i + 1}`;
          await dialog
            .getByLabel(`Winner for ${judge}`, { exact: true })
            .selectOption({ label: winner });
          if (preliminary)
            for (const [j, team] of teams.entries()) {
              // The first room's government team covers a missing debater.
              const people = names.get(team)!,
                iron = i === 0 && j === 0;
              if (iron) {
                absent = people[2];
                await dialog.getByLabel(`Iron speech for ${team}`).check();
              }
              for (const person of iron
                ? [people[0], people[1], `${people[0]} (second speech)`]
                : people)
                await dialog
                  .getByLabel(`${judge}: ${person} substantive`, {
                    exact: true,
                  })
                  .fill(j === 0 ? "75" : "74");
              await dialog
                .getByLabel(`${judge}: ${team} reply`, { exact: true })
                .fill(j === 0 ? "38" : "37");
            }
        }
        await dialog
          .getByRole("button", { name: "Confirm result", exact: true })
          .click();
        await expect(dialog).toHaveCount(0);
        await expect(
          article.getByText("Confirmed", { exact: true }),
        ).toBeVisible();
      }
      await page
        .getByRole("button", { name: "Complete round", exact: true })
        .click();
      await expect(
        page.getByText("Round completed", { exact: true }),
      ).toBeVisible();
      return winner;
    }
    await prepareRound(2);
    const previewLink = page.getByRole("link", { name: "Preview draw" });
    const previewHref = await previewLink.getAttribute("href");
    const preview = await viewerContext.newPage();
    await preview.goto(new URL(previewHref!, page.url()).href);
    await expect(
      preview.getByText("Draw released", { exact: true }),
    ).toBeVisible();
    await expect(
      preview.getByRole("rowheader", { name: "Room 1" }),
    ).toBeVisible();
    await expect(
      preview.getByText("Browser Judge 1", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Unrelease draw", exact: true })
      .click();
    await expect(
      page.getByText("Private draft", { exact: true }),
    ).toBeVisible();
    await expect(previewLink).toHaveCount(0);
    await preview.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(
      preview.getByRole("heading", { name: "This draw is unavailable" }),
    ).toBeVisible();
    await expect(
      preview.getByRole("rowheader", { name: "Room 1" }),
    ).toHaveCount(0);
    await expect(
      page.getByText("Judges: Browser Judge 1", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Release draw", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Complete round", exact: true }),
    ).toBeVisible();
    await expect(previewLink).toHaveAttribute("href", previewHref!);
    await preview.getByRole("button", { name: "Refresh", exact: true }).click();
    await expect(
      preview.getByRole("rowheader", { name: "Room 1" }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("organizer-draw.png"),
      fullPage: true,
    });
    await viewer.reload();
    await expect(
      viewer.getByRole("heading", { name: "Round 1", exact: true }),
    ).toBeVisible();
    await expect(
      viewer.getByRole("heading", { name: "Speaker standings" }),
    ).toHaveCount(0);
    await scoreRound(true);
    if (format === "AP") {
      await page
        .getByRole("button", { name: "Judge feedback", exact: true })
        .click();
      await page
        .getByText("Room 1", { exact: false })
        .filter({ hasText: "0 of 2 entered" })
        .click();
      const feedback = page
        .getByRole("form", { name: /^Team to oral adjudicator:/ })
        .first();
      await feedback.getByRole("spinbutton").fill("8");
      await feedback.getByRole("textbox").fill("Explained the deciding clash");
      await feedback.getByRole("button", { name: "Save feedback" }).click();
      await expect(
        feedback.getByRole("button", { name: "Update feedback" }),
      ).toBeVisible();
      await expect(
        page.getByRole("row").filter({ hasText: "Browser Judge 1" }),
      ).toContainText("8");
      const sheetTab = page.waitForEvent("popup");
      await page.getByRole("link", { name: "Print feedback forms" }).click();
      const sheets = await sheetTab;
      await expect(sheets.getByRole("article")).toHaveCount(4);
      await expect(
        sheets.getByText("Explained the deciding clash"),
      ).toHaveCount(0);
      await sheets.emulateMedia({ media: "print" });
      await expect(
        sheets.getByRole("button", { name: "Print feedback forms" }),
      ).toBeHidden();
      await sheets.close();
      await page
        .getByRole("button", { name: "Judge standings", exact: true })
        .click();
      const judgeRow = page.getByRole("row").filter({
        has: page.getByRole("rowheader", { name: "Browser Judge 1" }),
      });
      await judgeRow
        .getByRole("spinbutton", { name: "Base score for Browser Judge 1" })
        .fill("6");
      await judgeRow
        .getByRole("button", { name: "Save base score for Browser Judge 1" })
        .click();
      await expect(
        judgeRow.getByRole("button", {
          name: "Save base score for Browser Judge 1",
        }),
      ).toBeEnabled();
      await page.getByLabel("Feedback weight (%)").fill("50");
      await page.getByRole("button", { name: "Save weight" }).click();
      await expect(judgeRow.locator(".strong-number")).toHaveText("7");
      await judgeRow
        .getByRole("checkbox", { name: "Select Browser Judge 1 for the break" })
        .check();
      await page
        .getByRole("button", { name: "Confirm judge break", exact: true })
        .click();
      await expect(
        judgeRow.getByText("Breaking", { exact: true }),
      ).toBeVisible();
    }
    await page
      .getByRole("button", { name: "Standings & break", exact: true })
      .click();
    if (format === "AP") {
      await expect(
        page.getByRole("heading", { name: "Speaker standings", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("rowheader", { name: absent })).toHaveCount(
        0,
      );
    }
    await page.getByText("Round 1 — completed", { exact: true }).click();
    const roundResults = page.getByRole("region", {
      name: "Round 1 results",
      exact: true,
    });
    await expect(
      roundResults.getByRole("columnheader", {
        name: format === "BP" ? "OG" : "Government",
        exact: true,
      }),
    ).toBeVisible();
    await expect(roundResults.getByText("Chair", { exact: true })).toHaveCount(
      2,
    );
    await expect(
      roundResults.getByText(format === "BP" ? "1st" : "Win", { exact: true }),
    ).toHaveCount(2);
    await roundResults.screenshot({
      path: testInfo.outputPath("round-results-by-debate.png"),
    });
    const searchResults = page.getByRole("searchbox", {
      name: "Search results",
    });
    await searchResults.fill("Browser Judge 1");
    const viewBallot = roundResults.getByRole("button", {
      name: /^View ballot for/,
    });
    await expect(viewBallot).toHaveCount(1);
    await viewBallot.click();
    const confirmedBallot = page.getByRole("dialog", {
      name: "Confirmed ballot",
    });
    await expect(confirmedBallot).toBeVisible();
    await expect(
      confirmedBallot.getByRole("spinbutton").first(),
    ).toBeDisabled();
    await confirmedBallot.getByRole("button", { name: "Close ballot" }).click();
    await expect(viewBallot).toBeFocused();
    await searchResults.clear();
    await page.getByRole("button", { name: "By team", exact: true }).click();
    await expect(
      roundResults.getByRole("columnheader", {
        name: format === "BP" ? "Placement" : "Decision",
        exact: true,
      }),
    ).toBeVisible();
    // BP breaks all eight teams into two semifinal rooms.
    const size = format === "BP" ? 8 : 4;
    if (format === "BP")
      await page
        .getByRole("combobox", { name: /^Break size/ })
        .selectOption(String(size));
    await expect(
      page.getByRole("heading", { name: `${size}-team break`, exact: true }),
    ).toBeVisible();
    await page
      .getByLabel("Resolution / review reason")
      .fill("Equal seeds resolved by drawing lots.");
    await page
      .getByRole("button", { name: `Confirm ${size}-team break`, exact: true })
      .click();
    await expect(
      page.getByText("Break reviewed", { exact: true }),
    ).toBeVisible();
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("link", { name: "Teams CSV", exact: true }).click();
    const download = await downloadEvent;
    expect(download.suggestedFilename()).toMatch(/teams\.csv$/);
    const stream = await download.createReadStream();
    let csv = "";
    for await (const chunk of stream!) csv += chunk.toString();
    expect(csv).toContain("Speaker total");
    expect(csv).toContain(`${format} Team`);
    const completeDownloadEvent = page.waitForEvent("download");
    await page.getByRole("link", { name: "Export all tournament data" }).click();
    const completeDownload = await completeDownloadEvent;
    expect(completeDownload.suggestedFilename()).toMatch(/-complete\.json$/);
    const completeStream = await completeDownload.createReadStream();
    let snapshot = "";
    for await (const chunk of completeStream!) snapshot += chunk.toString();
    const exported = JSON.parse(snapshot);
    expect(exported.tournament.format).toBe(format);
    expect(exported.tournament.rounds[0].debates[0].result.ballot).toBeTruthy();
    await page
      .getByRole("button", { name: "Rounds & matchups", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Generate next round", exact: true })
      .click();
    await prepareRound(2);
    let champion = await scoreRound(false);
    {
      await page
        .getByRole("button", { name: "Generate next round", exact: true })
        .click();
      await prepareRound(1);
      champion = await scoreRound(false);
    }
    await page.getByRole("button", { name: "Overview", exact: true }).click();
    await page
      .getByRole("button", { name: /^Round 1 2 debates completed$/ })
      .click();
    await expect(
      page.getByRole("combobox", { name: "Round", exact: true }),
    ).toContainText("Round 1 — completed");
    await expect(page.getByRole("article")).toHaveCount(2);
    await preview.reload();
    await expect(
      preview.getByRole("heading", { name: "Round 1", exact: true }),
    ).toBeVisible();
    await expect(
      preview.getByRole("heading", { name: "Grand Final", exact: true }),
    ).toHaveCount(0);
    await expect(
      preview.getByRole("navigation", { name: "On this page" }),
    ).toHaveCount(0);
    await expect(preview.getByRole("searchbox")).toHaveCount(0);
    await preview.close();
    await page.emulateMedia({ media: "print" });
    await expect(
      page.getByRole("button", { name: "Print draw", exact: true }),
    ).toBeHidden();
    await expect(
      page.getByRole("heading", { name: "Round 1", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Room 1", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("draw-print.png"),
      fullPage: true,
    });
    await page.emulateMedia({ media: "screen" });
    await viewer.reload();
    await expect(
      viewer.getByRole("heading", { name: champion, exact: true }),
    ).toBeVisible();
    await expect(
      viewer.getByRole("heading", { name: "Speaker standings", exact: true }),
    ).toBeVisible();
    if (format === "AP")
      await expect(
        viewer.getByRole("heading", { name: "Reply standings", exact: true }),
      ).toBeVisible();
    const unauthorized = await viewer.request.post("/api/tournaments", {
      data: { name: "Not allowed", format: "BP", prelimCount: 1 },
    });
    expect(unauthorized.status()).toBe(401);
    await viewer.screenshot({
      path: testInfo.outputPath("public-champion.png"),
      fullPage: true,
    });
    await viewer.setViewportSize({ width: 390, height: 844 });
    await viewer.screenshot({
      path: testInfo.outputPath("public-mobile.png"),
      fullPage: true,
    });
    expect(
      await viewer.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await viewer.emulateMedia({ media: "print" });
    await expect(
      viewer.getByRole("button", { name: "Refresh", exact: true }),
    ).toBeHidden();
    await expect(
      viewer.getByRole("heading", { name: champion, exact: true }),
    ).toBeVisible();
    await viewerContext.close();
  });
}
