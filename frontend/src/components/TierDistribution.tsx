import { motion } from "framer-motion";
import type { TierCounts } from "../types";

const TIER_META = [
  { key: "tier1" as const, label: "Tier 1", sub: "Small / docs / chore", color: "var(--color-good)" },
  { key: "tier2" as const, label: "Tier 2", sub: "Moderate change", color: "var(--color-warn)" },
  { key: "tier3" as const, label: "Tier 3", sub: "Large / broad change", color: "var(--color-bad)" },
];

export function TierDistribution({ tiers }: { tiers: TierCounts }) {
  const total = tiers.tier1 + tiers.tier2 + tiers.tier3 || 1;

  return (
    <div className="card p-5">
      <h3 className="text-sm font-semibold text-[var(--color-text-muted)]">Commit Tier Distribution</h3>

      <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[var(--color-bg-elevated)]">
        {TIER_META.map((tier, i) => {
          const count = tiers[tier.key];
          const pct = (count / total) * 100;
          return (
            <motion.div
              key={tier.key}
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.7, delay: i * 0.1, ease: "easeOut" }}
              style={{ backgroundColor: tier.color }}
            />
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {TIER_META.map((tier, i) => (
          <motion.div
            key={tier.key}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.2 + i * 0.08 }}
          >
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: tier.color }} />
              <span className="text-xs font-medium text-[var(--color-text)]">{tier.label}</span>
            </div>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--color-text)]">{tiers[tier.key]}</p>
            <p className="text-[11px] text-[var(--color-text-faint)]">{tier.sub}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
