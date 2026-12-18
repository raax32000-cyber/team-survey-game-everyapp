import { createFileRoute } from "@tanstack/react-router";
import { getGame } from "@/server/games";
import { api } from "@/server/http";

export const Route = createFileRoute("/api/games/$id")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        api(request, (member) => getGame(member, params.id)),
    },
  },
});
