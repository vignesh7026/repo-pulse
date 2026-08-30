import { motion } from "framer-motion";
import { Users } from "lucide-react";
import type { AuthorCount } from "../types";

export function AuthorEntropy({ authors, entropyScore }: { authors: AuthorCount[]; entropyScore: number }) {
  const top = authors.slice(0, 6);
  const max = Math.max(...top.map((a) => a.commits), 1);
  const risk = entropyScore < 35 ? "High bus-factor risk" : entropyScore < 65 ? "Moderate spread" : "Healthy spread";
  const riskColor = entropyScore < 35 ? "var(--color-bad)" : entropyScore < 65 ? "var(--color-warn)" : "var(--color-good)";

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text-muted)]">
          <Users size={14} />
          Contributor Distribution
        </h3>
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-medium"
          style={{ color: riskColor, backgroundColor: `color-mix(in srgb, ${riskColor} 15%, transparent)` }}
        >
          {risk}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        {top.map((author, i) => (
          <motion.div
            key={author.login}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: i * 0.06 }}
            className="flex items-center gap-3"
          >
            <span className="w-24 shrink-0 truncate text-xs text-[var(--color-text-muted)]" title={author.login}>
              {author.login}
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--color-bg-elevated)]">
              <motion.div
                className="h-full rounded-full bg-[var(--color-accent)]"
                initial={{ width: 0 }}
                animate={{ width: `${(author.commits / max) * 100}%` }}
                transition={{ duration: 0.6, delay: 0.15 + i * 0.06, ease: "easeOut" }}
              />
            </div>
            <span className="w-8 shrink-0 text-right text-xs tabular-nums text-[var(--color-text-faint)]">
              {author.commits}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
