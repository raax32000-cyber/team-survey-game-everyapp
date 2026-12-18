import { createFileRoute } from "@tanstack/react-router";
import { api, jsonBody } from "@/server/http";
import * as questions from "@/server/questions";

export const Route = createFileRoute("/api/questions/$id")({
  server: {
    handlers: {
      GET: ({ request, params }) =>
        api(request, async (member) => ({
          question: await questions.getQuestion(member, params.id),
        })),
      PUT: ({ request, params }) =>
        api(request, async (member) => ({
          question: await questions.updateQuestion(
            member,
            params.id,
            questions.questionInput.parse(await jsonBody(request)),
          ),
        })),
      DELETE: ({ request, params }) =>
        api(request, (member) => questions.deleteQuestion(member, params.id)),
    },
  },
});
