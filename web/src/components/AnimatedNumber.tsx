import { useEffect, useRef, useState } from "react";

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  decimals?: number;
  suffix?: string;
}

export const AnimatedNumber = ({
  value,
  duration = 200,
  decimals = 2,
  suffix = "x"
}: AnimatedNumberProps) => {
  const [displayValue, setDisplayValue] = useState(value);
  const animationRef = useRef<number>();
  const displayValueRef = useRef(value);
  const targetValueRef = useRef(value);

  // Keep ref in sync with state
  useEffect(() => {
    displayValueRef.current = displayValue;
  }, [displayValue]);

  useEffect(() => {
    targetValueRef.current = value;

    // Start or continue animation loop
    if (!animationRef.current) {
      const animate = () => {
        const currentTarget = targetValueRef.current;
        const currentDisplay = displayValueRef.current;
        const difference = currentTarget - currentDisplay;

        // If very close to target, set directly and stop
        if (Math.abs(difference) < 0.001) {
          setDisplayValue(currentTarget);
          displayValueRef.current = currentTarget;
          animationRef.current = undefined;
          return;
        }

        // Smooth interpolation - moves 20% of the way each frame
        // This creates a natural easing effect
        const step = difference * 0.2;
        const newValue = currentDisplay + step;

        setDisplayValue(newValue);
        displayValueRef.current = newValue;
        animationRef.current = requestAnimationFrame(animate);
      };

      animationRef.current = requestAnimationFrame(animate);
    }

    return () => {
      // Animation continues until it reaches target
    };
  }, [value]);

  // Format the number with proper decimals
  const formatted = displayValue.toFixed(decimals);
  const parts = formatted.split(".");
  const integerPart = parts[0];
  const decimalPart = parts[1];

  return (
    <span className="animated-number">
      <span className="number-integer">{integerPart}</span>
      <span className="number-decimal">.{decimalPart}</span>
      <span className="number-suffix">{suffix}</span>
    </span>
  );
};

