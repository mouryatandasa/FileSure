import { Moon, RotateCcw, Sun, Trash2, Upload } from 'lucide-react';
import type { DisplayUnit } from '../lib/types';

interface DashboardToolbarProps {
  sourceLabel: string;
  isUsingSample: boolean;
  displayUnit: DisplayUnit;
  onDisplayUnitChange: (unit: DisplayUnit) => void;
  anomalyCount: number;
  criticalCount: number;
  onOpenJsonModal: () => void;
  onResetSample: () => void;
  onClearData: () => void;
  hasStory: boolean;
  hasData: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const UNIT_OPTIONS: { value: DisplayUnit; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'lakhs', label: 'Lakhs' },
  { value: 'crores', label: 'Crores' },
];

export function DashboardToolbar({
  sourceLabel,
  isUsingSample,
  displayUnit,
  onDisplayUnitChange,
  anomalyCount,
  criticalCount,
  onOpenJsonModal,
  onResetSample,
  onClearData,
  hasStory,
  hasData,
  theme,
  onToggleTheme,
}: DashboardToolbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-ink-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85 dark:border-slate-800 dark:bg-slate-900/95 dark:supports-[backdrop-filter]:bg-slate-900/85">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top bar */}
        <div className="flex h-14 items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="#summary"
              className="flex flex-shrink-0 items-center gap-2 rounded-md text-ink-900 focus-visible:outline-none dark:text-slate-100"
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-700 text-xs font-bold tracking-tight text-white dark:bg-teal-600"
                aria-hidden="true"
              >
                FS
              </span>
              <span className="text-sm font-semibold tracking-tight">FileSure</span>
            </a>
            <span
              className="hidden h-4 w-px bg-ink-200 sm:block dark:bg-slate-700"
              aria-hidden="true"
            />
            <span className="hidden truncate text-xs font-medium text-ink-500 sm:inline dark:text-slate-400">
              {sourceLabel}
            </span>
          </div>

          <div className="flex flex-shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Theme toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink-200 bg-white text-ink-700 transition hover:bg-ink-50 hover:text-ink-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {hasData && (
              <button
                type="button"
                onClick={onClearData}
                aria-label="Clear data to preview empty upload state"
                title="Preview no-data state"
                className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-2 py-1.5 text-xs font-medium text-ink-600 transition hover:bg-ink-50 hover:text-red-700 sm:px-2.5 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Clear</span>
              </button>
            )}

            {!isUsingSample && (
              <button
                type="button"
                onClick={onResetSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-700 transition hover:bg-ink-50 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sample</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenJsonModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-brand-600 sm:px-3.5 sm:text-sm dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Load JSON</span>
            </button>
          </div>
        </div>

        {/* Section Jump Nav + Unit Control */}
        {hasStory && (
          <div className="flex flex-col gap-2 border-t border-ink-100 py-2 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            <nav
              aria-label="Dashboard sections"
              className="no-scrollbar flex items-center gap-1 overflow-x-auto text-xs font-medium sm:text-[13px]"
            >
              <a
                href="#summary"
                className="flex-shrink-0 rounded-md px-2.5 py-1 text-ink-700 transition hover:bg-ink-100 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                Overview
              </a>
              <a
                href="#financials"
                className="flex-shrink-0 rounded-md px-2.5 py-1 text-ink-700 transition hover:bg-ink-100 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                Financials
              </a>
              <a
                href="#data-quality"
                className="flex-shrink-0 rounded-md px-2.5 py-1 text-ink-700 transition hover:bg-ink-100 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <span>Flags</span>
                <span
                  className={`ml-1.5 inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    criticalCount > 0
                      ? 'bg-red-50 text-red-800 ring-1 ring-inset ring-red-200 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-900/70'
                      : 'bg-ink-100 text-ink-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {anomalyCount}
                </span>
              </a>
              <a
                href="#governance"
                className="flex-shrink-0 rounded-md px-2.5 py-1 text-ink-700 transition hover:bg-ink-100 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                Governance &amp; Loans
              </a>
              <a
                href="#ledger"
                className="flex-shrink-0 rounded-md px-2.5 py-1 text-ink-700 transition hover:bg-ink-100 hover:text-ink-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                Filing Ledger
              </a>
            </nav>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-500 dark:text-slate-400">
                Display
              </span>
              <div
                role="group"
                aria-label="Monetary display unit"
                className="inline-flex rounded-lg border border-ink-200 bg-ink-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/70"
              >
                {UNIT_OPTIONS.map((opt) => {
                  const active = displayUnit === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onDisplayUnitChange(opt.value)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'bg-white text-ink-900 shadow-sm ring-1 ring-ink-200 dark:bg-slate-950 dark:text-slate-100 dark:ring-slate-700'
                          : 'text-ink-500 hover:text-ink-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
