// The rules of a live game, as pure functions over one room's state. The
// room's Durable Object keeps the state and calls `applyAction`.

export type Team = "A" | "B";
export type Phase =
  | "lobby"
  | "faceoff"
  | "decide"
  | "play"
  | "steal"
  | "roundEnd"
  | "finished";

export interface Answer {
  text: string;
  points: number;
  alts: string[];
}

export interface RoundQuestion {
  id: string;
  category: string;
  prompt: string;
  answers: Answer[];
}

export interface Player {
  userId: string;
  name: string;
  team: Team;
  points: number;
  joinedAt: number;
}

interface FaceoffResult {
  userId: string;
  team: Team;
  rank: number | null;
}

export interface RoundState {
  faceoff: { A: string | null; B: string | null };
  buzzed: string | null;
  faceoffTurn: string | null;
  faceoffResults: FaceoffResult[];
  /** Per answer: null while hidden, else who gave it ("" for none). */
  revealed: (string | null)[];
  pot: number;
  strikes: number;
  control: Team | null;
  playing: Team | null;
  turn: number;
  stealer: string | null;
  bankedTo: Team | null;
}

export interface GameState {
  code: string;
  orgId: string;
  hostId: string;
  hostName: string;
  status: "open" | "ended";
  phase: Phase;
  players: Player[];
  questions: RoundQuestion[];
  roundIndex: number;
  round: RoundState | null;
  scores: Record<Team, number>;
  gameId: string | null;
  finishedAt: string | null;
}

export type Action =
  | { type: "join"; name: string; team: Team }
  | { type: "move"; userId: string }
  | { type: "start" }
  | { type: "buzz" }
  | { type: "reveal"; index: number }
  | { type: "wrong" }
  | { type: "choose"; choice: "play" | "pass" }
  | { type: "revealRest" }
  | { type: "next" }
  | { type: "end" };

const MAX_PLAYERS = 16;
const MAX_STRIKES = 3;

export class RuleError extends Error {}

const HOST_ONLY = new Set([
  "move",
  "start",
  "reveal",
  "wrong",
  "revealRest",
  "next",
  "end",
]);

export function newGame(input: {
  code: string;
  orgId: string;
  hostId: string;
  hostName: string;
  questions: RoundQuestion[];
}): GameState {
  return {
    ...input,
    status: "open",
    phase: "lobby",
    players: [],
    roundIndex: 0,
    round: null,
    scores: { A: 0, B: 0 },
    gameId: null,
    finishedAt: null,
  };
}

const other = (team: Team): Team => (team === "A" ? "B" : "A");

/** Last two rounds count double, in games of three rounds or more. */
export function multiplier(state: GameState, index = state.roundIndex): number {
  const total = state.questions.length;
  return total >= 3 && index >= total - 2 ? 2 : 1;
}

function teamPlayers(state: GameState, team: Team): Player[] {
  return state.players
    .filter((p) => p.team === team)
    .sort((a, b) => a.joinedAt - b.joinedAt);
}

export function player(state: GameState, userId: string | null) {
  return userId ? state.players.find((p) => p.userId === userId) : undefined;
}

/** Whose turn it is to answer for the playing team. */
export function turnPlayer(state: GameState): Player | undefined {
  const round = state.round;
  if (!round?.playing) return undefined;
  const team = teamPlayers(state, round.playing);
  return team.length ? team[round.turn % team.length] : undefined;
}

export function question(state: GameState): RoundQuestion | undefined {
  return state.questions[state.roundIndex];
}

function rotationPick(state: GameState, team: Team): string | null {
  const list = teamPlayers(state, team);
  return list.length ? list[state.roundIndex % list.length]!.userId : null;
}

function beginRound(state: GameState, index: number) {
  state.roundIndex = index;
  const q = state.questions[index]!;
  state.round = {
    faceoff: { A: rotationPick(state, "A"), B: rotationPick(state, "B") },
    buzzed: null,
    faceoffTurn: null,
    faceoffResults: [],
    revealed: q.answers.map(() => null),
    pot: 0,
    strikes: 0,
    control: null,
    playing: null,
    turn: 0,
    stealer: null,
    bankedTo: null,
  };
  state.phase = "faceoff";
}

function credit(state: GameState, userId: string | null, points: number) {
  const p = player(state, userId);
  if (p) p.points += points * multiplier(state);
}

function revealAnswer(state: GameState, index: number, by: string | null) {
  const round = state.round!;
  const q = question(state)!;
  if (!Number.isInteger(index) || index < 0 || index >= q.answers.length) {
    throw new RuleError("There is no answer with that number.");
  }
  if (round.revealed[index] !== null) {
    throw new RuleError("That answer is already on the board.");
  }
  round.revealed[index] = by ?? "";
  const points = q.answers[index]!.points;
  round.pot += points;
  credit(state, by, points);
}

function bank(state: GameState, team: Team) {
  const round = state.round!;
  state.scores[team] += round.pot * multiplier(state);
  round.bankedTo = team;
  state.phase = "roundEnd";
}

function teamOf(state: GameState, userId: string): Team {
  return player(state, userId)!.team;
}

function resolveFaceoff(state: GameState) {
  const round = state.round!;
  const results = round.faceoffResults;
  const last = results[results.length - 1]!;
  if (results.length === 1) {
    if (last.rank === 0) return giveControl(state, last.team);
    round.faceoffTurn = round.faceoff[other(last.team)];
    return;
  }
  const ranked = results.filter((r) => r.rank !== null);
  if (ranked.length === 0) {
    // Neither found an answer: both may buzz again.
    round.buzzed = null;
    round.faceoffTurn = null;
    round.faceoffResults = [];
    return;
  }
  ranked.sort((a, b) => a.rank! - b.rank!);
  giveControl(state, ranked[0]!.team);
}

function giveControl(state: GameState, team: Team) {
  const round = state.round!;
  round.control = team;
  round.faceoffTurn = null;
  state.phase = "decide";
  if (round.revealed.every((r) => r !== null)) bank(state, team);
}

function allRevealed(state: GameState) {
  return state.round!.revealed.every((r) => r !== null);
}

/** Changes `state` in place, or throws a RuleError saying why not. */
export function applyAction(
  state: GameState,
  actorId: string,
  action: Action,
): void {
  if (state.status === "ended") throw new RuleError("This room has ended.");
  if (HOST_ONLY.has(action.type) && actorId !== state.hostId) {
    throw new RuleError("Only the host can do that.");
  }
  const round = state.round;
  switch (action.type) {
    case "join": {
      const name = action.name.trim().slice(0, 24);
      if (!name) throw new RuleError("Enter a display name.");
      if (action.team !== "A" && action.team !== "B") {
        throw new RuleError("Pick a team.");
      }
      const existing = player(state, actorId);
      if (existing) {
        existing.name = name;
        if (state.phase === "lobby") existing.team = action.team;
        return;
      }
      if (state.players.length >= MAX_PLAYERS) {
        throw new RuleError(`This room is full (${MAX_PLAYERS} players).`);
      }
      if (
        state.players.some((p) => p.name.toLowerCase() === name.toLowerCase())
      ) {
        throw new RuleError("Someone in this room already uses that name.");
      }
      state.players.push({
        userId: actorId,
        name,
        team: action.team,
        points: 0,
        joinedAt: Date.now() + state.players.length / 1000,
      });
      return;
    }
    case "move": {
      if (state.phase !== "lobby") {
        throw new RuleError("Teams are fixed once the game starts.");
      }
      const p = player(state, action.userId);
      if (!p) throw new RuleError("That player isn't in this room.");
      p.team = other(p.team);
      return;
    }
    case "start": {
      if (state.phase !== "lobby") throw new RuleError("The game has started.");
      if (!teamPlayers(state, "A").length || !teamPlayers(state, "B").length) {
        throw new RuleError("Each team needs at least one player.");
      }
      beginRound(state, 0);
      return;
    }
    case "buzz": {
      if (state.phase !== "faceoff" || !round) {
        throw new RuleError("The buzzer is off.");
      }
      if (actorId !== round.faceoff.A && actorId !== round.faceoff.B) {
        throw new RuleError("Only the face-off players can buzz.");
      }
      if (round.buzzed) throw new RuleError("Someone buzzed first.");
      round.buzzed = actorId;
      round.faceoffTurn = actorId;
      return;
    }
    case "reveal": {
      if (!round) throw new RuleError("No round is in play.");
      if (state.phase === "faceoff") {
        if (!round.faceoffTurn) throw new RuleError("Wait for a buzz.");
        const by = round.faceoffTurn;
        revealAnswer(state, action.index, by);
        round.faceoffResults.push({
          userId: by,
          team: teamOf(state, by),
          rank: action.index,
        });
        resolveFaceoff(state);
      } else if (state.phase === "play") {
        revealAnswer(state, action.index, turnPlayer(state)?.userId ?? null);
        round.turn += 1;
        if (allRevealed(state)) bank(state, round.playing!);
      } else if (state.phase === "steal") {
        revealAnswer(state, action.index, round.stealer);
        bank(state, other(round.playing!));
      } else if (state.phase === "roundEnd") {
        const q = question(state)!;
        if (round.revealed[action.index] !== null || !q.answers[action.index]) {
          throw new RuleError("That answer is already on the board.");
        }
        round.revealed[action.index] = "";
      } else {
        throw new RuleError("Nothing to reveal right now.");
      }
      return;
    }
    case "wrong": {
      if (!round) throw new RuleError("No round is in play.");
      if (state.phase === "faceoff") {
        if (!round.faceoffTurn) throw new RuleError("Wait for a buzz.");
        const by = round.faceoffTurn;
        round.faceoffResults.push({
          userId: by,
          team: teamOf(state, by),
          rank: null,
        });
        resolveFaceoff(state);
      } else if (state.phase === "play") {
        round.strikes += 1;
        round.turn += 1;
        if (round.strikes >= MAX_STRIKES) {
          state.phase = "steal";
          round.stealer = rotationPick(state, other(round.playing!));
        }
      } else if (state.phase === "steal") {
        bank(state, round.playing!);
      } else {
        throw new RuleError("Nothing to judge right now.");
      }
      return;
    }
    case "choose": {
      if (state.phase !== "decide" || !round?.control) {
        throw new RuleError("There's nothing to choose right now.");
      }
      const p = player(state, actorId);
      if (!p || p.team !== round.control) {
        throw new RuleError("Only the team in control chooses.");
      }
      const playing =
        action.choice === "pass" ? other(round.control) : round.control;
      round.playing = playing;
      const team = teamPlayers(state, playing);
      const faceoffIndex = team.findIndex(
        (t) => t.userId === round.faceoff[playing],
      );
      round.turn = faceoffIndex + 1;
      state.phase = "play";
      return;
    }
    case "revealRest": {
      if (state.phase !== "roundEnd" || !round) {
        throw new RuleError("Finish the round first.");
      }
      round.revealed = round.revealed.map((r) => (r === null ? "" : r));
      return;
    }
    case "next": {
      if (state.phase !== "roundEnd")
        throw new RuleError("Finish the round first.");
      if (state.roundIndex + 1 < state.questions.length) {
        beginRound(state, state.roundIndex + 1);
      } else {
        state.phase = "finished";
        state.finishedAt = new Date().toISOString();
      }
      return;
    }
    case "end": {
      state.status = "ended";
      return;
    }
  }
}

export interface Results {
  scores: Record<Team, number>;
  winner: Team | "tie";
  best: Record<Team, { name: string; points: number } | null>;
}

export function results(state: GameState): Results {
  const best = (team: Team) => {
    const top = [...teamPlayers(state, team)].sort(
      (a, b) => b.points - a.points,
    )[0];
    return top ? { name: top.name, points: top.points } : null;
  };
  const { A, B } = state.scores;
  return {
    scores: { A, B },
    winner: A === B ? "tie" : A > B ? "A" : "B",
    best: { A: best("A"), B: best("B") },
  };
}
