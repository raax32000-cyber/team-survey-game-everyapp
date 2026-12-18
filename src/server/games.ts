import { and, desc, eq, exists, inArray } from "drizzle-orm";
import { db } from "@/db";
import { gamePlayers, games, rooms } from "@/db/schema";
import { results, type GameState } from "./game/engine";
import { AppError } from "./errors";
import type { Member } from "./users";

/** Saves a finished game once; returns its id. */
export async function saveGame(state: GameState): Promise<string> {
  const id = crypto.randomUUID();
  const summary = results(state);
  await db.batch([
    db.insert(games).values({
      id,
      orgId: state.orgId,
      roomCode: state.code,
      hostId: state.hostId,
      hostName: state.hostName,
      playedAt: state.finishedAt ?? new Date().toISOString(),
      rounds: state.questions.length,
      teamAScore: summary.scores.A,
      teamBScore: summary.scores.B,
      winner: summary.winner,
      bestA: summary.best.A?.name ?? null,
      bestB: summary.best.B?.name ?? null,
    }),
    ...state.players.map((p) =>
      db.insert(gamePlayers).values({
        gameId: id,
        userId: p.userId,
        name: p.name,
        team: p.team,
        points: p.points,
      }),
    ),
    db.update(rooms).set({ gameId: id }).where(eq(rooms.code, state.code)),
  ]);
  return id;
}

/** Games this member took part in or hosted; an admin sees all of the org's. */
function visible(member: Member) {
  const scope = eq(games.orgId, member.orgId);
  if (member.admin) return scope;
  return and(
    scope,
    exists(
      db
        .select({ one: gamePlayers.userId })
        .from(gamePlayers)
        .where(
          and(
            eq(gamePlayers.gameId, games.id),
            eq(gamePlayers.userId, member.id),
          ),
        ),
    ),
  );
}

export async function listGames(member: Member) {
  const rows = await db
    .select()
    .from(games)
    .where(visible(member))
    .orderBy(desc(games.playedAt))
    .limit(100);
  return { games: rows.map(presentGame) };
}

function presentGame(row: typeof games.$inferSelect) {
  return {
    id: row.id,
    roomCode: row.roomCode,
    hostName: row.hostName,
    playedAt: row.playedAt,
    rounds: row.rounds,
    teamAScore: row.teamAScore,
    teamBScore: row.teamBScore,
    winner: row.winner,
    bestA: row.bestA,
    bestB: row.bestB,
  };
}

export async function getGame(member: Member, id: string) {
  const [row] = await db
    .select()
    .from(games)
    .where(and(eq(games.id, id), visible(member)));
  if (!row) throw new AppError(404, "No game with that id.");
  const players = await db
    .select({
      name: gamePlayers.name,
      team: gamePlayers.team,
      points: gamePlayers.points,
    })
    .from(gamePlayers)
    .where(inArray(gamePlayers.gameId, [id]))
    .orderBy(desc(gamePlayers.points));
  return { game: { ...presentGame(row), players } };
}
