import { useEffect, useState } from "react";

interface RocketAnimationProps {
  multiplier: number;
  crashMultiplier: number;
  state: "betting" | "running" | "crashed";
}

export const RocketAnimation = ({
  multiplier,
  crashMultiplier,
  state
}: RocketAnimationProps) => {
  const [exploded, setExploded] = useState(false);

  useEffect(() => {
    if (state === "crashed" && !exploded) {
      setExploded(true);
    } else if (state === "betting") {
      setExploded(false);
    }
  }, [state, exploded]);

  // Calculate rocket position based on multiplier
  // Two-stage path:
  // Stage 1 (0-30%): Diagonal from bottom-left to top-right
  // Stage 2 (30-100%): Vertical along right edge
  const calculatePosition = () => {
    if (state === "betting" || multiplier <= 1.0) {
      return { x: 10, y: 90, rotation: 45 }; // Bottom-left, tilted 45°
    }
    if (state === "crashed") {
      return { x: 10, y: 0, rotation: 0 }; // Top-right, vertical
    }
    
    const progress = (multiplier - 1.0) / (crashMultiplier - 1.0);
    const progressPercent = Math.min(100, Math.max(0, progress * 100));
    
    // Stage 1: 0-30% - Diagonal from bottom-left to top-right
    if (progressPercent <= 30) {
      const stage1Progress = progressPercent / 30; // 0 to 1
      // Start: left 10%, bottom 90% (y: 90%)
      // End: right 10% (x: 90%), top 30% (y: 30%)
      const x = 10 + (90 - 10) * stage1Progress; // 10% to 90%
      const y = 90 - (90 - 30) * stage1Progress; // 90% to 30%
      const rotation = 45 - (45 * stage1Progress); // 45° to 0°
      return { x, y, rotation };
    }
    
    // Stage 2: 30-100% - Vertical along right edge
    const stage2Progress = (progressPercent - 30) / 70; // 0 to 1
    const x = 90; // Fixed at right edge (10% from right = 90% from left)
    const y = 30 - (30 * stage2Progress); // 30% to 0%
    const rotation = 0; // Vertical
    return { x, y, rotation };
  };

  const position = calculatePosition();

  return (
    <div className="rocket-container">
      <div
        className={`rocket-wrapper ${state === "running" ? "flying" : ""} ${exploded ? "exploded" : ""}`}
        style={{
          left: `${position.x}%`,
          top: `${position.y}%`,
          transform: `translate(-50%, -50%) rotate(${position.rotation}deg)`
        }}
      >
        {!exploded ? (
          <svg
            className="rocket"
            width="56"
            height="56"
            viewBox="0 0 56 56"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Rocket body - Purple */}
            <rect
              x="22"
              y="18"
              width="12"
              height="20"
              fill="#a78bfa"
              rx="2"
            />
            {/* Rocket nose - Yellow/Gold */}
            <path
              d="M28 8 L22 16 L28 20 L34 16 Z"
              fill="#fbbf24"
              stroke="#f59e0b"
              strokeWidth="1.5"
            />
            {/* Rocket fins - Purple with blue accent */}
            <path
              d="M22 18 L16 26 L22 32 Z"
              fill="#7c3aed"
            />
            <path
              d="M34 18 L40 26 L34 32 Z"
              fill="#7c3aed"
            />
            {/* Blue accent stripe */}
            <rect
              x="24"
              y="20"
              width="8"
              height="2"
              fill="#3b82f6"
            />
            <rect
              x="24"
              y="24"
              width="8"
              height="2"
              fill="#3b82f6"
            />
            {/* Window - Dark blue */}
            <circle
              cx="28"
              cy="28"
              r="3.5"
              fill="#1e1b4b"
            />
            <circle
              cx="28"
              cy="28"
              r="2"
              fill="#3b82f6"
              opacity="0.6"
            />
            {/* Enhanced flame - Orange and yellow */}
            <path
              d="M22 38 Q28 44 28 52 Q28 44 34 38 Z"
              fill="#f97316"
              opacity="0.9"
            />
            <path
              d="M23 38 Q28 42 28 48 Q28 42 33 38 Z"
              fill="#fbbf24"
              opacity="0.95"
            />
            <path
              d="M24 38 Q28 40 28 44 Q28 40 32 38 Z"
              fill="#fef3c7"
              opacity="1"
            />
          </svg>
        ) : (
          <div className="explosion">
            {/* Inner explosion particles */}
            <div className="explosion-particle particle-1"></div>
            <div className="explosion-particle particle-2"></div>
            <div className="explosion-particle particle-3"></div>
            <div className="explosion-particle particle-4"></div>
            <div className="explosion-particle particle-5"></div>
            <div className="explosion-particle particle-6"></div>
            {/* Outer explosion particles */}
            <div className="explosion-particle particle-7"></div>
            <div className="explosion-particle particle-8"></div>
            <div className="explosion-particle particle-9"></div>
            <div className="explosion-particle particle-10"></div>
            <div className="explosion-particle particle-11"></div>
            <div className="explosion-particle particle-12"></div>
            {/* Flash effect */}
            <div className="explosion-flash"></div>
            {/* Shockwave */}
            <div className="explosion-shockwave"></div>
          </div>
        )}
      </div>
      {/* Enhanced trail effects */}
      {state === "running" && !exploded && (
        <>
          {/* Main trail */}
          <div
            className="rocket-trail rocket-trail-main"
            style={{
              left: `${position.x}%`,
              top: `${position.y}%`,
              transform: `translate(-50%, -50%) rotate(${position.rotation}deg)`
            }}
          />
          {/* Secondary trail for depth */}
          <div
            className="rocket-trail rocket-trail-secondary"
            style={{
              left: `${position.x}%`,
              top: `${position.y}%`,
              transform: `translate(-50%, -50%) rotate(${position.rotation}deg)`
            }}
          />
          {/* Particle trail */}
          <div
            className="rocket-trail-particles"
            style={{
              left: `${position.x}%`,
              top: `${position.y}%`,
              transform: `translate(-50%, -50%) rotate(${position.rotation}deg)`
            }}
          >
            <div className="trail-particle"></div>
            <div className="trail-particle"></div>
            <div className="trail-particle"></div>
          </div>
        </>
      )}
    </div>
  );
};

