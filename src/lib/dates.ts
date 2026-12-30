export interface ParsedDateResult {
  iso: string | null;
  wasNonIso: boolean;
  isInvalid: boolean;
  reason?: string;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1850 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Strictly parses dates without locale-dependent `Date.parse` guessing.
 * Accepts ISO `YYYY-MM-DD`, ISO timestamps starting with `YYYY-MM-DDT`,
 * and Indian `DD/MM/YYYY` or `DD-MM-YYYY`.
 */
export function parseStrictDate(raw: unknown): ParsedDateResult {
  if (raw === null || raw === undefined || raw === '') {
    return { iso: null, wasNonIso: false, isInvalid: false };
  }

  if (typeof raw !== 'string') {
    return {
      iso: null,
      wasNonIso: false,
      isInvalid: true,
      reason: `Expected date string, received ${typeof raw}.`,
    };
  }

  const value = raw.trim();
  if (!value) {
    return { iso: null, wasNonIso: false, isInvalid: false };
  }

  // ISO YYYY-MM-DD (optionally followed by T... timestamp)
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(value);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        iso: null,
        wasNonIso: false,
        isInvalid: true,
        reason: `"${value}" is not a real calendar date.`,
      };
    }
    const iso = `${year}-${pad2(month)}-${pad2(day)}`;
    return { iso, wasNonIso: iso !== value, isInvalid: false };
  }

  // Indian DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(value);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        iso: null,
        wasNonIso: true,
        isInvalid: true,
        reason: `"${value}" is not a valid DD/MM/YYYY calendar date.`,
      };
    }
    return {
      iso: `${year}-${pad2(month)}-${pad2(day)}`,
      wasNonIso: true,
      isInvalid: false,
    };
  }

  return {
    iso: null,
    wasNonIso: false,
    isInvalid: true,
    reason: `Unrecognized date format "${value}". Expected YYYY-MM-DD or DD/MM/YYYY.`,
  };
}

/** Converts an ISO date YYYY-MM-DD into UTC epoch days for safe arithmetic. */
export function isoToUtcDay(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/** Returns signed difference in calendar days: `isoB - isoA`. */
export function diffDays(isoA: string, isoB: string): number | null {
  const a = isoToUtcDay(isoA);
  const b = isoToUtcDay(isoB);
  if (a === null || b === null) return null;
  return b - a;
}

/** Formats an Indian Financial Year label `YYYY-YY` (Apr 1 – Mar 31). */
export function formatFinancialYear(startYear: number): string {
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endShort}`;
}

/** Derives the Indian Financial Year from a normalized ISO date. */
export function deriveIndianFinancialYear(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const startYear = month >= 4 ? year : year - 1;
  return formatFinancialYear(startYear);
}

/**
 * Parses a financial year string such as `"2021-22"` or `"2021-2022"`.
 * Returns normalized `"YYYY-YY"` and `startYear`, or `null` if invalid.
 */
export function parseFinancialYear(
  raw: unknown,
): { label: string; startYear: number } | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^FY\s*/i, '');
  if (!cleaned) return null;

  const shortMatch = /^(\d{4})-(\d{2})$/.exec(cleaned);
  if (shortMatch) {
    const startYear = Number(shortMatch[1]);
    const endTwo = Number(shortMatch[2]);
    if ((startYear + 1) % 100 !== endTwo) return null;
    return { label: formatFinancialYear(startYear), startYear };
  }

  const fullMatch = /^(\d{4})-(\d{4})$/.exec(cleaned);
  if (fullMatch) {
    const startYear = Number(fullMatch[1]);
    const endYear = Number(fullMatch[2]);
    if (endYear !== startYear + 1) return null;
    return { label: formatFinancialYear(startYear), startYear };
  }

  return null;
}

/** Returns the end date (March 31) of an Indian Financial Year. */
export function getFinancialYearEndDate(fyLabel: string): string | null {
  const parsed = parseFinancialYear(fyLabel);
  if (!parsed) return null;
  return `${parsed.startYear + 1}-03-31`;
}
