import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { PageHeader } from "@/client/components/PageHeader";
import { Alert, AlertDescription } from "@/client/components/ui/alert";
import { Button } from "@/client/components/ui/button";
import { Checkbox } from "@/client/components/ui/checkbox";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { messageOf } from "@/client/lib/errors";
import { CATEGORIES, type CategoryId } from "@/shared/categories";
import { createRoom } from "@/serverFunctions/rooms";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Play · Team Survey Game" }] }),
  component: PlayHome,
});

const SOURCES = [
  { id: "starter", label: "Starter pack" },
  { id: "shared", label: "Shared by the team" },
  { id: "mine", label: "My questions" },
] as const;
type SourceId = (typeof SOURCES)[number]["id"];

const section = "space-y-4 rounded-xl border border-border bg-card p-5";

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value];
}

function PlayHome() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [categories, setCategories] = useState<CategoryId[]>([]);
  const [sources, setSources] = useState<SourceId[]>([
    "starter",
    "shared",
    "mine",
  ]);
  const [rounds, setRounds] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function host() {
    setError(null);
    setBusy(true);
    try {
      const room = await createRoom({
        data: { categories, sources, rounds: Number(rounds) },
      });
      await navigate({ to: "/play/$code/host", params: { code: room.code } });
    } catch (cause) {
      setError(messageOf(cause));
      setBusy(false);
    }
  }

  return (
    <AppShell nav={<AppNav />}>
      <PageHeader title="Play" />

      <section className={section}>
        <h2 className="font-medium">Join a room</h2>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const value = code.trim();
            if (/^\d{6}$/.test(value)) {
              void navigate({ to: "/play/$code", params: { code: value } });
            }
          }}
        >
          <Input
            data-testid="join-code"
            aria-label="Room code"
            placeholder="6-digit code"
            inputMode="numeric"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
          />
          <Button
            type="submit"
            data-testid="join-room"
            disabled={code.length !== 6}
          >
            Join
          </Button>
        </form>
      </section>

      <section className={section}>
        <h2 className="font-medium">Host a room</h2>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Categories</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CATEGORIES.map((category) => (
              <Label key={category.id} className="font-normal">
                <Checkbox
                  data-testid={`category-${category.id}`}
                  checked={categories.includes(category.id)}
                  onCheckedChange={() =>
                    setCategories((list) => toggle(list, category.id))
                  }
                />
                {category.label}
              </Label>
            ))}
          </div>
          <Button
            variant="link"
            size="sm"
            className="px-0"
            onClick={() =>
              setCategories(
                categories.length === CATEGORIES.length
                  ? []
                  : CATEGORIES.map((c) => c.id),
              )
            }
          >
            {categories.length === CATEGORIES.length
              ? "Clear all"
              : "Select all"}
          </Button>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Questions from</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {SOURCES.map((source) => (
              <Label key={source.id} className="font-normal">
                <Checkbox
                  data-testid={`source-${source.id}`}
                  checked={sources.includes(source.id)}
                  onCheckedChange={() =>
                    setSources((list) => toggle(list, source.id))
                  }
                />
                {source.label}
              </Label>
            ))}
          </div>
        </fieldset>
        <div className="space-y-2">
          <Label htmlFor="rounds">Rounds</Label>
          <Input
            id="rounds"
            data-testid="rounds"
            type="number"
            min={1}
            max={10}
            className="w-24"
            value={rounds}
            onChange={(event) => setRounds(event.target.value)}
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button
          data-testid="host-room"
          onClick={() => void host()}
          disabled={busy || categories.length === 0 || sources.length === 0}
        >
          Open a room
        </Button>
      </section>
    </AppShell>
  );
}
