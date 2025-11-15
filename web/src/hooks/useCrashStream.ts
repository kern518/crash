import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BetSnapshot,
  RoundSnapshot,
  fetchState
} from "../api";

type EventType =
  | "round_created"
  | "round_started"
  | "tick"
  | "bet_placed"
  | "cash_out"
  | "round_crashed"
  | "round_settled";

interface GameEvent {
  type: EventType;
  timestamp: string;
  round: RoundSnapshot;
  payload?: BetSnapshot | BetSnapshot[];
}

interface CrashState {
  round?: RoundSnapshot;
  bets: BetSnapshot[];
  connected: boolean;
  lastEvent?: GameEvent;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";
const WS_BASE = import.meta.env.VITE_WS_URL ?? "";

const buildWsUrl = () => {
  // If WS_BASE is explicitly set, use it
  if (WS_BASE) {
    return WS_BASE.replace(/\/$/, "") + "/api/ws";
  }
  
  // In development, use the same origin (Vite proxy will handle it)
  // In production, use API_BASE if set, otherwise use current origin
  let origin = window.location.origin;
  if (API_BASE && import.meta.env.PROD) {
    try {
      origin = new URL(API_BASE).origin;
    } catch (_) {
      // ignore parse errors and keep location origin
    }
  }
  
  const url = new URL(origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/api/ws";
  return url.toString();
};

const mergeBet = (bets: BetSnapshot[], incoming: BetSnapshot) => {
  const idx = bets.findIndex((bet) => bet.playerId === incoming.playerId);
  if (idx >= 0) {
    const next = [...bets];
    next[idx] = { ...next[idx], ...incoming };
    return next;
  }
  return [...bets, incoming];
};

export const useCrashStream = () => {
  const [state, setState] = useState<CrashState>({
    bets: [],
    connected: false
  });
  const reconnectTimeout = useRef<number>();

  const applyEvent = useCallback((event: GameEvent) => {
    setState((prev) => {
      let bets = prev.bets;
      switch (event.type) {
        case "round_created":
          bets = [];
          break;
        case "bet_placed":
        case "cash_out":
          if (event.payload && !Array.isArray(event.payload)) {
            bets = mergeBet(prev.bets, event.payload);
          }
          break;
        case "round_settled":
          if (Array.isArray(event.payload)) {
            bets = event.payload;
          }
          break;
      }

      return {
        round: event.round ?? prev.round,
        bets,
        connected: prev.connected,
        lastEvent: event
      };
    });
  }, []);

  const connect = useCallback(() => {
    const ws = new WebSocket(buildWsUrl());

    ws.onopen = () => {
      setState((prev) => ({ ...prev, connected: true }));
    };

    ws.onmessage = (event) => {
      try {
        const data: GameEvent = JSON.parse(event.data);
        applyEvent(data);
      } catch (err) {
        console.error("无法解析事件", err);
      }
    };

    ws.onclose = () => {
      setState((prev) => ({ ...prev, connected: false }));
      reconnectTimeout.current = window.setTimeout(connect, 2000);
    };

    ws.onerror = () => {
      ws.close();
    };

    return ws;
  }, [applyEvent]);

  useEffect(() => {
    let ws = connect();

    fetchState()
      .then((snapshot) => {
        setState((prev) => ({
          ...prev,
          round: snapshot.round,
          bets: snapshot.bets
        }));
      })
      .catch((err) => {
        console.error("加载初始状态失败", err);
      });

    return () => {
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }
      ws.close();
    };
  }, [connect]);

  return useMemo(() => state, [state]);
};

