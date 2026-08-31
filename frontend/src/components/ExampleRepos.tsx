import { motion } from "framer-motion";

const EXAMPLES = [
  { label: "octocat/Hello-World", url: "https://github.com/octocat/Hello-World", note: "tiny" },
  { label: "expressjs/express", url: "https://github.com/expressjs/express", note: "mature" },
  { label: "vercel/next.js", url: "https://github.com/vercel/next.js", note: "large & active" },
];

export function ExampleRepos({ onPick, disabled }: { onPick: (url: string) => void; disabled: boolean }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.4 }}
      className="mt-4 flex flex-wrap items-center justify-center gap-2"
    >
      <span className="text-xs text-[var(--color-text-faint)]">Try:</span>
      {EXAMPLES.map((ex) => (
        <motion.button
          key={ex.url}
          type="button"
          disabled={disabled}
          onClick={() => onPick(ex.url)}
          whileHover={{ scale: disabled ? 1 : 1.04, y: disabled ? 0 : -1 }}
          whileTap={{ scale: disabled ? 1 : 0.97 }}
          className="flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-text)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {ex.label}
          <span className="text-[var(--color-text-faint)]">· {ex.note}</span>
        </motion.button>
      ))}
    </motion.div>
  );
}
