# FileSure — Company Story

A single-page React + TypeScript web app that turns raw MCA-style company JSON filings into a calm, readable, anomaly-aware company story that a CA, lawyer, or business owner can scan in under a minute on both mobile and desktop.

The app opens directly to the bundled **Tarangini Packaging Private Limited** sample dataset (no login or onboarding required) and lets anyone upload or paste custom JSON to test empty filing lists, malformed syntax, missing fields, conflicting IDs, or large filing lists (`100+` items) entirely client-side.

> **Sample Data Note:** Tarangini Packaging Private Limited and every figure in `src/data/tarangini.json` are synthetic.

---

## Quick Start

```bash
npm install
npm run dev        # Starts Vite dev server at http://localhost:5173
```

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Run local development server |
| `npm test` | Run pure parser & formatter unit tests (Vitest) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run typecheck` | Run TypeScript type check (`tsc --noEmit`) |
| `npm run build` | Type-check and build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Folder Structure

```text
src/
├── data/
│   └── tarangini.json              # Default bundled MCA-style sample dataset
├── lib/                            # Pure TypeScript data layer (zero React imports)
│   ├── types.ts                    # Normalized filings, anomalies, snapshots & ParseResult types
│   ├── parseFilings.ts             # Entry point: validates, parses & normalizes raw JSON
│   ├── dates.ts                    # Strict ISO & DD/MM/YYYY parser + Indian FY (Apr–Mar) helper
│   ├── units.ts                    # Unit -> integer INR normalization + strict finite number checks
│   ├── detectAnomalies.ts          # Dedup, revisions, gaps, loan timelines & unit-mislabel checks
│   ├── format.ts                   # Indian currency (₹ L / Cr / ₹), date & percentage formatters
│   └── __tests__/
│       └── parseFilings.test.ts    # Unit tests (Tarangini + edge cases + 151-filing scale test)
├── dashboard/                      # Single-page analytical dashboard (stacked sections)
│   ├── DashboardLayout.tsx         # Page shell, responsive grid, cross-section jump navigation
│   ├── DashboardToolbar.tsx        # Brand bar, section anchors, Auto/Lakhs/Crores toggle, Load JSON
│   ├── ExecutiveSummary.tsx        # Plain-English 60-second briefing, reconciliation & KPI strip
│   ├── FinancialsSection.tsx       # Recharts Revenue/Profit & Margin views + FY comparison table
│   ├── DataQualitySection.tsx      # Separated anomaly report with severity filters & jump chips
│   ├── GovernanceSection.tsx       # Director tenure, shareholder coverage & share allotments
│   ├── LoansSection.tsx            # Loan registrations paired with repayments & needs_review status
│   └── TimelineSection.tsx         # Searchable, filterable, paginated chronological filing ledger
├── components/                     # Shared UI primitives
│   ├── Card.tsx                    # Surface wrapper & consistent section header
│   ├── StatusBadge.tsx             # Icon + text badges (never color alone)
│   ├── EmptyState.tsx              # Error, invalid schema, and empty-filings fallbacks
│   └── JsonInputModal.tsx          # Client-side .json upload (5 MB cap) & paste editor
├── App.tsx                         # Top-level state (dataset, unit mode, modal visibility)
├── main.tsx                        # React mount
└── index.css                       # Tailwind styles & accessible focus/tabular-nums utilities
```

---

## Core Design Principles

1. **Strict Separation of Data & UI** — `src/lib/` has zero React imports. All validation, normalization, unit math, date parsing, and anomaly detection run as deterministic, pure TypeScript functions that can be unit-tested independently or moved behind an API later.
2. **Never Silently Fix Suspicious Data** — Missing values stay `null` (never `0`). Invalid strings/types stay `null`. Suspicious unit labels remain as reported in totals and charts, with an explicit optional comparison toggle (`Compare as crores (unverified)`) clearly labeled as unverified.
3. **Integer INR Normalization** — Monetary figures are converted to rounded integer INR internally (`Math.round(val * multiplier)`) to prevent IEEE-754 floating-point drift across mixed `rupees`, `lakhs`, and `crores` inputs while preserving every filing's raw value and stated unit.
4. **Safe, Deterministic Rendering** — Every uploaded JSON string is treated as untrusted input, rendered strictly as React text nodes (no `dangerouslySetInnerHTML`, no `eval`), never sent over the network, and never logged to the console.
5. **Accessible Severity & Responsive Views** — Anomalies always pair icons with explicit labels (`Critical`, `Warning`, `Info`), keyboard navigation works throughout, tables adapt into stacked cards on mobile, and tabular numerals align all financial figures cleanly.

---

## Findings Detected in Tarangini Packaging Private Limited

Reconciliation: **19 raw records → 18 unique filings → 17 active filings** (`1` duplicate collapsed, `1` superseded by revision). Total flags raised: **10** (`2` Critical, `4` Warning, `4` Info).

| Severity | Code | Filing(s) | Summary & Handling |
|---|---|---|---|
| **Critical** | `SUSPICIOUS_UNIT_LABEL` | `S1239` | FY `2023-24` states `lakhs` (`8.91` revenue, `0.77` profit), causing a −98.6% drop then 126.2× jump. Its profit margin (`8.64%`) aligns with FY `2022-23` (`8.46%`) and FY `2024-25` (`9.10%`). Kept as reported and separated from the verified chart series, with an optional unverified `crores` preview toggle. |
| **Critical** | `IMPOSSIBLE_TIMELINE` | `S1102`, `S1190` | `Sample Bank` loan repayment (`2019-06-30`) is dated **204 days before** registration (`2020-01-20`). Dates are left untouched and the loan is marked **Needs review** instead of Closed or Active. |
| **Warning** | `DUPLICATE_FILING` | `S1081` | Appears twice with identical figures (`29/10/2019` and `2019-10-29`). Collapsed to one canonical ISO record; duplicate row remains inspectable in the ledger. |
| **Warning** | `REVISED_FILING` | `S1166`, `S1171` | FY `2021-22` revised filing `S1171` replaces `S1166` (Revenue `+₹10 L`, Profit `−₹1.7 L`). Only `S1171` counts toward charts/totals; `S1166` is preserved as `Superseded`. |
| **Warning** | `MISSING_FINANCIAL_YEAR` | `S1130`, `S1131` | FY `2020-21` has no `Accounts` filing. Left as an explicit gap (never interpolated or `0`), while noting director change filings did occur that year. |
| **Warning** | `MISSING_ANNUAL_RETURNS` | — | Missing for 6 of 9 FYs (`2018-19`–`2021-22`, `2023-24`, `2024-25`), leaving shareholder count jumps (`2 → 5`) unverified across the gap. |
| **Info** | `INCONSISTENT_DATE_FORMAT` | `S1081` | Normalized `"29/10/2019"` (`DD/MM/YYYY`) to ISO `"2019-10-29"` using strict calendar-date parsing while preserving the raw string. |
| **Info** | `OUT_OF_ORDER_INPUT` | `S1130`, `S1131`, `S1190` | Input array is ordered roughly by ID rather than filing date; timelines are sorted chronologically with deterministic tie-breakers. |
| **Info** | `MIXED_UNITS` | Accounts rows | Switches `rupees → lakhs → crores → lakhs`; normalized internally to integer INR. |
| **Info** | `LATE_FILING` | `S1129` | FY `2019-20` Accounts filed `2021-01-12` (`287` days after FY end vs typical October cycle). Noted as context (e.g., pandemic extensions). |

Additional nuance preserved: `S1077` (`15,000` shares allotted for `₹45 L` → implied `₹300/share`) is displayed separately from incorporation capital (`₹1 L`) because face value vs. share premium is not specified in the filing.

---

## Requirements Coverage

- **Functional (FR-01 to FR-11):** Instant default story with no login; `.json` file upload + paste editor + sample reset; root & per-record validation without crashing; pure INR & ISO normalization preserving `null` and raw values; all 9 anomaly checks (duplicates, invalid dates, mixed units, suspicious unit jumps, revisions, missing FYs, impossible timelines, missing financial values, invalid numerics); dynamic overview, Recharts financials, chronological ledger, separated anomaly report, responsive layouts, and friendly error/empty states.
- **Non-Functional (NFR-01 to NFR-10):** Fast client-side parsing (tested with 151 filings), fault isolation per malformed record, zero hardcoded company names in UI components, plain-English 60-second briefing, client-side untrusted-JSON handling, scalable paginated ledger, modern desktop/mobile support, semantic accessible HTML + icon+text severity indicators, restrained financial-product visual design, and 15 Vitest unit tests.
