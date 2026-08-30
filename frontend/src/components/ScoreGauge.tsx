import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useState } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";

interface ScoreGaugeProps {
  score: number;
}

const SIZE = 240;
const STROKE = 16;
const RADIUS = (SIZE - STROKE) / 2;
const CENTER = SIZE / 2;
// 270-degree arc, opening at the bottom, starting at 135deg (bottom-left) going clockwise
const ARC_DEGREES = 270;
const START_ANGLE = 135;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const ARC_LENGTH = (ARC_DEGREES / 360) * CIRCUMFERENCE;

function scoreColor(score: number): string {
  if (score >= 75) return "#34d399";
  if (score >= 50) return "#fbbf24";
  return "#f87171";
}

function polarToCartesian(angleDeg: number) {
  const angleRad = (angleDeg * Math.PI) / 180;
  return {
    x: CENTER + RADIUS * Math.cos(angleRad),
    y: CENTER + RADIUS * Math.sin(angleRad),
  };
}

function describeArc(startAngle: number, endAngle: number) {
  const start = polarToCartesian(startAngle);
  const end = polarToCartesian(endAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1;
  return `M ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}

export function ScoreGauge({ score }: ScoreGaugeProps) {
  const reducedMotion = useReducedMotion();
  const [displayScore, setDisplayScore] = useState(reducedMotion ? score : 0);
  const motionScore = useMotionValue(0);
  const color = scoreColor(score);

  const trackPath = describeArc(START_ANGLE, START_ANGLE + ARC_DEGREES);

  const dashOffset = useTransform(motionScore, (v) => ARC_LENGTH - (v / 100) * ARC_LENGTH);

  useEffect(() => {
    if (reducedMotion) {
      setDisplayScore(score);
      motionScore.set(score);
      return;
    }
    const controls = animate(motionScore, score, {
      duration: 1.4,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplayScore(Math.round(v)),
    });
    return () => controls.stop();
  }, [score, reducedMotion, motionScore]);

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} className="overflow-visible">
        <path d={trackPath} fill="none" stroke="var(--color-border)" strokeWidth={STROKE} strokeLinecap="round" />
        <motion.path
          d={trackPath}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={ARC_LENGTH}
          style={{ strokeDashoffset: dashOffset, filter: `drop-shadow(0 0 12px ${color}66)` }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <motion.span
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.4 }}
          className="text-6xl font-extrabold tabular-nums"
          style={{ color }}
        >
          {displayScore}
        </motion.span>
        <span className="mt-1 text-xs font-medium uppercase tracking-widest text-[var(--color-text-faint)]">
          Health Score
        </span>
      </div>
    </div>
  );
}
