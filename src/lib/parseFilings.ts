import { deriveIndianFinancialYear, parseFinancialYear, parseStrictDate } from './dates';
import { analyzeFilings } from './detectAnomalies';
import type {
  AccountsFiling,
  AnnualReturnFiling,
  Anomaly,
  DirectorJoinedFiling,
  DirectorLeftFiling,
  IncorporationFiling,
  LoanRegisteredFiling,
  LoanRepaidFiling,
  NormalizedFiling,
  ParseResult,
  ShareAllotmentFiling,
  UnknownFiling,
} from './types';
import { normalizeUnit, parseStrictFiniteNumber, toMonetaryAmount } from './units';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asTrimmedString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeForm(rawForm: string): NormalizedFiling['form'] {
  const key = rawForm.trim().toLowerCase();
  switch (key) {
    case 'incorporation':
      return 'Incorporation';
    case 'accounts':
      return 'Accounts';
    case 'annual return':
      return 'Annual return';
    case 'share allotment':
      return 'Share allotment';
    case 'loan registered':
      return 'Loan registered';
    case 'loan repaid':
      return 'Loan repaid';
    case 'director left':
      return 'Director left';
    case 'director joined':
      return 'Director joined';
    default:
      return 'Unknown';
  }
}

/**
 * Pure entry point for parsing and normalizing raw JSON text or an already-parsed object.
 * Never throws, never mutates input, and never silently invents or corrects financial figures.
 */
export function parseCompanyJson(input: string | unknown): ParseResult {
  let root: unknown;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return {
        ok: false,
        reason: 'empty',
        message: 'No JSON provided.',
        details: 'Paste a company filings JSON object or upload a .json file to inspect its story.',
      };
    }

    try {
      root = JSON.parse(trimmed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to parse JSON.';
      return {
        ok: false,
        reason: 'invalid_json',
        message: 'Invalid JSON syntax.',
        details: `${msg} Check for trailing commas, missing quotes, or truncated braces.`,
      };
    }
  } else {
    root = input;
  }

  if (!isPlainObject(root)) {
    return {
      ok: false,
      reason: 'invalid_schema',
      message: 'Root JSON must be an object.',
      details: `Expected an object like { "company": "...", "filings": [...] }, but received ${Array.isArray(root) ? 'an array' : root === null ? 'null' : typeof root}.`,
    };
  }

  const anomalies: Anomaly[] = [];
  let seq = 1;
  const pushAnomaly = (a: Omit<Anomaly, 'id'>) => {
    anomalies.push({ id: `P${String(seq++).padStart(3, '0')}`, ...a });
  };

  // Root-level company name validation
  const rawCompany = asTrimmedString(root.company);
  const companyNameMissing = rawCompany === null;
  const company = rawCompany ?? 'Unnamed Company';
  if (companyNameMissing) {
    pushAnomaly({
      code: 'MISSING_FIELD',
      severity: 'warning',
      title: 'Missing company name',
      summary: 'The root JSON object is missing a valid non-empty "company" string.',
      handling: 'Displayed "Unnamed Company" as a placeholder without modifying the input.',
      filingIds: [],
      filingKeys: [],
    });
  }

  const sourceNote = asTrimmedString(root.note);

  if (!('filings' in root)) {
    return {
      ok: false,
      reason: 'invalid_schema',
      message: 'Missing required "filings" array.',
      details: 'Include a "filings": [...] array containing MCA-style filing objects.',
    };
  }

  if (!Array.isArray(root.filings)) {
    return {
      ok: false,
      reason: 'invalid_schema',
      message: '"filings" must be an array.',
      details: `Expected an array of filing objects, but received ${root.filings === null ? 'null' : typeof root.filings}.`,
    };
  }

  const rawFilings = root.filings;
  let malformedCount = 0;
  const normalized: NormalizedFiling[] = [];

  for (let idx = 0; idx < rawFilings.length; idx++) {
    const item = rawFilings[idx];
    if (!isPlainObject(item)) {
      malformedCount++;
      pushAnomaly({
        code: 'MALFORMED_RECORD',
        severity: 'warning',
        title: `Skipped malformed filing at index ${idx}`,
        summary: `Entry #${idx + 1} inside "filings" is ${item === null ? 'null' : Array.isArray(item) ? 'an array' : typeof item} instead of a filing object.`,
        handling: 'Isolated and skipped this entry so all other usable filings still load cleanly.',
        filingIds: [],
        filingKeys: [],
        meta: { sourceIndex: idx },
      });
      continue;
    }

    const rawId = asTrimmedString(item.id);
    const hasMissingId = rawId === null;
    const id = rawId ?? `MISSING-${idx + 1}`;
    const internalKey = `row-${idx}-${id}`;

    if (hasMissingId) {
      pushAnomaly({
        code: 'MISSING_FIELD',
        severity: 'warning',
        title: `Missing filing ID (entry #${idx + 1})`,
        summary: `Filing at index ${idx} is missing a valid string "id" field.`,
        handling: `Assigned internal reference "${id}" for safe rendering and cross-linking without mutating source data.`,
        filingIds: [id],
        filingKeys: [internalKey],
      });
    }

    const rawFormStr = asTrimmedString(item.form) ?? 'Unknown';
    const form = normalizeForm(rawFormStr);
    if (!asTrimmedString(item.form)) {
      pushAnomaly({
        code: 'MISSING_FIELD',
        severity: 'warning',
        title: `Missing form type (${id})`,
        summary: `Filing ${id} is missing a valid "form" string.`,
        handling: 'Preserved the record under form "Unknown" so it remains inspectable in the ledger.',
        filingIds: [id],
        filingKeys: [internalKey],
      });
    } else if (form === 'Unknown') {
      pushAnomaly({
        code: 'UNRECOGNIZED_FORM',
        severity: 'info',
        title: `Unrecognized form "${rawFormStr}" (${id})`,
        summary: `Filing ${id} uses form type "${rawFormStr}", which does not match a built-in MCA form template.`,
        handling: 'Included safely in the chronological filing ledger with raw source inspection.',
        filingIds: [id],
        filingKeys: [internalKey],
      });
    }

    // Strict date parsing
    const dateRes = parseStrictDate(item.filed);
    if (dateRes.isInvalid) {
      pushAnomaly({
        code: 'INVALID_DATE',
        severity: 'warning',
        title: `Invalid filing date (${id})`,
        summary: `${id} (${form}) has an invalid "filed" date: ${dateRes.reason ?? String(item.filed)}.`,
        handling: 'Set normalized date to null and preserved the raw value for audit inspection.',
        filingIds: [id],
        filingKeys: [internalKey],
      });
    } else if (dateRes.wasNonIso && dateRes.iso) {
      pushAnomaly({
        code: 'INCONSISTENT_DATE_FORMAT',
        severity: 'info',
        title: `Non-ISO date normalized (${id})`,
        summary: `${id} (${form}) reported date as "${String(item.filed)}" instead of ISO YYYY-MM-DD.`,
        handling: `Normalized to "${dateRes.iso}" using strict DD/MM/YYYY parsing and retained the original string.`,
        filingIds: [id],
        filingKeys: [internalKey],
      });
    } else if (item.filed === undefined || item.filed === null || item.filed === '') {
      pushAnomaly({
        code: 'MISSING_FIELD',
        severity: 'warning',
        title: `Missing filing date (${id})`,
        summary: `${id} (${form}) does not include a "filed" date.`,
        handling: 'Kept date as unavailable (null) and placed the row at the end of sorted timelines.',
        filingIds: [id],
        filingKeys: [internalKey],
      });
    }

    // Financial year parsing
    let reportedFinancialYear: string | null = null;
    if (item.financial_year !== undefined && item.financial_year !== null && item.financial_year !== '') {
      const fyParsed = parseFinancialYear(item.financial_year);
      if (fyParsed) {
        reportedFinancialYear = fyParsed.label;
      } else {
        pushAnomaly({
          code: 'MISSING_FIELD',
          severity: 'warning',
          title: `Unrecognized financial year (${id})`,
          summary: `${id} (${form}) has an unrecognized "financial_year": ${JSON.stringify(item.financial_year)}.`,
          handling: 'Treated reported FY as null and fell back to the filing date FY only for timeline grouping.',
          filingIds: [id],
          filingKeys: [internalKey],
        });
      }
    }

    const derivedFinancialYear = reportedFinancialYear ?? deriveIndianFinancialYear(dateRes.iso);
    const note = asTrimmedString(item.note);

    const base = {
      internalKey,
      id,
      hasMissingId,
      rawForm: rawFormStr,
      sourceIndex: idx,
      filedDate: dateRes.iso,
      rawFiled: item.filed ?? null,
      dateFormatWasNonIso: dateRes.wasNonIso,
      hasInvalidDate: dateRes.isInvalid,
      reportedFinancialYear,
      derivedFinancialYear,
      note,
      status: 'active' as const,
      raw: item,
    };

    const parseNumericField = (
      fieldName: string,
      opts?: { requiredForAccounts?: boolean },
    ): number | null => {
      const rawVal = item[fieldName];
      const numRes = parseStrictFiniteNumber(rawVal);
      if (numRes.isInvalid) {
        pushAnomaly({
          code: 'INVALID_NUMERIC_VALUE',
          severity: opts?.requiredForAccounts ? 'critical' : 'warning',
          title: `Invalid numeric "${fieldName}" (${id})`,
          summary: `${id} (${form}) has an invalid "${fieldName}" value: ${numRes.reason}`,
          handling: 'Stored as null (never coerced to 0) and excluded from numeric chart series.',
          filingIds: [id],
          filingKeys: [internalKey],
          financialYear: reportedFinancialYear ?? undefined,
        });
        return null;
      }
      return numRes.value;
    };

    switch (form) {
      case 'Incorporation': {
        const directors = Array.isArray(item.directors)
          ? item.directors
              .filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
              .map((d) => d.trim())
          : [];
        if (!Array.isArray(item.directors) || directors.length === 0) {
          pushAnomaly({
            code: 'MISSING_FIELD',
            severity: 'warning',
            title: `Missing founding directors (${id})`,
            summary: `Incorporation filing ${id} does not include a valid list of founding directors.`,
            handling: 'Started the director roster empty rather than assuming placeholder names.',
            filingIds: [id],
            filingKeys: [internalKey],
          });
        }
        const capitalInr = parseNumericField('capital_inr');
        const filing: IncorporationFiling = { ...base, form, directors, capitalInr };
        normalized.push(filing);
        break;
      }

      case 'Accounts': {
        const unitRes = normalizeUnit(item.unit);
        if (unitRes.isInvalid) {
          pushAnomaly({
            code: 'INVALID_UNIT',
            severity: 'critical',
            title: `Unrecognized currency unit (${id})`,
            summary: `${id} (${form}${reportedFinancialYear ? `, FY ${reportedFinancialYear}` : ''}) uses unrecognized unit "${unitRes.rawUnit}".`,
            handling: 'Refused to guess the multiplier; revenue and profit remain null until a valid unit (rupees, lakhs, or crores) is supplied.',
            filingIds: [id],
            filingKeys: [internalKey],
            financialYear: reportedFinancialYear ?? undefined,
          });
        } else if (!unitRes.unit) {
          pushAnomaly({
            code: 'MISSING_FINANCIAL_VALUE',
            severity: 'warning',
            title: `Missing currency unit (${id})`,
            summary: `${id} (Accounts${reportedFinancialYear ? `, FY ${reportedFinancialYear}` : ''}) does not specify a "unit" field.`,
            handling: 'Refused to guess rupees, lakhs, or crores; normalized figures remain unavailable (null).',
            filingIds: [id],
            filingKeys: [internalKey],
            financialYear: reportedFinancialYear ?? undefined,
          });
        }

        const rawRevenue = parseNumericField('revenue', { requiredForAccounts: true });
        const rawProfit = parseNumericField('profit', { requiredForAccounts: true });

        if (rawRevenue === null && !('revenue' in item && item.revenue !== null && typeof item.revenue !== 'number')) {
          pushAnomaly({
            code: 'MISSING_FINANCIAL_VALUE',
            severity: 'warning',
            title: `Missing revenue value (${id})`,
            summary: `${id} (Accounts${reportedFinancialYear ? `, FY ${reportedFinancialYear}` : ''}) has no revenue figure.`,
            handling: 'Displayed as unavailable (null) and never replaced with 0.',
            filingIds: [id],
            filingKeys: [internalKey],
            financialYear: reportedFinancialYear ?? undefined,
          });
        }

        if (rawProfit === null && !('profit' in item && item.profit !== null && typeof item.profit !== 'number')) {
          pushAnomaly({
            code: 'MISSING_FINANCIAL_VALUE',
            severity: 'warning',
            title: `Missing profit value (${id})`,
            summary: `${id} (Accounts${reportedFinancialYear ? `, FY ${reportedFinancialYear}` : ''}) has no profit/loss figure.`,
            handling: 'Displayed as unavailable (null) and never replaced with 0.',
            filingIds: [id],
            filingKeys: [internalKey],
            financialYear: reportedFinancialYear ?? undefined,
          });
        }

        const revenue =
          rawRevenue !== null && unitRes.unit ? toMonetaryAmount(rawRevenue, unitRes.unit) : null;
        const profit =
          rawProfit !== null && unitRes.unit ? toMonetaryAmount(rawProfit, unitRes.unit) : null;

        const isRevised = Boolean(note && /revis|amend|restat/i.test(note));

        const filing: AccountsFiling = {
          ...base,
          form,
          rawUnit: unitRes.rawUnit,
          unit: unitRes.unit,
          revenue,
          profit,
          isRevised,
        };
        normalized.push(filing);
        break;
      }

      case 'Annual return': {
        const shareholders = parseNumericField('shareholders');
        if (shareholders === null && (item.shareholders === null || item.shareholders === undefined)) {
          pushAnomaly({
            code: 'MISSING_FIELD',
            severity: 'warning',
            title: `Missing shareholder count (${id})`,
            summary: `Annual return ${id} does not specify a shareholder count.`,
            handling: 'Kept shareholder count as null instead of carrying forward a previous year.',
            filingIds: [id],
            filingKeys: [internalKey],
            financialYear: reportedFinancialYear ?? undefined,
          });
        }
        const filing: AnnualReturnFiling = { ...base, form, shareholders };
        normalized.push(filing);
        break;
      }

      case 'Share allotment': {
        const shares = parseNumericField('shares');
        const raisedInr = parseNumericField('raised_inr');
        const impliedPricePerShareInr =
          shares !== null && shares > 0 && raisedInr !== null
            ? Math.round(raisedInr / shares)
            : null;
        const filing: ShareAllotmentFiling = {
          ...base,
          form,
          shares,
          raisedInr,
          impliedPricePerShareInr,
        };
        normalized.push(filing);
        break;
      }

      case 'Loan registered': {
        const lender = asTrimmedString(item.lender);
        const amountInr = parseNumericField('amount_inr');
        const filing: LoanRegisteredFiling = { ...base, form, lender, amountInr };
        normalized.push(filing);
        break;
      }

      case 'Loan repaid': {
        const lender = asTrimmedString(item.lender);
        const amountInr = parseNumericField('amount_inr');
        const filing: LoanRepaidFiling = { ...base, form, lender, amountInr };
        normalized.push(filing);
        break;
      }

      case 'Director left': {
        const name = asTrimmedString(item.name);
        if (!name) {
          pushAnomaly({
            code: 'MISSING_FIELD',
            severity: 'warning',
            title: `Missing director name (${id})`,
            summary: `Director left filing ${id} is missing a "name" string.`,
            handling: 'Preserved record in ledger without modifying the director roster.',
            filingIds: [id],
            filingKeys: [internalKey],
          });
        }
        const filing: DirectorLeftFiling = { ...base, form, name };
        normalized.push(filing);
        break;
      }

      case 'Director joined': {
        const name = asTrimmedString(item.name);
        if (!name) {
          pushAnomaly({
            code: 'MISSING_FIELD',
            severity: 'warning',
            title: `Missing director name (${id})`,
            summary: `Director joined filing ${id} is missing a "name" string.`,
            handling: 'Preserved record in ledger without modifying the director roster.',
            filingIds: [id],
            filingKeys: [internalKey],
          });
        }
        const filing: DirectorJoinedFiling = { ...base, form, name };
        normalized.push(filing);
        break;
      }

      case 'Unknown': {
        const filing: UnknownFiling = { ...base, form };
        normalized.push(filing);
        break;
      }
    }
  }

  if (rawFilings.length === 0) {
    pushAnomaly({
      code: 'EMPTY_FILINGS',
      severity: 'info',
      title: 'No filings in dataset',
      summary: 'The "filings" array is empty, so no financial history or corporate events are available to display.',
      handling: 'Rendered a clean empty state with options to upload another file or restore the sample dataset.',
      filingIds: [],
      filingKeys: [],
    });
  }

  const analysis = analyzeFilings(normalized, anomalies);

  const validDates = analysis.activeFilings
    .map((f) => f.filedDate)
    .filter((d): d is string => d !== null)
    .sort();

  const incorporation = analysis.activeFilings.find(
    (f): f is IncorporationFiling => f.form === 'Incorporation',
  );

  const criticalCount = analysis.anomalies.filter((a) => a.severity === 'critical').length;
  const warningCount = analysis.anomalies.filter((a) => a.severity === 'warning').length;
  const infoCount = analysis.anomalies.filter((a) => a.severity === 'info').length;

  return {
    ok: true,
    story: {
      company,
      companyNameMissing,
      sourceNote,
      incorporationDate: incorporation?.filedDate ?? null,
      incorporationCapitalInr: incorporation?.capitalInr ?? null,
      allFilings: normalized,
      activeFilings: analysis.activeFilings,
      financialYears: analysis.financialYears,
      directors: analysis.directors,
      shareholderHistory: analysis.shareholderHistory,
      shareAllotments: analysis.shareAllotments,
      loans: analysis.loans,
      anomalies: analysis.anomalies,
      stats: {
        rawCount: rawFilings.length,
        uniqueCount: analysis.uniqueFilings.length,
        activeCount: analysis.activeFilings.length,
        duplicateCount: analysis.duplicateCount,
        supersededCount: analysis.supersededCount,
        malformedCount,
        dateSpan: {
          start: validDates[0] ?? null,
          end: validDates[validDates.length - 1] ?? null,
        },
        fySpan: {
          start: analysis.financialYears[0]?.financialYear ?? null,
          end: analysis.financialYears[analysis.financialYears.length - 1]?.financialYear ?? null,
        },
        accountsCount: analysis.financialYears.filter((y) => !y.hasMissingAccounts).length,
        annualReturnCount: analysis.financialYears.filter((y) => !y.hasMissingAnnualReturn).length,
        expectedFyCount: analysis.financialYears.length,
        criticalCount,
        warningCount,
        infoCount,
      },
    },
  };
}
