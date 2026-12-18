import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
import { CopyButton } from "@/client/components/CopyButton";
import { EmptyState } from "@/client/components/EmptyState";
import {
  Board,
  Results,
  Scoreboard,
  phaseMessage,
} from "@/client/components/game/Board";
import {
  RoomEnded,
  RoomEndedNotice,
  RoomMissing,
} from "@/client/components/game/RoomStates";
import { PageHeader } from "@/client/components/PageHeader";
import { Button } from "@/client/components/ui/button";
import { Spinner } from "@/client/components/ui/spinner";
import { useRoom } from "@/client/hooks/useRoom";
import type { RoomView } from "@/server/game/view";
import { getRoom } from "@/serverFunctions/rooms";

export const Route = createFileRoute("/play/$code/host")({
  loader: ({ params }) => getRoom({ data: { code: params.code } }),
  head: ({ params }) => ({
    meta: [{ title: `Host room ${params.code} · Team Survey Game` }],
  }),
  component: HostPage,
});

function HostPage() {
  const room = Route.useLoaderData();
  const { code } = Route.useParams();
  let body;
  if (!room) body = <RoomMissing />;
  else if (!room.isHost)
    body = (
      <div data-testid="not-host">
        <EmptyState
          title="Only the host runs this board"
          action={
            <Button render={<Link to="/play/$code" params={{ code }} />}>
              Join as a player
            </Button>
          }
        />
      </div>
    );
  else if (room.status === "ended") body = <RoomEnded gameId={room.gameId} />;
  else body = <LiveHost code={code} url={room.url} />;
  return <AppShell nav={<AppNav />}>{body}</AppShell>;
}

type Send = ReturnType<typeof useRoom>["send"];

function LiveHost({ code, url }: { code: string; url: string }) {
  const { view, send } = useRoom(code, true);
  return (
    <>
      <PageHeader
        title={
          <>
            Room <span data-testid="room-code">{code}</span>
          </>
        }
        description={
          view?.status === "ended" ? undefined : (
            <span className="inline-flex items-center gap-1">
              <span data-testid="invite-link">{url}</span>
              <CopyButton value={url} successMessage="Invite link copied." />
            </span>
          )
        }
        actions={
          view?.status === "open" ? (
            <Button
              variant="outline"
              data-testid="end-room"
              onClick={() => send({ type: "end" })}
            >
              End room
            </Button>
          ) : undefined
        }
      />
      {!view ? (
        <Spinner />
      ) : view.status === "ended" ? (
        <>
          <RoomEndedNotice gameId={view.gameId} />
          <Results view={view} />
        </>
      ) : view.phase === "lobby" ? (
        <Lobby view={view} send={send} />
      ) : (
        <HostGame view={view} send={send} />
      )}
    </>
  );
}

function Lobby({ view, send }: { view: RoomView; send: Send }) {
  const ready = (["A", "B"] as const).every((t) =>
    view.players.some((p) => p.team === t),
  );
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        {(["A", "B"] as const).map((team) => {
          const members = view.players.filter((p) => p.team === team);
          return (
            <div
              key={team}
              data-testid={`lobby-team-${team}`}
              className="space-y-2 rounded-xl border border-border bg-card p-4"
            >
              <p className="font-medium">Team {team}</p>
              {members.length === 0 ? (
                <p className="text-sm text-muted-foreground">No players yet</p>
              ) : (
                <ul className="space-y-1">
                  {members.map((p) => (
                    <li
                      key={p.userId}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={
                            p.connected
                              ? "size-2 rounded-full bg-success"
                              : "size-2 rounded-full bg-muted-foreground/40"
                          }
                          aria-label={p.connected ? "Online" : "Offline"}
                        />
                        {p.name}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        data-testid={`move-player-${p.name}`}
                        onClick={() => send({ type: "move", userId: p.userId })}
                      >
                        <ArrowLeftRight aria-hidden />
                        Team {team === "A" ? "B" : "A"}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <Button
        data-testid="start-game"
        disabled={!ready}
        onClick={() => send({ type: "start" })}
      >
        Start game
      </Button>
      {!ready && (
        <p className="text-sm text-muted-foreground">
          Each team needs at least one player.
        </p>
      )}
    </div>
  );
}

function wrongLabel(phase: RoomView["phase"]) {
  if (phase === "play") return "Strike";
  if (phase === "steal") return "Steal missed";
  return "Wrong";
}

function HostGame({ view, send }: { view: RoomView; send: Send }) {
  const r = view.round;
  const waitingForBuzz = view.phase === "faceoff" && !r?.answeringName;
  const judging = ["faceoff", "play", "steal"].includes(view.phase);
  const canReveal = (judging && !waitingForBuzz) || view.phase === "roundEnd";
  if (view.phase === "finished") {
    return (
      <div className="space-y-6">
        <Results view={view} />
        {view.gameId && (
          <Button
            variant="outline"
            data-testid="view-game"
            render={<Link to="/games/$id" params={{ id: view.gameId }} />}
          >
            Open in history
          </Button>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <Scoreboard view={view} />
      <p className="text-sm text-muted-foreground" data-testid="phase-message">
        {phaseMessage(view)}
      </p>
      <Board view={view} />
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-medium">Answers</h2>
        <ol className="space-y-2">
          {view.hostAnswers?.map((answer, i) => (
            <li
              key={i}
              data-testid={`host-answer-${i}`}
              data-text={answer.text}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span
                className={
                  answer.revealed ? "text-muted-foreground line-through" : ""
                }
              >
                {i + 1}. {answer.text} · {answer.points}
              </span>
              <Button
                size="sm"
                variant={view.phase === "roundEnd" ? "outline" : "default"}
                data-testid={`reveal-${i}`}
                disabled={answer.revealed || !canReveal}
                onClick={() => send({ type: "reveal", index: i })}
              >
                {view.phase === "roundEnd" ? "Show" : "Correct"}
              </Button>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          {judging && (
            <Button
              variant="destructive"
              data-testid="mark-wrong"
              disabled={waitingForBuzz}
              onClick={() => send({ type: "wrong" })}
            >
              {wrongLabel(view.phase)}
            </Button>
          )}
          {view.phase === "roundEnd" && (
            <>
              <Button
                variant="outline"
                data-testid="reveal-rest"
                onClick={() => send({ type: "revealRest" })}
              >
                Show all
              </Button>
              <Button
                data-testid="next-round"
                onClick={() => send({ type: "next" })}
              >
                {view.roundIndex + 1 < view.rounds
                  ? "Next round"
                  : "See results"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
