import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppNav } from "@/client/components/AppNav";
import { AppShell } from "@/client/components/AppShell";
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
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Spinner } from "@/client/components/ui/spinner";
import { useRoom } from "@/client/hooks/useRoom";
import type { RoomView } from "@/server/game/view";
import { getRoom } from "@/serverFunctions/rooms";

export const Route = createFileRoute("/play/$code/")({
  loader: ({ params }) => getRoom({ data: { code: params.code } }),
  head: ({ params }) => ({
    meta: [{ title: `Room ${params.code} · Team Survey Game` }],
  }),
  component: PlayerPage,
});

function PlayerPage() {
  const room = Route.useLoaderData();
  const { code } = Route.useParams();
  return (
    <AppShell nav={<AppNav />}>
      <PageHeader title={`Room ${code}`} />
      {!room ? (
        <RoomMissing />
      ) : room.status === "ended" ? (
        <RoomEnded gameId={room.gameId} />
      ) : (
        <LivePlayer code={code} />
      )}
    </AppShell>
  );
}

function LivePlayer({ code }: { code: string }) {
  const { view, send } = useRoom(code, false);
  if (!view) return <Spinner />;
  if (view.status === "ended") {
    return (
      <>
        <RoomEndedNotice gameId={view.gameId} />
        <Results view={view} />
      </>
    );
  }
  if (!view.me.joined)
    return (
      <JoinForm onJoin={(name, team) => send({ type: "join", name, team })} />
    );
  return <PlayerScreen view={view} send={send} />;
}

function JoinForm({
  onJoin,
}: {
  onJoin: (name: string, team: "A" | "B") => void;
}) {
  const [name, setName] = useState("");
  const [team, setTeam] = useState<"A" | "B">("A");
  return (
    <form
      className="space-y-4 rounded-xl border border-border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) onJoin(name.trim(), team);
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="display-name">Display name</Label>
        <Input
          id="display-name"
          data-testid="display-name"
          maxLength={24}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-medium">Team</p>
        <div className="flex gap-2">
          {(["A", "B"] as const).map((t) => (
            <Button
              key={t}
              type="button"
              data-testid={`team-${t}`}
              variant={team === t ? "default" : "outline"}
              aria-pressed={team === t}
              onClick={() => setTeam(t)}
            >
              Team {t}
            </Button>
          ))}
        </div>
      </div>
      <Button type="submit" data-testid="join-team" disabled={!name.trim()}>
        Join
      </Button>
    </form>
  );
}

function PlayerScreen({
  view,
  send,
}: {
  view: RoomView;
  send: ReturnType<typeof useRoom>["send"];
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-5 py-3 text-sm">
        <span>
          {view.me.name} ·{" "}
          <strong data-testid="my-team">Team {view.me.team}</strong>
        </span>
        <span>
          Your points{" "}
          <strong className="tabular-nums" data-testid="my-points">
            {view.me.points}
          </strong>
        </span>
      </div>
      <p className="text-sm text-muted-foreground" data-testid="phase-message">
        {phaseMessage(view)}
      </p>
      {view.phase === "finished" ? (
        <Results view={view} />
      ) : (
        <>
          {view.phase !== "lobby" && (
            <Button
              data-testid="buzzer"
              size="lg"
              className="h-24 w-full text-2xl"
              disabled={!view.me.canBuzz}
              onClick={() => send({ type: "buzz" })}
            >
              Buzz
            </Button>
          )}
          {view.me.canChoose && (
            <div className="grid grid-cols-2 gap-3">
              <Button
                data-testid="choose-play"
                size="lg"
                onClick={() => send({ type: "choose", choice: "play" })}
              >
                Play
              </Button>
              <Button
                data-testid="choose-pass"
                size="lg"
                variant="outline"
                onClick={() => send({ type: "choose", choice: "pass" })}
              >
                Pass
              </Button>
            </div>
          )}
          <Scoreboard view={view} />
          <Board view={view} />
        </>
      )}
    </div>
  );
}
