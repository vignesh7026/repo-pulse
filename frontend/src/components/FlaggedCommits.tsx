import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { FlaggedCommit } from "../types";

export function FlaggedCommits({ commits }: { commits: FlaggedCommit[] }) {
  const [expanded, setExpanded] = useState(commits.length > 0 && commits.length <= 3);

  return (
    <div className="card p-5">
      <button
        type="button"
        onClick={() => commits.length > 0 && setExpanded((v) => !v)}
        className="flex w-full items-center justify-between text-left"
      >
        <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text-muted)]">
          {commits.length > 0 ? (
            <ShieldAlert size={14} className="text-[var(--color-bad)]" />
          ) : (
            <ShieldCheck size={14} className="text-[var(--color-good)]" />
          )}
          Flagged Commits
          <span className="rounded-full bg-[var(--color-bg-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--color-text-faint)]">
            {commits.length}
          </span>
        </h3>
        {commits.length > 0 && (
          <motion.span animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown size={16} className="text-[var(--color-text-faint)]" />
          </motion.span>
        )}
      </button>

      {commits.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--color-text-muted)]">
          No anomalous commits detected in the analyzed window.
        </p>
      ) : (
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="mt-3 flex flex-col gap-2">
                {commits.map((commit, i) => (
                  <motion.div
                    key={commit.sha}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: i * 0.05 }}
                    className="relative overflow-hidden rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-3"
                  >
                    <motion.div
                      className="pointer-events-none absolute inset-0"
                      animate={{ opacity: [0.25, 0.5, 0.25] }}
                      transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                      style={{
                        background: "linear-gradient(90deg, transparent, var(--color-bad)11, transparent)",
                      }}
                    />
                    <div className="relative flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--color-text)]">{commit.message}</p>
                        <p className="mt-0.5 text-xs text-[var(--color-text-faint)]">
                          {commit.author} · {commit.sha.slice(0, 7)}
                        </p>
                        <p className="mt-1 text-xs text-[var(--color-bad)]">{commit.reason}</p>
                      </div>
                      <div className="shrink-0 text-right text-xs tabular-nums text-[var(--color-text-faint)]">
                        <div className="text-[var(--color-good)]">+{commit.additions}</div>
                        <div className="text-[var(--color-bad)]">-{commit.deletions}</div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
