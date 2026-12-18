import { DurableObject } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { rooms } from "@/db/schema";
import { saveGame } from "../games";
import {
  applyAction,
  newGame,
  RuleError,
  type Action,
  type GameState,
  type RoundQuestion,
} from "./engine";
import { viewFor } from "./view";

interface Attachment {
  userId: string;
  asHost: boolean;
}

/**
 * One instance per room code: the live game and every screen's WebSocket.
 * Only the app's Worker reaches it, after checking the member and the room.
 */
export class GameRoom extends DurableObject<Env> {
  private state: GameState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<GameState>("state")) ?? null;
    });
  }

  async init(input: {
    code: string;
    orgId: string;
    hostId: string;
    hostName: string;
    questions: RoundQuestion[];
  }) {
    if (this.state) return;
    this.state = newGame(input);
    await this.ctx.storage.put("state", this.state);
  }

  async summary() {
    const s = this.state;
    if (!s) return null;
    return {
      code: s.code,
      status: s.status,
      phase: s.phase,
      rounds: s.questions.length,
      round: s.phase === "lobby" ? 0 : s.roundIndex + 1,
      players: s.players.map((p) => ({ name: p.name, team: p.team })),
    };
  }

  async fetch(request: Request): Promise<Response> {
    const userId = request.headers.get("x-room-user");
    if (!userId || !this.state) return new Response(null, { status: 404 });
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      userId,
      asHost: request.headers.get("x-room-host") === "1",
    } satisfies Attachment);
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const state = this.state;
    if (!state || typeof message !== "string") return;
    const { userId } = ws.deserializeAttachment() as Attachment;
    let action: Action;
    try {
      action = JSON.parse(message) as Action;
    } catch {
      return;
    }
    if (action?.type === ("sync" as string)) return this.send(ws);
    try {
      applyAction(state, userId, action);
    } catch (error) {
      if (error instanceof RuleError) {
        ws.send(JSON.stringify({ type: "error", message: error.message }));
        return;
      }
      throw error;
    }
    if (state.phase === "finished" && !state.gameId) {
      state.gameId = await saveGame(state);
    }
    if (action.type === "end") {
      await db
        .update(rooms)
        .set({ status: "ended" })
        .where(eq(rooms.code, state.code));
    }
    await this.ctx.storage.put("state", state);
    this.broadcast();
  }

  async webSocketClose(ws: WebSocket) {
    try {
      ws.close();
    } catch {
      // Already closed.
    }
    this.broadcast();
  }

  private connected(): Set<string> {
    const ids = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      const attachment = ws.deserializeAttachment() as Attachment | null;
      if (attachment) ids.add(attachment.userId);
    }
    return ids;
  }

  private send(ws: WebSocket, connected = this.connected()) {
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (!attachment || !this.state) return;
    try {
      ws.send(
        JSON.stringify({
          type: "state",
          state: viewFor(
            this.state,
            attachment.userId,
            attachment.asHost,
            connected,
          ),
        }),
      );
    } catch {
      // A socket that is closing gets the next update when it reconnects.
    }
  }

  private broadcast() {
    const connected = this.connected();
    for (const ws of this.ctx.getWebSockets()) this.send(ws, connected);
  }
}
