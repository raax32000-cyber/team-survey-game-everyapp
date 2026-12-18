import { and, count, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { questions } from "@/db/schema";
import { CATEGORY_IDS } from "@/shared/categories";
import { AppError } from "./errors";
import type { Member } from "./users";

const answerInput = z.object({
  text: z.string().trim().min(1, "Every answer needs text").max(60),
  points: z.number().int().min(1, "Points start at 1").max(100),
  alts: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
});

export const questionInput = z
  .object({
    category: z.enum(CATEGORY_IDS, { message: "Pick a category" }),
    prompt: z.string().trim().min(5, "Write the question").max(200),
    shared: z.boolean(),
    answers: z
      .array(answerInput)
      .min(3, "Give at least 3 answers")
      .max(8, "Give at most 8 answers"),
  })
  .superRefine((value, ctx) => {
    value.answers.forEach((answer, i) => {
      const prev = value.answers[i - 1];
      if (prev && answer.points > prev.points) {
        ctx.addIssue({
          code: "custom",
          path: ["answers", i, "points"],
          message: "Each answer is worth no more than the one above it",
        });
      }
    });
  });

export type QuestionInput = z.infer<typeof questionInput>;

export const listInput = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORY_IDS).optional(),
  scope: z.enum(["all", "mine", "shared", "starter"]).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
});

export interface StoredAnswer {
  text: string;
  points: number;
  alts: string[];
}

export interface Question {
  id: string;
  category: string;
  prompt: string;
  visibility: "starter" | "private" | "shared";
  mine: boolean;
  canEdit: boolean;
  answers: StoredAnswer[];
  updatedAt: string;
}

const PAGE_SIZE = 10;

type Row = typeof questions.$inferSelect;

function present(member: Member, row: Row): Question {
  const mine = row.authorId === member.id;
  return {
    id: row.id,
    category: row.category,
    prompt: row.prompt,
    visibility: row.visibility,
    mine,
    canEdit:
      row.visibility !== "starter" &&
      (mine || (row.visibility === "shared" && member.admin)),
    answers: JSON.parse(row.answers) as StoredAnswer[],
    updatedAt: row.updatedAt,
  };
}

/** Rows this member may read: the starter pack, the org's shared ones, their own. */
export function readable(member: Member): SQL {
  return or(
    eq(questions.visibility, "starter"),
    and(eq(questions.orgId, member.orgId), eq(questions.visibility, "shared")),
    and(eq(questions.orgId, member.orgId), eq(questions.authorId, member.id)),
  )!;
}

export async function listQuestions(
  member: Member,
  input: z.infer<typeof listInput>,
) {
  const page = input.page ?? 1;
  const filters: SQL[] = [readable(member)];
  if (input.category) filters.push(eq(questions.category, input.category));
  if (input.search) {
    const escaped = input.search.replace(/[\\%_]/g, (c) => `\\${c}`);
    filters.push(sql`${questions.prompt} LIKE ${`%${escaped}%`} ESCAPE '\\'`);
  }
  if (input.scope === "mine") filters.push(eq(questions.authorId, member.id));
  if (input.scope === "shared")
    filters.push(eq(questions.visibility, "shared"));
  if (input.scope === "starter")
    filters.push(eq(questions.visibility, "starter"));
  const where = and(...filters);
  const [rows, [total]] = await Promise.all([
    db
      .select()
      .from(questions)
      .where(where)
      .orderBy(
        sql`${questions.visibility} = 'starter'`,
        desc(questions.updatedAt),
        questions.id,
      )
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(questions).where(where),
  ]);
  return {
    questions: rows.map((row) => present(member, row)),
    page,
    pageSize: PAGE_SIZE,
    total: total?.n ?? 0,
  };
}

export async function getQuestion(
  member: Member,
  id: string,
): Promise<Question> {
  const [row] = await db
    .select()
    .from(questions)
    .where(and(eq(questions.id, id), readable(member)));
  if (!row) throw new AppError(404, "No question with that id.");
  return present(member, row);
}

function columns(input: QuestionInput) {
  return {
    category: input.category,
    prompt: input.prompt,
    visibility: input.shared ? ("shared" as const) : ("private" as const),
    answers: JSON.stringify(input.answers),
  };
}

export async function createQuestion(
  member: Member,
  input: QuestionInput,
): Promise<Question> {
  const [row] = await db
    .insert(questions)
    .values({
      id: crypto.randomUUID(),
      orgId: member.orgId,
      authorId: member.id,
      ...columns(input),
    })
    .returning();
  return present(member, row!);
}

async function editable(member: Member, id: string) {
  const question = await getQuestion(member, id);
  if (!question.canEdit) {
    throw new AppError(
      403,
      question.visibility === "starter"
        ? "Starter questions can't be changed."
        : "Only its author or an admin can change this question.",
    );
  }
  return question;
}

export async function updateQuestion(
  member: Member,
  id: string,
  input: QuestionInput,
): Promise<Question> {
  await editable(member, id);
  const [row] = await db
    .update(questions)
    .set({ ...columns(input), updatedAt: sql`(current_timestamp)` })
    .where(and(eq(questions.id, id), eq(questions.orgId, member.orgId)))
    .returning();
  return present(member, row!);
}

export async function deleteQuestion(member: Member, id: string) {
  await editable(member, id);
  await db
    .delete(questions)
    .where(and(eq(questions.id, id), eq(questions.orgId, member.orgId)));
  return { id };
}

type Source = "starter" | "shared" | "mine";

/** Questions a member may play, in random order. */
export async function playableQuestions(
  member: Member,
  opts: {
    categories: string[];
    sources: Source[];
    limit: number;
    excludeId?: string;
  },
) {
  const sourceFilters: SQL[] = [];
  if (opts.sources.includes("starter"))
    sourceFilters.push(eq(questions.visibility, "starter"));
  if (opts.sources.includes("shared")) {
    sourceFilters.push(
      and(
        eq(questions.orgId, member.orgId),
        eq(questions.visibility, "shared"),
      )!,
    );
  }
  if (opts.sources.includes("mine")) {
    sourceFilters.push(
      and(
        eq(questions.orgId, member.orgId),
        eq(questions.authorId, member.id),
      )!,
    );
  }
  if (!sourceFilters.length || !opts.categories.length) return [];
  const filters = [
    or(...sourceFilters)!,
    inArray(questions.category, opts.categories),
  ];
  if (opts.excludeId) filters.push(sql`${questions.id} <> ${opts.excludeId}`);
  const rows = await db
    .select()
    .from(questions)
    .where(and(...filters))
    .orderBy(sql`random()`)
    .limit(opts.limit);
  return rows.map((row) => ({
    id: row.id,
    category: row.category,
    prompt: row.prompt,
    answers: JSON.parse(row.answers) as StoredAnswer[],
  }));
}
