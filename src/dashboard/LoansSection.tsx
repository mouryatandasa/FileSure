import { AlertOctagon, ArrowDownRight, Landmark } from 'lucide-react';
import { Card, SectionHeader } from '../components/Card';
import { LoanStatusBadge } from '../components/StatusBadge';
import { formatDate, formatInr } from '../lib/format';
import type { DisplayUnit, LoanRecord } from '../lib/types';

interface LoansSectionProps {
  loans: LoanRecord[];
  displayUnit: DisplayUnit;
  onJumpToFiling: (filingId: string, filingKey?: string) => void;
}

export function LoansSection({ loans, displayUnit, onJumpToFiling }: LoansSectionProps) {
  return (
    <Card id="loans" ariaLabelledBy="loans-heading" className="flex flex-col">
      <SectionHeader
        id="loans-heading"
        title="Loans & Charges"
        description="Paired by lender and amount. Any conflicting repayment date is marked Needs review instead of assumed closed."
      />

      <div className="flex-1 px-5 py-4 sm:px-6">
        {loans.length === 0 ? (
          <div className="flex items-center gap-3 rounded-lg border border-dashed border-ink-200 bg-ink-50 px-4 py-6 text-sm text-ink-500 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-400">
            <Landmark className="h-4 w-4 text-ink-400 dark:text-slate-500" aria-hidden="true" />
            <span>No loan registration or repayment filings present.</span>
          </div>
        ) : (
          <ul className="space-y-3">
            {loans.map((loan) => (
              <li
                key={loan.key}
                className={`rounded-xl border p-4 ${
                  loan.status === 'needs_review'
                    ? 'border-red-200 bg-red-50/30 dark:border-red-900/70 dark:bg-red-950/25'
                    : 'border-ink-200 bg-white dark:border-slate-800 dark:bg-slate-950/60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Landmark
                        className="h-4 w-4 text-brand-700 dark:text-teal-400"
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-ink-900 dark:text-slate-100">
                        {loan.lender}
                      </h3>
                    </div>
                    <p className="mt-1 text-lg font-semibold text-ink-950 tabular-nums dark:text-slate-50">
                      {formatInr(loan.registeredAmountInr ?? loan.repaidAmountInr, displayUnit)}
                    </p>
                  </div>
                  <LoanStatusBadge status={loan.status} />
                </div>

                {/* Registered / Repaid Timeline Pair */}
                <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-ink-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                    <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-500 dark:text-slate-400">
                      Registered
                    </dt>
                    <dd className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-900 dark:text-slate-100">
                      <span className="font-medium tabular-nums">
                        {loan.registered ? formatDate(loan.registered.filedDate) : 'Not found'}
                      </span>
                      {loan.registered && (
                        <button
                          type="button"
                          onClick={() =>
                            onJumpToFiling(loan.registered!.id, loan.registered!.internalKey)
                          }
                          className="inline-flex items-center gap-0.5 font-mono text-[11px] text-brand-700 hover:underline dark:text-teal-300"
                        >
                          {loan.registered.id}
                          <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-ink-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                    <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-500 dark:text-slate-400">
                      Repaid
                    </dt>
                    <dd className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-900 dark:text-slate-100">
                      <span className="font-medium tabular-nums">
                        {loan.repaid ? formatDate(loan.repaid.filedDate) : 'Not filed'}
                      </span>
                      {loan.repaid && (
                        <button
                          type="button"
                          onClick={() => onJumpToFiling(loan.repaid!.id, loan.repaid!.internalKey)}
                          className="inline-flex items-center gap-0.5 font-mono text-[11px] text-brand-700 hover:underline dark:text-teal-300"
                        >
                          {loan.repaid.id}
                          <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </dd>
                  </div>
                </dl>

                {loan.status === 'needs_review' && loan.reason && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs leading-relaxed text-red-900 dark:border-red-900/70 dark:bg-slate-900 dark:text-red-200">
                    <AlertOctagon
                      className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-red-700 dark:text-red-400"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-semibold">{loan.reason}</span> Dates were kept as
                      reported and status is withheld from Active/Closed pending MCA verification.
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
