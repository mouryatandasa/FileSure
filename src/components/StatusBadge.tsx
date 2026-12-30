import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileClock,
  Info,
  MinusCircle,
} from 'lucide-react';
import type { AnomalySeverity, FilingStatus, LoanRecord } from '../lib/types';

export function SeverityBadge({
  severity,
  label,
}: {
  severity: AnomalySeverity;
  label?: string;
}) {
  if (severity === 'critical') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300">
        <AlertOctagon className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
        <span>{label ?? 'Critical'}</span>
      </span>
    );
  }
  if (severity === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/60 dark:text-amber-300">
        <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
        <span>{label ?? 'Warning'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 dark:border-sky-900/70 dark:bg-sky-950/60 dark:text-sky-300">
      <Info className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
      <span>{label ?? 'Info'}</span>
    </span>
  );
}

export function FilingStatusBadge({ status }: { status: FilingStatus }) {
  if (status === 'superseded') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/60 dark:text-amber-300">
        <FileClock className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
        <span>Superseded</span>
      </span>
    );
  }
  if (status === 'duplicate_collapsed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-ink-200 bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        <Copy className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
        <span>Duplicate</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/60 dark:text-emerald-300">
      <CheckCircle2 className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
      <span>Active</span>
    </span>
  );
}

export function LoanStatusBadge({ status }: { status: LoanRecord['status'] }) {
  if (status === 'needs_review') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300">
        <AlertOctagon className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
        <span>Needs review</span>
      </span>
    );
  }
  if (status === 'closed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/60 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
        <span>Closed</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
      <MinusCircle className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
      <span>Active</span>
    </span>
  );
}
