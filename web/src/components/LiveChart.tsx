import { useMemo, useEffect, useState } from "react";
import { AnimatedNumber } from "./AnimatedNumber";

interface LiveChartProps {
  multiplier: number;
  crashMultiplier: number;
  maxMultiplier: number;
  state: "betting" | "running" | "crashed";
  bets: Array<{
    playerId: string;
    amount: number;
    cashOutMultiplier?: number;
  }>;
  roundStartTime?: number;
}

export const LiveChart = ({
  multiplier,
  crashMultiplier,
  maxMultiplier,
  state,
  bets,
  roundStartTime
}: LiveChartProps) => {
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    if (state === "running" && roundStartTime) {
      const interval = setInterval(() => {
        setCurrentTime((Date.now() - roundStartTime) / 1000);
      }, 50);
      return () => clearInterval(interval);
    } else {
      setCurrentTime(0);
    }
  }, [state, roundStartTime]);

  // Generate real-time curve points with smooth interpolation
  const curveData = useMemo(() => {
    const points: Array<{ x: number; y: number; mult: number }> = [];
    const maxTime = 10; // 10 seconds max display
    const steps = 500; // More steps for smoother curve

    for (let i = 0; i <= steps; i++) {
      const timeProgress = i / steps;
      const time = timeProgress * maxTime;

      if (state === "running") {
        if (time <= currentTime) {
          // Calculate multiplier at this time point
          // Using the formula: mp = 1.0 + 4 * (elapsedSeconds/10)^1.5
          const elapsedSeconds = time;
          const calculatedMult = 1.0 + 4 * Math.pow(elapsedSeconds / 10, 1.5);
          const actualMult = Math.min(calculatedMult, multiplier);

          const x = 8 + (time / maxTime) * 82; // 8% to 90% horizontally
          const y = 85 - ((actualMult - 1.0) / (maxMultiplier - 1.0)) * 75; // Map to vertical

          points.push({ x, y, mult: actualMult });
        }
      } else if (state === "crashed") {
        // Show full curve up to crash point
        // Calculate time when crash happened
        const crashTime = 10 * Math.pow((crashMultiplier - 1) / 4, 2 / 3);
        if (time <= crashTime) {
          const elapsedSeconds = time;
          const calculatedMult = 1.0 + 4 * Math.pow(elapsedSeconds / 10, 1.5);
          const actualMult = Math.min(calculatedMult, crashMultiplier);

          const x = 8 + (time / maxTime) * 82;
          const y = 85 - ((actualMult - 1.0) / (maxMultiplier - 1.0)) * 75;

          points.push({ x, y, mult: actualMult });
        }
      }
    }

    return points;
  }, [multiplier, crashMultiplier, maxMultiplier, state, currentTime]);

  // Smooth the curve using Catmull-Rom spline interpolation
  const smoothCurveData = useMemo(() => {
    if (curveData.length < 2) return curveData;

    const smoothed: Array<{ x: number; y: number; mult: number }> = [];

    // Add first point
    smoothed.push(curveData[0]);

    // Interpolate between points for smoother curve
    for (let i = 0; i < curveData.length - 1; i++) {
      const p0 = i > 0 ? curveData[i - 1] : curveData[i];
      const p1 = curveData[i];
      const p2 = curveData[i + 1];
      const p3 = i < curveData.length - 2 ? curveData[i + 2] : curveData[i + 1];

      // Catmull-Rom spline interpolation
      const steps = 5; // Interpolate 5 points between each pair
      for (let j = 1; j <= steps; j++) {
        const t = j / steps;
        const t2 = t * t;
        const t3 = t2 * t;

        const x = 0.5 * (
          (2 * p1.x) +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
        );

        const y = 0.5 * (
          (2 * p1.y) +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
        );

        smoothed.push({ x, y, mult: p1.mult + (p2.mult - p1.mult) * t });
      }
    }

    return smoothed;
  }, [curveData]);

  // Generate smooth path string using cubic bezier curves for maximum smoothness
  const curvePath = useMemo(() => {
    if (smoothCurveData.length === 0) return "";
    if (smoothCurveData.length === 1) {
      return `M ${smoothCurveData[0].x} ${smoothCurveData[0].y}`;
    }

    let path = `M ${smoothCurveData[0].x} ${smoothCurveData[0].y}`;

    // Use cubic bezier curves for ultra-smooth curves
    for (let i = 1; i < smoothCurveData.length; i++) {
      const prev = i > 0 ? smoothCurveData[i - 1] : smoothCurveData[i];
      const curr = smoothCurveData[i];
      const next = i < smoothCurveData.length - 1 ? smoothCurveData[i + 1] : curr;

      if (i === 1) {
        // First segment: use simple line
        path += ` L ${curr.x} ${curr.y}`;
      } else {
        // Calculate control points for smooth cubic bezier
        const dx1 = (curr.x - prev.x) * 0.3;
        const dy1 = (curr.y - prev.y) * 0.3;
        const dx2 = (next.x - curr.x) * 0.3;
        const dy2 = (next.y - curr.y) * 0.3;

        const cp1x = prev.x + dx1;
        const cp1y = prev.y + dy1;
        const cp2x = curr.x - dx2;
        const cp2y = curr.y - dy2;

        path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${curr.x} ${curr.y}`;
      }
    }

    return path;
  }, [smoothCurveData]);

  // Generate area path (for shaded area under curve)
  const areaPath = useMemo(() => {
    if (smoothCurveData.length === 0) return "";
    const firstPoint = smoothCurveData[0];
    const lastPoint = smoothCurveData[smoothCurveData.length - 1];
    return `${curvePath} L ${lastPoint.x} 85 L ${firstPoint.x} 85 Z`;
  }, [curvePath, smoothCurveData]);

  // Calculate viewBox offset for continuous rightward scrolling
  const viewBoxOffset = useMemo(() => {
    if (state !== "running" || smoothCurveData.length === 0) return { x: 0, width: 100 };
    const lastPoint = smoothCurveData[smoothCurveData.length - 1];
    const triggerX = 75; // Start scrolling when curve reaches 75% of viewBox width
    const viewBoxWidth = 100;

    if (lastPoint.x >= triggerX) {
      // Calculate how much to shift the viewBox
      // Keep the current point visible near the right edge
      const overflow = lastPoint.x - triggerX;
      const newX = Math.max(0, overflow);
      // Extend viewBox width to show more
      const newWidth = viewBoxWidth + overflow;
      return { x: newX, width: newWidth };
    }
    return { x: 0, width: viewBoxWidth };
  }, [smoothCurveData, state]);

  // Y-axis labels (multiplier)
  const yAxisLabels = useMemo(() => {
    const labels: Array<{ value: number; y: number }> = [];
    const step = 0.2; // 0.2x increments
    for (let val = 1.0; val <= maxMultiplier; val += step) {
      const y = 85 - ((val - 1.0) / (maxMultiplier - 1.0)) * 75;
      if (y >= 10 && y <= 85) {
        labels.push({ value: val, y });
      }
    }
    return labels;
  }, [maxMultiplier]);

  // X-axis labels (time)
  const xAxisLabels = useMemo(() => {
    const labels: Array<{ value: number; x: number }> = [];
    for (let i = 0; i <= 10; i += 2) {
      const x = 8 + (i / 10) * 82;
      labels.push({ value: i, x });
    }
    return labels;
  }, []);

  // Get cash-out points
  const cashOutPoints = useMemo(() => {
    return bets
      .filter((bet) => bet.cashOutMultiplier && bet.cashOutMultiplier <= multiplier)
      .map((bet) => {
        const mult = bet.cashOutMultiplier!;
        // Calculate time when this multiplier was reached
        // Reverse the formula: time = 10 * ((mult - 1) / 4)^(2/3)
        const time = 10 * Math.pow((mult - 1) / 4, 2 / 3);
        const x = 8 + (time / 10) * 82;
        const y = 85 - ((mult - 1.0) / (maxMultiplier - 1.0)) * 75;
        return {
          x,
          y,
          mult,
          playerId: bet.playerId,
          amount: bet.amount
        };
      });
  }, [bets, multiplier, maxMultiplier]);

  return (
    <div className="live-chart-container">
      <div className="chart-scroll-wrapper">

      </div>

      {/* Current multiplier display overlay */}
      <div className="chart-multiplier-overlay">
        <AnimatedNumber
          value={multiplier}
          duration={200}
          decimals={2}
          suffix="x"
        />
      </div>
    </div>
  );
};

