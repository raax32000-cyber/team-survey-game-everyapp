// The app's tools for AI clients. The Gateway serves them at /mcp and calls
// each with the signed-in user.
import { ToolError, defineTools } from "@every-app/sdk/server";
import { AppError } from "@/server/errors";
import * as questions from "@/server/questions";
import { memberFrom } from "@/server/users";

async function run<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AppError) throw new ToolError(error.message);
    throw error;
  }
}

export const tools = defineTools({
  list_questions: {
    description:
      "List survey questions the user can see (starter pack, shared, their own), 10 per page, with answers and points.",
    risk: "read",
    input: questions.listInput,
    handler: async (input, { user }) =>
      run(async () => questions.listQuestions(await memberFrom(user), input)),
  },
  create_question: {
    description:
      "Add a survey question: a category, the prompt, and 3-8 answers from most to least popular with non-increasing points.",
    risk: "write",
    idempotent: false,
    input: questions.questionInput,
    handler: async (input, { user }) =>
      run(async () => questions.createQuestion(await memberFrom(user), input)),
  },
});
