import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { practiceSessions, questions } from "@/db/schema";
import { CATEGORY_IDS } from "@/shared/categories";
import { matchAnswer } from "@/shared/matching";
import { AppError } from "./errors";
import { playableQuestions, readable, type StoredAnswer } from "./questions";
import type { Member } from "./users";

const MAX_MISTAKES = 3;

export const practiceInput = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    categories: z.array(z.enum(CATEGORY_IDS)).min(1).optional(),
  }),
  z.object({ action: z.literal("guess"), text: z.string().max(100) }),
  z.object({
    action: z.literal("next"),
    categories: z.array(z.enum(CATEGORY_IDS)).min(1).optional(),
  }),
]);

type Session = typeof practiceSessions.$inferSelect;

export interface PracticeView {
  question: { id: string; prompt: string; category: string };
  slots: { rank: number; text?: string; points?: number; found?: boolean }[];
  mistakes: number;
  maxMistakes: number;
  score: number;
  categories: string[];
  result: "cleared" | "out" | null;
  outcome?: "hit" | "miss" | "repeat";
}

async function pickQuestion(
  member: Member,
  categories: string[],
  excludeId?: string,
) {
  let [picked] = await playableQuestions(member, {
    categories,
    sources: ["starter", "shared"],
    limit: 1,
    excludeId,
  });
  if (!picked && excludeId) {
    [picked] = await playableQuestions(member, {
      categories,
      sources: ["starter", "shared"],
      limit: 1,
    });
  }
  if (!picked) throw new AppError(404, "No questions in those categories.");
  return picked;
}

async function save(
  member: Member,
  values: Omit<Session, "userId" | "updatedAt">,
) {
  const row = {
    ...values,
    userId: member.id,
    updatedAt: new Date().toISOString(),
  };
  await db
    .insert(practiceSessions)
    .values(row)
    .onConflictDoUpdate({ target: practiceSessions.userId, set: row });
  return row;
}

async function load(member: Member) {
  const [session] = await db
    .select()
    .from(practiceSessions)
    .where(eq(practiceSessions.userId, member.id));
  if (!session) return null;
  const [question] = await db
    .select()
    .from(questions)
    .where(and(eq(questions.id, session.questionId), readable(member)));
  if (!question) return null;
  return {
    session,
    question,
    answers: JSON.parse(question.answers) as StoredAnswer[],
  };
}

async function fresh(
  member: Member,
  categories: string[],
  score: number,
  excludeId?: string,
) {
  const picked = await pickQuestion(member, categories, excludeId);
  await save(member, {
    questionId: picked.id,
    categories: JSON.stringify(categories),
    revealed: "[]",
    mistakes: 0,
    score,
  });
  return (await load(member))!;
}

function present(
  loaded: NonNullable<Awaited<ReturnType<typeof load>>>,
): PracticeView {
  const { session, question, answers } = loaded;
  const revealed = JSON.parse(session.revealed) as number[];
  const cleared = revealed.length === answers.length;
  const out = session.mistakes >= MAX_MISTAKES;
  const showAll = cleared || out;
  return {
    question: {
      id: question.id,
      prompt: question.prompt,
      category: question.category,
    },
    slots: answers.map((a, rank) => {
      const found = revealed.includes(rank);
      return found || showAll
        ? { rank, text: a.text, points: a.points, found }
        : { rank };
    }),
    mistakes: session.mistakes,
    maxMistakes: MAX_MISTAKES,
    score: session.score,
    categories: JSON.parse(session.categories) as string[],
    result: cleared ? "cleared" : out ? "out" : null,
  };
}

export async function getPractice(member: Member): Promise<PracticeView> {
  const loaded =
    (await load(member)) ?? (await fresh(member, [...CATEGORY_IDS], 0));
  return present(loaded);
}

export async function practiceAction(
  member: Member,
  input: z.infer<typeof practiceInput>,
): Promise<PracticeView> {
  const current = await load(member);
  if (input.action === "start") {
    return present(
      await fresh(member, input.categories ?? [...CATEGORY_IDS], 0),
    );
  }
  if (input.action === "next") {
    const categories =
      input.categories ??
      (current
        ? (JSON.parse(current.session.categories) as string[])
        : [...CATEGORY_IDS]);
    return present(
      await fresh(
        member,
        categories,
        current?.session.score ?? 0,
        current?.question.id,
      ),
    );
  }
  if (!current) throw new AppError(404, "Open a question first.");
  const view = present(current);
  if (view.result)
    throw new AppError(400, "This board is finished. Load the next question.");
  const index = matchAnswer(input.text, current.answers);
  const revealed = JSON.parse(current.session.revealed) as number[];
  let outcome: PracticeView["outcome"];
  if (index >= 0 && revealed.includes(index)) {
    outcome = "repeat";
  } else if (index >= 0) {
    outcome = "hit";
    revealed.push(index);
    current.session.score += current.answers[index]!.points;
  } else {
    outcome = "miss";
    current.session.mistakes += 1;
  }
  current.session.revealed = JSON.stringify(revealed);
  await save(member, current.session);
  return { ...present(current), outcome };
}
