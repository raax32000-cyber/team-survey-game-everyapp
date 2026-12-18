import { createFileRoute } from "@tanstack/react-router";
import { api, jsonBody } from "@/server/http";
import * as practice from "@/server/practice";

export const Route = createFileRoute("/api/practice")({
  server: {
    handlers: {
      GET: ({ request }) =>
        api(request, (member) => practice.getPractice(member)),
      POST: ({ request }) =>
        api(request, async (member) =>
          practice.practiceAction(
            member,
            practice.practiceInput.parse(await jsonBody(request)),
          ),
        ),
    },
  },
});
