import { createFileRoute } from "@tanstack/react-router";
import { api, jsonBody, query } from "@/server/http";
import * as questions from "@/server/questions";

export const Route = createFileRoute("/api/questions/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        api(request, (member) =>
          questions.listQuestions(
            member,
            questions.listInput.parse(query(request)),
          ),
        ),
      POST: ({ request }) =>
        api(
          request,
          async (member) => ({
            question: await questions.createQuestion(
              member,
              questions.questionInput.parse(await jsonBody(request)),
            ),
          }),
          201,
        ),
    },
  },
});
