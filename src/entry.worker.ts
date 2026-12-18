import tanstackEntry from "@tanstack/react-start/server-entry";
import { everyApp, getEveryAppUser } from "@every-app/sdk/server";
import { connectToRoom } from "./server/rooms";
import { memberFrom } from "./server/users";
import { tools } from "./tools";

export { GameRoom } from "./server/game/room";

const SOCKET = /^\/api\/rooms\/(\d{6})\/socket$/;

// everyApp() verifies the identity the Gateway sent before any request reaches
// the app (a request from anywhere else is a 401), and serves the tools.
// A room's WebSocket goes to its Durable Object once the member is known.
export default everyApp<Env>(
  async (request, env) => {
    const socket = SOCKET.exec(new URL(request.url).pathname);
    if (socket) {
      const user = await getEveryAppUser(request, env);
      if (!user)
        return Response.json({ error: "Sign in first." }, { status: 401 });
      return connectToRoom(await memberFrom(user), socket[1]!, request);
    }
    return tanstackEntry.fetch(request);
  },
  { tools },
);
