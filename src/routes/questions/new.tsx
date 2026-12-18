import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { PageHeader } from "@/client/components/PageHeader";
import { QuestionForm } from "@/client/components/QuestionForm";
import { createQuestion } from "@/serverFunctions/questions";

export const Route = createFileRoute("/questions/new")({
  head: () => ({ meta: [{ title: "New question · Team Survey Game" }] }),
  component: NewQuestion,
});

function NewQuestion() {
  const navigate = useNavigate();
  return (
    <AppShell nav={<AppNav />}>
      <PageHeader title="New question" />
      <QuestionForm
        submitLabel="Save question"
        onSubmit={async (input) => {
          await createQuestion({ data: input });
          await navigate({ to: "/questions" });
        }}
      />
    </AppShell>
  );
}
