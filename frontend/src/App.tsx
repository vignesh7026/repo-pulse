import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Activity } from "lucide-react";
import { useRef, useState } from "react";
import { Dashboard } from "./components/Dashboard";
import { ExampleRepos } from "./components/ExampleRepos";
import { LoadingSequence, type Stage } from "./components/LoadingSequence";
import { type AdvancedFields, UrlForm } from "./components/UrlForm";
import { ApiRequestError, analyzeRepo } from "./lib/api";
import type { AnalyzeResponse } from "./types";

type ViewState = "idle" | "loading" | "result" | "error";

const STAGE_SEQUENCE: Stage[] = ["fetching", "analyzing", "scoring", "auditing"];
const STAGE_HOLD_MS = [900, 1100, 900, 100000];

export default function App() {
  const [view, setView] = useState<ViewState>("idle");
  const [stage, setStage] = useState<Stage>("fetching");
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  function runStageSequence() {
    clearTimers();
    let elapsed = 0;
    STAGE_SEQUENCE.forEach((s, i) => {
      if (i === 0) return;
      elapsed += STAGE_HOLD_MS[i - 1];
      timers.current.push(setTimeout(() => setStage(s), elapsed));
    });
  }

  async function handleSubmit(url: string, advanced: AdvancedFields) {
    setView("loading");
    setStage("fetching");
    setErrorMessage(null);
    runStageSequence();

    try {
      const data = await analyzeRepo({
        repo_url: url,
        github_token: advanced.githubToken || undefined,
        llm_api_key: advanced.llmApiKey || undefined,
        llm_base_url: advanced.llmBaseUrl || undefined,
        llm_model: advanced.llmModel || undefined,
      });
      clearTimers();
      setResult(data);
      setView("result");
    } catch (err) {
      clearTimers();
      const message =
        err instanceof ApiRequestError ? err.message : "Something unexpected went wrong. Please try again.";
      setErrorMessage(message);
      setView("error");
    }
  }

  function handleReset() {
    clearTimers();
    setView("idle");
    setResult(null);
    setErrorMessage(null);
  }

  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-12 sm:px-8">
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-12 flex flex-col items-center text-center"
      >
        <div className="mb-3 flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs text-[var(--color-text-muted)]">
          <Activity size={12} className="text-[var(--color-accent-strong)]" />
          Repository health, scored and audited
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Repo<span className="text-gradient">Pulse</span> Lite
        </h1>
        <p className="mt-3 max-w-md text-sm text-[var(--color-text-muted)]">
          Paste a public GitHub repository. Get a deterministic health score and an LLM-written executive audit in
          seconds.
        </p>
      </motion.header>

      <AnimatePresence mode="wait">
        {view === "idle" && (
          <motion.div
            key="idle"
            exit={{ opacity: 0, y: -10 }}
            className="flex w-full flex-col items-center"
          >
            <UrlForm onSubmit={handleSubmit} disabled={false} errorMessage={null} />
            <ExampleRepos
              disabled={false}
              onPick={(url) => handleSubmit(url, { githubToken: "", llmApiKey: "", llmBaseUrl: "", llmModel: "" })}
            />
          </motion.div>
        )}

        {view === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
            className="flex w-full flex-col items-center gap-8"
          >
            <div className="w-full max-w-2xl opacity-60">
              <UrlForm onSubmit={() => {}} disabled errorMessage={null} />
            </div>
            <LoadingSequence currentStage={stage} />
          </motion.div>
        )}

        {view === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex w-full flex-col items-center gap-6"
          >
            <div className="w-full max-w-2xl">
              <UrlForm onSubmit={handleSubmit} disabled={false} errorMessage={null} />
            </div>
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              className="card flex max-w-md items-start gap-3 border-[var(--color-bad)]/30 p-4"
            >
              <AlertCircle size={20} className="mt-0.5 shrink-0 text-[var(--color-bad)]" />
              <div>
                <p className="text-sm font-semibold text-[var(--color-text)]">Analysis failed</p>
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">{errorMessage}</p>
              </div>
            </motion.div>
          </motion.div>
        )}

        {view === "result" && result && (
          <motion.div key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full">
            <Dashboard result={result} onReset={handleReset} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
