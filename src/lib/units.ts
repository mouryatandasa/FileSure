import type { CurrencyUnit, MonetaryAmount } from './types';

export const UNIT_MULTIPLIERS: Record<CurrencyUnit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

export interface ParsedUnitResult {
  unit: CurrencyUnit | null;
  rawUnit: string | null;
  isInvalid: boolean;
}

/**
 * Normalizes unit labels case-insensitively while refusing to guess unknown units.
 */
export function normalizeUnit(raw: unknown): ParsedUnitResult {
  if (raw === null || raw === undefined || raw === '') {
    return { unit: null, rawUnit: null, isInvalid: false };
  }
  if (typeof raw !== 'string') {
    return { unit: null, rawUnit: String(raw), isInvalid: true };
  }

  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) {
    return { unit: null, rawUnit: null, isInvalid: false };
  }

  if (['rupees', 'rupee', 'inr', 'rs', 'rs.'].includes(cleaned)) {
    return { unit: 'rupees', rawUnit: raw.trim(), isInvalid: false };
  }
  if (['lakhs', 'lakh', 'lac', 'lacs'].includes(cleaned)) {
    return { unit: 'lakhs', rawUnit: raw.trim(), isInvalid: false };
  }
  if (['crores', 'crore', 'cr', 'cr.'].includes(cleaned)) {
    return { unit: 'crores', rawUnit: raw.trim(), isInvalid: false };
  }

  return { unit: null, rawUnit: raw.trim(), isInvalid: true };
}

export interface ParsedNumberResult {
  value: number | null;
  isInvalid: boolean;
  reason?: string;
}

/**
 * Accepts strictly finite JS numbers. Strings, booleans, NaN, and Infinity
 * are flagged as invalid rather than coerced (and missing values stay null).
 */
export function parseStrictFiniteNumber(raw: unknown): ParsedNumberResult {
  if (raw === null || raw === undefined) {
    return { value: null, isInvalid: false };
  }
  if (typeof raw !== 'number') {
    return {
      value: null,
      isInvalid: true,
      reason: `Expected a finite number, received ${typeof raw} (${JSON.stringify(raw)}).`,
    };
  }
  if (!Number.isFinite(raw)) {
    return {
      value: null,
      isInvalid: true,
      reason: `Expected a finite number, received ${String(raw)}.`,
    };
  }
  return { value: raw, isInvalid: false };
}

/** Converts a finite raw value + recognized unit into integer INR. */
export function toMonetaryAmount(rawValue: number, rawUnit: CurrencyUnit): MonetaryAmount {
  const inr = Math.round(rawValue * UNIT_MULTIPLIERS[rawUnit]);
  return {
    inr,
    rawValue,
    rawUnit,
  };
}

export function unitLabel(unit: CurrencyUnit): string {
  switch (unit) {
    case 'rupees':
      return 'Rupees';
    case 'lakhs':
      return 'Lakhs';
    case 'crores':
      return 'Crores';
  }
}

export function convertInrToDisplayValue(
  inr: number,
  unit: Exclude<'auto' | CurrencyUnit, 'auto'>,
): number {
  return inr / UNIT_MULTIPLIERS[unit];
}
