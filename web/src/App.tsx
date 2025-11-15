import { FormEvent, useEffect, useMemo, useState } from "react";
import { postBet } from "./api";
import { useCrashStream } from "./hooks/useCrashStream";
import { AnimatedMultiplier } from "./components/AnimatedMultiplier";

const formatMultiplier = (value?: number) => {
  if (!value || Number.isNaN(value)) return "1.00x";
  return `${value.toFixed(2)}x`;
};

const generatePlayerId = () =>
  `player-${Math.random().toString(36).slice(2, 8)}`;

function App() {
  const crash = useCrashStream();
  const [playerId, setPlayerId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const stored = window.localStorage.getItem("crash-player-id");
      if (stored) {
        return stored;
      }
    }
    return generatePlayerId();
  });
  const [amount, setAmount] = useState("10");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    window.localStorage.setItem("crash-player-id", playerId);
  }, [playerId]);

  const roundState = (crash.round?.state ?? "betting") as "betting" | "running" | "crashed";
  const isBetting = roundState === "betting";
  const isRunning = roundState === "running";
  const playerBet = useMemo(
    () => crash.bets.find((bet) => bet.playerId === playerId),
    [crash.bets, playerId]
  );

  const handleBet = async (evt: FormEvent) => {
    evt.preventDefault();
    setError(null);
    setMessage(null);
    if (!amount) {
      setError("请输入下注金额");
      return;
    }
    const numericAmount = Number(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      setError("下注金额需为正数");
      return;
    }
    setLoading(true);
    try {
      await postBet({
        action: "place",
        playerId,
        amount: numericAmount
      });
      setMessage("下注成功");
    } catch (err) {
      setError(err instanceof Error ? err.message : "下注失败");
    } finally {
      setLoading(false);
    }
  };

  const handleCashOut = async () => {
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await postBet({
        action: "cashout",
        playerId
      });
      setMessage("已止盈");
    } catch (err) {
      setError(err instanceof Error ? err.message : "止盈失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <h1>Crash 实时游戏</h1>
      <h2>多人共享同一回合 · 实时查看倍率与下注</h2>

      <div className="content-grid">
        <div>
          <div className="state-label">
            {crash.connected ? "实时连接正常" : "尝试重新连接..."}
          </div>
          <div className="multiplier-display">
            <AnimatedMultiplier
              value={crash.round?.multiplier ?? 1.0}
              isRunning={isRunning}
            />
          </div>
          <div>
            状态：{roundState === "betting" ? "下注中" : ""}
            {roundState === "running" ? "运行中" : ""}
            {roundState === "crashed" ? "已爆点" : ""}
          </div>
          <div>
            回合编号：{crash.round?.roundId ?? "准备中"} · 目标爆点：
            {formatMultiplier(crash.round?.crashMultiplier)}
          </div>

          <hr className="divider" />

          <form className="bet-form" onSubmit={handleBet}>
            <label>
              玩家昵称
              <input
                value={playerId}
                onChange={(evt) => setPlayerId(evt.target.value)}
                placeholder="player-id"
              />
            </label>
            <label>
              下注金额
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(evt) => setAmount(evt.target.value)}
              />
            </label>
            <button
              type="submit"
              className="bet-btn"
              disabled={!isBetting || loading}
            >
              {isBetting ? "立即下注" : "等待下一局"}
            </button>
            <button
              type="button"
              className="cashout-btn"
              onClick={handleCashOut}
              disabled={!isRunning || loading || !playerBet}
            >
              止盈
            </button>
          </form>

          {error && <p style={{ color: "#ef4444" }}>{error}</p>}
          {message && <p style={{ color: "#10b981" }}>{message}</p>}
        </div>

        <div>
          <h3>玩家下注</h3>
          <div className="bets-list">
            {crash.bets.length === 0 ? (
              <div className="empty">等待玩家下注</div>
            ) : (
              crash.bets.map((bet) => (
                <div className="bet-item" key={bet.playerId}>
                  <span className="bet-player">
                    {bet.playerId} · {bet.amount.toFixed(2)}
                  </span>
                  <span
                    className={
                      "bet-status " +
                      (bet.cashOutMultiplier ? "" : roundState === "crashed"
                        ? "lost"
                        : "")
                    }
                  >
                    {bet.cashOutMultiplier
                      ? `收益 ${formatMultiplier(bet.cashOutMultiplier)}`
                      : roundState === "crashed"
                        ? "已爆点"
                        : "等待中"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;

