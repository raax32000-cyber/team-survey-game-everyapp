import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { EmptyState } from "@/client/components/EmptyState";
import { OptionSelect } from "@/client/components/OptionSelect";
import { PageHeader } from "@/client/components/PageHeader";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { Input } from "@/client/components/ui/input";
import { messageOf } from "@/client/lib/errors";
import { CATEGORIES, CATEGORY_IDS, categoryLabel } from "@/shared/categories";
import type { Question } from "@/server/questions";
import { deleteQuestion, getQuestions } from "@/serverFunctions/questions";

const searchSchema = z.object({
  search: z.string().optional().catch(undefined),
  category: z.enum(CATEGORY_IDS).optional().catch(undefined),
  scope: z
    .enum(["all", "mine", "shared", "starter"])
    .optional()
    .catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
});

export const Route = createFileRoute("/questions/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => getQuestions({ data: deps }),
  head: () => ({ meta: [{ title: "Questions · Team Survey Game" }] }),
  component: QuestionsPage,
});

const CATEGORY_OPTIONS = [
  { value: "all", label: "All categories" },
  ...CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
];
const SCOPE_OPTIONS = [
  { value: "all", label: "All questions" },
  { value: "mine", label: "Mine" },
  { value: "shared", label: "Shared" },
  { value: "starter", label: "Starter pack" },
];

const VISIBILITY = {
  starter: { label: "Starter", variant: "outline" },
  shared: { label: "Shared", variant: "info" },
  private: { label: "Private", variant: "secondary" },
} as const;

function QuestionsPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/questions/" });
  const [text, setText] = useState(search.search ?? "");
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const filtered = Boolean(
    search.search ||
      search.category ||
      (search.scope && search.scope !== "all"),
  );

  function update(change: Partial<z.infer<typeof searchSchema>>) {
    void navigate({
      search: (prev) => ({ ...prev, page: undefined, ...change }),
      replace: true,
    });
  }

  return (
    <AppShell nav={<AppNav />}>
      <PageHeader
        title="Questions"
        actions={
          <Button
            data-testid="new-question"
            render={<Link to="/questions/new" />}
          >
            <Plus aria-hidden />
            New question
          </Button>
        }
      />
      <div className="flex flex-wrap gap-2">
        <Input
          data-testid="question-search"
          aria-label="Search questions"
          placeholder="Search"
          className="min-w-48 flex-1"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            update({ search: event.target.value || undefined });
          }}
        />
        <OptionSelect
          label="Category"
          testId="category-filter"
          value={search.category ?? "all"}
          options={CATEGORY_OPTIONS}
          onChange={(value) =>
            update({ category: value === "all" ? undefined : (value as never) })
          }
        />
        <OptionSelect
          label="Show"
          testId="scope-filter"
          value={search.scope ?? "all"}
          options={SCOPE_OPTIONS}
          onChange={(value) =>
            update({ scope: value === "all" ? undefined : (value as never) })
          }
        />
      </div>

      {data.questions.length === 0 ? (
        <div data-testid="questions-empty">
          {filtered ? (
            <EmptyState kind="filtered" title="No questions match" />
          ) : (
            <EmptyState
              title="No questions yet"
              description="Write one and it will appear here."
              action={
                <Button render={<Link to="/questions/new" />}>
                  New question
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {data.questions.map((q) => (
            <QuestionRow key={q.id} question={q} />
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <Button
            variant="outline"
            size="sm"
            data-testid="prev-page"
            disabled={data.page <= 1}
            onClick={() =>
              void navigate({
                search: (prev) => ({ ...prev, page: data.page - 1 }),
              })
            }
          >
            Previous
          </Button>
          <span className="text-muted-foreground">
            Page {data.page} of {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            data-testid="next-page"
            disabled={data.page >= pages}
            onClick={() =>
              void navigate({
                search: (prev) => ({ ...prev, page: data.page + 1 }),
              })
            }
          >
            Next
          </Button>
        </div>
      )}
    </AppShell>
  );
}

function QuestionRow({ question }: { question: Question }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const visibility = VISIBILITY[question.visibility];
  return (
    <li
      data-testid="question-row"
      className="flex items-start justify-between gap-3 px-4 py-3"
    >
      <div className="min-w-0 space-y-1">
        <Link
          to="/questions/$id"
          params={{ id: question.id }}
          className="font-medium hover:underline"
        >
          {question.prompt}
        </Link>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Badge variant="secondary" size="sm">
            {categoryLabel(question.category)}
          </Badge>
          <Badge variant={visibility.variant} size="sm">
            {visibility.label}
          </Badge>
          <span>{question.answers.length} answers</span>
        </div>
      </div>
      {question.canEdit && (
        <Dialog open={open} onOpenChange={setOpen}>
          <Button
            variant="ghost"
            size="sm"
            data-testid="delete-question"
            onClick={() => setOpen(true)}
          >
            Delete
          </Button>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete this question?</DialogTitle>
              <DialogDescription>{question.prompt}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>
                Cancel
              </DialogClose>
              <Button
                variant="destructive"
                data-testid="confirm-delete"
                onClick={async () => {
                  try {
                    await deleteQuestion({ data: { id: question.id } });
                    setOpen(false);
                    toast.success("Question deleted.");
                    await router.invalidate();
                  } catch (cause) {
                    toast.error(messageOf(cause));
                  }
                }}
              >
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </li>
  );
}
