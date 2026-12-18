import { createFileRoute } from "@tanstack/react-router";
import { listGames } from "@/server/games";
import { api } from "@/server/http";

export const Route = createFileRoute("/api/games/")({
  server: {
    handlers: {
      GET: ({ request }) => api(request, (member) => listGames(member)),
    },
  },
});
