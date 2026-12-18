import { and, eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { CATEGORY_IDS } from "@/shared/categories";
import { AppError } from "./errors";
import { playableQuestions } from "./questions";
import type { Member } from "./users";

export const createRoomInput = z.object({
  categories: z
    .array(z.enum(CATEGORY_IDS))
    .min(1, "Pick at least one category"),
  sources: z
    .array(z.enum(["starter", "shared", "mine"]))
    .min(1, "Pick where questions come from"),
  rounds: z.coerce.number().int().min(1).max(10).default(5),
});

const codeInput = z.string().regex(/^\d{6}$/, "A room code is 6 digits");

function roomStub(code: string) {
  return env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
}

function randomCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 900000;
  return String(100000 + n);
}

function displayName(member: Member) {
  return member.email.split("@")[0] || member.email;
}

export async function createRoom(
  member: Member,
  input: z.infer<typeof createRoomInput>,
  origin: string,
) {
  const picked = await playableQuestions(member, {
    categories: input.categories,
    sources: input.sources,
    limit: input.rounds,
  });
  if (picked.length < input.rounds) {
    throw new AppError(
      400,
      picked.length === 0
        ? "No questions match those categories."
        : `Only ${picked.length} questions match. Pick more categories or fewer rounds.`,
    );
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const inserted = await db
      .insert(rooms)
      .values({ code, orgId: member.orgId, hostId: member.id })
      .onConflictDoNothing()
      .returning({ code: rooms.code });
    if (!inserted.length) continue;
    await roomStub(code).init({
      code,
      orgId: member.orgId,
      hostId: member.id,
      hostName: displayName(member),
      questions: picked,
    });
    return { code, url: `${origin}/play/${code}` };
  }
  throw new AppError(409, "Couldn't find a free room code. Try again.");
}

/** The room's row, or null when this organization has no room with the code. */
async function findRoom(member: Member, code: string) {
  if (!codeInput.safeParse(code).success) return null;
  const [row] = await db
    .select()
    .from(rooms)
    .where(and(eq(rooms.code, code), eq(rooms.orgId, member.orgId)));
  return row ?? null;
}

export async function roomInfo(member: Member, code: string) {
  const row = await findRoom(member, code);
  if (!row) return null;
  return {
    code: row.code,
    status: row.status,
    isHost: row.hostId === member.id,
    gameId: row.gameId,
  };
}

export async function roomStatus(member: Member, code: string) {
  const row = await findRoom(member, code);
  if (!row) throw new AppError(404, "No room with that code.");
  return roomStub(code).summary();
}

/** Hands an authorized WebSocket upgrade to the room. */
export async function connectToRoom(
  member: Member,
  code: string,
  request: Request,
): Promise<Response> {
  const row = await findRoom(member, code);
  if (!row)
    return Response.json({ error: "No room with that code." }, { status: 404 });
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return Response.json({ error: "Expected a WebSocket." }, { status: 426 });
  }
  const asHost =
    new URL(request.url).searchParams.get("as") === "host" &&
    row.hostId === member.id;
  const headers = new Headers(request.headers);
  headers.set("x-room-user", member.id);
  headers.set("x-room-host", asHost ? "1" : "0");
  return roomStub(code).fetch(new Request("https://room/socket", { headers }));
}
