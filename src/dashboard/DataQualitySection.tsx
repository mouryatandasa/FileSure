import { useState } from 'react';
import { ArrowDownRight, ShieldAlert } from 'lucide-react';
import { Card, SectionHeader } from '../components/Card';
import { SeverityBadge } from '../components/StatusBadge';
import type { Anomaly, AnomalySeverity } from '../lib/types';

interface DataQualitySectionProps {
  anomalies: Anomaly[];
  onJumpToFiling: (filingId: string, filingKey?: string) => void;
}

type FilterValue = 'all' | AnomalySeverity;

export function DataQualitySection({ anomalies, onJumpToFiling }: DataQualitySectionProps) {
  const [filter, setFilter] = useState<FilterValue>('all');

  const counts = {
    all: anomalies.length,
    critical: anomalies.filter((a) => a.severity === 'critical').length,
    warning: anomalies.filter((a) => a.severity === 'warning').length,
    info: anomalies.filter((a) => a.severity === 'info').length,
  };

  const visible = filter === 'all' ? anomalies : anomalies.filter((a) => a.severity === filter);

  return (
    <Card id="data-quality" ariaLabelledBy="data-quality-heading">
      <SectionHeader
        id="data-quality-heading"
        title="Data Quality & Anomalies"
        description="Kept separate from verified facts. Suspicious figures are never silently altered—each flag explains what was detected and how it was handled."
        badge={
          <span className="inline-flex items-center gap-1 rounded-md border border-ink-200 bg-ink-50 px-2 py-0.5 text-xs font-medium text-ink-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <ShieldAlert className="h-3.5 w-3.5 text-ink-500 dark:text-slate-400" aria-hidden="true" />
            {anomalies.length} finding{anomalies.length === 1 ? '' : 's'}
          </span>
        }
        actions={
          <div
            role="group"
            aria-label="Filter anomalies by severity"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-ink-200 bg-ink-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/70"
          >
            {(
              [
                { value: 'all', label: `All (${counts.all})` },
                { value: 'critical', label: `Critical (${counts.critical})` },
                { value: 'warning', label: `Warning (${counts.warning})` },
                { value: 'info', label: `Info (${counts.info})` },
              ] as const
            ).map((btn) => {
              const active = filter === btn.value;
              return (
                <button
                  key={btn.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(btn.value)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition ${
                    active
                      ? 'bg-white text-ink-900 shadow-sm ring-1 ring-ink-200 dark:bg-slate-950 dark:text-slate-100 dark:ring-slate-700'
                      : 'text-ink-600 hover:text-ink-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        }
      />

      {visible.length === 0 ? (
        <div className="px-6 py-8 text-center text-sm text-ink-500 dark:text-slate-400">
          {anomalies.length === 0
            ? 'No data anomalies were detected in this dataset.'
            : `No ${filter}-level flags in this dataset.`}
        </div>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-slate-800">
          {visible.map((item) => (
            <li key={item.id} className="px-5 py-4 sm:px-6">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={item.severity} />
                  <h3 className="text-sm font-semibold text-ink-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  {item.financialYear && (
                    <span className="rounded border border-ink-200 bg-ink-50 px-1.5 py-0.5 text-[11px] font-medium text-ink-600 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      FY {item.financialYear}
                    </span>
                  )}
                  <span className="ml-auto hidden font-mono text-[11px] text-ink-400 sm:inline dark:text-slate-500">
                    {item.code}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-ink-700 dark:text-slate-300">
                  {item.summary}
                </p>

                <div className="rounded-lg border border-ink-100 bg-ink-50 px-3 py-2 text-xs leading-relaxed text-ink-700 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300">
                  <span className="font-semibold text-ink-900 dark:text-slate-100">
                    How we handled it:{' '}
                  </span>
                  {item.handling}
                </div>

                {item.filingIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-xs text-ink-500 dark:text-slate-400">
                      Affected filing{item.filingIds.length === 1 ? '' : 's'}:
                    </span>
                    {item.filingIds.map((fid, idx) => (
                      <button
                        key={`${item.id}-${fid}-${idx}`}
                        type="button"
                        onClick={() => onJumpToFiling(fid, item.filingKeys[idx])}
                        className="inline-flex items-center gap-0.5 rounded border border-brand-100 bg-brand-50 px-2 py-0.5 font-mono text-xs font-medium text-brand-700 transition hover:bg-brand-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/60"
                      >
                        <span>{fid}</span>
                        <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
