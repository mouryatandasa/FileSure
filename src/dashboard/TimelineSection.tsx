import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search } from 'lucide-react';
import { Card, SectionHeader } from '../components/Card';
import { FilingStatusBadge } from '../components/StatusBadge';
import { formatDate, formatInr, formatInteger, formatRawAmount } from '../lib/format';
import type { DisplayUnit, NormalizedFiling } from '../lib/types';

interface TimelineSectionProps {
  allFilings: NormalizedFiling[];
  displayUnit: DisplayUnit;
  highlightedKey: string | null;
  highlightToken: number;
  showInactive: boolean;
  onShowInactiveChange: (val: boolean) => void;
}

const PAGE_SIZE = 25;

function summarizeFiling(f: NormalizedFiling, displayUnit: DisplayUnit): string {
  switch (f.form) {
    case 'Incorporation': {
      const dirs = f.directors.length > 0 ? f.directors.join(', ') : 'directors unspecified';
      const cap =
        f.capitalInr !== null ? ` · Capital ${formatInr(f.capitalInr, displayUnit)}` : '';
      return `Founders: ${dirs}${cap}`;
    }
    case 'Accounts': {
      const rev = f.revenue ? `Rev ${formatInr(f.revenue.inr, displayUnit)}` : 'Rev —';
      const prof = f.profit ? `Profit ${formatInr(f.profit.inr, displayUnit)}` : 'Profit —';
      const unitHint = f.unit
        ? ` (src: ${f.unit})`
        : f.rawUnit
          ? ` (invalid unit: ${f.rawUnit})`
          : '';
      return `${rev} · ${prof}${unitHint}`;
    }
    case 'Annual return':
      return f.shareholders !== null
        ? `${formatInteger(f.shareholders)} shareholders`
        : 'Shareholders —';
    case 'Share allotment': {
      const sh = f.shares !== null ? `${formatInteger(f.shares)} shares` : 'Shares —';
      const raised =
        f.raisedInr !== null ? `Raised ${formatInr(f.raisedInr, displayUnit)}` : 'Amount —';
      return `${sh} · ${raised}`;
    }
    case 'Loan registered':
    case 'Loan repaid':
      return `${f.lender ?? 'Unspecified lender'} · ${formatInr(f.amountInr, displayUnit)}`;
    case 'Director left':
      return f.name ? `${f.name} exited` : 'Director name missing';
    case 'Director joined':
      return f.name ? `${f.name} appointed` : 'Director name missing';
    case 'Unknown':
      return `Custom form "${f.rawForm}"`;
  }
}

function sortChrono(a: NormalizedFiling, b: NormalizedFiling): number {
  if (a.filedDate && b.filedDate && a.filedDate !== b.filedDate) {
    return a.filedDate < b.filedDate ? -1 : 1;
  }
  if (a.filedDate && !b.filedDate) return -1;
  if (!a.filedDate && b.filedDate) return 1;
  const idDiff = a.id.localeCompare(b.id, undefined, { numeric: true });
  if (idDiff !== 0) return idDiff;
  return a.sourceIndex - b.sourceIndex;
}

export function TimelineSection({
  allFilings,
  displayUnit,
  highlightedKey,
  highlightToken,
  showInactive,
  onShowInactiveChange,
}: TimelineSectionProps) {
  const [search, setSearch] = useState('');
  const [formFilter, setFormFilter] = useState<string>('all');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const formTypes = useMemo(() => {
    const set = new Set<string>();
    for (const f of allFilings) set.add(f.form);
    return Array.from(set).sort();
  }, [allFilings]);

  const inactiveCount = useMemo(
    () => allFilings.filter((f) => f.status !== 'active').length,
    [allFilings],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...allFilings]
      .sort(sortChrono)
      .filter((f) => (showInactive ? true : f.status === 'active'))
      .filter((f) => (formFilter === 'all' ? true : f.form === formFilter))
      .filter((f) => {
        if (!q) return true;
        const haystack = [
          f.id,
          f.form,
          f.rawForm,
          f.filedDate ?? '',
          f.reportedFinancialYear ?? '',
          f.derivedFinancialYear ?? '',
          f.note ?? '',
          JSON.stringify(f.raw),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [allFilings, showInactive, formFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const displayed = useMemo(() => {
    if (showAll) return filtered;
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage, showAll]);

  useEffect(() => {
    setPage(1);
  }, [search, formFilter, showInactive]);

  useEffect(() => {
    if (!highlightedKey) return;
    setSearch('');
    setFormFilter('all');
    const idx = [...allFilings]
      .sort(sortChrono)
      .filter((f) => (showInactive ? true : f.status === 'active'))
      .findIndex((f) => f.internalKey === highlightedKey);
    if (idx >= 0 && !showAll) {
      setPage(Math.floor(idx / PAGE_SIZE) + 1);
    }
    setExpandedKey(highlightedKey);

    const timer = window.setTimeout(() => {
      const el =
        document.getElementById(`filing-row-${highlightedKey}`) ??
        document.getElementById(`filing-card-${highlightedKey}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [highlightedKey, highlightToken, allFilings, showInactive, showAll]);

  const toggleExpand = (key: string) => {
    setExpandedKey((prev) => (prev === key ? null : key));
  };

  return (
    <Card id="ledger" ariaLabelledBy="ledger-heading">
      <SectionHeader
        id="ledger-heading"
        title="Chronological Filing Ledger"
        description="Sorted by normalized filing date. Expand any row to inspect the original JSON entry safely as plain text."
        badge={
          <span className="rounded-md border border-ink-200 bg-ink-50 px-2 py-0.5 text-xs font-medium text-ink-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {filtered.length} shown
          </span>
        }
      />

      {/* Filter Controls */}
      <div className="flex flex-col gap-3 border-b border-ink-100 bg-ink-50/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-800 dark:bg-slate-950/50">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <label htmlFor="ledger-search" className="sr-only">
              Search filings
            </label>
            <input
              id="ledger-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, form, FY, lender, name…"
              className="w-full rounded-lg border border-ink-200 bg-white py-1.5 pl-9 pr-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500 dark:focus:ring-teal-500/20"
            />
          </div>

          <label htmlFor="ledger-form-filter" className="sr-only">
            Filter by form type
          </label>
          <select
            id="ledger-form-filter"
            value={formFilter}
            onChange={(e) => setFormFilter(e.target.value)}
            className="rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-sm text-ink-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:focus:border-teal-500 dark:focus:ring-teal-500/20"
          >
            <option value="all">All form types</option>
            {formTypes.map((ft) => (
              <option key={ft} value={ft}>
                {ft}
              </option>
            ))}
          </select>
        </div>

        {inactiveCount > 0 && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => onShowInactiveChange(e.target.checked)}
              className="h-4 w-4 rounded border-ink-300 text-brand-700 focus:ring-brand-600 dark:border-slate-600 dark:bg-slate-900 dark:text-teal-500"
            />
            <span>Show duplicates &amp; superseded ({inactiveCount})</span>
          </label>
        )}
      </div>

      {displayed.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-ink-500 dark:text-slate-400">
          No filings match your current filters.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full divide-y divide-ink-200 text-sm dark:divide-slate-800">
              <thead className="bg-ink-50 dark:bg-slate-950/70">
                <tr>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-left text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Filed Date
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-left text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    ID
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-left text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Form
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-left text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    FY
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-left text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Summary
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-left text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    <span className="sr-only">Source</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {displayed.map((f) => {
                  const isExpanded = expandedKey === f.internalKey;
                  const isHighlighted = highlightedKey === f.internalKey;
                  return (
                    <Fragment key={f.internalKey}>
                      <tr
                        id={`filing-row-${f.internalKey}`}
                        className={`transition ${
                          isHighlighted
                            ? 'bg-brand-50 ring-1 ring-inset ring-brand-500/40 dark:bg-teal-950/50 dark:ring-teal-500/50'
                            : f.status !== 'active'
                              ? 'bg-ink-50/60 text-ink-500 dark:bg-slate-950/50 dark:text-slate-400'
                              : 'hover:bg-ink-50/50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-ink-900 tabular-nums dark:text-slate-100">
                          <div>{formatDate(f.filedDate)}</div>
                          {f.dateFormatWasNonIso && f.rawFiled !== null && (
                            <div className="text-[10px] text-ink-500 dark:text-slate-400">
                              raw: {String(f.rawFiled)}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-ink-900 dark:text-slate-100">
                          {f.id}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-ink-900 dark:text-slate-100">
                          {f.form === 'Unknown' ? f.rawForm : f.form}
                          {f.note && (
                            <span className="ml-1.5 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/60 dark:text-amber-300">
                              {f.note}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-600 tabular-nums dark:text-slate-400">
                          {f.reportedFinancialYear ? (
                            f.reportedFinancialYear
                          ) : f.derivedFinancialYear ? (
                            <span
                              className="text-ink-400 dark:text-slate-500"
                              title={`Reported as null; derived from filing date (${f.derivedFinancialYear})`}
                            >
                              {f.derivedFinancialYear}*
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-700 dark:text-slate-300">
                          {summarizeFiling(f, displayUnit)}
                          {f.form === 'Accounts' && f.revenue?.isSuspectUnit && (
                            <span className="ml-2 rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-800 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300">
                              Suspect unit
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <FilingStatusBadge status={f.status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() => toggleExpand(f.internalKey)}
                            className="inline-flex items-center gap-1 rounded-md border border-ink-200 bg-white px-2 py-1 text-[11px] font-medium text-ink-700 transition hover:bg-ink-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <span>JSON</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-ink-50/70 dark:bg-slate-950/70">
                          <td colSpan={7} className="px-4 py-3">
                            <div className="flex flex-col gap-2">
                              {f.form === 'Accounts' && f.revenue && (
                                <p className="text-xs text-ink-600 dark:text-slate-400">
                                  Original revenue:{' '}
                                  <span className="font-medium text-ink-900 dark:text-slate-100">
                                    {formatRawAmount(f.revenue.rawValue, f.revenue.rawUnit)}
                                  </span>
                                  {f.profit && (
                                    <>
                                      {' · '}Original profit:{' '}
                                      <span className="font-medium text-ink-900 dark:text-slate-100">
                                        {formatRawAmount(f.profit.rawValue, f.profit.rawUnit)}
                                      </span>
                                    </>
                                  )}
                                </p>
                              )}
                              <pre className="max-h-56 overflow-x-auto rounded-lg border border-ink-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-ink-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
                                <code>{JSON.stringify(f.raw, null, 2)}</code>
                              </pre>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <ul className="divide-y divide-ink-100 md:hidden dark:divide-slate-800">
            {displayed.map((f) => {
              const isExpanded = expandedKey === f.internalKey;
              const isHighlighted = highlightedKey === f.internalKey;
              return (
                <li
                  key={f.internalKey}
                  id={`filing-card-${f.internalKey}`}
                  className={`px-4 py-3.5 ${
                    isHighlighted
                      ? 'bg-brand-50 dark:bg-teal-950/50'
                      : f.status !== 'active'
                        ? 'bg-ink-50/60 dark:bg-slate-950/60'
                        : 'bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-ink-900 dark:text-slate-100">
                          {f.id}
                        </span>
                        <span className="text-xs font-medium text-ink-900 dark:text-slate-100">
                          {f.form === 'Unknown' ? f.rawForm : f.form}
                        </span>
                        {f.note && (
                          <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/60 dark:text-amber-300">
                            {f.note}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-ink-500 tabular-nums dark:text-slate-400">
                        {formatDate(f.filedDate)}
                        {f.reportedFinancialYear
                          ? ` · FY ${f.reportedFinancialYear}`
                          : f.derivedFinancialYear
                            ? ` · FY ${f.derivedFinancialYear}*`
                            : ''}
                      </p>
                    </div>
                    <FilingStatusBadge status={f.status} />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-ink-700 dark:text-slate-300">
                    {summarizeFiling(f, displayUnit)}
                  </p>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpand(f.internalKey)}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 dark:text-teal-300"
                  >
                    <span>{isExpanded ? 'Hide source JSON' : 'View source JSON'}</span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  {isExpanded && (
                    <pre className="mt-2 overflow-x-auto rounded-lg border border-ink-200 bg-ink-50 p-2.5 font-mono text-[11px] leading-relaxed text-ink-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      <code>{JSON.stringify(f.raw, null, 2)}</code>
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Footer Pagination / Note */}
          <div className="flex flex-col gap-2 border-t border-ink-100 bg-ink-50/50 px-5 py-3 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
            <span>
              * FY derived from filing date (Apr–Mar) when source JSON reported{' '}
              <code className="font-mono text-ink-700 dark:text-slate-300">
                financial_year: null
              </code>
              .
            </span>

            {filtered.length > PAGE_SIZE && (
              <div className="flex flex-wrap items-center gap-2">
                {!showAll ? (
                  <>
                    <span className="tabular-nums">
                      Page {safePage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center rounded-md border border-ink-200 bg-white px-2 py-1 text-ink-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center rounded-md border border-ink-200 bg-white px-2 py-1 text-ink-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAll(true)}
                      className="font-medium text-brand-700 hover:underline dark:text-teal-300"
                    >
                      Show all ({filtered.length})
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAll(false)}
                    className="font-medium text-brand-700 hover:underline dark:text-teal-300"
                  >
                    Paginate ({PAGE_SIZE}/page)
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
