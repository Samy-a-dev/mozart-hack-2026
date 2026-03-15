import usePartySocketHook from "partysocket/react";
import { useState, useCallback, useRef, useEffect } from "react";
import type { BandEvent } from "../types";

declare const PARTYKIT_HOST: string;

interface UseJamSocketOptions {
  room: string;
  onEvent: (event: BandEvent) => void;
  onRoomState?: (state: any) => void;
  mode?: string;
}

export function useJamSocket({ room, onEvent, onRoomState, mode }: UseJamSocketOptions) {
  const [connected, setConnected] = useState(false);
  const onEventRef = useRef(onEvent);
  const onRoomStateRef = useRef(onRoomState);

  useEffect(() => {
    onEventRef.current = onEvent;
    onRoomStateRef.current = onRoomState;
  }, [onEvent, onRoomState]);

  const ws = usePartySocketHook({
    host: PARTYKIT_HOST,
    room,
    query: mode ? { mode } : undefined,
    onOpen() {
      setConnected(true);
    },
    onClose() {
      setConnected(false);
    },
    onMessage(e) {
      try {
        const data = JSON.parse(e.data);
        if (data.type === "room_state" && onRoomStateRef.current) {
          onRoomStateRef.current(data);
        } else {
          onEventRef.current(data as BandEvent);
        }
      } catch {
        // ignore non-JSON messages
      }
    },
  });

  const send = useCallback(
    (event: Partial<BandEvent>) => {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(event));
        }
      } catch {
        // Silently drop if socket not ready — partysocket will reconnect
      }
    },
    [ws]
  );

  return { ws, send, connected, playerId: ws.id };
}
