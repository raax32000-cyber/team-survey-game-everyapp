import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { useState } from "react";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { PageHeader } from "@/client/components/PageHeader";
import { Alert, AlertDescription } from "@/client/components/ui/alert";
import { Badge } from "@/client/components/ui/badge";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Toggle } from "@/client/components/ui/toggle";
import { messageOf } from "@/client/lib/errors";
import {
  CATEGORIES,
  categoryLabel,
  type CategoryId,
} from "@/shared/categories";
import type { PracticeView } from "@/server/practice";
import { getPractice, practiceAction } from "@/serverFunctions/practice";

export const Route = createFileRoute("/practice")({
  loader: () => getPractice(),
  head: () => ({ meta: [{ title: "Practice · Team Survey Game" }] }),
  component: Practice,
});

function Practice() {
  const initial = Route.useLoaderData();
  const [view, setView] = useState<PracticeView>(initial);
  const [guess, setGuess] = useState("");
  const [categories, setCategories] = useState<string[]>(initial.categories);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<PracticeView>) {
    setError(null);
    setBusy(true);
    try {
      setView(await work());
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setBusy(false);
    }
  }

  const done = view.result !== null;
  const nextData = {
    action: "next" as const,
    categories: categories as CategoryId[],
  };

  return (
    <AppShell nav={<AppNav />}>
      <PageHeader
        title="Practice"
        actions={
          <span className="text-sm">
            Score{" "}
            <strong className="tabular-nums" data-testid="practice-score">
              {view.score}
            </strong>
          </span>
        }
      />

      <div className="flex flex-wrap gap-1.5" aria-label="Categories">
        {CATEGORIES.map((c) => (
          <Toggle
            key={c.id}
            size="sm"
            variant="outline"
            data-testid={`practice-category-${c.id}`}
            pressed={categories.includes(c.id)}
            onPressedChange={(pressed) =>
              setCategories((list) =>
                pressed ? [...list, c.id] : list.filter((id) => id !== c.id),
              )
            }
          >
            {c.label}
          </Toggle>
        ))}
      </div>

      <div className="space-y-4 rounded-xl border border-border bg-card p-5">
        <Badge variant="secondary">
          {categoryLabel(view.question.category)}
        </Badge>
        <p className="text-xl font-semibold" data-testid="practice-prompt">
          {view.question.prompt}
        </p>
        <ol className="grid gap-2 sm:grid-cols-2">
          {view.slots.map((slot) => (
            <li
              key={slot.rank}
              data-testid={`answer-slot-${slot.rank}`}
              className={cn(
                "flex h-12 items-center justify-between gap-3 rounded-lg border px-3",
                slot.found
                  ? "border-primary bg-primary/10"
                  : slot.text
                    ? "border-border bg-background text-muted-foreground"
                    : "border-border bg-muted",
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="text-sm text-muted-foreground tabular-nums">
                  {slot.rank + 1}
                </span>
                {slot.text && (
                  <span className="truncate font-medium">{slot.text}</span>
                )}
              </span>
              {slot.text && (
                <span className="font-semibold tabular-nums">
                  {slot.points}
                </span>
              )}
            </li>
          ))}
        </ol>
        <div className="flex items-center justify-between text-sm">
          <span data-testid="practice-mistakes" data-count={view.mistakes}>
            Mistakes {view.mistakes} of {view.maxMistakes}
          </span>
          {view.outcome === "repeat" && !done && (
            <span className="text-muted-foreground">Already on the board</span>
          )}
        </div>
        {done ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-medium" data-testid="practice-result">
              {view.result === "cleared" ? "Board cleared!" : "Out of guesses."}
            </p>
            <Button
              data-testid="practice-next"
              disabled={busy || categories.length === 0}
              onClick={() => void run(() => practiceAction({ data: nextData }))}
            >
              Next question
            </Button>
          </div>
        ) : (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const text = guess.trim();
              if (!text) return;
              setGuess("");
              void run(() =>
                practiceAction({ data: { action: "guess", text } }),
              );
            }}
          >
            <Input
              data-testid="practice-guess"
              aria-label="Your guess"
              placeholder="Your guess"
              autoComplete="off"
              value={guess}
              onChange={(event) => setGuess(event.target.value)}
            />
            <Button type="submit" data-testid="practice-submit" disabled={busy}>
              Guess
            </Button>
          </form>
        )}
        {!done && (
          <Button
            variant="link"
            size="sm"
            className="px-0"
            disabled={busy || categories.length === 0}
            onClick={() => void run(() => practiceAction({ data: nextData }))}
          >
            Skip to another question
          </Button>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
    </AppShell>
  );
}
