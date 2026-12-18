import {
  startRuntime,
  expect,
} from "/home/user/oss-new/control/runtime/index.mjs";
import { api, question } from "./lib.mjs";

const runtime = await startRuntime();
try {
  await runtime.assertPrivateAccess([
    "/",
    "/questions",
    "/practice",
    "/games",
    "/api/questions",
    "/api/games",
    "/api/practice",
  ]);

  // Anonymous and outsider are refused on the API and the room pages too.
  for (const role of [undefined, "outsider"]) {
    expect(
      (
        await api(runtime, role, "POST", "/api/rooms", {
          categories: ["food"],
          sources: ["starter"],
          rounds: 1,
        })
      ).status >= 300,
    ).toBe(true);
    expect(
      (await api(runtime, role, "GET", "/play/123456")).status >= 300,
    ).toBe(true);
    expect(
      (await api(runtime, role, "GET", "/api/rooms/123456/socket")).status >=
        300,
    ).toBe(true);
  }

  // No sign-in page of the app's own.
  for (const path of [
    "/login",
    "/signin",
    "/sign-in",
    "/signup",
    "/register",
    "/logout",
  ]) {
    const response = await api(runtime, "member", "GET", path);
    expect(response.status, path).toBe(404);
  }

  // A private question is its author's alone, admins included.
  const priv = await api(
    runtime,
    "member",
    "POST",
    "/api/questions",
    question("Name something people forget to pack", "travel", false, [
      "Charger",
      "Toothbrush",
      "Socks",
      "Passport",
    ]),
  );
  expect(priv.status).toBe(201);
  const privId = priv.json.question.id;
  expect(
    (await api(runtime, "owner", "GET", `/api/questions/${privId}`)).status,
  ).toBe(404);
  expect(
    (
      await api(
        runtime,
        "owner",
        "PUT",
        `/api/questions/${privId}`,
        question("Changed", "travel", true, ["A", "B", "C"]),
      )
    ).status,
  ).toBe(404);
  expect(
    (await api(runtime, "owner", "DELETE", `/api/questions/${privId}`)).status,
  ).toBe(404);
  const ownerList = await api(
    runtime,
    "owner",
    "GET",
    "/api/questions?search=forget%20to%20pack",
  );
  expect(ownerList.json.questions).toHaveLength(0);
  expect(
    (await api(runtime, "member", "GET", `/api/questions/${privId}`)).status,
  ).toBe(200);

  // A shared question: others read it; only the author or an admin changes it.
  const shared = await api(
    runtime,
    "owner",
    "POST",
    "/api/questions",
    question("Name a sport played with a net", "sport", true, [
      "Tennis",
      "Volleyball",
      "Badminton",
      "Football",
    ]),
  );
  expect(shared.status).toBe(201);
  const sharedId = shared.json.question.id;
  expect(
    (await api(runtime, "member", "GET", `/api/questions/${sharedId}`)).status,
  ).toBe(200);
  expect(
    (
      await api(
        runtime,
        "member",
        "PUT",
        `/api/questions/${sharedId}`,
        question("Hijacked", "sport", true, ["A", "B", "C"]),
      )
    ).status,
  ).toBe(403);
  expect(
    (await api(runtime, "member", "DELETE", `/api/questions/${sharedId}`))
      .status,
  ).toBe(403);
  expect(
    (await api(runtime, "member", "GET", `/api/questions/${sharedId}`)).json
      .question.prompt,
  ).toBe("Name a sport played with a net");

  const memberShared = await api(
    runtime,
    "member",
    "POST",
    "/api/questions",
    question("Name a fruit you peel before eating", "food", true, [
      "Banana",
      "Orange",
      "Mango",
    ]),
  );
  const memberSharedId = memberShared.json.question.id;
  const adminEdit = await api(
    runtime,
    "owner",
    "PUT",
    `/api/questions/${memberSharedId}`,
    question("Name a fruit you peel first", "food", true, [
      "Banana",
      "Orange",
      "Mango",
    ]),
  );
  expect(adminEdit.status).toBe(200);
  expect(
    (await api(runtime, "owner", "DELETE", `/api/questions/${memberSharedId}`))
      .status,
  ).toBe(200);
  expect(
    (await api(runtime, "member", "GET", `/api/questions/${memberSharedId}`))
      .status,
  ).toBe(404);

  // The starter pack is read-only, even for admins.
  const starter = await api(
    runtime,
    "owner",
    "GET",
    "/api/questions?scope=starter",
  );
  expect(starter.json.questions.length).toBeGreaterThan(0);
  const starterId = starter.json.questions[0].id;
  expect(
    (
      await api(
        runtime,
        "owner",
        "PUT",
        `/api/questions/${starterId}`,
        question("Changed", "food", true, ["A", "B", "C"]),
      )
    ).status,
  ).toBe(403);
  expect(
    (await api(runtime, "owner", "DELETE", `/api/questions/${starterId}`))
      .status,
  ).toBe(403);

  // Rooms pick only questions the host may play: someone else's private one never.
  const noneMatch = await api(runtime, "owner", "POST", "/api/rooms", {
    categories: ["travel"],
    sources: ["shared", "mine"],
    rounds: 1,
  });
  expect(noneMatch.status).toBe(400);

  // Game history: participants and admins only.
  const db = await runtime.database();
  const org = await db
    .prepare("SELECT org_id FROM questions WHERE id = ?")
    .bind(sharedId)
    .first();
  await db
    .prepare(
      `INSERT INTO games (id, org_id, room_code, host_id, host_name, played_at, rounds, team_a_score, team_b_score, winner, best_a, best_b)
    VALUES ('game-elsewhere', ?, '111111', 'someone-else', 'Hala', '2026-12-01T19:00:00.000Z', 3, 120, 80, 'A', 'Hala', 'Yusuf')`,
    )
    .bind(org.org_id)
    .run();
  await db
    .prepare(
      `INSERT INTO game_players (game_id, user_id, name, team, points) VALUES ('game-elsewhere', 'someone-else', 'Hala', 'A', 120)`,
    )
    .run();
  expect(
    (await api(runtime, "member", "GET", "/api/games/game-elsewhere")).status,
  ).toBe(404);
  expect(
    (await api(runtime, "member", "GET", "/api/games")).json.games.map(
      (g) => g.id,
    ),
  ).not.toContain("game-elsewhere");
  expect(
    (await api(runtime, "owner", "GET", "/api/games/game-elsewhere")).status,
  ).toBe(200);
  expect(
    (await api(runtime, "owner", "GET", "/api/games")).json.games.map(
      (g) => g.id,
    ),
  ).toContain("game-elsewhere");

  // Room roles: only the host runs the board; a player's host commands are refused.
  const room = await api(runtime, "owner", "POST", "/api/rooms", {
    categories: ["sport"],
    sources: ["shared"],
    rounds: 1,
  });
  expect(room.status).toBe(201);
  const code = room.json.code;
  const memberPage = await (await runtime.context("member")).newPage();
  await memberPage.goto(`/play/${code}/host`);
  await expect(memberPage.getByTestId("not-host")).toBeVisible();
  await expect(memberPage.getByTestId("start-game")).toHaveCount(0);
  await memberPage.goto(`/play/${code}`);
  await memberPage.getByTestId("display-name").fill("Omar");
  await memberPage.getByTestId("team-B").click();
  await memberPage.getByTestId("join-team").click();
  await expect(memberPage.getByTestId("my-team")).toContainText("B");
  const refused = await memberPage.evaluate(async (path) => {
    const url = new URL(path, location.href);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url);
    return await new Promise((resolve) => {
      ws.onopen = () => ws.send(JSON.stringify({ type: "start" }));
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === "error") {
          resolve(message.message);
          ws.close();
        }
      };
      setTimeout(() => resolve("no reply"), 5000);
    });
  }, `/api/rooms/${code}/socket`);
  expect(refused).toMatch(/host/i);
  const stillLobby = await api(runtime, "owner", "GET", `/api/rooms/${code}`);
  expect(stillLobby.json.phase).toBe("lobby");

  // Ended and unknown codes show a clear state.
  await memberPage.goto("/play/999999");
  await expect(memberPage.getByTestId("room-missing")).toBeVisible();
  console.log("authorization ok");
} finally {
  await runtime.close();
}
