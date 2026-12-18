import { createServerFn } from "@tanstack/react-start";
import { ensureUserMiddleware } from "@every-app/sdk/tanstack-start";
import { z } from "zod";
import * as questions from "@/server/questions";
import { memberFrom } from "@/server/users";

export const getQuestions = createServerFn()
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => questions.listInput.parse(data ?? {}))
  .handler(async ({ data, context }) =>
    questions.listQuestions(await memberFrom(context.user), data),
  );

const idInput = z.object({ id: z.string().min(1).max(64) });

export const getQuestion = createServerFn()
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => idInput.parse(data))
  .handler(async ({ data, context }) =>
    questions.getQuestion(await memberFrom(context.user), data.id),
  );

export const createQuestion = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => questions.questionInput.parse(data))
  .handler(async ({ data, context }) =>
    questions.createQuestion(await memberFrom(context.user), data),
  );

export const updateQuestion = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) =>
    z
      .object({
        id: z.string().min(1).max(64),
        question: questions.questionInput,
      })
      .parse(data),
  )
  .handler(async ({ data, context }) =>
    questions.updateQuestion(
      await memberFrom(context.user),
      data.id,
      data.question,
    ),
  );

export const deleteQuestion = createServerFn({ method: "POST" })
  .middleware([ensureUserMiddleware])
  .validator((data: unknown) => idInput.parse(data))
  .handler(async ({ data, context }) =>
    questions.deleteQuestion(await memberFrom(context.user), data.id),
  );
