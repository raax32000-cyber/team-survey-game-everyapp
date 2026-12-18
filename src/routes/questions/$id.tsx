import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { EmptyState } from "@/client/components/EmptyState";
import { PageHeader } from "@/client/components/PageHeader";
import { QuestionForm } from "@/client/components/QuestionForm";
import { Badge } from "@/client/components/ui/badge";
import { categoryLabel, type CategoryId } from "@/shared/categories";
import { getQuestion, updateQuestion } from "@/serverFunctions/questions";

export const Route = createFileRoute("/questions/$id")({
  loader: async ({ params }) => {
    try {
      return await getQuestion({ data: { id: params.id } });
    } catch {
      return null;
    }
  },
  head: () => ({ meta: [{ title: "Question · Team Survey Game" }] }),
  component: QuestionPage,
});

function QuestionPage() {
  const question = Route.useLoaderData();
  const navigate = useNavigate();
  if (!question) {
    return (
      <AppShell nav={<AppNav />}>
        <PageHeader title="Question not found" />
        <EmptyState
          kind="error"
          title="This question doesn't exist or isn't shared with you"
        />
      </AppShell>
    );
  }
  if (!question.canEdit) {
    return (
      <AppShell nav={<AppNav />}>
        <PageHeader
          title={question.prompt}
          description={
            <Badge variant="secondary">
              {categoryLabel(question.category)}
            </Badge>
          }
        />
        <ol className="divide-y divide-border rounded-xl border border-border bg-card">
          {question.answers.map((answer, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <span>
                {i + 1}. {answer.text}
                {answer.alts.length > 0 && (
                  <span className="text-muted-foreground">
                    {" "}
                    · also {answer.alts.join(", ")}
                  </span>
                )}
              </span>
              <span className="font-semibold tabular-nums">
                {answer.points}
              </span>
            </li>
          ))}
        </ol>
      </AppShell>
    );
  }
  return (
    <AppShell nav={<AppNav />}>
      <PageHeader title="Edit question" />
      <QuestionForm
        submitLabel="Save changes"
        initial={{
          prompt: question.prompt,
          category: question.category as CategoryId,
          shared: question.visibility === "shared",
          answers: question.answers,
        }}
        onSubmit={async (input) => {
          await updateQuestion({ data: { id: question.id, question: input } });
          await navigate({ to: "/questions" });
        }}
      />
    </AppShell>
  );
}
