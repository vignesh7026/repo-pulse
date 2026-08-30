import { motion } from "framer-motion";
import { CheckCircle2, GitCommitHorizontal, Loader2, ScanSearch, Sparkles } from "lucide-react";

export type Stage = "fetching" | "analyzing" | "scoring" | "auditing";

const STAGES: { key: Stage; label: string; icon: typeof GitCommitHorizontal }[] = [
  { key: "fetching", label: "Fetching repository…", icon: GitCommitHorizontal },
  { key: "analyzing", label: "Analyzing commits…", icon: ScanSearch },
  { key: "scoring", label: "Scoring health…", icon: Loader2 },
  { key: "auditing", label: "Generating executive audit…", icon: Sparkles },
];

export function LoadingSequence({ currentStage }: { currentStage: Stage }) {
  const currentIndex = STAGES.findIndex((s) => s.key === currentStage);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="mx-auto flex w-full max-w-md flex-col gap-3"
    >
      {STAGES.map((stage, i) => {
        const status = i < currentIndex ? "done" : i === currentIndex ? "active" : "pending";
        const Icon = stage.icon;
        return (
          <motion.div
            key={stage.key}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: status === "pending" ? 0.35 : 1, x: 0 }}
            transition={{ duration: 0.3, delay: i * 0.05 }}
            className="card flex items-center gap-3 px-4 py-3"
          >
            <div
              className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                status === "done"
                  ? "bg-[var(--color-good)]/15 text-[var(--color-good)]"
                  : status === "active"
                    ? "bg-[var(--color-accent-soft)] text-[var(--color-accent-strong)]"
                    : "bg-[var(--color-bg-elevated)] text-[var(--color-text-faint)]"
              }`}
            >
              {status === "done" ? (
                <CheckCircle2 size={16} />
              ) : (
                <Icon size={16} className={status === "active" ? "animate-spin" : ""} />
              )}
            </div>
            <span
              className={`text-sm ${status === "pending" ? "text-[var(--color-text-faint)]" : "text-[var(--color-text)]"}`}
            >
              {stage.label}
            </span>
            {status === "active" && (
              <div className="ml-auto h-1 w-16 overflow-hidden rounded-full bg-[var(--color-bg-elevated)]">
                <motion.div
                  className="h-full bg-[var(--color-accent)]"
                  initial={{ x: "-100%" }}
                  animate={{ x: "100%" }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                />
              </div>
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}
