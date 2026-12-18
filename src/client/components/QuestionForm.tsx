import { Plus, X } from "lucide-react";
import { useState } from "react";
import { OptionSelect } from "@/client/components/OptionSelect";
import { Alert, AlertDescription } from "@/client/components/ui/alert";
import { Button } from "@/client/components/ui/button";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Switch } from "@/client/components/ui/switch";
import { Textarea } from "@/client/components/ui/textarea";
import { messageOf } from "@/client/lib/errors";
import { CATEGORIES, type CategoryId } from "@/shared/categories";
import type { QuestionInput } from "@/server/questions";

interface Row {
  text: string;
  points: string;
  alts: string;
}

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({
  value: c.id,
  label: c.label,
}));

export function QuestionForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: QuestionInput;
  submitLabel: string;
  onSubmit: (input: QuestionInput) => Promise<void>;
}) {
  const [prompt, setPrompt] = useState(initial?.prompt ?? "");
  const [category, setCategory] = useState<CategoryId | null>(
    initial?.category ?? null,
  );
  const [shared, setShared] = useState(initial?.shared ?? false);
  const [rows, setRows] = useState<Row[]>(
    initial?.answers.map((a) => ({
      text: a.text,
      points: String(a.points),
      alts: a.alts.join(", "),
    })) ?? [0, 1, 2].map(() => ({ text: "", points: "", alts: "" })),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function setRow(index: number, change: Partial<Row>) {
    setRows((list) =>
      list.map((row, i) => (i === index ? { ...row, ...change } : row)),
    );
  }

  async function submit() {
    setError(null);
    if (!category) return setError("Pick a category");
    setBusy(true);
    try {
      await onSubmit({
        prompt,
        category,
        shared,
        answers: rows.map((row) => ({
          text: row.text,
          points: Number(row.points),
          alts: row.alts
            .split(",")
            .map((alt) => alt.trim())
            .filter(Boolean),
        })),
      });
    } catch (cause) {
      setError(messageOf(cause));
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="prompt">Question</Label>
        <Textarea
          id="prompt"
          data-testid="question-prompt"
          maxLength={200}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label>Category</Label>
        <OptionSelect
          label="Category"
          testId="question-category"
          value={category}
          options={CATEGORY_OPTIONS}
          placeholder="Pick one"
          onChange={(value) => setCategory(value as CategoryId)}
        />
      </div>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">
          Answers, most popular first
        </legend>
        <div className="hidden grid-cols-[1fr_5rem_1fr_2.5rem] gap-2 text-xs text-muted-foreground sm:grid">
          <span>Answer</span>
          <span>Points</span>
          <span>Also accept (comma-separated)</span>
        </div>
        {rows.map((row, i) => (
          <div
            key={i}
            className="grid grid-cols-[1fr_5rem_2.5rem] gap-2 sm:grid-cols-[1fr_5rem_1fr_2.5rem]"
          >
            <Input
              aria-label={`Answer ${i + 1}`}
              data-testid={`answer-text-${i}`}
              maxLength={60}
              value={row.text}
              onChange={(event) => setRow(i, { text: event.target.value })}
            />
            <Input
              aria-label={`Points for answer ${i + 1}`}
              data-testid={`answer-points-${i}`}
              type="number"
              min={1}
              max={100}
              value={row.points}
              onChange={(event) => setRow(i, { points: event.target.value })}
            />
            <Input
              aria-label={`Other spellings for answer ${i + 1}`}
              data-testid={`answer-alts-${i}`}
              className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"
              placeholder="Also accept"
              value={row.alts}
              onChange={(event) => setRow(i, { alts: event.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove answer ${i + 1}`}
              data-testid={`remove-answer-${i}`}
              className="col-start-3 row-start-1 sm:col-start-auto"
              disabled={rows.length <= 3}
              onClick={() => setRows((list) => list.filter((_, j) => j !== i))}
            >
              <X aria-hidden />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="add-answer"
          disabled={rows.length >= 8}
          onClick={() =>
            setRows((list) => [...list, { text: "", points: "", alts: "" }])
          }
        >
          <Plus aria-hidden />
          Add answer
        </Button>
      </fieldset>
      <Label className="font-normal">
        <Switch
          data-testid="question-shared"
          checked={shared}
          onCheckedChange={setShared}
        />
        Share with the team
      </Label>
      {error && (
        <Alert variant="destructive" data-testid="form-error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" data-testid="save-question" disabled={busy}>
        {submitLabel}
      </Button>
    </form>
  );
}
