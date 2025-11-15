import { useMemo } from "react";

interface ChartBackgroundProps {
  multiplier: number;
  crashMultiplier: number;
  maxMultiplier?: number;
}

export const ChartBackground = ({
  multiplier,
  crashMultiplier,
  maxMultiplier = 10
}: ChartBackgroundProps) => {
  // Generate curve points for the multiplier trajectory
  const curvePoints = useMemo(() => {
    const points: string[] = [];
    const steps = 100;
    for (let i = 0; i <= steps; i++) {
      const progress = i / steps;
      // Smooth curve from bottom-left to top-right
      const x = 5 + progress * 85; // 5% to 90% horizontally
      const y = 90 - progress * 80; // 90% to 10% vertically
      points.push(`${x},${y}`);
    }
    return points.join(" ");
  }, []);

  // Generate multiplier labels for Y-axis
  const multiplierLabels = useMemo(() => {
    const labels: { value: number; y: number }[] = [];
    const steps = Math.min(10, Math.ceil(maxMultiplier));
    for (let i = 0; i <= steps; i++) {
      const value = i;
      const y = 90 - (value / maxMultiplier) * 80; // Map to vertical position
      if (y >= 10 && y <= 90) {
        labels.push({ value, y });
      }
    }
    return labels;
  }, [maxMultiplier]);

  return (
    <svg
      className="chart-background"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ width: "100%", height: "100%", position: "absolute", top: 0, left: 0 }}
    >
      {/* Grid lines */}
      <defs>
        <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path
            d="M 10 0 L 0 0 0 10"
            fill="none"
            stroke="rgba(139, 92, 246, 0.1)"
            strokeWidth="0.5"
          />
        </pattern>
      </defs>
      <rect width="100" height="100" fill="url(#grid)" />

      {/* Y-axis (multiplier axis) */}
      <line
        x1="5"
        y1="10"
        x2="5"
        y2="90"
        stroke="rgba(139, 92, 246, 0.3)"
        strokeWidth="0.5"
      />

      {/* X-axis (time axis) */}
      <line
        x1="5"
        y1="90"
        x2="90"
        y2="90"
        stroke="rgba(139, 92, 246, 0.3)"
        strokeWidth="0.5"
      />

      {/* Multiplier labels on Y-axis */}
      {multiplierLabels.map((label, idx) => (
        <g key={idx}>
          <line
            x1="5"
            y1={label.y}
            x2="90"
            y2={label.y}
            stroke="rgba(139, 92, 246, 0.15)"
            strokeWidth="0.3"
            strokeDasharray="1,2"
          />
          <text
            x="2"
            y={label.y}
            fill="rgba(196, 181, 253, 0.6)"
            fontSize="2.5"
            textAnchor="end"
            dominantBaseline="middle"
          >
            {label.value.toFixed(1)}x
          </text>
        </g>
      ))}

      {/* Purple curve showing multiplier trajectory */}
      <path
        d={`M ${curvePoints}`}
        fill="none"
        stroke="#a78bfa"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.6"
      />

      {/* Current multiplier position indicator */}
      {multiplier > 1.0 && (
        <circle
          cx={5 + ((multiplier - 1) / (maxMultiplier - 1)) * 85}
          cy={90 - ((multiplier - 1) / (maxMultiplier - 1)) * 80}
          r="1.5"
          fill="#a78bfa"
          opacity="0.8"
        />
      )}
    </svg>
  );
};

