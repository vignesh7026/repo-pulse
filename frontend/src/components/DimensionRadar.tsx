import { motion } from "framer-motion";
import { useState } from "react";
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer } from "recharts";
import type { DimensionScores } from "../types";

const DIMENSION_META: Record<keyof DimensionScores, { label: string; description: string }> = {
  churn: {
    label: "Code Churn",
    description: "Balance of additions vs. deletions across recent commits — penalizes pure-deletion thrash and runaway-sized diffs.",
  },
  hygiene: {
    label: "Commit Hygiene",
    description: "Share of commits following Conventional Commits (feat:, fix:, docs:, …) vs. vague messages like 'wip' or 'update'.",
  },
  cadence: {
    label: "Cadence",
    description: "Regularity of commit timing — a steady rhythm scores higher than long silent gaps or sudden bursts.",
  },
  entropy: {
    label: "Author Entropy",
    description: "Spread of commits across contributors (Shannon entropy) — a single dominant author signals bus-factor risk.",
  },
  anomalies: {
    label: "Anomalies",
    description: "Share of commits flagged as outliers: massive atomic rewrites or heavily deletion-skewed diffs.",
  },
};

export function DimensionRadar({ dimensions }: { dimensions: DimensionScores }) {
  const keys = Object.keys(dimensions) as (keyof DimensionScores)[];
  const [selected, setSelected] = useState<keyof DimensionScores>(keys[0]);

  const data = keys.map((key) => ({
    key,
    label: DIMENSION_META[key].label,
    value: Math.round(dimensions[key]),
  }));

  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-[var(--color-text-muted)]">Dimension Breakdown</h3>
      <div className="mt-2 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="75%">
            <PolarGrid stroke="var(--color-border)" />
            <PolarAngleAxis
              dataKey="label"
              tick={(props) => <RadarTick {...props} data={data} selected={selected} onSelect={setSelected} />}
            />
            <Radar
              dataKey="value"
              stroke="var(--color-accent)"
              fill="var(--color-accent)"
              fillOpacity={0.35}
              isAnimationActive
              animationDuration={900}
              animationEasing="ease-out"
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <motion.div
        key={selected}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="mt-3 rounded-[var(--radius-control)] bg-[var(--color-bg-elevated)] p-3"
      >
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-semibold text-[var(--color-text)]">{DIMENSION_META[selected].label}</span>
          <span className="text-sm font-bold text-[var(--color-accent-strong)]">
            {Math.round(dimensions[selected])}
            <span className="text-[var(--color-text-faint)]">/100</span>
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
          {DIMENSION_META[selected].description}
        </p>
      </motion.div>
    </div>
  );
}

interface RadarTickProps {
  x?: number | string;
  y?: number | string;
  payload?: { value: string };
  data: { key: keyof DimensionScores; label: string }[];
  selected: keyof DimensionScores;
  onSelect: (key: keyof DimensionScores) => void;
}

function RadarTick({ x, y, payload, data, selected, onSelect }: RadarTickProps) {
  const entry = data.find((d) => d.label === payload?.value);
  if (!entry) return null;
  const isSelected = entry.key === selected;
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      onClick={() => onSelect(entry.key)}
      className="cursor-pointer select-none"
      fill={isSelected ? "var(--color-accent-strong)" : "var(--color-text-faint)"}
      fontSize={11}
      fontWeight={isSelected ? 700 : 500}
    >
      {payload?.value}
    </text>
  );
}
