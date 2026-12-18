import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { EmptyState } from "@/client/components/EmptyState";
import { PageHeader } from "@/client/components/PageHeader";
import { getGame } from "@/serverFunctions/games";
import { formatDate } from "./index";

export const Route = createFileRoute("/games/$id")({
  loader: async ({ params }) => {
    try {
      return (await getGame({ data: { id: params.id } })).game;
    } catch {
      return null;
    }
  },
  head: () => ({ meta: [{ title: "Game · Team Survey Game" }] }),
  component: GamePage,
});

const back = (
  <Link
    to="/games"
    className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
  >
    <ChevronLeft className="size-4" aria-hidden />
    History
  </Link>
);

function GamePage() {
  const game = Route.useLoaderData();
  if (!game) {
    return (
      <AppShell nav={<AppNav />}>
        <PageHeader title="Game not found" backLink={back} />
        <EmptyState
          kind="error"
          title="This game doesn't exist or you didn't play in it"
        />
      </AppShell>
    );
  }
  return (
    <AppShell nav={<AppNav />}>
      <PageHeader
        title={game.winner === "tie" ? "Tie game" : `Team ${game.winner} won`}
        description={`${formatDate(game.playedAt)} · hosted by ${game.hostName} · ${game.rounds} rounds`}
        backLink={back}
      />
      <div className="grid grid-cols-2 gap-3">
        {(["A", "B"] as const).map((team) => (
          <div
            key={team}
            className="space-y-3 rounded-xl border border-border bg-card p-4"
          >
            <div>
              <p className="text-sm text-muted-foreground">Team {team}</p>
              <p
                className="text-3xl font-semibold tabular-nums"
                data-testid={`game-score-${team}`}
              >
                {team === "A" ? game.teamAScore : game.teamBScore}
              </p>
              <p className="text-sm" data-testid={`game-best-${team}`}>
                Best player:{" "}
                {(team === "A" ? game.bestA : game.bestB) ?? "none"}
              </p>
            </div>
            <ul className="space-y-1 border-t border-border pt-3 text-sm">
              {game.players
                .filter((p) => p.team === team)
                .map((p) => (
                  <li key={p.name} className="flex justify-between gap-2">
                    <span className="truncate">{p.name}</span>
                    <span className="tabular-nums">{p.points}</span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
