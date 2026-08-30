import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, KeyRound, Search } from "lucide-react";
import { type FormEvent, useState } from "react";

interface AdvancedFields {
  githubToken: string;
  llmApiKey: string;
  llmBaseUrl: string;
  llmModel: string;
}

interface UrlFormProps {
  onSubmit: (url: string, advanced: AdvancedFields) => void;
  disabled: boolean;
  errorMessage: string | null;
}

const GITHUB_URL_PATTERN = /^https?:\/\/(www\.)?github\.com\/[\w.-]+\/[\w.-]+\/?(\.git)?\/?$/;

export function UrlForm({ onSubmit, disabled, errorMessage }: UrlFormProps) {
  const [url, setUrl] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [advanced, setAdvanced] = useState<AdvancedFields>({
    githubToken: "",
    llmApiKey: "",
    llmBaseUrl: "",
    llmModel: "",
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setLocalError("Paste a GitHub repository URL to get started.");
      return;
    }
    if (!GITHUB_URL_PATTERN.test(trimmed)) {
      setLocalError("That doesn't look like a valid public GitHub repo URL, e.g. https://github.com/owner/repo");
      return;
    }
    setLocalError(null);
    onSubmit(trimmed, advanced);
  }

  const shownError = localError ?? errorMessage;

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-2xl">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className={`card flex items-center gap-3 px-4 py-3 transition-shadow ${
          shownError ? "ring-1 ring-[var(--color-bad)]" : "focus-within:shadow-[var(--shadow-glow)]"
        }`}
      >
        <Search size={18} className="shrink-0 text-[var(--color-text-faint)]" />
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/owner/repo"
          disabled={disabled}
          className="w-full bg-transparent text-[var(--color-text)] placeholder:text-[var(--color-text-faint)] outline-none disabled:opacity-50"
        />
        <motion.button
          type="submit"
          disabled={disabled}
          whileHover={{ scale: disabled ? 1 : 1.03 }}
          whileTap={{ scale: disabled ? 1 : 0.97 }}
          className="shrink-0 rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white shadow-[0_0_0_1px_var(--color-accent-soft)] transition-colors hover:bg-[var(--color-accent-strong)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {disabled ? "Analyzing…" : "Analyze"}
        </motion.button>
      </motion.div>

      <AnimatePresence>
        {shownError && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-2 px-1 text-sm text-[var(--color-bad)]"
          >
            {shownError}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="mt-3 flex justify-center">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex items-center gap-1 text-xs text-[var(--color-text-faint)] transition-colors hover:text-[var(--color-text-muted)]"
        >
          <KeyRound size={12} />
          Optional: your own GitHub token &amp; LLM key
          <motion.span animate={{ rotate: showAdvanced ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown size={12} />
          </motion.span>
        </button>
      </div>

      <AnimatePresence>
        {showAdvanced && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="card mt-3 grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              <AdvancedField
                label="GitHub token"
                placeholder="ghp_… (raises the 60/hr rate limit)"
                value={advanced.githubToken}
                onChange={(v) => setAdvanced((a) => ({ ...a, githubToken: v }))}
              />
              <AdvancedField
                label="LLM API key"
                placeholder="Overrides the server-configured key"
                value={advanced.llmApiKey}
                onChange={(v) => setAdvanced((a) => ({ ...a, llmApiKey: v }))}
              />
              <AdvancedField
                label="LLM base URL"
                placeholder="https://api.groq.com/openai/v1"
                value={advanced.llmBaseUrl}
                onChange={(v) => setAdvanced((a) => ({ ...a, llmBaseUrl: v }))}
              />
              <AdvancedField
                label="LLM model"
                placeholder="openai/gpt-oss-120b"
                value={advanced.llmModel}
                onChange={(v) => setAdvanced((a) => ({ ...a, llmModel: v }))}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

function AdvancedField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-[var(--color-text-muted)]">{label}</span>
      <input
        type="password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-faint)] outline-none focus:border-[var(--color-accent)]"
      />
    </label>
  );
}

export type { AdvancedFields };
