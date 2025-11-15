import { useMemo } from "react";

interface Bet {
  playerId: string;
  amount: number;
  cashOutMultiplier?: number;
}

interface DataPointsProps {
  bets: Bet[];
  multiplier: number;
  crashMultiplier: number;
  maxMultiplier: number;
  state: "betting" | "running" | "crashed";
}

export const DataPoints = ({
  bets,
  multiplier,
  crashMultiplier,
  maxMultiplier,
  state
}: DataPointsProps) => {
  const points = useMemo(() => {
    return bets
      .filter((bet) => bet.cashOutMultiplier && bet.cashOutMultiplier <= multiplier)
      .map((bet) => {
        const mult = bet.cashOutMultiplier!;
        const progress = (mult - 1.0) / (maxMultiplier - 1.0);
        const x = 5 + progress * 85;
        const y = 90 - progress * 80;
        return {
          x,
          y,
          amount: bet.amount,
          multiplier: mult,
          playerId: bet.playerId
        };
      });
  }, [bets, multiplier, maxMultiplier]);

  if (state === "betting" || points.length === 0) {
    return null;
  }

  return (
    <svg
      className="data-points"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ width: "100%", height: "100%", position: "absolute", top: 0, left: 0, pointerEvents: "none", zIndex: 8 }}
    >
      {points.map((point, idx) => (
        <g key={`${point.playerId}-${idx}`}>
          <circle
            cx={point.x}
            cy={point.y}
            r="2.5"
            fill="#10b981"
            stroke="#22c55e"
            strokeWidth="0.5"
            opacity="0.9"
          />
          <circle
            cx={point.x}
            cy={point.y}
            r="1"
            fill="#ffffff"
            opacity="0.8"
          />
        </g>
      ))}
    </svg>
  );
};

