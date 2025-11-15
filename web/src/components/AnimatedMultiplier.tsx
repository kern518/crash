import { useEffect, useRef, useState } from "react";

interface AnimatedMultiplierProps {
  value: number;
  isRunning: boolean;
}

export const AnimatedMultiplier = ({
  value,
  isRunning
}: AnimatedMultiplierProps) => {
  const [displayValue, setDisplayValue] = useState(value);
  const animationRef = useRef<number>();
  const startValueRef = useRef(value);
  const targetValueRef = useRef(value);
  const startTimeRef = useRef<number>(Date.now());
  const displayValueRef = useRef(value);
  const isRunningRef = useRef(isRunning);

  // Keep refs in sync
  useEffect(() => {
    displayValueRef.current = displayValue;
  }, [displayValue]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  // Update target value when it changes
  useEffect(() => {
    // If not running, immediately set to target value
    if (!isRunning) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = undefined;
      }
      setDisplayValue(value);
      displayValueRef.current = value;
      targetValueRef.current = value;
      startValueRef.current = value;
      return;
    }

    // If running, start linear interpolation
    // Backend sends updates every ~120ms, so we interpolate between updates
    const previousTarget = targetValueRef.current;
    const newTarget = value;

    // Only start new interpolation if target changed
    if (newTarget !== previousTarget) {
      const now = Date.now();
      startValueRef.current = displayValueRef.current;
      targetValueRef.current = newTarget;
      startTimeRef.current = now;

      // Cancel existing animation if any
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }

      // Start animation loop
      const animate = () => {
        const currentTime = Date.now();
        const elapsed = currentTime - startTimeRef.current;
        
        // Estimate time between updates (120ms based on backend tick interval)
        const updateInterval = 120;
        
        // Calculate interpolation progress (0 to 1)
        const progress = Math.min(elapsed / updateInterval, 1);
        
        // Linear interpolation
        const start = startValueRef.current;
        const target = targetValueRef.current;
        const difference = target - start;
        const interpolated = start + difference * progress;
        
        setDisplayValue(interpolated);
        displayValueRef.current = interpolated;
        
        // Continue animation if not reached target yet and still running
        if (progress < 1 && isRunningRef.current) {
          animationRef.current = requestAnimationFrame(animate);
        } else {
          // Reached target or stopped running, set exactly to target
          setDisplayValue(target);
          displayValueRef.current = target;
          animationRef.current = undefined;
        }
      };

      animationRef.current = requestAnimationFrame(animate);
    }
  }, [value, isRunning]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  const formatMultiplier = (val: number) => {
    if (!val || Number.isNaN(val)) return "1.00x";
    return `${val.toFixed(2)}x`;
  };

  return <span>{formatMultiplier(displayValue)}</span>;
};

