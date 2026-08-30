import { motion } from "framer-motion";
import { AlertTriangle, Sparkles } from "lucide-react";

export function ExecutiveSummaryPanel({
  summary,
  llmError,
}: {
  summary: string | null;
  llmError: string | null;
}) {
  return (
    <div className="card relative overflow-hidden p-6">
      <div
        className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full opacity-20 blur-3xl"
        style={{ background: "radial-gradient(circle, var(--color-accent), transparent 70%)" }}
      />
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-text-muted)]">
        <Sparkles size={14} className="text-[var(--color-accent-strong)]" />
        Executive Risk Audit
      </h3>

      {summary ? (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-[var(--color-text)]"
          style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
        >
          {summary}
        </motion.p>
      ) : (
        <div className="mt-3 flex items-start gap-2 rounded-[var(--radius-control)] bg-[var(--color-bg-elevated)] p-3 text-sm text-[var(--color-text-muted)]">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-warn)]" />
          <span>
            The narrative audit could not be generated{llmError ? `: ${llmError}` : "."} The deterministic health
            score above is unaffected.
          </span>
        </div>
      )}
    </div>
  );
}
