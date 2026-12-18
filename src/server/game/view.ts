import {
  multiplier,
  player,
  question,
  results,
  turnPlayer,
  type GameState,
  type Phase,
  type Results,
  type Team,
} from "./engine";

export interface Slot {
  rank: number;
  text?: string;
  points?: number;
  by?: string;
}

/** What one screen sees. Players get revealed answers only. */
export interface RoomView {
  code: string;
  status: "open" | "ended";
  phase: Phase;
  hostName: string;
  asHost: boolean;
  players: {
    userId: string;
    name: string;
    team: Team;
    points: number;
    connected: boolean;
  }[];
  scores: Record<Team, number>;
  roundIndex: number;
  rounds: number;
  me: {
    joined: boolean;
    name: string | null;
    team: Team | null;
    points: number;
    canBuzz: boolean;
    canChoose: boolean;
  };
  round: {
    multiplier: number;
    category: string;
    prompt: string;
    slots: Slot[];
    pot: number;
    strikes: number;
    control: Team | null;
    playing: Team | null;
    faceoffNames: Record<Team, string | null>;
    buzzedName: string | null;
    answeringName: string | null;
    stealerName: string | null;
    bankedTo: Team | null;
  } | null;
  /** The host's copy of every answer, for judging. */
  hostAnswers: { text: string; points: number; revealed: boolean }[] | null;
  results: Results | null;
  gameId: string | null;
}

export function viewFor(
  state: GameState,
  viewerId: string,
  asHost: boolean,
  connected: Set<string>,
): RoomView {
  const me = player(state, viewerId);
  const round = state.round;
  const q = question(state);
  const nameOf = (id: string | null | undefined) =>
    player(state, id ?? null)?.name ?? null;
  const showHost = asHost && viewerId === state.hostId;

  let answeringName: string | null = null;
  if (round && state.phase === "faceoff")
    answeringName = nameOf(round.faceoffTurn);
  if (round && state.phase === "play")
    answeringName = turnPlayer(state)?.name ?? null;
  if (round && state.phase === "steal") answeringName = nameOf(round.stealer);

  return {
    code: state.code,
    status: state.status,
    phase: state.phase,
    hostName: state.hostName,
    asHost: showHost,
    players: state.players.map((p) => ({
      userId: p.userId,
      name: p.name,
      team: p.team,
      points: p.points,
      connected: connected.has(p.userId),
    })),
    scores: state.scores,
    roundIndex: state.roundIndex,
    rounds: state.questions.length,
    me: {
      joined: Boolean(me),
      name: me?.name ?? null,
      team: me?.team ?? null,
      points: me?.points ?? 0,
      canBuzz: Boolean(
        me &&
          round &&
          state.status === "open" &&
          state.phase === "faceoff" &&
          !round.buzzed &&
          (round.faceoff.A === me.userId || round.faceoff.B === me.userId),
      ),
      canChoose: Boolean(
        me && round && state.phase === "decide" && round.control === me.team,
      ),
    },
    round:
      round && q
        ? {
            multiplier: multiplier(state),
            category: q.category,
            prompt: q.prompt,
            slots: q.answers.map((a, rank) => {
              const by = round.revealed[rank];
              if (by === null || by === undefined) return { rank };
              return {
                rank,
                text: a.text,
                points: a.points,
                by: nameOf(by) ?? undefined,
              };
            }),
            pot: round.pot,
            strikes: round.strikes,
            control: round.control,
            playing: round.playing,
            faceoffNames: {
              A: nameOf(round.faceoff.A),
              B: nameOf(round.faceoff.B),
            },
            buzzedName: nameOf(round.buzzed),
            answeringName,
            stealerName: nameOf(round.stealer),
            bankedTo: round.bankedTo,
          }
        : null,
    hostAnswers:
      showHost && round && q
        ? q.answers.map((a, i) => ({
            text: a.text,
            points: a.points,
            revealed: round.revealed[i] !== null,
          }))
        : null,
    results: state.phase === "finished" ? results(state) : null,
    gameId: state.gameId,
  };
}
