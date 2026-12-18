import { Link } from "@tanstack/react-router";
import { EmptyState } from "@/client/components/EmptyState";
import { Button } from "@/client/components/ui/button";

export function RoomMissing() {
  return (
    <div data-testid="room-missing">
      <EmptyState
        kind="error"
        title="No room with this code"
        description="Check the code with your host."
        action={<Button render={<Link to="/" />}>Back to Play</Button>}
      />
    </div>
  );
}

export function RoomEnded({ gameId }: { gameId: string | null }) {
  return (
    <div data-testid="room-ended">
      <EmptyState
        title="This room has ended"
        action={
          gameId ? (
            <Button
              variant="outline"
              render={<Link to="/games/$id" params={{ id: gameId }} />}
            >
              See the results
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}

/** A one-line notice above the final results. */
export function RoomEndedNotice({ gameId }: { gameId: string | null }) {
  return (
    <div
      data-testid="room-ended"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted px-5 py-3 text-sm"
    >
      <span>This room has ended.</span>
      {gameId && (
        <Button
          variant="outline"
          size="sm"
          render={<Link to="/games/$id" params={{ id: gameId }} />}
        >
          Open in history
        </Button>
      )}
    </div>
  );
}
