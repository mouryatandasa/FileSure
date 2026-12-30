import type { CurrencyUnit, DisplayUnit } from './types';
import { UNIT_MULTIPLIERS } from './units';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

function formatFixedTrimmed(num: number, decimals: number): string {
  const fixed = num.toFixed(decimals);
  return fixed.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
}

/**
 * Formats integer INR into clean Indian notation.
 * `auto` selects Crores (>= ₹1 Cr), Lakhs (>= ₹1 L), or Rupees (< ₹1 L).
 */
export function formatInr(
  inr: number | null | undefined,
  mode: DisplayUnit = 'auto',
  options?: { signed?: boolean; compact?: boolean; decimals?: number },
): string {
  if (inr === null || inr === undefined || !Number.isFinite(inr)) {
    return '—';
  }

  const sign = inr < 0 ? '−' : options?.signed && inr > 0 ? '+' : '';
  const abs = Math.abs(inr);

  let chosenUnit: CurrencyUnit;
  if (mode === 'auto') {
    if (abs >= UNIT_MULTIPLIERS.crores) chosenUnit = 'crores';
    else if (abs >= UNIT_MULTIPLIERS.lakhs) chosenUnit = 'lakhs';
    else chosenUnit = 'rupees';
  } else {
    chosenUnit = mode;
  }

  if (chosenUnit === 'rupees') {
    return `${sign}₹${inrFormatter.format(Math.round(abs))}`;
  }

  const scaled = abs / UNIT_MULTIPLIERS[chosenUnit];
  const decimals =
    options?.decimals ?? (chosenUnit === 'crores' ? (scaled >= 10 ? 2 : 2) : scaled >= 100 ? 1 : 2);
  const suffix = chosenUnit === 'crores' ? (options?.compact ? 'Cr' : ' Cr') : options?.compact ? 'L' : ' L';
  return `${sign}₹${formatFixedTrimmed(scaled, decimals)}${suffix}`;
}

export function formatRawAmount(rawValue: number, rawUnit: CurrencyUnit): string {
  if (rawUnit === 'rupees') {
    const sign = rawValue < 0 ? '−' : '';
    return `${sign}₹${inrFormatter.format(Math.round(Math.abs(rawValue)))}`;
  }
  const sign = rawValue < 0 ? '−' : '';
  const unitText = rawUnit === 'crores' ? 'Cr' : 'L';
  return `${sign}₹${formatFixedTrimmed(Math.abs(rawValue), 2)} ${unitText} (${rawUnit})`;
}

export function formatDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Date unavailable';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return String(isoDate);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const monthIdx = Number(m[2]) - 1;
  const monthName = months[monthIdx];
  if (!monthName) return isoDate;
  return `${Number(m[3])} ${monthName} ${m[1]}`;
}

export function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return String(isoDate);
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const monthName = months[Number(m[2]) - 1];
  if (!monthName) return isoDate;
  return `${monthName} ${m[1]}`;
}

export function formatPercent(value: number | null | undefined, signed = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
  return `${sign}${Math.abs(value).toFixed(1)}%`;
}

export function formatInteger(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return inrFormatter.format(Math.round(value));
}

export function formatFyDisplay(fy: string | null | undefined): string {
  if (!fy) return '—';
  return fy.startsWith('FY') ? fy : `FY ${fy}`;
}
