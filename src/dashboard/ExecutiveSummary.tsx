import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  Calendar,
  FileCheck2,
  Info,
  Landmark,
  Users,
} from 'lucide-react';
import { formatDate, formatFyDisplay, formatInr, formatPercent } from '../lib/format';
import type { CompanyStory, DisplayUnit } from '../lib/types';

interface ExecutiveSummaryProps {
  story: CompanyStory;
  displayUnit: DisplayUnit;
}

export function ExecutiveSummary({ story, displayUnit }: ExecutiveSummaryProps) {
  const { stats } = story;

  const latestAccountsSnap = [...story.financialYears]
    .reverse()
    .find((s) => s.accounts && (s.accounts.revenue !== null || s.accounts.profit !== null));

  const latestRevInr = latestAccountsSnap?.accounts?.revenue?.inr ?? null;
  const latestProfitInr = latestAccountsSnap?.accounts?.profit?.inr ?? null;
  const latestMargin = latestAccountsSnap?.profitMarginPct ?? null;

  const activeDirectors = story.directors.filter((d) => d.status === 'active');
  const resignedDirectors = story.directors.filter((d) => d.status === 'resigned');

  const reviewLoansCount = story.loans.filter((l) => l.status === 'needs_review').length;
  const activeLoansCount = story.loans.filter((l) => l.status === 'active').length;
  const closedLoansCount = story.loans.filter((l) => l.status === 'closed').length;

  const missingFyCount = story.financialYears.filter((y) => y.hasMissingAccounts).length;
  const hasSuspectLatestNeighbor = (() => {
    if (!latestAccountsSnap) return false;
    const idx = story.financialYears.findIndex(
      (y) => y.financialYear === latestAccountsSnap.financialYear,
    );
    return idx > 0 && story.financialYears[idx - 1].hasSuspectUnit;
  })();

  const briefingSentences: string[] = [];
  if (story.incorporationDate) {
    briefingSentences.push(
      `${story.company} was incorporated on ${formatDate(story.incorporationDate)}${
        story.incorporationCapitalInr !== null
          ? ` with ${formatInr(story.incorporationCapitalInr, displayUnit)} initial capital`
          : ''
      }.`,
    );
  } else {
    briefingSentences.push(
      `${story.company} has ${stats.activeCount} active filing${stats.activeCount === 1 ? '' : 's'} loaded (incorporation date unavailable).`,
    );
  }

  if (latestAccountsSnap && latestRevInr !== null) {
    const revPart = `${formatInr(latestRevInr, displayUnit)} revenue`;
    const profPart =
      latestProfitInr !== null
        ? ` and ${formatInr(latestProfitInr, displayUnit)} ${latestProfitInr < 0 ? 'net loss' : 'profit'}${
            latestMargin !== null ? ` (${formatPercent(latestMargin)} margin)` : ''
          }`
        : ' (profit/loss unavailable)';
    briefingSentences.push(
      `Its latest reported accounts (${formatFyDisplay(latestAccountsSnap.financialYear)}) show ${revPart}${profPart}.`,
    );
  } else if (stats.rawCount > 0) {
    briefingSentences.push('No complete Accounts revenue filing is available to summarize.');
  }

  const caveats: string[] = [];
  if (missingFyCount > 0) {
    caveats.push(`${missingFyCount} FY${missingFyCount === 1 ? '' : 's'} missing accounts`);
  }
  if (stats.criticalCount > 0) {
    caveats.push(`${stats.criticalCount} critical data flag${stats.criticalCount === 1 ? '' : 's'}`);
  }
  if (reviewLoansCount > 0) {
    caveats.push(
      `${reviewLoansCount} loan${reviewLoansCount === 1 ? '' : 's'} needing timeline review`,
    );
  }
  if (caveats.length > 0) {
    briefingSentences.push(
      `Before relying on totals, review: ${caveats.join(', ')}. All raw discrepancies are flagged below without silent edits.`,
    );
  }

  const loanSummaryValue =
    story.loans.length === 0
      ? 'None'
      : reviewLoansCount > 0
        ? 'Needs review'
        : activeLoansCount > 0
          ? `${activeLoansCount} active`
          : `${closedLoansCount} closed`;

  const loanSubtext =
    story.loans.length === 0
      ? 'No charge filings'
      : reviewLoansCount > 0
        ? `${reviewLoansCount} disputed timeline`
        : `${story.loans.length} loan record${story.loans.length === 1 ? '' : 's'}`;

  return (
    <section id="summary" aria-labelledby="company-heading" className="scroll-mt-28 space-y-4">
      {/* Company Heading Card */}
      <div className="rounded-xl border border-ink-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 text-brand-700 dark:text-teal-300">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                Corporate Snapshot
              </span>
              {stats.fySpan.start && stats.fySpan.end && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatFyDisplay(stats.fySpan.start)} to {formatFyDisplay(stats.fySpan.end)}
                  </span>
                </>
              )}
            </div>
            <h1
              id="company-heading"
              className="mt-1.5 text-xl font-semibold tracking-tight text-ink-950 sm:text-2xl dark:text-slate-50"
            >
              {story.company}
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-700 dark:text-slate-300">
              {briefingSentences.join(' ')}
            </p>
          </div>

          {story.sourceNote && (
            <div className="inline-flex flex-shrink-0 items-center gap-1.5 self-start rounded-md border border-ink-200 bg-ink-50 px-2.5 py-1 text-xs text-ink-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Info className="h-3.5 w-3.5 flex-shrink-0 text-ink-500 dark:text-slate-400" aria-hidden="true" />
              <span>{story.sourceNote}</span>
            </div>
          )}
        </div>

        {/* Reconciliation metadata bar */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink-100 pt-3.5 text-xs text-ink-500 dark:border-slate-800 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink-700 dark:text-slate-200">
            <FileCheck2 className="h-3.5 w-3.5 text-brand-700 dark:text-teal-400" aria-hidden="true" />
            <span className="tabular-nums">
              {stats.rawCount} raw → {stats.uniqueCount} unique → {stats.activeCount} active
            </span>
          </span>
          {stats.duplicateCount > 0 && (
            <span className="tabular-nums">{stats.duplicateCount} duplicate collapsed</span>
          )}
          {stats.supersededCount > 0 && (
            <span className="tabular-nums">{stats.supersededCount} superseded by revision</span>
          )}
          {stats.malformedCount > 0 && (
            <span className="font-medium text-amber-800 tabular-nums dark:text-amber-300">
              {stats.malformedCount} malformed skipped
            </span>
          )}
          {story.incorporationDate && (
            <span className="sm:ml-auto">
              Incorporated {formatDate(story.incorporationDate)}
              {story.incorporationCapitalInr !== null
                ? ` · Initial capital ${formatInr(story.incorporationCapitalInr, displayUnit)}`
                : ''}
            </span>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {/* Revenue */}
        <div className="rounded-xl border border-ink-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-ink-500 dark:text-slate-400">
            Latest Revenue
            {latestAccountsSnap ? ` (${latestAccountsSnap.financialYear})` : ''}
          </p>
          <p className="mt-1.5 text-lg font-semibold tracking-tight text-ink-950 tabular-nums sm:text-xl dark:text-slate-50">
            {latestRevInr !== null ? formatInr(latestRevInr, displayUnit) : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-500 dark:text-slate-400">
            {latestAccountsSnap?.hasSuspectUnit ? (
              <span className="inline-flex items-center gap-1 font-medium text-red-700 dark:text-red-300">
                <AlertOctagon className="h-3 w-3" aria-hidden="true" />
                Suspect unit
              </span>
            ) : hasSuspectLatestNeighbor ? (
              <span className="text-amber-800 dark:text-amber-300">
                YoY paused (prior FY flagged)
              </span>
            ) : latestAccountsSnap?.accounts?.unit ? (
              `Source unit: ${latestAccountsSnap.accounts.unit}`
            ) : (
              'Unavailable'
            )}
          </p>
        </div>

        {/* Profit / Loss */}
        <div className="rounded-xl border border-ink-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-ink-500 dark:text-slate-400">
            Latest Profit / Loss
            {latestAccountsSnap ? ` (${latestAccountsSnap.financialYear})` : ''}
          </p>
          <p
            className={`mt-1.5 text-lg font-semibold tracking-tight tabular-nums sm:text-xl ${
              latestProfitInr === null
                ? 'text-ink-900 dark:text-slate-200'
                : latestProfitInr < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-emerald-800 dark:text-emerald-400'
            }`}
          >
            {latestProfitInr !== null ? formatInr(latestProfitInr, displayUnit) : '—'}
          </p>
          <p className="mt-1 text-xs text-ink-500 tabular-nums dark:text-slate-400">
            {latestMargin !== null
              ? `${formatPercent(latestMargin)} net margin`
              : 'Margin unavailable'}
          </p>
        </div>

        {/* Directors */}
        <div className="rounded-xl border border-ink-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-ink-500 dark:text-slate-400">Active Directors</p>
          <p className="mt-1.5 flex items-center gap-2 text-lg font-semibold tracking-tight text-ink-950 tabular-nums sm:text-xl dark:text-slate-50">
            <span>{activeDirectors.length}</span>
            <Users className="h-4 w-4 text-ink-400 dark:text-slate-500" aria-hidden="true" />
          </p>
          <p className="mt-1 truncate text-xs text-ink-500 dark:text-slate-400">
            {activeDirectors.length > 0
              ? activeDirectors.map((d) => d.name.split(' ')[0]).join(', ')
              : 'No roster recorded'}
            {resignedDirectors.length > 0 ? ` · ${resignedDirectors.length} exited` : ''}
          </p>
        </div>

        {/* Loans */}
        <div
          className={`rounded-xl border p-4 ${
            reviewLoansCount > 0
              ? 'border-red-200 bg-red-50/40 dark:border-red-900/70 dark:bg-red-950/30'
              : 'border-ink-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}
        >
          <p className="text-xs font-medium text-ink-500 dark:text-slate-400">Loan Charges</p>
          <p
            className={`mt-1.5 flex items-center gap-1.5 text-lg font-semibold tracking-tight sm:text-xl ${
              reviewLoansCount > 0
                ? 'text-red-800 dark:text-red-300'
                : 'text-ink-950 dark:text-slate-50'
            }`}
          >
            <Landmark className="h-4 w-4 flex-shrink-0 opacity-75" aria-hidden="true" />
            <span>{loanSummaryValue}</span>
          </p>
          <p
            className={`mt-1 text-xs ${
              reviewLoansCount > 0
                ? 'text-red-800 dark:text-red-300'
                : 'text-ink-500 dark:text-slate-400'
            }`}
          >
            {loanSubtext}
          </p>
        </div>

        {/* Data Flags */}
        <a
          href="#data-quality"
          className={`col-span-2 block rounded-xl border p-4 transition sm:col-span-1 ${
            stats.criticalCount > 0
              ? 'border-amber-200 bg-amber-50/40 hover:bg-amber-50 dark:border-amber-900/70 dark:bg-amber-950/30 dark:hover:bg-amber-950/50'
              : 'border-ink-200 bg-white hover:bg-ink-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/70'
          }`}
        >
          <p className="text-xs font-medium text-ink-500 dark:text-slate-400">Data Quality Flags</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-lg font-semibold tracking-tight text-ink-950 tabular-nums sm:text-xl dark:text-slate-50">
            <AlertTriangle
              className={`h-4 w-4 flex-shrink-0 ${
                stats.criticalCount > 0
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
              aria-hidden="true"
            />
            <span>{story.anomalies.length}</span>
          </p>
          <p className="mt-1 text-xs text-ink-700 tabular-nums dark:text-slate-300">
            {stats.criticalCount} critical · {stats.warningCount} warning · {stats.infoCount} info
          </p>
        </a>
      </div>
    </section>
  );
}
