import {
  startRuntime,
  expect,
} from "/home/user/oss-new/control/runtime/index.mjs";
import { api, question } from "./lib.mjs";

const runtime = await startRuntime();
try {
  // ---- F001 question library: request-level ----
  const bad = await api(
    runtime,
    "owner",
    "POST",
    "/api/questions",
    question("Points that go up", "food", false, ["A", "B", "C"], [10, 20, 5]),
  );
  expect(bad.status).toBe(400);
  const tooFew = await api(
    runtime,
    "owner",
    "POST",
    "/api/questions",
    question("Two answers only", "food", false, ["A", "B"], [10, 5]),
  );
  expect(tooFew.status).toBe(400);

  const q2 = await api(
    runtime,
    "owner",
    "POST",
    "/api/questions",
    question(
      "Name a gift people give a teacher at the end of term",
      "holidays",
      true,
      ["Flowers", "Chocolates", "Mug", "Card"],
    ),
  );
  expect(q2.status).toBe(201);
  const q3 = await api(
    runtime,
    "owner",
    "POST",
    "/api/questions",
    question(
      "Name something people buy before a long weekend away",
      "holidays",
      true,
      ["Snacks", "Sunscreen", "Fuel", "Magazines"],
    ),
  );
  expect(q3.status).toBe(201);
  expect(q3.json.question.answers[1]).toEqual({
    text: "Sunscreen",
    points: 30,
    alts: [],
  });

  const all = await api(runtime, "member", "GET", "/api/questions");
  expect(all.status).toBe(200);
  expect(all.json.total).toBeGreaterThan(all.json.questions.length);
  const page2 = await api(runtime, "member", "GET", "/api/questions?page=2");
  expect(page2.json.questions[0].id).not.toBe(all.json.questions[0].id);
  const searched = await api(
    runtime,
    "member",
    "GET",
    "/api/questions?search=teacher",
  );
  expect(searched.json.questions.map((q) => q.prompt)).toEqual([
    "Name a gift people give a teacher at the end of term",
  ]);
  const byCategory = await api(
    runtime,
    "member",
    "GET",
    "/api/questions?category=holidays",
  );
  expect(
    byCategory.json.questions.every((q) => q.category === "holidays"),
  ).toBe(true);

  // ---- F001 in the browser: write a question, find it, filter, empty state ----
  const owner = await runtime.context("owner");
  const lib = await owner.newPage();
  await lib.goto("/questions");
  await runtime.assertBackLink(lib);
  await expect(lib.getByTestId("question-row").first()).toBeVisible();
  await lib.getByTestId("new-question").click();
  await lib.waitForURL(/\/questions\/new/);
  await lib
    .getByTestId("question-prompt")
    .fill("Name something families do on a public holiday");
  await lib.getByTestId("question-category").click();
  await lib.getByRole("option", { name: "Holidays" }).click();
  const answers = [
    ["Visit relatives", 40],
    ["Have a barbecue", 30],
    ["Go to the beach", 20],
    ["Watch a film", 10],
  ];
  for (let i = 0; i < answers.length; i++) {
    if (i >= 3) await lib.getByTestId("add-answer").click();
    await lib.getByTestId(`answer-text-${i}`).fill(answers[i][0]);
    await lib.getByTestId(`answer-points-${i}`).fill(String(answers[i][1]));
  }
  await lib.getByTestId("answer-alts-1").fill("barbeque, bbq");
  await lib.getByTestId("question-shared").click();
  await lib.getByTestId("save-question").click();
  await lib.waitForURL(/\/questions(\?.*)?$/);
  await lib.getByTestId("question-search").fill("public holiday");
  await expect(lib.getByTestId("question-row")).toHaveCount(1);
  await expect(lib.getByTestId("question-row")).toContainText(
    "Name something families do on a public holiday",
  );
  await lib.getByTestId("question-search").fill("no question says this zebra");
  await expect(lib.getByTestId("questions-empty")).toBeVisible();
  const holiday = await api(
    runtime,
    "owner",
    "GET",
    "/api/questions?search=public%20holiday",
  );
  expect(holiday.json.questions[0].answers[1].alts).toEqual([
    "barbeque",
    "bbq",
  ]);
  expect(holiday.json.questions[0].visibility).toBe("shared");

  // ---- F005 solo practice ----
  const state = await api(runtime, "owner", "GET", "/api/practice");
  expect(state.status).toBe(200);
  const full = await api(
    runtime,
    "owner",
    "GET",
    `/api/questions/${state.json.question.id}`,
  );
  const hidden = full.json.question.answers;
  expect(state.json.slots).toHaveLength(hidden.length);
  for (const slot of state.json.slots) expect(slot.text).toBeUndefined();
  for (const a of hidden) expect(state.text).not.toContain(`"${a.text}"`);

  const practice = await owner.newPage();
  await practice.goto("/practice");
  await expect(practice.getByTestId("practice-prompt")).toHaveText(
    state.json.question.prompt,
  );
  await expect(practice.getByTestId("answer-slot-0")).not.toContainText(
    hidden[0].text,
  );
  const messy = `  ${hidden[0].text.toUpperCase().split(" ").join("   ")}!! `;
  await practice.getByTestId("practice-guess").fill(messy);
  await practice.getByTestId("practice-submit").click();
  await expect(practice.getByTestId("answer-slot-0")).toContainText(
    hidden[0].text,
  );
  await expect(practice.getByTestId("practice-score")).toContainText(
    String(hidden[0].points),
  );
  for (let i = 1; i <= 3; i++) {
    await practice.getByTestId("practice-guess").fill(`qqzx nothing ${i}`);
    await practice.getByTestId("practice-submit").click();
    await expect(practice.getByTestId("practice-mistakes")).toHaveAttribute(
      "data-count",
      String(i),
    );
  }
  await expect(practice.getByTestId("practice-result")).toBeVisible();
  await expect(
    practice.getByTestId(`answer-slot-${hidden.length - 1}`),
  ).toContainText(hidden[hidden.length - 1].text);
  await practice.getByTestId("practice-next").click();
  await expect(practice.getByTestId("practice-prompt")).not.toHaveText(
    state.json.question.prompt,
  );
  await expect(practice.getByTestId("practice-mistakes")).toHaveAttribute(
    "data-count",
    "0",
  );
  await expect(practice.getByTestId("practice-score")).toContainText(
    String(hidden[0].points),
  );
  await practice.close();

  // ---- F002 rooms: host, join by code and link, teams ----
  const hostPage = await owner.newPage();
  await hostPage.goto("/");
  await runtime.assertBackLink(hostPage);
  await hostPage.getByTestId("category-holidays").click();
  await hostPage.getByTestId("source-starter").click();
  await hostPage.getByTestId("source-shared").click();
  await expect(hostPage.getByTestId("rounds")).toHaveValue("5");
  await hostPage.getByTestId("rounds").fill("3");
  await hostPage.getByTestId("host-room").click();
  await hostPage.waitForURL(/\/play\/\d{6}\/host$/);
  const code = await hostPage.getByTestId("room-code").innerText();
  expect(code).toMatch(/^\d{6}$/);
  const invite = await hostPage.getByTestId("invite-link").innerText();
  expect(new URL(invite).hostname).toBe(runtime.hostname);
  expect(new URL(invite).pathname).toBe(`/play/${code}`);
  await expect(hostPage.getByTestId("start-game")).toBeDisabled();

  const member = await runtime.context("member");
  const omar = await member.newPage();
  await omar.goto("/");
  await omar.getByTestId("join-code").fill(code);
  await omar.getByTestId("join-room").click();
  await omar.waitForURL(new RegExp(`/play/${code}$`));
  await omar.getByTestId("display-name").fill("Omar");
  await omar.getByTestId("team-A").click();
  await omar.getByTestId("join-team").click();
  await expect(omar.getByTestId("my-team")).toContainText("A");

  const nadia = await owner.newPage();
  await nadia.goto(new URL(invite).pathname);
  await nadia.getByTestId("display-name").fill("Nadia");
  await nadia.getByTestId("team-A").click();
  await nadia.getByTestId("join-team").click();
  await expect(hostPage.getByTestId("lobby-team-A")).toContainText("Omar");
  await expect(hostPage.getByTestId("lobby-team-A")).toContainText("Nadia");
  await expect(hostPage.getByTestId("start-game")).toBeDisabled();
  await hostPage.getByTestId("move-player-Omar").click();
  await expect(hostPage.getByTestId("lobby-team-B")).toContainText("Omar");
  await expect(omar.getByTestId("my-team")).toContainText("B");
  await hostPage.getByTestId("start-game").click();

  // ---- F003/F004 round 1 (normal points): face-off, play, three strikes, steal ----
  await expect(hostPage.getByTestId("round-label")).toContainText("1");
  await expect(hostPage.getByTestId("multiplier")).toHaveCount(0);
  await expect(omar.getByTestId("buzzer")).toBeEnabled();
  await expect(nadia.getByTestId("buzzer")).toBeEnabled();
  await omar.getByTestId("buzzer").click();
  await expect(hostPage.getByTestId("turn-name")).toContainText("Omar");
  await expect(nadia.getByTestId("buzzer")).toBeDisabled();
  await hostPage.getByTestId("reveal-1").click();
  const r1a1 = await hostPage
    .getByTestId("host-answer-1")
    .getAttribute("data-text");
  await expect(nadia.getByTestId("answer-slot-1")).toContainText(r1a1);
  await expect(hostPage.getByTestId("turn-name")).toContainText("Nadia");
  await hostPage.getByTestId("mark-wrong").click();
  await expect(omar.getByTestId("choose-play")).toBeVisible();
  await expect(nadia.getByTestId("choose-play")).toHaveCount(0);
  await omar.getByTestId("choose-play").click();
  await expect(hostPage.getByTestId("turn-name")).toContainText("Omar");
  await hostPage.getByTestId("reveal-0").click();
  await expect(hostPage.getByTestId("pot")).toContainText("70");
  for (let i = 1; i <= 3; i++) {
    await hostPage.getByTestId("mark-wrong").click();
    await expect(hostPage.getByTestId("strikes")).toHaveAttribute(
      "data-count",
      String(i),
    );
  }
  await expect(hostPage.getByTestId("phase-message")).toContainText("steal");
  await expect(nadia.getByTestId("phase-message")).toContainText("steal");
  await hostPage.getByTestId("reveal-2").click();
  await expect(hostPage.getByTestId("team-score-A")).toContainText("90");
  await expect(omar.getByTestId("team-score-A")).toContainText("90");
  await expect(hostPage.getByTestId("team-score-B")).toContainText("0");
  await hostPage.getByTestId("reveal-rest").click();
  const r1a3 = await hostPage
    .getByTestId("host-answer-3")
    .getAttribute("data-text");
  await expect(omar.getByTestId("answer-slot-3")).toContainText(r1a3);

  // Rejoin: the player comes back to the same team and points.
  await omar.reload();
  await expect(omar.getByTestId("my-team")).toContainText("B");
  await expect(omar.getByTestId("my-points")).toContainText("70");
  await hostPage.getByTestId("next-round").click();

  // ---- round 2 (double): top answer in the face-off, then clear the board ----
  await expect(hostPage.getByTestId("round-label")).toContainText("2");
  await expect(hostPage.getByTestId("multiplier")).toContainText("2");
  await expect(nadia.getByTestId("multiplier")).toContainText("2");
  await nadia.getByTestId("buzzer").click();
  await hostPage.getByTestId("reveal-0").click();
  await expect(nadia.getByTestId("choose-play")).toBeVisible();
  await expect(omar.getByTestId("choose-play")).toHaveCount(0);
  await nadia.getByTestId("choose-play").click();
  await hostPage.getByTestId("reveal-1").click();
  await hostPage.getByTestId("reveal-2").click();
  await hostPage.getByTestId("reveal-3").click();
  await expect(hostPage.getByTestId("team-score-A")).toContainText("290");
  await hostPage.getByTestId("next-round").click();

  // ---- round 3 (double): pass, three strikes, successful steal ----
  await expect(hostPage.getByTestId("round-label")).toContainText("3");
  await omar.getByTestId("buzzer").click();
  await hostPage.getByTestId("reveal-0").click();
  await omar.getByTestId("choose-pass").click();
  await expect(hostPage.getByTestId("turn-name")).toContainText("Nadia");
  for (let i = 0; i < 3; i++) await hostPage.getByTestId("mark-wrong").click();
  await expect(hostPage.getByTestId("phase-message")).toContainText("steal");
  await hostPage.getByTestId("reveal-1").click();
  await expect(hostPage.getByTestId("team-score-B")).toContainText("140");
  await hostPage.getByTestId("next-round").click();

  // ---- results ----
  for (const p of [hostPage, omar]) {
    await expect(p.getByTestId("final-score-A")).toContainText("290");
    await expect(p.getByTestId("final-score-B")).toContainText("140");
    await expect(p.getByTestId("winner")).toContainText("A");
    await expect(p.getByTestId("best-A")).toContainText("Nadia");
    await expect(p.getByTestId("best-A")).toContainText("220");
    await expect(p.getByTestId("best-B")).toContainText("Omar");
    await expect(p.getByTestId("best-B")).toContainText("210");
  }

  // History: the game is saved for its participants.
  const history = await api(runtime, "member", "GET", "/api/games");
  expect(history.json.games).toHaveLength(1);
  const saved = await api(
    runtime,
    "member",
    "GET",
    `/api/games/${history.json.games[0].id}`,
  );
  expect(saved.json.game.teamAScore).toBe(290);
  expect(saved.json.game.teamBScore).toBe(140);
  expect(
    saved.json.game.players.map((p) => [p.name, p.team, p.points]).sort(),
  ).toEqual([
    ["Nadia", "A", 220],
    ["Omar", "B", 210],
  ]);
  await omar.goto("/games");
  await expect(omar.getByTestId("game-row")).toHaveCount(1);
  await expect(omar.getByTestId("game-row")).toContainText("290");
  await omar.getByTestId("game-row").getByRole("link").click();
  await expect(omar.getByTestId("game-best-B")).toContainText("Omar");

  // Host ends the room; the code then shows it has ended.
  await hostPage.getByTestId("end-room").click();
  await expect(hostPage.getByTestId("room-ended")).toBeVisible();
  await omar.goto(`/play/${code}`);
  await expect(omar.getByTestId("room-ended")).toBeVisible();
  expect(
    (await api(runtime, "member", "GET", `/api/rooms/${code}`)).json.status,
  ).toBe("ended");
  await expect(hostPage.getByTestId("final-score-A")).toContainText("290");
  await runtime.screenshot(hostPage);

  // ---- phone-sized smoke ----
  const phone = await runtime.context("member", {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const small = await phone.newPage();
  await small.goto("/");
  await expect(small.getByTestId("join-code")).toBeVisible();
  await expect(small.getByTestId("host-room")).toBeVisible();
  const overflow = await small.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  console.log("behavior ok");
} finally {
  await runtime.close();
}
