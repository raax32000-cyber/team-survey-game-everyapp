import { cn } from "cn";
import { Badge } from "@/client/components/ui/badge";
import { categoryLabel } from "@/shared/categories";
import type { RoomView } from "@/server/game/view";

type Team = "A" | "B";

export function Scoreboard({ view }: { view: RoomView }) {
  const highlight = view.round?.playing ?? view.round?.control ?? null;
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["A", "B"] as Team[]).map((team) => (
        <div
          key={team}
          className={cn(
            "rounded-xl border border-border bg-card p-4",
            highlight === team && view.phase !== "finished" && "border-primary",
          )}
        >
          <p className="text-sm text-muted-foreground">Team {team}</p>
          <p
            className="text-3xl font-semibold tabular-nums"
            data-testid={`team-score-${team}`}
          >
            {view.scores[team]}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {view.players
              .filter((p) => p.team === team)
              .map((p) => p.name)
              .join(", ")}
          </p>
        </div>
      ))}
    </div>
  );
}

export function phaseMessage(view: RoomView): string {
  const r = view.round;
  if (view.status === "ended") return "This room has ended.";
  if (view.phase === "lobby") return "Waiting for the host to start.";
  if (view.phase === "finished") return "Game over.";
  if (!r) return "";
  switch (view.phase) {
    case "faceoff":
      if (r.answeringName) return `Face-off: ${r.answeringName} answers.`;
      return `Face-off: ${r.faceoffNames.A ?? "?"} against ${r.faceoffNames.B ?? "?"}. First to buzz answers.`;
    case "decide":
      return `Team ${r.control} won the face-off and chooses to play or pass.`;
    case "play":
      return `Team ${r.playing} is playing. ${r.answeringName ?? ""} answers.`;
    case "steal":
      return `Three strikes. Team ${r.playing === "A" ? "B" : "A"} can steal the pot: ${r.stealerName ?? "the team"} answers.`;
    case "roundEnd":
      return r.bankedTo
        ? `Team ${r.bankedTo} banks ${r.pot * r.multiplier} points.`
        : "Round over.";
    default:
      return "";
  }
}

export function Board({ view }: { view: RoomView }) {
  const r = view.round;
  if (!r) return null;
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium" data-testid="round-label">
          Round {view.roundIndex + 1} of {view.rounds}
        </span>
        <Badge variant="secondary">{categoryLabel(r.category)}</Badge>
        {r.multiplier > 1 && (
          <Badge variant="warning" data-testid="multiplier">
            Double points ×{r.multiplier}
          </Badge>
        )}
      </div>
      <p className="text-xl font-semibold" data-testid="board-prompt">
        {r.prompt}
      </p>
      <ol className="grid gap-2 sm:grid-cols-2" data-testid="board">
        {r.slots.map((slot) => (
          <li
            key={slot.rank}
            data-testid={`answer-slot-${slot.rank}`}
            className={cn(
              "flex h-12 items-center justify-between gap-3 rounded-lg border px-3",
              slot.text
                ? "border-primary bg-primary/10"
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
              <span className="font-semibold tabular-nums">{slot.points}</span>
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <span>
          Pot{" "}
          <strong className="tabular-nums" data-testid="pot">
            {r.pot}
          </strong>
        </span>
        <span
          data-testid="strikes"
          data-count={r.strikes}
          aria-label={`${r.strikes} strikes`}
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={cn(
                "ml-1 font-bold",
                i < r.strikes ? "text-destructive" : "text-muted-foreground/40",
              )}
            >
              ✕
            </span>
          ))}
        </span>
      </div>
      {r.answeringName && view.phase !== "decide" && (
        <p className="text-sm">
          Answering: <strong data-testid="turn-name">{r.answeringName}</strong>
        </p>
      )}
    </div>
  );
}

export function Results({ view }: { view: RoomView }) {
  const res = view.results;
  if (!res) return null;
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-5">
      <p className="text-xl font-semibold" data-testid="winner">
        {res.winner === "tie" ? "It's a tie" : `Team ${res.winner} wins`}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {(["A", "B"] as Team[]).map((team) => (
          <div
            key={team}
            className="space-y-1 rounded-lg border border-border p-4"
          >
            <p className="text-sm text-muted-foreground">Team {team}</p>
            <p
              className="text-3xl font-semibold tabular-nums"
              data-testid={`final-score-${team}`}
            >
              {res.scores[team]}
            </p>
            <p className="text-sm" data-testid={`best-${team}`}>
              {res.best[team]
                ? `Best player: ${res.best[team]!.name} (${res.best[team]!.points})`
                : "No players"}
            </p>
            <ul className="space-y-1 border-t border-border pt-2 text-sm text-muted-foreground">
              {view.players
                .filter((p) => p.team === team)
                .sort((a, b) => b.points - a.points)
                .map((p) => (
                  <li key={p.userId} className="flex justify-between gap-2">
                    <span className="truncate">{p.name}</span>
                    <span className="tabular-nums">{p.points}</span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
