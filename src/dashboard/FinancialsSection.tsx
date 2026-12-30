import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  FileClock,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, SectionHeader } from '../components/Card';
import { formatDate, formatInr, formatPercent, formatRawAmount } from '../lib/format';
import type {
  CompanyStory,
  CurrencyUnit,
  DisplayUnit,
  FinancialYearSnapshot,
} from '../lib/types';
import { convertInrToDisplayValue, UNIT_MULTIPLIERS, unitLabel } from '../lib/units';

interface FinancialsSectionProps {
  story: CompanyStory;
  displayUnit: DisplayUnit;
  isDark: boolean;
  onJumpToFiling: (filingId: string, filingKey?: string) => void;
}

type ChartMode = 'revenue_profit' | 'margin';

interface ChartDatum {
  fy: string;
  shortFy: string;
  verifiedRevenue: number | null;
  suspectRevenue: number | null;
  verifiedProfit: number | null;
  suspectProfit: number | null;
  marginPct: number | null;
  isMissing: boolean;
  isSuspect: boolean;
  isRevised: boolean;
  snap: FinancialYearSnapshot;
}

export function FinancialsSection({
  story,
  displayUnit,
  isDark,
  onJumpToFiling,
}: FinancialsSectionProps) {
  const [chartMode, setChartMode] = useState<ChartMode>('revenue_profit');
  const [compareSuspect, setCompareSuspect] = useState(false);

  const suspectSnaps = story.financialYears.filter((y) => y.hasSuspectUnit);
  const hasAnySuspect = suspectSnaps.length > 0;
  const firstSuspectedUnit =
    suspectSnaps[0]?.accounts?.revenue?.suspectedUnit ??
    suspectSnaps[0]?.accounts?.profit?.suspectedUnit ??
    null;

  // Choose one consistent numeric axis scale for the chart (never mix axis units!)
  const chartUnit: CurrencyUnit = useMemo(() => {
    if (displayUnit !== 'auto') return displayUnit;
    let maxAbs = 0;
    for (const s of story.financialYears) {
      const r =
        compareSuspect && s.accounts?.revenue?.suspectedInr
          ? s.accounts.revenue.suspectedInr
          : s.accounts?.revenue?.inr;
      if (r !== undefined && r !== null) maxAbs = Math.max(maxAbs, Math.abs(r));
    }
    if (maxAbs >= UNIT_MULTIPLIERS.crores) return 'crores';
    if (maxAbs >= UNIT_MULTIPLIERS.lakhs) return 'lakhs';
    return 'rupees';
  }, [displayUnit, story.financialYears, compareSuspect]);

  const chartData: ChartDatum[] = useMemo(() => {
    return story.financialYears.map((snap) => {
      const revObj = snap.accounts?.revenue ?? null;
      const profObj = snap.accounts?.profit ?? null;
      const isSuspect = snap.hasSuspectUnit;

      const revInrToUse =
        isSuspect && compareSuspect && revObj?.suspectedInr !== undefined
          ? revObj.suspectedInr
          : revObj?.inr ?? null;

      const profInrToUse =
        isSuspect && compareSuspect && profObj?.suspectedInr !== undefined
          ? profObj.suspectedInr
          : profObj?.inr ?? null;

      const revScaled =
        revInrToUse !== null ? convertInrToDisplayValue(revInrToUse, chartUnit) : null;
      const profScaled =
        profInrToUse !== null ? convertInrToDisplayValue(profInrToUse, chartUnit) : null;

      const marginPct =
        revInrToUse !== null && profInrToUse !== null && revInrToUse > 0
          ? Number(((profInrToUse / revInrToUse) * 100).toFixed(2))
          : null;

      return {
        fy: snap.financialYear,
        shortFy: snap.financialYear.slice(2),
        verifiedRevenue: !isSuspect ? revScaled : null,
        suspectRevenue: isSuspect ? revScaled : null,
        verifiedProfit: !isSuspect ? profScaled : null,
        suspectProfit: isSuspect ? profScaled : null,
        marginPct: !isSuspect || compareSuspect ? marginPct : null,
        isMissing: snap.hasMissingAccounts,
        isSuspect,
        isRevised: Boolean(snap.accounts?.supersedesKey),
        snap,
      };
    });
  }, [story.financialYears, chartUnit, compareSuspect]);

  const hasAnyAccounts = story.financialYears.some((s) => s.accounts !== null);

  const formatAxisTick = (val: number) => {
    if (chartUnit === 'rupees') {
      if (Math.abs(val) >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
      return `₹${val}`;
    }
    const formatted = Number.isInteger(val) ? String(val) : val.toFixed(1);
    return chartUnit === 'crores' ? `₹${formatted}Cr` : `₹${formatted}L`;
  };

  // Theme-calibrated Recharts palette
  const palette = isDark
    ? {
        grid: '#1e293b',
        tick: '#94a3b8',
        axis: '#334155',
        zeroLine: '#475569',
        cursor: '#1e293b',
        revenue: '#2dd4bf',
        profit: '#34d399',
        loss: '#fb7185',
        suspectFill: '#fbbf24',
        suspectStroke: '#f59e0b',
        dotStroke: '#0f172a',
      }
    : {
        grid: '#e4e7ec',
        tick: '#475467',
        axis: '#d0d5dd',
        zeroLine: '#98a2b3',
        cursor: '#f2f4f7',
        revenue: '#0f4c5c',
        profit: '#047857',
        loss: '#be123c',
        suspectFill: '#f59e0b',
        suspectStroke: '#b45309',
        dotStroke: '#ffffff',
      };

  return (
    <Card id="financials" ariaLabelledBy="financials-heading">
      <SectionHeader
        id="financials-heading"
        title="Financial Performance"
        description={`Normalized to ${unitLabel(chartUnit)} for apples-to-apples comparison. Missing years remain blank (never zero); suspect units are visually separated.`}
        badge={
          <span className="inline-flex items-center gap-1 rounded-md border border-ink-200 bg-ink-50 px-2 py-0.5 text-xs font-medium text-ink-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <TrendingUp
              className="h-3.5 w-3.5 text-brand-700 dark:text-teal-400"
              aria-hidden="true"
            />
            {story.stats.accountsCount}/{story.stats.expectedFyCount} FYs
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Chart view"
              className="inline-flex rounded-lg border border-ink-200 bg-ink-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/70"
            >
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'revenue_profit'}
                onClick={() => setChartMode('revenue_profit')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  chartMode === 'revenue_profit'
                    ? 'bg-white text-ink-900 shadow-sm ring-1 ring-ink-200 dark:bg-slate-950 dark:text-slate-100 dark:ring-slate-700'
                    : 'text-ink-600 hover:text-ink-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Revenue &amp; Profit
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'margin'}
                onClick={() => setChartMode('margin')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  chartMode === 'margin'
                    ? 'bg-white text-ink-900 shadow-sm ring-1 ring-ink-200 dark:bg-slate-950 dark:text-slate-100 dark:ring-slate-700'
                    : 'text-ink-600 hover:text-ink-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Margin (%)
              </button>
            </div>
          </div>
        }
      />

      {!hasAnyAccounts ? (
        <div className="px-6 py-10 text-center text-sm text-ink-500 dark:text-slate-400">
          No Accounts filings are available in this dataset to plot revenue or profit.
        </div>
      ) : (
        <div className="space-y-5 p-5 sm:p-6">
          {/* Suspect Unit Comparison Toggle */}
          {hasAnySuspect && firstSuspectedUnit && (
            <div
              className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                compareSuspect
                  ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40'
                  : 'border-ink-200 bg-ink-50/70 dark:border-slate-800 dark:bg-slate-950/60'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertOctagon
                  className={`mt-0.5 h-4 w-4 flex-shrink-0 ${
                    compareSuspect
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="text-xs leading-relaxed text-ink-700 dark:text-slate-300">
                  <span className="font-semibold text-ink-900 dark:text-slate-100">
                    {compareSuspect
                      ? `Unverified comparison active (FY ${suspectSnaps.map((s) => s.financialYear).join(', ')} shown in ${firstSuspectedUnit}).`
                      : `FY ${suspectSnaps.map((s) => s.financialYear).join(', ')} has a suspected unit mislabel.`}
                  </span>{' '}
                  {compareSuspect
                    ? `Source JSON still states "${suspectSnaps[0]?.accounts?.revenue?.rawUnit}"—no data has been modified.`
                    : `Reported values stay untouched and excluded from the verified series. Toggle to preview what the digits look like if read as ${firstSuspectedUnit}.`}
                </div>
              </div>
              <button
                type="button"
                aria-pressed={compareSuspect}
                onClick={() => setCompareSuspect((v) => !v)}
                className={`flex-shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  compareSuspect
                    ? 'border-amber-400 bg-white text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-950/70'
                    : 'border-ink-200 bg-white text-ink-900 hover:bg-ink-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {compareSuspect
                  ? 'Show reported values'
                  : `Compare as ${firstSuspectedUnit} (unverified)`}
              </button>
            </div>
          )}

          {/* Chart Container */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500 dark:text-slate-400">
              <span>
                {chartMode === 'revenue_profit'
                  ? `Values in ₹ ${unitLabel(chartUnit)}`
                  : 'Net profit margin (Profit ÷ Revenue × 100)'}
              </span>
              <div className="flex flex-wrap items-center gap-3">
                {chartMode === 'revenue_profit' ? (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm bg-brand-700 dark:bg-teal-400"
                        aria-hidden="true"
                      />
                      Verified Revenue
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm bg-emerald-700 dark:bg-emerald-400"
                        aria-hidden="true"
                      />
                      Profit
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-sm bg-rose-700 dark:bg-rose-400"
                        aria-hidden="true"
                      />
                      Loss
                    </span>
                    {hasAnySuspect && (
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-sm border border-dashed border-amber-700 bg-amber-400/50 dark:border-amber-400"
                          aria-hidden="true"
                        />
                        {compareSuspect ? 'Unverified preview' : 'Suspect unit (reported)'}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2 w-4 rounded-full bg-brand-700 dark:bg-teal-400"
                      aria-hidden="true"
                    />
                    Net Margin (%)
                  </span>
                )}
              </div>
            </div>

            <div
              className="h-72 w-full sm:h-80"
              role="img"
              aria-label={`Financial chart by year in ${unitLabel(chartUnit)}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === 'revenue_profit' ? (
                  <BarChart
                    data={chartData}
                    margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
                    barGap={4}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
                    <XAxis
                      dataKey="fy"
                      tick={{ fill: palette.tick, fontSize: 12 }}
                      tickLine={false}
                      axisLine={{ stroke: palette.axis }}
                    />
                    <YAxis
                      tick={{ fill: palette.tick, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatAxisTick}
                      width={60}
                    />
                    <ReferenceLine y={0} stroke={palette.zeroLine} strokeWidth={1} />
                    <Tooltip
                      cursor={{ fill: palette.cursor, opacity: 0.65 }}
                      content={
                        <FinancialTooltip
                          displayUnit={displayUnit}
                          compareSuspect={compareSuspect}
                        />
                      }
                    />
                    <Bar
                      dataKey="verifiedRevenue"
                      name="Verified Revenue"
                      fill={palette.revenue}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                    {hasAnySuspect && (
                      <Bar
                        dataKey="suspectRevenue"
                        name={compareSuspect ? 'Unverified Revenue' : 'Suspect Unit Revenue'}
                        fill={palette.suspectFill}
                        fillOpacity={compareSuspect ? 0.4 : 0.75}
                        stroke={palette.suspectStroke}
                        strokeDasharray="4 3"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                    )}
                    <Bar
                      dataKey="verifiedProfit"
                      name="Profit / Loss"
                      radius={[3, 3, 0, 0]}
                      maxBarSize={24}
                    >
                      {chartData.map((entry) => (
                        <Cell
                          key={`profit-${entry.fy}`}
                          fill={(entry.verifiedProfit ?? 0) < 0 ? palette.loss : palette.profit}
                        />
                      ))}
                    </Bar>
                    {hasAnySuspect && (
                      <Bar
                        dataKey="suspectProfit"
                        name="Suspect Profit"
                        fill={palette.suspectFill}
                        fillOpacity={0.5}
                        stroke={palette.suspectStroke}
                        strokeDasharray="3 2"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={24}
                      />
                    )}
                  </BarChart>
                ) : (
                  <ComposedChart
                    data={chartData}
                    margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
                    <XAxis
                      dataKey="fy"
                      tick={{ fill: palette.tick, fontSize: 12 }}
                      tickLine={false}
                      axisLine={{ stroke: palette.axis }}
                    />
                    <YAxis
                      tick={{ fill: palette.tick, fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v: number) => `${v}%`}
                      width={48}
                    />
                    <ReferenceLine y={0} stroke={palette.zeroLine} strokeDasharray="3 3" />
                    <Tooltip
                      content={
                        <FinancialTooltip
                          displayUnit={displayUnit}
                          compareSuspect={compareSuspect}
                        />
                      }
                    />
                    <Line
                      type="monotone"
                      dataKey="marginPct"
                      name="Profit Margin"
                      stroke={palette.revenue}
                      strokeWidth={2.5}
                      connectNulls={false}
                      dot={(props) => {
                        const { cx, cy, payload } = props as {
                          cx?: number;
                          cy?: number;
                          payload?: ChartDatum;
                        };
                        if (
                          cx === undefined ||
                          cy === undefined ||
                          !payload ||
                          payload.marginPct === null
                        ) {
                          return <g key={`empty-${payload?.fy ?? 'x'}`} />;
                        }
                        const fill = payload.isSuspect
                          ? palette.suspectFill
                          : payload.marginPct < 0
                            ? palette.loss
                            : palette.revenue;
                        return (
                          <circle
                            key={`dot-${payload.fy}`}
                            cx={cx}
                            cy={cy}
                            r={payload.isSuspect ? 5.5 : 4.5}
                            fill={fill}
                            stroke={palette.dotStroke}
                            strokeWidth={2}
                          />
                        );
                      }}
                      activeDot={{ r: 6, strokeWidth: 2, stroke: palette.dotStroke }}
                    />
                  </ComposedChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* FY-wise Detailed Comparison Table */}
          <div className="overflow-x-auto rounded-lg border border-ink-200 dark:border-slate-800">
            <table className="min-w-full divide-y divide-ink-200 text-sm dark:divide-slate-800">
              <thead className="bg-ink-50 dark:bg-slate-950/70">
                <tr>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 text-left text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Financial Year
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 text-right text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Revenue
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 text-right text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Profit / Loss
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 text-right text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Margin
                  </th>
                  <th
                    scope="col"
                    className="hidden px-3.5 py-2.5 text-left text-xs font-semibold text-ink-600 lg:table-cell dark:text-slate-400"
                  >
                    Source Reported
                  </th>
                  <th
                    scope="col"
                    className="px-3.5 py-2.5 text-left text-xs font-semibold text-ink-600 dark:text-slate-400"
                  >
                    Filing / Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                {story.financialYears.map((snap) => {
                  const acc = snap.accounts;
                  const rev = acc?.revenue ?? null;
                  const prof = acc?.profit ?? null;
                  const showAlt = snap.hasSuspectUnit && compareSuspect;

                  const revVal =
                    showAlt && rev?.suspectedInr !== undefined
                      ? rev.suspectedInr
                      : rev?.inr ?? null;
                  const profVal =
                    showAlt && prof?.suspectedInr !== undefined
                      ? prof.suspectedInr
                      : prof?.inr ?? null;

                  return (
                    <tr
                      key={snap.financialYear}
                      className={
                        snap.hasMissingAccounts
                          ? 'bg-ink-50/70 dark:bg-slate-950/60'
                          : snap.hasSuspectUnit
                            ? 'bg-amber-50/40 dark:bg-amber-950/20'
                            : ''
                      }
                    >
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-ink-900 tabular-nums dark:text-slate-100">
                        FY {snap.financialYear}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-medium text-ink-900 tabular-nums dark:text-slate-100">
                        {revVal !== null ? (
                          <span className={snap.hasSuspectUnit ? 'text-amber-900 dark:text-amber-300' : ''}>
                            {formatInr(revVal, displayUnit)}
                            {showAlt && (
                              <span className="ml-1 text-[10px] font-normal">(unverified)</span>
                            )}
                          </span>
                        ) : (
                          <span className="text-ink-400 dark:text-slate-600">—</span>
                        )}
                      </td>
                      <td
                        className={`whitespace-nowrap px-3.5 py-2.5 text-right font-medium tabular-nums ${
                          profVal === null
                            ? 'text-ink-400 dark:text-slate-600'
                            : snap.hasSuspectUnit
                              ? 'text-amber-900 dark:text-amber-300'
                              : profVal < 0
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-emerald-800 dark:text-emerald-400'
                        }`}
                      >
                        {profVal !== null ? formatInr(profVal, displayUnit) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right text-ink-700 tabular-nums dark:text-slate-300">
                        {snap.profitMarginPct !== null
                          ? formatPercent(snap.profitMarginPct)
                          : '—'}
                      </td>
                      <td className="hidden whitespace-nowrap px-3.5 py-2.5 text-xs text-ink-500 lg:table-cell dark:text-slate-400">
                        {rev
                          ? formatRawAmount(rev.rawValue, rev.rawUnit)
                          : acc?.rawUnit
                            ? `Unit: ${acc.rawUnit}`
                            : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-xs">
                        {snap.hasMissingAccounts ? (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/60 dark:text-amber-300">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            Missing Accounts
                          </span>
                        ) : acc ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onJumpToFiling(acc.id, acc.internalKey)}
                              className="inline-flex items-center gap-0.5 font-mono text-xs font-medium text-brand-700 hover:underline dark:text-teal-300"
                            >
                              {acc.id}
                              <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                            </button>
                            {acc.supersedesKey && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/60 dark:text-amber-300"
                                title={
                                  acc.revisionDelta?.revenueInr !== null &&
                                  acc.revisionDelta?.revenueInr !== undefined
                                    ? `Rev ${formatInr(acc.revisionDelta.revenueInr, 'auto', { signed: true })}`
                                    : undefined
                                }
                              >
                                <FileClock className="h-3 w-3" aria-hidden="true" />
                                Revised
                              </span>
                            )}
                            {snap.hasSuspectUnit && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-800 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300">
                                <AlertOctagon className="h-3 w-3" aria-hidden="true" />
                                Suspect unit
                              </span>
                            )}
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}

interface TooltipPayloadItem {
  payload: ChartDatum;
}

function FinancialTooltip({
  active,
  payload,
  displayUnit,
  compareSuspect,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  displayUnit: DisplayUnit;
  compareSuspect: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0].payload;
  const { snap } = data;
  const acc = snap.accounts;

  return (
    <div className="max-w-xs rounded-xl border border-ink-200 bg-white p-3.5 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3 border-b border-ink-100 pb-2 dark:border-slate-800">
        <span className="font-semibold text-ink-900 dark:text-slate-100">FY {data.fy}</span>
        {acc && (
          <span className="font-mono text-[11px] text-ink-500 dark:text-slate-400">{acc.id}</span>
        )}
      </div>

      {data.isMissing ? (
        <p className="mt-2 leading-relaxed text-amber-800 dark:text-amber-300">
          No Accounts filing found for FY {data.fy}. Left blank rather than filled with 0.
          {snap.eventFilings.length > 0 && (
            <span className="mt-1 block text-ink-600 dark:text-slate-300">
              Other events recorded: {snap.eventFilings.map((e) => e.form).join(', ')}.
            </span>
          )}
        </p>
      ) : acc ? (
        <div className="mt-2 space-y-1.5">
          <div className="flex justify-between gap-4">
            <span className="text-ink-500 dark:text-slate-400">Revenue</span>
            <span className="font-semibold text-ink-900 tabular-nums dark:text-slate-100">
              {formatInr(
                data.isSuspect && compareSuspect && acc.revenue?.suspectedInr !== undefined
                  ? acc.revenue.suspectedInr
                  : acc.revenue?.inr ?? null,
                displayUnit,
              )}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-ink-500 dark:text-slate-400">Profit / Loss</span>
            <span
              className={`font-semibold tabular-nums ${
                (acc.profit?.inr ?? 0) < 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-emerald-800 dark:text-emerald-400'
              }`}
            >
              {formatInr(
                data.isSuspect && compareSuspect && acc.profit?.suspectedInr !== undefined
                  ? acc.profit.suspectedInr
                  : acc.profit?.inr ?? null,
                displayUnit,
              )}
            </span>
          </div>
          {snap.profitMarginPct !== null && (
            <div className="flex justify-between gap-4">
              <span className="text-ink-500 dark:text-slate-400">Net Margin</span>
              <span className="font-medium text-ink-900 tabular-nums dark:text-slate-100">
                {formatPercent(snap.profitMarginPct)}
              </span>
            </div>
          )}
          {acc.revenue && (
            <div className="border-t border-ink-100 pt-1.5 text-[11px] text-ink-500 dark:border-slate-800 dark:text-slate-400">
              Source: {formatRawAmount(acc.revenue.rawValue, acc.revenue.rawUnit)} · Filed{' '}
              {formatDate(acc.filedDate)}
            </div>
          )}
          {data.isRevised && (
            <p className="rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
              Revised filing (replaces earlier FY {data.fy} accounts).
            </p>
          )}
          {data.isSuspect && (
            <p className="rounded bg-red-50 px-2 py-1 text-[11px] leading-snug text-red-900 dark:bg-red-950/60 dark:text-red-300">
              Suspect unit label: source states &ldquo;{acc.revenue?.rawUnit}&rdquo;.{' '}
              {compareSuspect
                ? `Previewing unverified "${acc.revenue?.suspectedUnit}" reading.`
                : 'Excluded from verified series.'}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
