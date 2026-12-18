import { describe, expect, it } from "vitest";
import { applyAction, newGame, results, type Action } from "./engine";
import { viewFor } from "./view";

const q = (id: string) => ({
  id,
  category: "holidays",
  prompt: `Question ${id}`,
  answers: [40, 30, 20, 10].map((points, i) => ({
    text: `${id}-${i}`,
    points,
    alts: [],
  })),
});

function game() {
  const state = newGame({
    code: "123456",
    orgId: "org",
    hostId: "host",
    hostName: "Host",
    questions: [q("a"), q("b"), q("c")],
  });
  const act = (who: string, action: Action) => applyAction(state, who, action);
  act("n", { type: "join", name: "Nadia", team: "A" });
  act("o", { type: "join", name: "Omar", team: "A" });
  act("host", { type: "move", userId: "o" });
  act("host", { type: "start" });
  return { state, act };
}

describe("a game", () => {
  it("plays three rounds with steals, passes and double rounds", () => {
    const { state, act } = game();
    expect(() => act("n", { type: "start" })).toThrow(/host/);
    act("o", { type: "buzz" });
    expect(() => act("n", { type: "buzz" })).toThrow();
    act("host", { type: "reveal", index: 1 });
    act("host", { type: "wrong" });
    expect(state.round!.control).toBe("B");
    expect(() => act("n", { type: "choose", choice: "play" })).toThrow();
    act("o", { type: "choose", choice: "play" });
    act("host", { type: "reveal", index: 0 });
    expect(state.round!.pot).toBe(70);
    act("host", { type: "wrong" });
    act("host", { type: "wrong" });
    act("host", { type: "wrong" });
    expect(state.phase).toBe("steal");
    act("host", { type: "reveal", index: 2 });
    expect(state.scores).toEqual({ A: 90, B: 0 });
    act("host", { type: "revealRest" });
    act("host", { type: "next" });

    act("n", { type: "buzz" });
    act("host", { type: "reveal", index: 0 });
    act("n", { type: "choose", choice: "play" });
    for (const index of [1, 2, 3]) act("host", { type: "reveal", index });
    expect(state.scores.A).toBe(290);
    act("host", { type: "next" });

    act("o", { type: "buzz" });
    act("host", { type: "reveal", index: 0 });
    act("o", { type: "choose", choice: "pass" });
    expect(state.round!.playing).toBe("A");
    for (let i = 0; i < 3; i++) act("host", { type: "wrong" });
    act("host", { type: "reveal", index: 1 });
    act("host", { type: "next" });

    expect(state.phase).toBe("finished");
    expect(results(state)).toEqual({
      scores: { A: 290, B: 140 },
      winner: "A",
      best: {
        A: { name: "Nadia", points: 220 },
        B: { name: "Omar", points: 210 },
      },
    });
  });

  it("a failed steal banks the pot to the playing team", () => {
    const { state, act } = game();
    act("n", { type: "buzz" });
    act("host", { type: "wrong" });
    act("host", { type: "wrong" });
    expect(state.phase).toBe("faceoff");
    expect(state.round!.buzzed).toBeNull();
    act("o", { type: "buzz" });
    act("host", { type: "reveal", index: 2 });
    act("host", { type: "wrong" });
    act("o", { type: "choose", choice: "play" });
    for (let i = 0; i < 3; i++) act("host", { type: "wrong" });
    act("host", { type: "wrong" });
    expect(state.scores).toEqual({ A: 0, B: 20 });
  });

  it("hides unrevealed answers from players but not the host", () => {
    const { state, act } = game();
    act("n", { type: "buzz" });
    act("host", { type: "reveal", index: 3 });
    const playerView = viewFor(state, "o", true, new Set());
    expect(JSON.stringify(playerView)).not.toContain("a-0");
    expect(playerView.round!.slots[3]).toMatchObject({
      text: "a-3",
      by: "Nadia",
    });
    const hostView = viewFor(state, "host", true, new Set());
    expect(hostView.hostAnswers!.map((a) => a.text)).toEqual([
      "a-0",
      "a-1",
      "a-2",
      "a-3",
    ]);
  });
});
