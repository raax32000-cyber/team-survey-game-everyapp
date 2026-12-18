import {
  startRuntime,
  expect,
} from "/home/user/oss-new/control/runtime/index.mjs";
import { api, question } from "./lib.mjs";

const runtime = await startRuntime();
try {
  const created = await api(
    runtime,
    "member",
    "POST",
    "/api/questions",
    question("Name a vegetable people grow in a window box", "home", false, [
      "Tomato",
      "Basil",
      "Chilli",
      "Lettuce",
    ]),
  );
  expect(created.status).toBe(201);
  const id = created.json.question.id;

  const room = await api(runtime, "member", "POST", "/api/rooms", {
    categories: ["home"],
    sources: ["mine"],
    rounds: 1,
  });
  expect(room.status).toBe(201);
  const code = room.json.code;
  expect(code).toMatch(/^\d{6}$/);

  await runtime.restart();

  const read = await api(runtime, "member", "GET", `/api/questions/${id}`);
  expect(read.status).toBe(200);
  expect(read.json.question.prompt).toBe(
    "Name a vegetable people grow in a window box",
  );
  expect(read.json.question.answers.map((a) => a.text)).toEqual([
    "Tomato",
    "Basil",
    "Chilli",
    "Lettuce",
  ]);

  const status = await api(runtime, "member", "GET", `/api/rooms/${code}`);
  expect(status.status).toBe(200);
  expect(status.json.status).toBe("open");
  expect(status.json.phase).toBe("lobby");
  expect(status.json.rounds).toBe(1);

  // A player who joined before the restart is still in the room after it.
  const page = await (await runtime.context("member")).newPage();
  await page.goto(`/play/${code}`);
  await page.getByTestId("display-name").fill("Rana");
  await page.getByTestId("team-B").click();
  await page.getByTestId("join-team").click();
  await expect(page.getByTestId("my-team")).toContainText("B");
  await page.close();
  await runtime.restart();
  const after = await api(runtime, "member", "GET", `/api/rooms/${code}`);
  expect(after.json.players).toEqual([{ name: "Rana", team: "B" }]);
  console.log("persistence ok");
} finally {
  await runtime.close();
}
