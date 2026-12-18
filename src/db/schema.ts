import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

/** One row per member who has used the app, keyed by the Gateway's user id. */
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull(),
  email: text("email").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

/**
 * A survey question. `visibility` is "starter" (seeded, read-only, no
 * author), "private" (its author only) or "shared" (the organization).
 * `answers` is JSON: [{ text, points, alts }], most popular first.
 */
export const questions = sqliteTable(
  "questions",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id"),
    authorId: text("author_id"),
    visibility: text("visibility", {
      enum: ["starter", "private", "shared"],
    }).notNull(),
    category: text("category").notNull(),
    prompt: text("prompt").notNull(),
    answers: text("answers").notNull(),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(current_timestamp)`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(current_timestamp)`),
  },
  (t) => [
    index("questions_org_idx").on(t.orgId, t.visibility),
    index("questions_author_idx").on(t.authorId),
  ],
);

/** A room code and who hosts it; the live state is in its Durable Object. */
export const rooms = sqliteTable("rooms", {
  code: text("code").primaryKey(),
  orgId: text("org_id").notNull(),
  hostId: text("host_id").notNull(),
  status: text("status", { enum: ["open", "ended"] })
    .notNull()
    .default("open"),
  gameId: text("game_id"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

/** A finished game. */
export const games = sqliteTable("games", {
  id: text("id").primaryKey(),
  orgId: text("org_id").notNull(),
  roomCode: text("room_code").notNull(),
  hostId: text("host_id").notNull(),
  hostName: text("host_name").notNull(),
  playedAt: text("played_at").notNull(),
  rounds: integer("rounds").notNull(),
  teamAScore: integer("team_a_score").notNull(),
  teamBScore: integer("team_b_score").notNull(),
  winner: text("winner", { enum: ["A", "B", "tie"] }).notNull(),
  bestA: text("best_a"),
  bestB: text("best_b"),
});

export const gamePlayers = sqliteTable(
  "game_players",
  {
    gameId: text("game_id").notNull(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    team: text("team", { enum: ["A", "B"] }).notNull(),
    points: integer("points").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.userId] }),
    index("game_players_user_idx").on(t.userId),
  ],
);

/** Each member's practice board: one row, replaced as they go. */
export const practiceSessions = sqliteTable("practice_sessions", {
  userId: text("user_id").primaryKey(),
  questionId: text("question_id").notNull(),
  categories: text("categories").notNull(),
  revealed: text("revealed").notNull(),
  mistakes: integer("mistakes").notNull().default(0),
  score: integer("score").notNull().default(0),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});
