const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

const createUrl = (path: string) => {
  // In development, use relative path (Vite proxy will handle it)
  // In production, use API_BASE if set, otherwise use relative path
  if (!API_BASE || import.meta.env.DEV) {
    return path;
  }
  return `${API_BASE.replace(/\/$/, "")}${path}`;
};

export interface BetPayload {
  playerId: string;
  amount?: number;
  action?: "place" | "cashout";
}

export interface BetResponse {
  round: RoundSnapshot;
  bet: BetSnapshot;
}

export interface RoundSnapshot {
  roundId: string;
  state: string;
  multiplier: number;
  crashMultiplier: number;
  bettingEndsAt: string;
  startedAt: string;
}

export interface BetSnapshot {
  playerId: string;
  amount: number;
  cashOutMultiplier?: number;
}

export interface StateResponse {
  round: RoundSnapshot;
  bets: BetSnapshot[];
}

export async function postBet(payload: BetPayload): Promise<BetResponse> {
  const res = await fetch(createUrl("/api/bets"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errorBody = await res.json().catch(() => ({}));
    const message = (errorBody as { error?: string }).error ?? res.statusText;
    throw new Error(message);
  }

  return res.json();
}

export async function fetchState(): Promise<StateResponse> {
  const res = await fetch(createUrl("/api/state"));
  if (!res.ok) {
    throw new Error("无法获取当前状态");
  }
  return res.json();
}

