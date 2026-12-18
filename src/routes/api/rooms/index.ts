import { createFileRoute } from "@tanstack/react-router";
import { api, jsonBody } from "@/server/http";
import * as rooms from "@/server/rooms";

export const Route = createFileRoute("/api/rooms/")({
  server: {
    handlers: {
      POST: ({ request }) =>
        api(
          request,
          async (member) =>
            rooms.createRoom(
              member,
              rooms.createRoomInput.parse(await jsonBody(request)),
              new URL(request.url).origin,
            ),
          201,
        ),
    },
  },
});
