import { createFileRoute, Link } from "@tanstack/react-router";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { EmptyState } from "@/client/components/EmptyState";
import { PageHeader } from "@/client/components/PageHeader";
import { Button } from "@/client/components/ui/button";
import { getGames } from "@/serverFunctions/games";

export const Route = createFileRoute("/games/")({
  loader: () => getGames(),
  head: () => ({ meta: [{ title: "History · Team Survey Game" }] }),
  component: History,
});

export function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function winnerText(winner: "A" | "B" | "tie") {
  return winner === "tie" ? "Tie" : `Team ${winner} won`;
}

function History() {
  const { games } = Route.useLoaderData();
  return (
    <AppShell nav={<AppNav />}>
      <PageHeader title="History" />
      {games.length === 0 ? (
        <EmptyState
          title="No finished games yet"
          description="Games you play appear here when they finish."
          action={<Button render={<Link to="/" />}>Play</Button>}
        />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {games.map((game) => (
            <li
              key={game.id}
              data-testid="game-row"
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 space-y-0.5">
                <Link
                  to="/games/$id"
                  params={{ id: game.id }}
                  className="font-medium hover:underline"
                >
                  {formatDate(game.playedAt)}
                </Link>
                <p className="text-xs text-muted-foreground">
                  Hosted by {game.hostName} · {game.rounds} rounds ·{" "}
                  {winnerText(game.winner)}
                </p>
              </div>
              <p className="text-lg font-semibold tabular-nums">
                {game.teamAScore} – {game.teamBScore}
              </p>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
