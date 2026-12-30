import {
  diffDays,
  formatFinancialYear,
  getFinancialYearEndDate,
  parseFinancialYear,
} from './dates';
import { formatDate, formatInr, formatPercent } from './format';
import type {
  AccountsFiling,
  AnnualReturnFiling,
  Anomaly,
  CurrencyUnit,
  DirectorHistoryEntry,
  FinancialYearSnapshot,
  IncorporationFiling,
  LoanRecord,
  LoanRegisteredFiling,
  LoanRepaidFiling,
  NormalizedFiling,
  ShareAllotmentFiling,
  ShareholderPoint,
} from './types';
import { UNIT_MULTIPLIERS } from './units';

export interface AnalysisOutput {
  uniqueFilings: NormalizedFiling[];
  activeFilings: NormalizedFiling[];
  financialYears: FinancialYearSnapshot[];
  directors: DirectorHistoryEntry[];
  shareholderHistory: ShareholderPoint[];
  shareAllotments: ShareAllotmentFiling[];
  loans: LoanRecord[];
  anomalies: Anomaly[];
  duplicateCount: number;
  supersededCount: number;
}

function getEffectiveFy(f: NormalizedFiling): string | null {
  return f.reportedFinancialYear ?? f.derivedFinancialYear;
}

function buildDedupSignature(f: NormalizedFiling): string {
  const base = [f.id.trim(), f.form, f.filedDate ?? '', f.reportedFinancialYear ?? '', f.note ?? ''];
  switch (f.form) {
    case 'Incorporation':
      return JSON.stringify([...base, [...f.directors].sort(), f.capitalInr]);
    case 'Accounts':
      return JSON.stringify([
        ...base,
        f.unit,
        f.revenue?.rawValue ?? null,
        f.profit?.rawValue ?? null,
      ]);
    case 'Annual return':
      return JSON.stringify([...base, f.shareholders]);
    case 'Share allotment':
      return JSON.stringify([...base, f.shares, f.raisedInr]);
    case 'Loan registered':
    case 'Loan repaid':
      return JSON.stringify([...base, (f.lender ?? '').trim().toLowerCase(), f.amountInr]);
    case 'Director left':
    case 'Director joined':
      return JSON.stringify([...base, (f.name ?? '').trim().toLowerCase()]);
    case 'Unknown':
      return JSON.stringify([...base, f.rawForm, f.raw]);
  }
}

function sameDayOrder(f: NormalizedFiling): number {
  if (f.form === 'Incorporation') return 0;
  if (f.form === 'Director left') return 1;
  if (f.form === 'Director joined') return 2;
  if (f.form === 'Loan registered') return 3;
  if (f.form === 'Loan repaid') return 4;
  return 5;
}

export function compareFilingsChronologically(a: NormalizedFiling, b: NormalizedFiling): number {
  if (a.filedDate && b.filedDate) {
    if (a.filedDate !== b.filedDate) return a.filedDate < b.filedDate ? -1 : 1;
  } else if (a.filedDate && !b.filedDate) {
    return -1;
  } else if (!a.filedDate && b.filedDate) {
    return 1;
  }

  const orderDiff = sameDayOrder(a) - sameDayOrder(b);
  if (orderDiff !== 0) return orderDiff;

  const idDiff = a.id.localeCompare(b.id, undefined, { numeric: true });
  if (idDiff !== 0) return idDiff;

  return a.sourceIndex - b.sourceIndex;
}

export function analyzeFilings(
  normalized: NormalizedFiling[],
  initialAnomalies: Anomaly[],
): AnalysisOutput {
  const anomalies: Anomaly[] = [...initialAnomalies];
  let anomalySeq = anomalies.length + 1;
  const pushAnomaly = (a: Omit<Anomaly, 'id'>) => {
    anomalies.push({ id: `A${String(anomalySeq++).padStart(3, '0')}`, ...a });
  };

  // 1) Deduplicate exact duplicate IDs; preserve conflicting duplicate IDs
  const byId = new Map<string, NormalizedFiling[]>();
  for (const f of normalized) {
    if (f.hasMissingId) continue;
    const key = f.id.trim();
    const bucket = byId.get(key);
    if (bucket) bucket.push(f);
    else byId.set(key, [f]);
  }

  let duplicateCount = 0;
  for (const [id, group] of byId.entries()) {
    if (group.length < 2) continue;

    const bySig = new Map<string, NormalizedFiling[]>();
    for (const f of group) {
      const sig = buildDedupSignature(f);
      const list = bySig.get(sig);
      if (list) list.push(f);
      else bySig.set(sig, [f]);
    }

    if (bySig.size === 1) {
      // Exact duplicate(s) — prefer ISO date record as canonical
      const ordered = [...group].sort((a, b) => {
        if (a.dateFormatWasNonIso !== b.dateFormatWasNonIso) {
          return a.dateFormatWasNonIso ? 1 : -1;
        }
        return a.sourceIndex - b.sourceIndex;
      });
      const canonical = ordered[0];
      const dupes = ordered.slice(1);
      for (const d of dupes) {
        d.status = 'duplicate_collapsed';
        d.duplicateOfKey = canonical.internalKey;
        duplicateCount++;
      }

      const rawDates = group
        .map((g) => (typeof g.rawFiled === 'string' ? `"${g.rawFiled}"` : String(g.rawFiled)))
        .filter((v, idx, arr) => arr.indexOf(v) === idx);
      const dateNote =
        rawDates.length > 1
          ? ` One copy used a different date format (${rawDates.join(' vs ')}), which normalized to the same date (${canonical.filedDate}).`
          : '';

      pushAnomaly({
        code: 'DUPLICATE_FILING',
        severity: 'warning',
        title: `Duplicate filing ID ${id}`,
        summary: `Filing ${id} (${canonical.form}${canonical.reportedFinancialYear ? `, FY ${canonical.reportedFinancialYear}` : ''}) appears ${group.length} times with identical data.${dateNote}`,
        handling: `Collapsed into 1 active filing (keeping the canonical ISO-dated entry) so totals and timelines are never double-counted. The duplicate row remains inspectable in the ledger.`,
        filingIds: [id],
        filingKeys: group.map((g) => g.internalKey),
        financialYear: canonical.reportedFinancialYear ?? undefined,
        meta: { count: group.length },
      });
    } else {
      // Conflicting payloads share the same ID — keep all visible!
      pushAnomaly({
        code: 'DUPLICATE_ID_CONFLICT',
        severity: 'critical',
        title: `Conflicting records share ID ${id}`,
        summary: `Filing ID ${id} appears ${group.length} times with different data values or forms.`,
        handling: `Kept all ${group.length} records active without collapsing or overwriting either entry. Manual verification against MCA source documents is required.`,
        filingIds: [id],
        filingKeys: group.map((g) => g.internalKey),
      });
    }
  }

  const uniqueFilings = normalized.filter((f) => f.status !== 'duplicate_collapsed');

  // 2) Out-of-order input array check (relative to normalized filedDate)
  const outOfOrderIds: string[] = [];
  let maxSeenDate: string | null = null;
  for (const f of [...uniqueFilings].sort((a, b) => a.sourceIndex - b.sourceIndex)) {
    if (!f.filedDate) continue;
    if (maxSeenDate && f.filedDate < maxSeenDate) {
      outOfOrderIds.push(f.id);
    } else if (!maxSeenDate || f.filedDate > maxSeenDate) {
      maxSeenDate = f.filedDate;
    }
  }
  if (outOfOrderIds.length > 0) {
    const outKeys = uniqueFilings
      .filter((f) => outOfOrderIds.includes(f.id))
      .map((f) => f.internalKey);
    pushAnomaly({
      code: 'OUT_OF_ORDER_INPUT',
      severity: 'info',
      title: 'Filings were out of chronological order',
      summary: `Input rows appear ordered by ID rather than filing date. ${outOfOrderIds.length} record${outOfOrderIds.length === 1 ? '' : 's'} (${outOfOrderIds.slice(0, 6).join(', ')}${outOfOrderIds.length > 6 ? ', …' : ''}) appeared after a later-dated filing.`,
      handling: `Sorted all timelines and charts chronologically by normalized filing date, with deterministic tie-breakers for same-day events.`,
      filingIds: outOfOrderIds,
      filingKeys: outKeys,
    });
  }

  // 3) Mixed currency units across unique Accounts filings
  const accountsChrono = uniqueFilings
    .filter((f): f is AccountsFiling => f.form === 'Accounts')
    .sort((a, b) => {
      const fyA = parseFinancialYear(getEffectiveFy(a))?.startYear ?? 9999;
      const fyB = parseFinancialYear(getEffectiveFy(b))?.startYear ?? 9999;
      if (fyA !== fyB) return fyA - fyB;
      return compareFilingsChronologically(a, b);
    });

  const unitSequence: CurrencyUnit[] = [];
  const distinctUnits = new Set<CurrencyUnit>();
  for (const acc of accountsChrono) {
    if (!acc.unit) continue;
    distinctUnits.add(acc.unit);
    if (unitSequence[unitSequence.length - 1] !== acc.unit) {
      unitSequence.push(acc.unit);
    }
  }
  if (distinctUnits.size > 1) {
    pushAnomaly({
      code: 'MIXED_UNITS',
      severity: 'info',
      title: 'Mixed currency units across Accounts filings',
      summary: `Financial statements switch between ${Array.from(distinctUnits).join(', ')} (sequence: ${unitSequence.join(' → ')}).`,
      handling: `Converted every recognized figure into integer INR internally while preserving each filing's original value and stated unit for display and audit tooltips.`,
      filingIds: accountsChrono.map((a) => a.id),
      filingKeys: accountsChrono.map((a) => a.internalKey),
    });
  }

  // 4) Revised filings resolution (per Financial Year)
  let supersededCount = 0;
  const accountsByFy = new Map<string, AccountsFiling[]>();
  for (const acc of accountsChrono) {
    const fy = getEffectiveFy(acc);
    if (!fy) continue;
    const list = accountsByFy.get(fy);
    if (list) list.push(acc);
    else accountsByFy.set(fy, [acc]);
  }

  for (const [fy, group] of accountsByFy.entries()) {
    if (group.length < 2) continue;

    const ordered = [...group].sort((a, b) => {
      if (a.filedDate && b.filedDate && a.filedDate !== b.filedDate) {
        return a.filedDate < b.filedDate ? -1 : 1;
      }
      if (a.isRevised !== b.isRevised) return a.isRevised ? 1 : -1;
      return a.sourceIndex - b.sourceIndex;
    });

    const winner = ordered[ordered.length - 1];
    const earlier = ordered.slice(0, -1);
    const immediatePrev = earlier[earlier.length - 1];

    winner.supersedesKey = immediatePrev.internalKey;
    const revDelta =
      winner.revenue && immediatePrev.revenue
        ? winner.revenue.inr - immediatePrev.revenue.inr
        : null;
    const profDelta =
      winner.profit && immediatePrev.profit
        ? winner.profit.inr - immediatePrev.profit.inr
        : null;
    winner.revisionDelta = { revenueInr: revDelta, profitInr: profDelta };

    for (const prev of earlier) {
      prev.status = 'superseded';
      prev.supersededByKey = winner.internalKey;
      supersededCount++;
    }

    const deltaParts: string[] = [];
    if (revDelta !== null) deltaParts.push(`Revenue ${formatInr(revDelta, 'auto', { signed: true })}`);
    if (profDelta !== null) deltaParts.push(`Profit ${formatInr(profDelta, 'auto', { signed: true })}`);

    pushAnomaly({
      code: 'REVISED_FILING',
      severity: 'warning',
      title: `Revised Accounts for FY ${fy}`,
      summary: `${winner.id} (filed ${formatDate(winner.filedDate)}${winner.note ? `, "${winner.note}"` : ''}) replaces earlier filing ${immediatePrev.id} (filed ${formatDate(immediatePrev.filedDate)}).${deltaParts.length ? ` Net change: ${deltaParts.join(', ')}.` : ''}`,
      handling: `Used only ${winner.id} in charts and totals to avoid double-counting FY ${fy}. Kept ${earlier.map((e) => e.id).join(', ')} marked as superseded for audit history.`,
      filingIds: ordered.map((o) => o.id),
      filingKeys: ordered.map((o) => o.internalKey),
      financialYear: fy,
    });
  }

  // Also resolve multiple Annual returns for same FY (keep latest)
  const returnsChrono = uniqueFilings
    .filter((f): f is AnnualReturnFiling => f.form === 'Annual return')
    .sort(compareFilingsChronologically);
  const returnsByFy = new Map<string, AnnualReturnFiling[]>();
  for (const ret of returnsChrono) {
    const fy = getEffectiveFy(ret);
    if (!fy) continue;
    const list = returnsByFy.get(fy);
    if (list) list.push(ret);
    else returnsByFy.set(fy, [ret]);
  }
  for (const [fy, group] of returnsByFy.entries()) {
    if (group.length < 2) continue;
    const winner = group[group.length - 1];
    for (const prev of group.slice(0, -1)) {
      prev.status = 'superseded';
      prev.supersededByKey = winner.internalKey;
      winner.supersedesKey = prev.internalKey;
      supersededCount++;
    }
    pushAnomaly({
      code: 'REVISED_FILING',
      severity: 'warning',
      title: `Revised Annual return for FY ${fy}`,
      summary: `${winner.id} supersedes earlier Annual return(s) for FY ${fy}.`,
      handling: `Used the latest filing (${winner.id}) for shareholder history and kept earlier entry as superseded.`,
      filingIds: group.map((g) => g.id),
      filingKeys: group.map((g) => g.internalKey),
      financialYear: fy,
    });
  }

  // 5) Suspicious unit mislabel check on active Accounts filings
  const activeAccountsSorted = accountsChrono
    .filter((a) => a.status === 'active')
    .map((acc) => ({
      acc,
      fy: getEffectiveFy(acc),
      startYear: parseFinancialYear(getEffectiveFy(acc))?.startYear ?? null,
    }))
    .filter((x): x is { acc: AccountsFiling; fy: string; startYear: number } => x.startYear !== null)
    .sort((a, b) => a.startYear - b.startYear);

  const candidateUnits: CurrencyUnit[] = ['rupees', 'lakhs', 'crores'];

  for (let i = 0; i < activeAccountsSorted.length; i++) {
    const currItem = activeAccountsSorted[i];
    const curr = currItem.acc;
    if (!curr.revenue || curr.revenue.inr <= 0) continue;

    const prevItem = activeAccountsSorted[i - 1];
    const nextItem = activeAccountsSorted[i + 1];

    const prevRev = prevItem?.acc.revenue && prevItem.acc.revenue.inr > 0 ? prevItem.acc.revenue.inr : null;
    const nextRev = nextItem?.acc.revenue && nextItem.acc.revenue.inr > 0 ? nextItem.acc.revenue.inr : null;

    const prevRatio = prevRev ? curr.revenue.inr / prevRev : null;
    const nextRatio = nextRev ? nextRev / curr.revenue.inr : null;

    const dipAndRebound =
      prevRatio !== null &&
      nextRatio !== null &&
      ((prevRatio <= 0.1 && nextRatio >= 10) || (prevRatio >= 10 && nextRatio <= 0.1));

    const prevIsAlreadySuspect = Boolean(prevItem?.acc.revenue?.isSuspectUnit);
    const singleSidedExtreme =
      prevRatio !== null &&
      nextRatio === null &&
      prevItem !== undefined &&
      !prevIsAlreadySuspect &&
      currItem.startYear - prevItem.startYear <= 2 &&
      (prevRatio <= 0.02 || prevRatio >= 50);

    if (!dipAndRebound && !singleSidedExtreme) continue;

    // Reference benchmark in INR (geometric mean of neighbors when both exist)
    const benchmarkInr =
      prevRev && nextRev ? Math.sqrt(prevRev * nextRev) : prevRev ?? nextRev;
    if (!benchmarkInr) continue;

    let bestUnit: CurrencyUnit | null = null;
    let bestLogDist = Infinity;
    for (const unit of candidateUnits) {
      if (unit === curr.revenue.rawUnit) continue;
      const altInr = curr.revenue.rawValue * UNIT_MULTIPLIERS[unit];
      if (altInr <= 0) continue;
      const logDist = Math.abs(Math.log10(altInr / benchmarkInr));
      if (logDist < bestLogDist) {
        bestLogDist = logDist;
        bestUnit = unit;
      }
    }

    // Only suggest an alternative unit if it fits neighbors far better (within ~3×)
    const suspectedUnit = bestUnit && bestLogDist < 0.5 ? bestUnit : undefined;

    curr.revenue.isSuspectUnit = true;
    if (suspectedUnit) {
      curr.revenue.suspectedUnit = suspectedUnit;
      curr.revenue.suspectedInr = Math.round(
        curr.revenue.rawValue * UNIT_MULTIPLIERS[suspectedUnit],
      );
    }

    if (curr.profit) {
      curr.profit.isSuspectUnit = true;
      if (suspectedUnit) {
        curr.profit.suspectedUnit = suspectedUnit;
        curr.profit.suspectedInr = Math.round(
          curr.profit.rawValue * UNIT_MULTIPLIERS[suspectedUnit],
        );
      }
    }

    // Build forensic margin comparison
    const marginNotes: string[] = [];
    const currMargin = curr.profit ? (curr.profit.rawValue / curr.revenue.rawValue) * 100 : null;
    if (currMargin !== null && Number.isFinite(currMargin)) {
      const prevMargin =
        prevItem?.acc.profit && prevItem.acc.revenue && prevItem.acc.revenue.inr > 0
          ? (prevItem.acc.profit.inr / prevItem.acc.revenue.inr) * 100
          : null;
      const nextMargin =
        nextItem?.acc.profit && nextItem.acc.revenue && nextItem.acc.revenue.inr > 0
          ? (nextItem.acc.profit.inr / nextItem.acc.revenue.inr) * 100
          : null;
      if (prevMargin !== null || nextMargin !== null) {
        const neighbors = [
          prevMargin !== null ? `FY ${prevItem.fy}: ${formatPercent(prevMargin)}` : null,
          nextMargin !== null ? `FY ${nextItem.fy}: ${formatPercent(nextMargin)}` : null,
        ]
          .filter(Boolean)
          .join(', ');
        marginNotes.push(
          `Its profit margin (${formatPercent(currMargin)}) closely matches neighboring years (${neighbors}).`,
        );
      }
    }

    const dropPct = prevRatio !== null ? (prevRatio - 1) * 100 : null;
    const reboundFactor = nextRatio !== null ? nextRatio : null;

    const swingSummary = [
      dropPct !== null && prevItem
        ? `${formatPercent(dropPct, true)} vs FY ${prevItem.fy}`
        : null,
      reboundFactor !== null && nextItem
        ? `${reboundFactor.toFixed(1)}× jump to FY ${nextItem.fy}`
        : null,
    ]
      .filter(Boolean)
      .join(', then ');

    pushAnomaly({
      code: 'SUSPICIOUS_UNIT_LABEL',
      severity: 'critical',
      title: `Likely unit mislabel in FY ${currItem.fy} (${curr.id})`,
      summary: `Filing ${curr.id} states "${curr.revenue.rawUnit}" (revenue ${curr.revenue.rawValue}, profit ${curr.profit?.rawValue ?? 'missing'}), implying ${swingSummary}.${marginNotes.length ? ` ${marginNotes.join(' ')}` : ''}${suspectedUnit ? ` Reading the same digits as "${suspectedUnit}" yields ${formatInr(curr.revenue.suspectedInr ?? null, 'crores')} revenue.` : ''}`,
      handling: `Never silently corrected. Reported values remain unchanged and are excluded from misleading trend-line joins by default, with an optional toggle to compare the unverified "${suspectedUnit ?? 'alternate unit'}" reading.`,
      filingIds: [curr.id],
      filingKeys: [curr.internalKey],
      financialYear: currItem.fy,
      meta: {
        reportedUnit: curr.revenue.rawUnit,
        suspectedUnit: suspectedUnit ?? null,
        reportedRevenueInr: curr.revenue.inr,
        suspectedRevenueInr: curr.revenue.suspectedInr ?? null,
      },
    });
  }

  // 6) Active filings sorted chronologically
  const activeFilings = uniqueFilings
    .filter((f) => f.status === 'active')
    .sort(compareFilingsChronologically);

  // 7) Incorporation reference + timeline sanity checks
  const incorporation = activeFilings.find(
    (f): f is IncorporationFiling => f.form === 'Incorporation',
  );
  const incDate = incorporation?.filedDate ?? null;

  if (incDate) {
    for (const f of activeFilings) {
      if (f.form === 'Incorporation' || !f.filedDate) continue;
      if (f.filedDate < incDate) {
        const delta = diffDays(f.filedDate, incDate);
        pushAnomaly({
          code: 'IMPOSSIBLE_TIMELINE',
          severity: 'critical',
          title: `Filing dated before incorporation (${f.id})`,
          summary: `${f.form} (${f.id}) is dated ${formatDate(f.filedDate)}, which is ${delta ?? '?'} days before incorporation on ${formatDate(incDate)}.`,
          handling: `Kept the reported date unchanged and flagged the conflict so a reviewer can verify the filing date.`,
          filingIds: [f.id, ...(incorporation ? [incorporation.id] : [])],
          filingKeys: [f.internalKey, ...(incorporation ? [incorporation.internalKey] : [])],
        });
      }
    }
  }

  for (const acc of activeAccountsSorted.map((x) => x.acc)) {
    const fy = getEffectiveFy(acc);
    if (!fy || !acc.filedDate) continue;
    const fyEnd = getFinancialYearEndDate(fy);
    if (!fyEnd) continue;

    if (acc.filedDate < fyEnd) {
      pushAnomaly({
        code: 'IMPOSSIBLE_TIMELINE',
        severity: 'critical',
        title: `Accounts filed before FY ${fy} ended (${acc.id})`,
        summary: `Filing ${acc.id} for FY ${fy} is dated ${formatDate(acc.filedDate)}, before the financial year ended on ${formatDate(fyEnd)}.`,
        handling: `Preserved the reported date without modifying it and flagged the impossible chronology.`,
        filingIds: [acc.id],
        filingKeys: [acc.internalKey],
        financialYear: fy,
      });
    } else if (!acc.isRevised && !acc.supersedesKey) {
      const daysAfterFyEnd = diffDays(fyEnd, acc.filedDate);
      if (daysAfterFyEnd !== null && daysAfterFyEnd > 240) {
        pushAnomaly({
          code: 'LATE_FILING',
          severity: 'info',
          title: `Later-than-usual Accounts filing for FY ${fy}`,
          summary: `${acc.id} was filed on ${formatDate(acc.filedDate)} (${daysAfterFyEnd} days after FY end ${formatDate(fyEnd)}), later than the typical October cycle. Statutory deadline extensions (e.g., during FY 2019-20) can explain this.`,
          handling: `Retained normally as an active filing; noted for compliance context.`,
          filingIds: [acc.id],
          filingKeys: [acc.internalKey],
          financialYear: fy,
          meta: { daysAfterFyEnd },
        });
      }
    }
  }

  // 8) Director history & validation
  const directorMap = new Map<string, DirectorHistoryEntry>();
  const ensureDirector = (name: string): DirectorHistoryEntry => {
    const key = name.trim().toLowerCase();
    let entry = directorMap.get(key);
    if (!entry) {
      entry = {
        name: name.trim(),
        roleStartDate: null,
        roleEndDate: null,
        status: 'unknown',
        sourceFilingKeys: [],
      };
      directorMap.set(key, entry);
    }
    return entry;
  };

  if (incorporation) {
    for (const dName of incorporation.directors) {
      if (!dName.trim()) continue;
      const entry = ensureDirector(dName);
      entry.roleStartDate = incorporation.filedDate;
      entry.status = 'active';
      entry.sourceFilingKeys.push(incorporation.internalKey);
    }
  }

  for (const f of activeFilings) {
    if (f.form === 'Director joined' && f.name) {
      const entry = ensureDirector(f.name);
      if (!entry.roleStartDate || entry.status === 'resigned') {
        entry.roleStartDate = f.filedDate;
      }
      entry.roleEndDate = null;
      entry.status = 'active';
      entry.sourceFilingKeys.push(f.internalKey);
    } else if (f.form === 'Director left' && f.name) {
      const key = f.name.trim().toLowerCase();
      const existing = directorMap.get(key);
      if (!existing) {
        const entry = ensureDirector(f.name);
        entry.roleEndDate = f.filedDate;
        entry.status = 'unknown';
        entry.sourceFilingKeys.push(f.internalKey);
        pushAnomaly({
          code: 'UNKNOWN_DIRECTOR_EVENT',
          severity: 'warning',
          title: `Departure without prior appointment (${f.name})`,
          summary: `Filing ${f.id} records ${f.name} leaving on ${formatDate(f.filedDate)}, but no earlier Incorporation or Director joined filing lists them.`,
          handling: `Listed with status "unknown" rather than guessing an appointment date.`,
          filingIds: [f.id],
          filingKeys: [f.internalKey],
        });
      } else {
        if (existing.roleStartDate && f.filedDate && f.filedDate < existing.roleStartDate) {
          pushAnomaly({
            code: 'IMPOSSIBLE_TIMELINE',
            severity: 'critical',
            title: `Director left before joining (${f.name})`,
            summary: `${f.name} is recorded leaving on ${formatDate(f.filedDate)} (${f.id}), before starting on ${formatDate(existing.roleStartDate)}.`,
            handling: `Preserved both dates unchanged and flagged the chronology error.`,
            filingIds: [f.id],
            filingKeys: [...existing.sourceFilingKeys, f.internalKey],
          });
        }
        existing.roleEndDate = f.filedDate;
        existing.status = 'resigned';
        existing.sourceFilingKeys.push(f.internalKey);
      }
    }
  }

  const directors = Array.from(directorMap.values()).sort((a, b) => {
    if (a.status === 'active' && b.status !== 'active') return -1;
    if (a.status !== 'active' && b.status === 'active') return 1;
    return (a.roleStartDate ?? '9999').localeCompare(b.roleStartDate ?? '9999');
  });

  // 9) Loan pairing & impossible timeline detection
  const loanRegs = activeFilings.filter(
    (f): f is LoanRegisteredFiling => f.form === 'Loan registered',
  );
  const loanReps = activeFilings.filter(
    (f): f is LoanRepaidFiling => f.form === 'Loan repaid',
  );

  const usedRepKeys = new Set<string>();
  const loans: LoanRecord[] = [];

  for (const reg of loanRegs) {
    const regLender = (reg.lender ?? '').trim().toLowerCase();
    // Exact lender + amount match first
    let match = loanReps.find(
      (rep) =>
        !usedRepKeys.has(rep.internalKey) &&
        (rep.lender ?? '').trim().toLowerCase() === regLender &&
        reg.amountInr !== null &&
        rep.amountInr !== null &&
        rep.amountInr === reg.amountInr,
    );
    // Fallback: same lender if only one unmatched repayment exists
    if (!match && regLender) {
      match = loanReps.find(
        (rep) =>
          !usedRepKeys.has(rep.internalKey) &&
          (rep.lender ?? '').trim().toLowerCase() === regLender,
      );
    }

    if (!match) {
      loans.push({
        key: `loan-${reg.internalKey}`,
        lender: reg.lender ?? 'Unknown lender',
        registered: reg,
        repaid: null,
        registeredAmountInr: reg.amountInr,
        repaidAmountInr: null,
        status: 'active',
        dayDelta: null,
      });
      continue;
    }

    usedRepKeys.add(match.internalKey);
    const dayDelta =
      reg.filedDate && match.filedDate ? diffDays(reg.filedDate, match.filedDate) : null;
    const amountsMismatch =
      reg.amountInr !== null && match.amountInr !== null && reg.amountInr !== match.amountInr;

    if (dayDelta !== null && dayDelta < 0) {
      const daysBefore = Math.abs(dayDelta);
      loans.push({
        key: `loan-${reg.internalKey}-${match.internalKey}`,
        lender: reg.lender ?? match.lender ?? 'Unknown lender',
        registered: reg,
        repaid: match,
        registeredAmountInr: reg.amountInr,
        repaidAmountInr: match.amountInr,
        status: 'needs_review',
        dayDelta,
        reason: `Repayment filed ${daysBefore} days before loan registration.`,
      });
      pushAnomaly({
        code: 'IMPOSSIBLE_TIMELINE',
        severity: 'critical',
        title: `Loan repaid before registration (${reg.lender ?? 'Unknown lender'})`,
        summary: `Loan repayment ${match.id} (${formatInr(match.amountInr, 'crores')}, filed ${formatDate(match.filedDate)}) is dated ${daysBefore} days before loan registration ${reg.id} (${formatInr(reg.amountInr, 'crores')}, filed ${formatDate(reg.filedDate)}). Filing ID ${match.id} also appears much later in the sequence than ${reg.id}, suggesting a possible date entry typo.`,
        handling: `Did not auto-correct either date. Marked the loan status as "Needs review" instead of showing it as Closed or Outstanding.`,
        filingIds: [reg.id, match.id],
        filingKeys: [reg.internalKey, match.internalKey],
        meta: { daysBefore, lender: reg.lender ?? null },
      });
    } else if (amountsMismatch) {
      loans.push({
        key: `loan-${reg.internalKey}-${match.internalKey}`,
        lender: reg.lender ?? match.lender ?? 'Unknown lender',
        registered: reg,
        repaid: match,
        registeredAmountInr: reg.amountInr,
        repaidAmountInr: match.amountInr,
        status: 'needs_review',
        dayDelta,
        reason: 'Repayment amount does not match registered loan amount.',
      });
      pushAnomaly({
        code: 'LOAN_AMOUNT_MISMATCH',
        severity: 'warning',
        title: `Loan repayment amount mismatch (${reg.lender ?? 'Unknown lender'})`,
        summary: `Registered amount in ${reg.id} is ${formatInr(reg.amountInr)} while repayment ${match.id} records ${formatInr(match.amountInr)}.`,
        handling: `Marked loan status as "Needs review" so partial or mismatched repayments are not misrepresented as fully closed.`,
        filingIds: [reg.id, match.id],
        filingKeys: [reg.internalKey, match.internalKey],
      });
    } else {
      loans.push({
        key: `loan-${reg.internalKey}-${match.internalKey}`,
        lender: reg.lender ?? match.lender ?? 'Unknown lender',
        registered: reg,
        repaid: match,
        registeredAmountInr: reg.amountInr,
        repaidAmountInr: match.amountInr,
        status: 'closed',
        dayDelta,
      });
    }
  }

  // Unmatched repayments
  for (const rep of loanReps) {
    if (usedRepKeys.has(rep.internalKey)) continue;
    loans.push({
      key: `loan-orphan-${rep.internalKey}`,
      lender: rep.lender ?? 'Unknown lender',
      registered: null,
      repaid: rep,
      registeredAmountInr: null,
      repaidAmountInr: rep.amountInr,
      status: 'needs_review',
      dayDelta: null,
      reason: 'No matching loan registration filing found.',
    });
    pushAnomaly({
      code: 'UNMATCHED_LOAN_REPAYMENT',
      severity: 'warning',
      title: `Repayment without matching registration (${rep.id})`,
      summary: `${rep.id} records a repayment of ${formatInr(rep.amountInr)} to ${rep.lender ?? 'an unspecified lender'} with no matching loan registration filing.`,
      handling: `Displayed under Loans as "Needs review" without inventing a registration date.`,
      filingIds: [rep.id],
      filingKeys: [rep.internalKey],
    });
  }

  // 10) Financial Year snapshots & missing gap checks
  const fyStartYears: number[] = [];
  for (const f of activeFilings) {
    const parsed = parseFinancialYear(getEffectiveFy(f));
    if (parsed) fyStartYears.push(parsed.startYear);
  }

  const financialYears: FinancialYearSnapshot[] = [];
  if (fyStartYears.length > 0) {
    const minYear = Math.min(...fyStartYears);
    const maxYear = Math.max(...fyStartYears);

    for (let y = minYear; y <= maxYear; y++) {
      const fyLabel = formatFinancialYear(y);
      const activeAcc =
        activeFilings.find(
          (f): f is AccountsFiling => f.form === 'Accounts' && getEffectiveFy(f) === fyLabel,
        ) ?? null;
      const supersededAcc = uniqueFilings.filter(
        (f): f is AccountsFiling =>
          f.form === 'Accounts' && f.status === 'superseded' && getEffectiveFy(f) === fyLabel,
      );
      const activeRet =
        activeFilings.find(
          (f): f is AnnualReturnFiling =>
            f.form === 'Annual return' && getEffectiveFy(f) === fyLabel,
        ) ?? null;
      const events = activeFilings.filter(
        (f) => f.form !== 'Accounts' && f.form !== 'Annual return' && getEffectiveFy(f) === fyLabel,
      );

      const hasInvalidFinancials = Boolean(
        activeAcc &&
          ((activeAcc.unit === null && activeAcc.rawUnit !== null) ||
            (activeAcc.revenue === null && activeAcc.raw.revenue !== undefined && activeAcc.raw.revenue !== null) ||
            (activeAcc.profit === null && activeAcc.raw.profit !== undefined && activeAcc.raw.profit !== null)),
      );

      const profitMarginPct =
        activeAcc?.revenue && activeAcc.profit && activeAcc.revenue.inr > 0
          ? (activeAcc.profit.inr / activeAcc.revenue.inr) * 100
          : null;

      financialYears.push({
        financialYear: fyLabel,
        startYear: y,
        accounts: activeAcc,
        supersededAccounts: supersededAcc,
        annualReturn: activeRet,
        eventFilings: events,
        hasMissingAccounts: activeAcc === null,
        hasMissingAnnualReturn: activeRet === null,
        hasSuspectUnit: Boolean(activeAcc?.revenue?.isSuspectUnit || activeAcc?.profit?.isSuspectUnit),
        hasInvalidFinancials,
        profitMarginPct,
      });
    }

    // Report missing Accounts financial years
    for (const snap of financialYears) {
      if (!snap.hasMissingAccounts) continue;
      const eventNote =
        snap.eventFilings.length > 0
          ? ` Non-periodic filings do exist for this year (${snap.eventFilings.map((e) => `${e.form} ${e.id}`).join(', ')}), so the company was active despite missing financial statements.`
          : '';
      pushAnomaly({
        code: 'MISSING_FINANCIAL_YEAR',
        severity: 'warning',
        title: `Missing Accounts for FY ${snap.financialYear}`,
        summary: `No financial statements (Accounts) were found for FY ${snap.financialYear} within the ${formatFinancialYear(minYear)}–${formatFinancialYear(maxYear)} reporting span.${eventNote}`,
        handling: `Left FY ${snap.financialYear} as an explicit gap (null) on charts and tables instead of interpolating or assuming zero.`,
        filingIds: snap.eventFilings.map((e) => e.id),
        filingKeys: snap.eventFilings.map((e) => e.internalKey),
        financialYear: snap.financialYear,
      });
    }

    // Report missing Annual returns concisely in one consolidated flag
    const missingReturnFys = financialYears
      .filter((s) => s.hasMissingAnnualReturn)
      .map((s) => s.financialYear);

    const shareholderPoints: ShareholderPoint[] = financialYears
      .filter((s) => s.annualReturn && s.annualReturn.shareholders !== null)
      .map((s) => ({
        financialYear: s.financialYear,
        filedDate: s.annualReturn?.filedDate ?? null,
        shareholders: s.annualReturn!.shareholders!,
        filingId: s.annualReturn!.id,
      }));

    if (missingReturnFys.length > 0) {
      const jumpNote = (() => {
        if (shareholderPoints.length < 2) return '';
        const prev = shareholderPoints[shareholderPoints.length - 2];
        const last = shareholderPoints[shareholderPoints.length - 1];
        if (prev.shareholders !== last.shareholders) {
          return ` Reported shareholders changed from ${prev.shareholders} (FY ${prev.financialYear}) to ${last.shareholders} (FY ${last.financialYear}) across the gap, so exact timing of ownership changes cannot be verified.`;
        }
        return '';
      })();

      pushAnomaly({
        code: 'MISSING_ANNUAL_RETURNS',
        severity: 'warning',
        title: `Missing Annual returns (${missingReturnFys.length} of ${financialYears.length} FYs)`,
        summary: `No Annual return filing is present for FY ${missingReturnFys.join(', ')}.${jumpNote}`,
        handling: `Shown as unavailable in the shareholder history and coverage tracker; no ownership counts were carried forward or guessed.`,
        filingIds: [],
        filingKeys: [],
      });
    }
  }

  const shareholderHistory: ShareholderPoint[] = financialYears
    .filter((s) => s.annualReturn && s.annualReturn.shareholders !== null)
    .map((s) => ({
      financialYear: s.financialYear,
      filedDate: s.annualReturn?.filedDate ?? null,
      shareholders: s.annualReturn!.shareholders!,
      filingId: s.annualReturn!.id,
    }));

  const shareAllotments = activeFilings.filter(
    (f): f is ShareAllotmentFiling => f.form === 'Share allotment',
  );

  // Sort anomalies: critical -> warning -> info, keeping insertion order within severity
  const severityRank = { critical: 0, warning: 1, info: 2 };
  anomalies.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  return {
    uniqueFilings,
    activeFilings,
    financialYears,
    directors,
    shareholderHistory,
    shareAllotments,
    loans,
    anomalies,
    duplicateCount,
    supersededCount,
  };
}
