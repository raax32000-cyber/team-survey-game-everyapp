import { createFileRoute } from "@tanstack/react-router";
import { api } from "@/server/http";
import * as rooms from "@/server/rooms";

export const Route = createFileRoute("/api/rooms/$code")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        api(request, (member) => rooms.roomStatus(member, params.code)),
    },
  },
});
