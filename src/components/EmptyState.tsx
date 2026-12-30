import {
  AlertCircle,
  CheckCircle2,
  FileJson,
  FileUp,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';

interface EmptyStateProps {
  variant: 'error' | 'empty' | 'no_data';
  title: string;
  message: string;
  details?: string;
  onResetSample?: () => void;
  onOpenJsonModal: () => void;
}

export function EmptyState({
  variant,
  title,
  message,
  details,
  onResetSample,
  onOpenJsonModal,
}: EmptyStateProps) {
  if (variant === 'no_data') {
    return (
      <section
        aria-label="No company data loaded"
        className="mx-auto my-8 max-w-3xl space-y-5"
      >
        {/* Main Dropzone Surface */}
        <div className="rounded-2xl border-2 border-dashed border-ink-300 bg-white p-8 text-center shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:p-12 dark:border-slate-700 dark:bg-slate-900 dark:shadow-none">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-100 bg-brand-50 text-brand-700 dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
            <FileUp className="h-7 w-7" aria-hidden="true" />
          </div>

          <h1 className="mt-5 text-xl font-semibold tracking-tight text-ink-950 sm:text-2xl dark:text-slate-100">
            {title}
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-600 dark:text-slate-400">
            {message}
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onOpenJsonModal}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600 sm:w-auto dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Upload or paste JSON</span>
            </button>
            {onResetSample && (
              <button
                type="button"
                onClick={onResetSample}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-ink-200 bg-white px-5 py-2.5 text-sm font-medium text-ink-700 transition hover:bg-ink-50 sm:w-auto dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Load Tarangini sample</span>
              </button>
            )}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-ink-100 pt-5 text-xs text-ink-500 dark:border-slate-800 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-700 dark:text-teal-400" aria-hidden="true" />
              100% client-side in your browser
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              Handles up to 5 MB JSON files
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileJson className="h-3.5 w-3.5 text-brand-700 dark:text-teal-400" aria-hidden="true" />
              No login required
            </span>
          </div>
        </div>

        {/* Expected Schema Preview Card */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-ink-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-ink-900 dark:text-slate-100">
              Expected JSON shape
            </h2>
            <pre className="mt-2.5 overflow-x-auto rounded-lg border border-ink-200 bg-ink-50 p-3 font-mono text-[11px] leading-relaxed text-ink-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              <code>{`{
  "company": "Example Private Limited",
  "filings": [
    {
      "id": "S1001",
      "form": "Incorporation",
      "filed": "2019-04-12",
      "financial_year": null,
      "directors": ["Director A"],
      "capital_inr": 100000
    }
  ]
}`}</code>
            </pre>
          </div>

          <div className="rounded-xl border border-ink-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-ink-900 dark:text-slate-100">
              What gets checked automatically
            </h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-600 dark:text-slate-400">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>Normalizes rupees, lakhs &amp; crores into integer INR</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>Flags duplicate IDs, revisions &amp; non-ISO date formats</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>Detects missing FY gaps &amp; impossible loan timelines</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                <span>Isolates malformed entries without crashing charts</span>
              </li>
            </ul>
          </div>
        </div>
      </section>
    );
  }

  const isError = variant === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`mx-auto my-8 max-w-2xl rounded-xl border p-6 sm:p-8 ${
        isError
          ? 'border-red-200 bg-white dark:border-red-900/70 dark:bg-slate-900'
          : 'border-ink-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div className="flex flex-col items-start gap-4 sm:flex-row">
        <div
          className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg ${
            isError
              ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
              : 'bg-ink-100 text-ink-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {isError ? (
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          ) : (
            <FileJson className="h-5 w-5" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-ink-900 dark:text-slate-100">{title}</h2>
          <p className="mt-1 text-sm text-ink-700 dark:text-slate-300">{message}</p>
          {details && (
            <p className="mt-2 rounded-lg border border-ink-200 bg-ink-50 px-3 py-2 font-mono text-xs leading-relaxed text-ink-700 break-words dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              {details}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onOpenJsonModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-brand-600 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Upload or paste JSON</span>
            </button>
            {onResetSample && (
              <button
                type="button"
                onClick={onResetSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3.5 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Restore Tarangini sample</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
