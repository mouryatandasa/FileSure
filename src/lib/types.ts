export type CurrencyUnit = 'rupees' | 'lakhs' | 'crores';
export type DisplayUnit = 'auto' | 'lakhs' | 'crores' | 'rupees';

export type FilingStatus = 'active' | 'superseded' | 'duplicate_collapsed';

export type AnomalySeverity = 'critical' | 'warning' | 'info';

export type AnomalyCode =
  | 'IMPOSSIBLE_TIMELINE'
  | 'SUSPICIOUS_UNIT_LABEL'
  | 'DUPLICATE_FILING'
  | 'DUPLICATE_ID_CONFLICT'
  | 'REVISED_FILING'
  | 'MISSING_FINANCIAL_YEAR'
  | 'MISSING_ANNUAL_RETURNS'
  | 'MISSING_FINANCIAL_VALUE'
  | 'MISSING_FIELD'
  | 'INVALID_DATE'
  | 'INVALID_NUMERIC_VALUE'
  | 'INVALID_UNIT'
  | 'INCONSISTENT_DATE_FORMAT'
  | 'MIXED_UNITS'
  | 'OUT_OF_ORDER_INPUT'
  | 'LATE_FILING'
  | 'LOAN_AMOUNT_MISMATCH'
  | 'UNMATCHED_LOAN_REPAYMENT'
  | 'UNKNOWN_DIRECTOR_EVENT'
  | 'UNRECOGNIZED_FORM'
  | 'MALFORMED_RECORD'
  | 'EMPTY_FILINGS';

export interface MonetaryAmount {
  /** Canonical integer amount in INR (rounded to nearest rupee to avoid float drift) */
  inr: number;
  rawValue: number;
  rawUnit: CurrencyUnit;
  /** True only when anomaly detection suspects rawUnit was mislabeled */
  isSuspectUnit?: boolean;
  /** Unverified alternative INR value if the suspected unit were applied */
  suspectedInr?: number;
  suspectedUnit?: CurrencyUnit;
}

interface BaseFiling {
  /** Synthetic unique key for React lists & cross-links (safe even when `id` duplicates/missing) */
  internalKey: string;
  id: string;
  hasMissingId: boolean;
  rawForm: string;
  /** Original index in input array (audit trail + out-of-order check) */
  sourceIndex: number;
  /** Normalized ISO date YYYY-MM-DD, or null if missing/invalid */
  filedDate: string | null;
  rawFiled: unknown;
  dateFormatWasNonIso: boolean;
  hasInvalidDate: boolean;
  /** Value explicitly provided in JSON */
  reportedFinancialYear: string | null;
  /** Indian Apr–Mar FY derived from filedDate when reportedFinancialYear is null */
  derivedFinancialYear: string | null;
  note: string | null;
  status: FilingStatus;
  supersedesKey?: string;
  supersededByKey?: string;
  duplicateOfKey?: string;
  /** Raw payload kept strictly for safe inspection (rendered as text, never HTML) */
  raw: Record<string, unknown>;
}

export interface IncorporationFiling extends BaseFiling {
  form: 'Incorporation';
  directors: string[];
  capitalInr: number | null;
}

export interface AccountsFiling extends BaseFiling {
  form: 'Accounts';
  rawUnit: string | null;
  unit: CurrencyUnit | null;
  revenue: MonetaryAmount | null;
  profit: MonetaryAmount | null;
  isRevised: boolean;
  revisionDelta?: {
    revenueInr: number | null;
    profitInr: number | null;
  };
}

export interface AnnualReturnFiling extends BaseFiling {
  form: 'Annual return';
  shareholders: number | null;
}

export interface ShareAllotmentFiling extends BaseFiling {
  form: 'Share allotment';
  shares: number | null;
  raisedInr: number | null;
  impliedPricePerShareInr: number | null;
}

export interface LoanRegisteredFiling extends BaseFiling {
  form: 'Loan registered';
  lender: string | null;
  amountInr: number | null;
}

export interface LoanRepaidFiling extends BaseFiling {
  form: 'Loan repaid';
  lender: string | null;
  amountInr: number | null;
}

export interface DirectorLeftFiling extends BaseFiling {
  form: 'Director left';
  name: string | null;
}

export interface DirectorJoinedFiling extends BaseFiling {
  form: 'Director joined';
  name: string | null;
}

export interface UnknownFiling extends BaseFiling {
  form: 'Unknown';
}

export type NormalizedFiling =
  | IncorporationFiling
  | AccountsFiling
  | AnnualReturnFiling
  | ShareAllotmentFiling
  | LoanRegisteredFiling
  | LoanRepaidFiling
  | DirectorLeftFiling
  | DirectorJoinedFiling
  | UnknownFiling;

export interface Anomaly {
  id: string;
  code: AnomalyCode;
  severity: AnomalySeverity;
  title: string;
  summary: string;
  handling: string;
  filingIds: string[];
  filingKeys: string[];
  financialYear?: string;
  meta?: Record<string, string | number | boolean | null>;
}

export interface FinancialYearSnapshot {
  financialYear: string;
  startYear: number;
  accounts: AccountsFiling | null;
  supersededAccounts: AccountsFiling[];
  annualReturn: AnnualReturnFiling | null;
  eventFilings: NormalizedFiling[];
  hasMissingAccounts: boolean;
  hasMissingAnnualReturn: boolean;
  hasSuspectUnit: boolean;
  hasInvalidFinancials: boolean;
  /** Null when revenue is missing, zero, or negative */
  profitMarginPct: number | null;
}

export interface LoanRecord {
  key: string;
  lender: string;
  registered: LoanRegisteredFiling | null;
  repaid: LoanRepaidFiling | null;
  registeredAmountInr: number | null;
  repaidAmountInr: number | null;
  /** `needs_review` prevents misreporting disputed timelines as Active or Closed */
  status: 'active' | 'closed' | 'needs_review';
  dayDelta: number | null;
  reason?: string;
}

export interface DirectorHistoryEntry {
  name: string;
  roleStartDate: string | null;
  roleEndDate: string | null;
  status: 'active' | 'resigned' | 'unknown';
  sourceFilingKeys: string[];
}

export interface ShareholderPoint {
  financialYear: string;
  filedDate: string | null;
  shareholders: number;
  filingId: string;
}

export interface CompanyStory {
  company: string;
  companyNameMissing: boolean;
  sourceNote: string | null;
  incorporationDate: string | null;
  incorporationCapitalInr: number | null;
  allFilings: NormalizedFiling[];
  activeFilings: NormalizedFiling[];
  financialYears: FinancialYearSnapshot[];
  directors: DirectorHistoryEntry[];
  shareholderHistory: ShareholderPoint[];
  shareAllotments: ShareAllotmentFiling[];
  loans: LoanRecord[];
  anomalies: Anomaly[];
  stats: {
    rawCount: number;
    uniqueCount: number;
    activeCount: number;
    duplicateCount: number;
    supersededCount: number;
    malformedCount: number;
    dateSpan: { start: string | null; end: string | null };
    fySpan: { start: string | null; end: string | null };
    accountsCount: number;
    annualReturnCount: number;
    expectedFyCount: number;
    criticalCount: number;
    warningCount: number;
    infoCount: number;
  };
}

export type ParseResult =
  | { ok: true; story: CompanyStory }
  | {
      ok: false;
      reason: 'empty' | 'invalid_json' | 'invalid_schema';
      message: string;
      details?: string;
    };
