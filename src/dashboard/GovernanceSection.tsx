import { ArrowDownRight, CalendarClock, Coins, UserCheck, UserMinus, Users } from 'lucide-react';
import { Card, SectionHeader } from '../components/Card';
import { formatDate, formatInr, formatInteger } from '../lib/format';
import type { CompanyStory, DisplayUnit } from '../lib/types';

interface GovernanceSectionProps {
  story: CompanyStory;
  displayUnit: DisplayUnit;
  onJumpToFiling: (filingId: string, filingKey?: string) => void;
}

export function GovernanceSection({
  story,
  displayUnit,
  onJumpToFiling,
}: GovernanceSectionProps) {
  const { directors, financialYears, shareAllotments, stats } = story;
  const maxShareholders = Math.max(1, ...story.shareholderHistory.map((s) => s.shareholders));

  return (
    <Card id="governance" ariaLabelledBy="governance-heading" className="flex flex-col">
      <SectionHeader
        id="governance-heading"
        title="Governance & Ownership"
        description="Director tenure reconstructed from filings, reported shareholder counts, and equity allotments."
      />

      <div className="divide-y divide-ink-100 dark:divide-slate-800">
        {/* Directors */}
        <div className="px-5 py-4 sm:px-6">
          <div className="mb-3 flex items-center gap-2">
            <Users className="h-4 w-4 text-brand-700 dark:text-teal-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink-900 dark:text-slate-100">
              Board of Directors
            </h3>
            <span className="text-xs text-ink-500 tabular-nums dark:text-slate-400">
              ({directors.filter((d) => d.status === 'active').length} active)
            </span>
          </div>

          {directors.length === 0 ? (
            <p className="text-sm text-ink-500 dark:text-slate-400">
              No director filings present in this dataset.
            </p>
          ) : (
            <ul className="space-y-2">
              {directors.map((d) => (
                <li
                  key={d.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-100 bg-ink-50/60 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {d.status === 'active' ? (
                      <UserCheck
                        className="h-4 w-4 flex-shrink-0 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : (
                      <UserMinus
                        className="h-4 w-4 flex-shrink-0 text-ink-500 dark:text-slate-400"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-900 dark:text-slate-100">
                        {d.name}
                      </p>
                      <p className="text-xs text-ink-500 dark:text-slate-400">
                        {d.roleStartDate
                          ? `Since ${formatDate(d.roleStartDate)}`
                          : 'Start date unavailable'}
                        {d.roleEndDate ? ` · Left ${formatDate(d.roleEndDate)}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
                      d.status === 'active'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : d.status === 'resigned'
                          ? 'border-ink-200 bg-white text-ink-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {d.status === 'active'
                      ? 'Active'
                      : d.status === 'resigned'
                        ? 'Resigned'
                        : 'Unverified'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Shareholder Coverage */}
        <div className="px-5 py-4 sm:px-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock
                className="h-4 w-4 text-brand-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <h3 className="text-sm font-semibold text-ink-900 dark:text-slate-100">
                Shareholders (Annual Return Coverage)
              </h3>
            </div>
            <span className="text-xs text-ink-500 tabular-nums dark:text-slate-400">
              {stats.annualReturnCount} of {stats.expectedFyCount} FYs filed
            </span>
          </div>

          {financialYears.length === 0 ? (
            <p className="text-sm text-ink-500 dark:text-slate-400">
              No financial year span available.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5">
              {financialYears.map((snap) => {
                const count = snap.annualReturn?.shareholders ?? null;
                const pct =
                  count !== null ? Math.max(18, Math.round((count / maxShareholders) * 100)) : 0;
                return (
                  <div
                    key={snap.financialYear}
                    className={`rounded-lg border p-2.5 ${
                      count !== null
                        ? 'border-ink-200 bg-white dark:border-slate-700 dark:bg-slate-800/70'
                        : 'border-dashed border-ink-200 bg-ink-50/70 dark:border-slate-800 dark:bg-slate-950/50'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-ink-500 tabular-nums dark:text-slate-400">
                      {snap.financialYear}
                    </p>
                    <p
                      className={`mt-1 text-base font-semibold tabular-nums ${
                        count !== null
                          ? 'text-ink-900 dark:text-slate-100'
                          : 'text-ink-400 dark:text-slate-600'
                      }`}
                    >
                      {count !== null ? count : '—'}
                    </p>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-ink-100 dark:bg-slate-800">
                      {count !== null && (
                        <div
                          className="h-full rounded-full bg-brand-600 dark:bg-teal-400"
                          style={{ width: `${pct}%` }}
                        />
                      )}
                    </div>
                    <p className="mt-1 text-[10px] text-ink-500 dark:text-slate-400">
                      {count !== null ? 'Reported' : 'Not filed'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Share Allotments */}
        <div className="px-5 py-4 sm:px-6">
          <div className="mb-3 flex items-center gap-2">
            <Coins className="h-4 w-4 text-brand-700 dark:text-teal-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink-900 dark:text-slate-100">
              Share Allotments
            </h3>
          </div>

          {shareAllotments.length === 0 ? (
            <p className="text-sm text-ink-500 dark:text-slate-400">
              No share allotment filings recorded.
            </p>
          ) : (
            <ul className="space-y-2">
              {shareAllotments.map((s) => (
                <li
                  key={s.internalKey}
                  className="rounded-lg border border-ink-200 bg-white px-3.5 py-3 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-ink-900 tabular-nums dark:text-slate-100">
                        {s.shares !== null
                          ? `${formatInteger(s.shares)} shares allotted`
                          : 'Share count unavailable'}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-500 dark:text-slate-400">
                        {formatDate(s.filedDate)}
                        {s.impliedPricePerShareInr !== null
                          ? ` · Implied ₹${formatInteger(s.impliedPricePerShareInr)}/share`
                          : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-ink-950 tabular-nums dark:text-slate-50">
                        {formatInr(s.raisedInr, displayUnit)}
                      </p>
                      <button
                        type="button"
                        onClick={() => onJumpToFiling(s.id, s.internalKey)}
                        className="mt-0.5 inline-flex items-center gap-0.5 font-mono text-[11px] text-brand-700 hover:underline dark:text-teal-300"
                      >
                        {s.id}
                        <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-ink-500 dark:text-slate-400">
                    Face value vs. share premium split is not reported in this filing, so capital
                    raised is shown separately from incorporation capital.
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}
