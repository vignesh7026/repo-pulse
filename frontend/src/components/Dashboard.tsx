import { motion, type Variants } from "framer-motion";
import { Check, Copy, Download, GitBranch, RotateCcw, Star, Users } from "lucide-react";
import { useState } from "react";
import { buildTextSummary, downloadJson } from "../lib/export";
import type { AnalyzeResponse } from "../types";
import { AuthorEntropy } from "./AuthorEntropy";
import { DimensionRadar } from "./DimensionRadar";
import { ExecutiveSummaryPanel } from "./ExecutiveSummaryPanel";
import { FlaggedCommits } from "./FlaggedCommits";
import { ScoreGauge } from "./ScoreGauge";
import { TierDistribution } from "./TierDistribution";

const container: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const item: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" } },
};

export function Dashboard({ result, onReset }: { result: AnalyzeResponse; onReset: () => void }) {
  const { repo } = result;
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(buildTextSummary(result));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard permission denied; silently ignore */
    }
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <motion.div variants={item} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[var(--color-text-faint)]">Repository</p>
          <h2 className="text-xl font-bold text-[var(--color-text)]">
            {repo.owner}/<span className="text-gradient">{repo.name}</span>
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-[var(--color-text-muted)]">
            <span className="flex items-center gap-1">
              <Star size={12} /> {repo.stars.toLocaleString()}
            </span>
            <span className="flex items-center gap-1">
              <GitBranch size={12} /> {repo.default_branch}
            </span>
            <span className="flex items-center gap-1">
              <Users size={12} /> {repo.contributors} contributors
            </span>
            <span>{result.commits_analyzed} commits analyzed</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
          >
            {copied ? <Check size={13} className="text-[var(--color-good)]" /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy summary"}
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => downloadJson(result)}
            className="flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
          >
            <Download size={13} />
            JSON
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={onReset}
            className="flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-text)]"
          >
            <RotateCcw size={13} />
            Analyze another
          </motion.button>
        </div>
      </motion.div>

      <motion.div variants={item} className="card flex flex-col items-center gap-2 py-8">
        <ScoreGauge score={result.score.composite} />
      </motion.div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <motion.div variants={item}>
          <DimensionRadar dimensions={result.score.dimensions} />
        </motion.div>
        <motion.div variants={item} className="flex flex-col gap-6">
          <TierDistribution tiers={result.tiers} />
          <AuthorEntropy authors={result.authors} entropyScore={result.score.dimensions.entropy} />
        </motion.div>
      </div>

      <motion.div variants={item}>
        <ExecutiveSummaryPanel summary={result.executive_summary} llmError={result.llm_error} />
      </motion.div>

      <motion.div variants={item}>
        <FlaggedCommits commits={result.flagged_commits} />
      </motion.div>
    </motion.div>
  );
}
