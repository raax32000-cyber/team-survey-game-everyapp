import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Action } from "@/server/game/engine";
import type { RoomView } from "@/server/game/view";

/** The room's live state over its WebSocket, reconnecting when it drops. */
export function useRoom(code: string, asHost: boolean) {
  const [view, setView] = useState<RoomView | null>(null);
  const [online, setOnline] = useState(false);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let closed = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    function connect() {
      const url = new URL(`/api/rooms/${code}/socket`, window.location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      if (asHost) url.searchParams.set("as", "host");
      const ws = new WebSocket(url);
      socket.current = ws;
      ws.onopen = () => {
        setOnline(true);
        ws.send(JSON.stringify({ type: "sync" }));
      };
      ws.onmessage = (event) => {
        const message = JSON.parse(String(event.data)) as
          | { type: "state"; state: RoomView }
          | { type: "error"; message: string };
        if (message.type === "state") setView(message.state);
        else toast.error(message.message);
      };
      ws.onclose = () => {
        setOnline(false);
        if (!closed) retry = setTimeout(connect, 1500);
      };
    }
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      socket.current?.close();
    };
  }, [code, asHost]);

  const send = useCallback((action: Action) => {
    socket.current?.send(JSON.stringify(action));
  }, []);

  return { view, online, send };
}
