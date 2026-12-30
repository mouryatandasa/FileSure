import { describe, expect, it } from 'vitest';
import tarangini from '../../data/tarangini.json';
import { deriveIndianFinancialYear, parseStrictDate } from '../dates';
import { formatInr } from '../format';
import { parseCompanyJson } from '../parseFilings';

describe('parseStrictDate', () => {
  it('parses ISO and Indian DD/MM/YYYY dates strictly', () => {
    expect(parseStrictDate('2019-10-29')).toEqual({
      iso: '2019-10-29',
      wasNonIso: false,
      isInvalid: false,
    });
    expect(parseStrictDate('29/10/2019')).toEqual({
      iso: '2019-10-29',
      wasNonIso: true,
      isInvalid: false,
    });
  });

  it('rejects impossible calendar dates and bad types', () => {
    expect(parseStrictDate('2023-02-30').isInvalid).toBe(true);
    expect(parseStrictDate('31/04/2022').isInvalid).toBe(true);
    expect(parseStrictDate('not-a-date').isInvalid).toBe(true);
    expect(parseStrictDate(12345).isInvalid).toBe(true);
    expect(parseStrictDate(null)).toEqual({
      iso: null,
      wasNonIso: false,
      isInvalid: false,
    });
  });

  it('derives Indian financial year (Apr–Mar)', () => {
    expect(deriveIndianFinancialYear('2019-02-15')).toBe('2018-19');
    expect(deriveIndianFinancialYear('2019-04-01')).toBe('2019-20');
    expect(deriveIndianFinancialYear('2020-03-31')).toBe('2019-20');
    expect(deriveIndianFinancialYear('2020-12-02')).toBe('2020-21');
  });
});

describe('Tarangini Packaging Private Limited dataset', () => {
  const result = parseCompanyJson(tarangini);

  it('parses cleanly and reconciles raw / unique / active counts', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { story } = result;
    expect(story.company).toBe('Tarangini Packaging Private Limited');
    expect(story.sourceNote).toBe('This company and every figure are made up.');
    expect(story.stats.rawCount).toBe(19);
    expect(story.stats.uniqueCount).toBe(18);
    expect(story.stats.activeCount).toBe(17);
    expect(story.stats.duplicateCount).toBe(1);
    expect(story.stats.supersededCount).toBe(1);
    expect(story.incorporationDate).toBe('2016-07-11');
    expect(story.incorporationCapitalInr).toBe(100_000);
  });

  it('normalizes mixed currency units to exact integer INR without float drift', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const byFy = new Map(result.story.financialYears.map((s) => [s.financialYear, s]));

    expect(byFy.get('2016-17')?.accounts?.revenue?.inr).toBe(1_840_000);
    expect(byFy.get('2016-17')?.accounts?.profit?.inr).toBe(-310_000);
    expect(byFy.get('2017-18')?.accounts?.revenue?.inr).toBe(9_640_000);
    expect(byFy.get('2018-19')?.accounts?.revenue?.inr).toBe(21_470_000);
    expect(byFy.get('2019-20')?.accounts?.revenue?.inr).toBe(19_830_000);
    expect(byFy.get('2019-20')?.accounts?.profit?.inr).toBe(-2_260_000);
    expect(byFy.get('2021-22')?.accounts?.id).toBe('S1171');
    expect(byFy.get('2021-22')?.accounts?.revenue?.inr).toBe(41_290_000);
    expect(byFy.get('2021-22')?.accounts?.profit?.inr).toBe(2_980_000);
    expect(byFy.get('2021-22')?.accounts?.revisionDelta).toEqual({
      revenueInr: 1_000_000,
      profitInr: -170_000,
    });
    expect(byFy.get('2022-23')?.accounts?.revenue?.inr).toBe(63_800_000);
    expect(byFy.get('2024-25')?.accounts?.revenue?.inr).toBe(112_460_000);
    expect(byFy.get('2024-25')?.accounts?.profit?.inr).toBe(10_230_000);
  });

  it('flags S1239 unit mislabel without silently altering reported INR value', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const fy2324 = result.story.financialYears.find((s) => s.financialYear === '2023-24');
    expect(fy2324?.hasSuspectUnit).toBe(true);
    expect(fy2324?.accounts?.revenue?.inr).toBe(891_000); // untouched!
    expect(fy2324?.accounts?.revenue?.isSuspectUnit).toBe(true);
    expect(fy2324?.accounts?.revenue?.suspectedUnit).toBe('crores');
    expect(fy2324?.accounts?.revenue?.suspectedInr).toBe(89_100_000);
    expect(fy2324?.accounts?.profit?.inr).toBe(77_000); // untouched!
    expect(fy2324?.accounts?.profit?.suspectedInr).toBe(7_700_000);

    // Ensure healthy early ramp-up (FY 2017-18) and recovery year after suspect dip (FY 2024-25) are NOT false-flagged
    const fy1718 = result.story.financialYears.find((s) => s.financialYear === '2017-18');
    const fy2425 = result.story.financialYears.find((s) => s.financialYear === '2024-25');
    expect(fy1718?.hasSuspectUnit).toBe(false);
    expect(fy2425?.hasSuspectUnit).toBe(false);
    expect(result.story.stats.criticalCount).toBe(2);
    expect(result.story.stats.warningCount).toBe(4);
    expect(result.story.stats.infoCount).toBe(4);
  });

  it('flags impossible loan timeline and marks status needs_review', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.story.loans).toHaveLength(1);
    const loan = result.story.loans[0];
    expect(loan.status).toBe('needs_review');
    expect(loan.dayDelta).toBe(-204);
    const anomaly = result.story.anomalies.find(
      (a) => a.code === 'IMPOSSIBLE_TIMELINE' && a.filingIds.includes('S1190'),
    );
    expect(anomaly?.severity).toBe('critical');
  });

  it('detects missing FY 2020-21 Accounts (while keeping director events) and 6 missing Annual returns', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.story.financialYears).toHaveLength(9);
    const fy2021 = result.story.financialYears.find((s) => s.financialYear === '2020-21');
    expect(fy2021?.hasMissingAccounts).toBe(true);
    expect(fy2021?.eventFilings.map((e) => e.id)).toEqual(['S1130', 'S1131']);

    expect(result.story.stats.accountsCount).toBe(8);
    expect(result.story.stats.annualReturnCount).toBe(3);

    const missingRet = result.story.anomalies.find((a) => a.code === 'MISSING_ANNUAL_RETURNS');
    expect(missingRet).toBeDefined();
  });

  it('tracks director roster accurately and flags duplicate, revision, date format & late filing', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const activeDirectors = result.story.directors
      .filter((d) => d.status === 'active')
      .map((d) => d.name);
    const resignedDirectors = result.story.directors
      .filter((d) => d.status === 'resigned')
      .map((d) => d.name);
    expect(activeDirectors).toEqual(['Meera Joshi', 'Farah Khan']);
    expect(resignedDirectors).toEqual(['Arvind Rao']);

    const codes = new Set(result.story.anomalies.map((a) => a.code));
    expect(codes.has('DUPLICATE_FILING')).toBe(true);
    expect(codes.has('INCONSISTENT_DATE_FORMAT')).toBe(true);
    expect(codes.has('MIXED_UNITS')).toBe(true);
    expect(codes.has('REVISED_FILING')).toBe(true);
    expect(codes.has('OUT_OF_ORDER_INPUT')).toBe(true);
    expect(codes.has('LATE_FILING')).toBe(true);
    expect(codes.has('SUSPICIOUS_UNIT_LABEL')).toBe(true);
    expect(codes.has('IMPOSSIBLE_TIMELINE')).toBe(true);
  });

  it('preserves implied share allotment price without mislabeling capital', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.story.shareAllotments).toHaveLength(1);
    expect(result.story.shareAllotments[0].impliedPricePerShareInr).toBe(300);
    expect(result.story.shareAllotments[0].raisedInr).toBe(4_500_000);
  });
});

describe('Error handling & edge cases', () => {
  it('handles empty, invalid JSON, and bad root schema cleanly', () => {
    expect(parseCompanyJson('   ')).toMatchObject({ ok: false, reason: 'empty' });
    expect(parseCompanyJson('{ bad json')).toMatchObject({ ok: false, reason: 'invalid_json' });
    expect(parseCompanyJson('[]')).toMatchObject({ ok: false, reason: 'invalid_schema' });
    expect(parseCompanyJson('{"company":"X"}')).toMatchObject({ ok: false, reason: 'invalid_schema' });
    expect(parseCompanyJson('{"company":"X","filings":"nope"}')).toMatchObject({
      ok: false,
      reason: 'invalid_schema',
    });
  });

  it('handles empty filings array gracefully', () => {
    const res = parseCompanyJson({ company: 'Empty Co', filings: [] });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.story.stats.activeCount).toBe(0);
    expect(res.story.anomalies.some((a) => a.code === 'EMPTY_FILINGS')).toBe(true);
  });

  it('isolates malformed rows, bad numeric values, bad dates, and conflicting duplicate IDs', () => {
    const res = parseCompanyJson({
      company: 'Edge Case Co',
      filings: [
        null,
        { id: 'E1', form: 'Incorporation', filed: '2020-01-01', directors: ['A'], capital_inr: 100000 },
        { id: 'E2', form: 'Accounts', filed: '2021-02-30', financial_year: '2019-20', unit: 'lakhs', revenue: '500', profit: 10 },
        { id: 'E3', form: 'Accounts', filed: '2021-10-01', financial_year: '2020-21', unit: 'millions', revenue: 10, profit: 1 },
        { id: 'E4', form: 'Accounts', filed: '2022-10-01', financial_year: '2021-22', unit: 'lakhs', revenue: 100, profit: null },
        { id: 'E5', form: 'Accounts', filed: '2023-10-01', financial_year: '2022-23', unit: 'lakhs', revenue: 120, profit: 12 },
        { id: 'E5', form: 'Accounts', filed: '2023-10-01', financial_year: '2022-23', unit: 'lakhs', revenue: 140, profit: 15 },
        { id: 'E6', form: 'Board resolution', filed: '2023-11-01', financial_year: null },
      ],
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.story.stats.malformedCount).toBe(1);
    const codes = new Set(res.story.anomalies.map((a) => a.code));
    expect(codes.has('MALFORMED_RECORD')).toBe(true);
    expect(codes.has('INVALID_DATE')).toBe(true);
    expect(codes.has('INVALID_NUMERIC_VALUE')).toBe(true);
    expect(codes.has('INVALID_UNIT')).toBe(true);
    expect(codes.has('MISSING_FINANCIAL_VALUE')).toBe(true);
    expect(codes.has('DUPLICATE_ID_CONFLICT')).toBe(true);
    expect(codes.has('UNRECOGNIZED_FORM')).toBe(true);

    // Missing profit stays null, never 0
    const fy2122 = res.story.financialYears.find((y) => y.financialYear === '2021-22');
    expect(fy2122?.accounts?.profit).toBeNull();
    // Invalid string revenue stays null, never 0
    const badAcc = res.story.activeFilings.find((f) => f.id === 'E2');
    expect(badAcc?.form === 'Accounts' ? badAcc.revenue : undefined).toBeNull();
  });

  it('handles 150+ filings deterministically and quickly', () => {
    const filings: unknown[] = [
      { id: 'L000', form: 'Incorporation', filed: '2010-04-01', financial_year: null, directors: ['Founder A'], capital_inr: 500000 },
    ];
    for (let i = 1; i <= 150; i++) {
      const year = 2010 + (i % 15);
      const month = String((i % 12) + 1).padStart(2, '0');
      const day = String((i % 27) + 1).padStart(2, '0');
      filings.push({
        id: `L${String(i).padStart(3, '0')}`,
        form: i % 10 === 0 ? 'Director joined' : 'Share allotment',
        filed: `${year}-${month}-${day}`,
        financial_year: null,
        ...(i % 10 === 0 ? { name: `Director ${i}` } : { shares: 100 * i, raised_inr: 10000 * i }),
      });
    }
    const start = performance.now();
    const res = parseCompanyJson({ company: 'Scale Test Pvt Ltd', filings });
    const elapsedMs = performance.now() - start;
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.story.stats.rawCount).toBe(151);
    expect(res.story.stats.activeCount).toBe(151);
    expect(elapsedMs).toBeLessThan(200);
  });

  it('formats INR cleanly across auto, lakhs, crores, and rupees', () => {
    expect(formatInr(112_460_000, 'auto')).toBe('₹11.25 Cr');
    expect(formatInr(112_460_000, 'lakhs')).toBe('₹1124.6 L');
    expect(formatInr(1_840_000, 'auto')).toBe('₹18.4 L');
    expect(formatInr(-310_000, 'lakhs')).toBe('−₹3.1 L');
    expect(formatInr(null)).toBe('—');
  });
});
