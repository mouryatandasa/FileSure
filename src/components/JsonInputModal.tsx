import { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, RotateCcw, Trash2, X } from 'lucide-react';
import { parseCompanyJson } from '../lib/parseFilings';

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB safety limit for client-side parsing

interface JsonInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyJson: (rawText: string, sourceLabel: string) => void;
  onResetSample: () => void;
  onClearData: () => void;
  isUsingSample: boolean;
  hasData: boolean;
}

export function JsonInputModal({
  isOpen,
  onClose,
  onApplyJson,
  onResetSample,
  onClearData,
  isUsingSample,
  hasData,
}: JsonInputModalProps) {
  const titleId = useId();
  const textareaId = useId();
  const fileInputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [text, setText] = useState('');
  const [errorMsg, setErrorMsg] = useState<{ title: string; details?: string } | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 40);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg({
        title: 'File is too large.',
        details: `Selected file is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Please upload a JSON file under 5 MB.`,
      });
      return;
    }

    setIsReadingFile(true);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setIsReadingFile(false);
      const content = typeof reader.result === 'string' ? reader.result : '';
      setText(content);
    };
    reader.onerror = () => {
      setIsReadingFile(false);
      setErrorMsg({
        title: 'Unable to read file.',
        details: 'Please try selecting the JSON file again or paste its contents directly.',
      });
    };
    reader.readAsText(file);
  };

  const handleLoad = () => {
    const check = parseCompanyJson(text);
    if (!check.ok) {
      setErrorMsg({ title: check.message, details: check.details });
      return;
    }
    setErrorMsg(null);
    onApplyJson(text, fileName ? fileName : 'Pasted JSON');
    onClose();
  };

  const handleLoadQuickTest = (kind: 'empty_filings' | 'broken_edge') => {
    setErrorMsg(null);
    if (kind === 'empty_filings') {
      setFileName('empty-filings-test.json');
      setText(
        JSON.stringify(
          {
            company: 'Horizon Demo Services Private Limited',
            filings: [],
          },
          null,
          2,
        ),
      );
    } else {
      setFileName('malformed-edge-test.json');
      setText(
        JSON.stringify(
          {
            company: 'Edge Case Industries Limited',
            filings: [
              null,
              {
                id: 'E101',
                form: 'Incorporation',
                filed: '2020-04-10',
                financial_year: null,
                directors: ['Asha Nair'],
                capital_inr: 100000,
              },
              {
                id: 'E102',
                form: 'Accounts',
                filed: '2021-02-30',
                financial_year: '2020-21',
                unit: 'lakhs',
                revenue: 'invalid',
                profit: null,
              },
              {
                id: 'E103',
                form: 'Accounts',
                filed: '2022-10-15',
                financial_year: '2021-22',
                unit: 'millions',
                revenue: 50,
                profit: 4,
              },
              {
                id: 'E104',
                form: 'Board Resolution',
                filed: '15/11/2022',
                financial_year: null,
              },
            ],
          },
          null,
          2,
        ),
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4 dark:bg-black/70"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-ink-200 bg-white shadow-xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-ink-100 px-5 py-4 sm:px-6 dark:border-slate-800">
          <div>
            <h2 id={titleId} className="text-base font-semibold text-ink-900 dark:text-slate-100">
              Load custom MCA-style JSON
            </h2>
            <p className="mt-0.5 text-sm text-ink-500 dark:text-slate-400">
              Parsed entirely in your browser. Nothing is uploaded to any server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
          {/* File Upload Drop Button */}
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-ink-200 bg-ink-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700 dark:bg-slate-950/60">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-white text-brand-700 ring-1 ring-ink-200 dark:bg-slate-900 dark:text-teal-300 dark:ring-slate-700">
                <FileUp className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-900 dark:text-slate-100">
                  {isReadingFile
                    ? 'Reading file…'
                    : fileName
                      ? `Loaded: ${fileName}`
                      : 'Upload a .json file'}
                </p>
                <p className="text-xs text-ink-500 dark:text-slate-400">
                  Up to 5 MB · client-side only
                </p>
              </div>
            </div>
            <div>
              <input
                ref={fileRef}
                id={fileInputId}
                type="file"
                accept=".json,application/json,text/plain"
                onChange={handleFileChange}
                className="sr-only"
              />
              <label
                htmlFor={fileInputId}
                className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition hover:bg-ink-100 focus-within:ring-2 focus-within:ring-brand-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Choose file
              </label>
            </div>
          </div>

          {/* Textarea */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={textareaId}
                className="text-sm font-medium text-ink-700 dark:text-slate-300"
              >
                Or paste JSON directly
              </label>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleLoadQuickTest('empty_filings')}
                  className="text-brand-700 underline-offset-2 hover:underline dark:text-teal-300"
                >
                  Try empty list
                </button>
                <span className="text-ink-300 dark:text-slate-600" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => handleLoadQuickTest('broken_edge')}
                  className="text-brand-700 underline-offset-2 hover:underline dark:text-teal-300"
                >
                  Try malformed rows
                </button>
              </div>
            </div>
            <textarea
              ref={textareaRef}
              id={textareaId}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setFileName(null);
                if (errorMsg) setErrorMsg(null);
              }}
              rows={9}
              spellCheck={false}
              placeholder='{ "company": "Example Pvt Ltd", "filings": [ ... ] }'
              className="w-full rounded-xl border border-ink-200 bg-white p-3 font-mono text-xs leading-relaxed text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500 dark:focus:ring-teal-500/20"
            />
          </div>

          {/* Validation Feedback */}
          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-200"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-700 dark:text-red-300"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-medium">{errorMsg.title}</p>
                {errorMsg.details && (
                  <p className="mt-0.5 text-xs leading-relaxed text-red-800 break-words dark:text-red-300">
                    {errorMsg.details}
                  </p>
                )}
              </div>
            </div>
          )}

          {!errorMsg && text.trim().length > 0 && (
            <div className="flex items-center gap-2 text-xs text-ink-500 dark:text-slate-400">
              <CheckCircle2
                className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>Ready to validate &amp; parse ({text.length.toLocaleString('en-IN')} chars).</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 bg-ink-50 px-5 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {!isUsingSample && (
              <button
                type="button"
                onClick={() => {
                  onResetSample();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-ink-700 transition hover:bg-ink-200/60 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset sample</span>
              </button>
            )}
            {hasData && (
              <button
                type="button"
                onClick={() => {
                  onClearData();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-ink-600 transition hover:bg-ink-200/60 hover:text-red-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Clear data</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-ink-200 bg-white px-3.5 py-2 text-sm font-medium text-ink-700 transition hover:bg-ink-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleLoad}
              className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              Analyze JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
