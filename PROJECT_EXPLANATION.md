# Project Walkthrough & Talking Guide — FileSure "Company Story"

Use this guide to explain the project clearly—in your own words—to both **your engineering team** and **the FileSure reviewer / customer**.

---

## 1. The 30-Second Pitch

> "I built a single-page web app that turns raw MCA-style JSON filings into a clean, trustworthy company story a CA, lawyer, or business owner can read in under a minute—on both phone and laptop. The core rule behind the architecture is simple: **parse and audit the data before drawing a single chart, keep the parsing layer completely separate from React, and never silently 'fix' a suspicious financial number without telling the reader.**"

---

## 2. How I Approached the Problem (The Story)

If a reviewer asks *"How did you build this?"*, walk them through these exact four steps:

1. **Step 1 — Inspect the raw JSON before writing any UI.**
   I went through all 19 records for Tarangini Packaging Private Limited line by line instead of jumping straight into Recharts. That caught the hidden traps early: duplicate ID `S1081` hidden behind two date formats, revised filing `S1171` superseding `S1166`, mixed units switching `rupees → lakhs → crores → lakhs`, missing FY `2020-21` accounts (even though director filings occurred that year), the impossible `Sample Bank` loan timeline (`204` days backwards), and the FY `2023-24` unit mislabel (`8.91 lakhs` instead of likely `crores`).

2. **Step 2 — Build a pure TypeScript data engine first (`src/lib/`).**
   I intentionally wrote the validator, date parser, unit normalizer, and anomaly detector with **zero React imports**. That made the logic easy to reason about, fast to test with Vitest (15 tests passing in milliseconds), and completely reusable if the data later comes from a real backend API instead of a local JSON file.

3. **Step 3 — Design the dashboard top-to-bottom for a 60-second read (`src/dashboard/`).**
   Rather than scattering numbers across tabs, I stacked the story in the order a CA, lawyer, or owner actually thinks:
   - **Overview & KPIs:** headline revenue, profit/margin, active directors, loan status, and flag count + a plain-English summary.
   - **Financials:** consistent normalized chart + raw-vs-normalized table, keeping gaps visible and suspect values separated.
   - **Data Quality & Anomalies:** kept separate from verified facts, with severity badges, exact reasoning, and how we handled each issue—plus clickable filing IDs that jump straight to the source row.
   - **Governance & Loans:** director tenure, Annual return shareholder coverage (showing gaps instead of guessing), share allotments, and loan pairings.
   - **Filing Ledger:** chronological, searchable, paginated table (mobile card view on phones) with expandable plain-text raw JSON.

4. **Step 4 — Verify edge cases & catch bugs with real data.**
   When I re-verified the live parser output across every year, I actually caught and fixed a subtle edge case in the anomaly engine: FY `2024-25` (`₹11.25 Cr`) was being compared against the *already-flagged* FY `2023-24` (`₹8.91 L`) and falsely flagged as a `126×` jump! Fixing the detector to skip already-suspect predecessors resolved that cleanly, and I added a regression test so it can't come back.

---

## 3. Explaining the Key Findings in Tarangini (For Customer / Business Stakeholders)

These are the exact stories that impress CAs and lawyers:

- **Reconciliation (`19 raw → 18 unique → 17 active`):**
  *"Before quoting a single total, the app reconciles duplicates and revisions so numbers are never double-counted—while letting you toggle them back on for audit review."*
- **FY `2023-24` (`S1239`) — Why I didn't silently convert `lakhs` to `crores`:**
  *"Literally read, revenue drops 98.6% from ₹6.38 Cr to ₹8.91 L and then explodes 126× to ₹11.25 Cr. But look at the profit margin: `0.77 / 8.91 = 8.64%`, which sits right between FY 22-23 (`8.46%`) and FY 24-25 (`9.10%`). That's strong evidence the unit was mislabeled instead of crores. Still, in compliance software you cannot silently rewrite a filing—so I kept the reported value untouched, excluded it from the verified bar series, and added an explicit 'Compare as crores (unverified)' toggle."*
- **Sample Bank Loan (`S1102` vs `S1190`) — Why the status says "Needs review":**
  *"Repayment `S1190` is dated `30 Jun 2019`, which is **204 days before** registration `S1102` on `20 Jan 2020`. Interestingly, `S1190`'s ID sits between late 2022 and Oct 2023, hinting at a possible date-entry typo—but again, we don't guess the year. Labeling it 'Closed' or 'Active' would both be misleading, so it's marked **Needs review**."*
- **Duplicate `S1081` hidden by date format:**
  *"One row says `29/10/2019` and the next says `2019-10-29`. After strict date normalization, they match identically—so it collapses into one active filing (preferring ISO) and flags the inconsistency. If two rows ever shared an ID with **different** numbers in custom JSON, the app refuses to collapse them and raises a critical conflict instead."*
- **Revised FY `2021-22` (`S1166` → `S1171`):**
  *"Only the revised filing (`S1171`) drives charts and totals (`+₹10 L` revenue, `−₹1.7 L` profit vs original). `S1166` stays inspectable as `Superseded`."*
- **FY `2020-21` gap nuance:**
  *"Instead of calling FY 2020-21 'inactive,' the app specifically flags **Missing Accounts & Annual return**—because the director transition (`Arvind Rao` out, `Farah Khan` in on `2 Dec 2020`) did occur in that year."*
- **Share allotment (`S1077`) precision:**
  *"15,000 shares for ₹45 L implies ₹300/share. Because the filing doesn't separate face value from share premium, we don't blindly add ₹45 L onto ₹1 L incorporation capital and mislabel it 'paid-up capital.'"*
- **Annual return gaps (6 of 9 FYs missing):**
  *"Shareholders jump from `2` (FY 2017-18) to `5` (FY 2022-23), so the coverage grid highlights the 6 missing years instead of carrying old numbers forward."*

---

## 4. Engineering Talking Points (For Your Technical Team)

- **Clean layer separation:** `src/lib/` (pure TS parser/normalizer/anomalies/formatters), `src/dashboard/` (stacked analytical views), `src/components/` (shared primitives). Zero hardcoded company names inside UI components.
- **Safe monetary math:** All currency is normalized to rounded integer INR (`Math.round(raw * multiplier)`) so mixed units never cause IEEE-754 drift (like `198.3 * 1e5 = 19829999.999999996`).
- **Strict date parsing:** Avoids `new Date(str)` locale quirks (`MM/DD` vs `DD/MM`) and rejects impossible calendar dates (`2023-02-30`, `31/04/2022`).
- **Synthetic `internalKey`:** Every row gets a unique `row-{index}-{id}` key alongside `id` so React keys, cross-links, and duplicate inspections never collide when uploaded JSON repeats or omits IDs.
- **Untrusted input safety:** All JSON runs client-side (5 MB file cap), renders strictly as React text nodes (no `dangerouslySetInnerHTML`), never logs filing data to the console, and isolates malformed array entries so one bad row never crashes usable filings.
- **Scales cleanly to 100+ items:** Memoized filtering/search, 25-row pagination with a `Show all` option, and desktop table + mobile stacked cards. Tested with a 151-filing dataset.
- **Accessibility:** Semantic landmarks, keyboard-focusable modal with Escape close, tabular numerals, sufficient contrast, and icon + text labels on every severity pill (never relying on color alone).

---

## 5. 5-Minute Live Demo Script

1. **Open `http://localhost:5173/`** — point out there's no login, no instructions needed, and point to the reconciliation strip (`19 raw → 18 unique → 17 active`) and the dynamic 60-second summary.
2. **Scroll to Financials** — point out the gap at `FY 2020-21`, the amber `Suspect unit` bar at `FY 2023-24`, and click **"Compare as crores (unverified)"** to show the caution banner + unverified comparison, then switch to **"Show reported values"** and click **"Margin (%)"**.
3. **Flip the top toolbar unit control** (`Auto` → `Lakhs` → `Crores`) — show every KPI, chart axis, table cell, and ledger row updates in sync from one integer-INR source of truth.
4. **Scroll to Data Quality & Anomalies** — filter by `Critical`, explain the 2 critical flags (`S1239` and `S1102`/`S1190`), and click the **`S1166`** or **`S1081`** filing chip to show it automatically enables collapsed/superseded rows, scrolls to the Filing Ledger, highlights the row, and opens its raw JSON.
5. **Click "Load JSON"** — click **"Analyze JSON"** on empty input (friendly inline error), click **"Try malformed rows"** → **"Analyze JSON"** (loads `Edge Case Industries Limited` safely while isolating bad rows), then hit **"Reset sample"** to return to Tarangini.

---

## 6. Likely Questions & Strong Answers

**Q: Why didn't you auto-correct FY 2023-24 to crores?**
> Because silently mutating a statutory financial figure breaks audit trust. A CA or lawyer needs to see what the filing actually says *and* why it looks wrong. Defaulting to the reported value with a clear flag—plus an explicit unverified comparison toggle—gives them clarity without hiding the truth.

**Q: Why leave FY 2020-21 blank instead of interpolating or showing 0?**
> Showing `0` implies the company earned zero revenue; interpolating invents numbers that were never filed. Leaving it blank and clearly labeling it "Missing Accounts" reflects reality—especially since director change filings prove the company was still active that year.

**Q: What happens if a user uploads broken JSON, missing fields, or 200 filings?**
> Broken JSON or a bad root object shows a friendly inline error (and keeps the reset button available) instead of crashing. One malformed row inside `filings[]` is isolated and skipped while every usable row renders. At 100+ filings, the ledger filters via `useMemo` and paginates at 25 rows/page (with a `Show all` option).

**Q: Why didn't you use JavaScript's `new Date()` for parsing dates?**
> `new Date("29/10/2019")` is invalid or locale-dependent in JS, and `new Date("2023-02-30")` silently rolls over to March 2! A strict regex + UTC calendar check handles ISO and Indian `DD/MM/YYYY` accurately and catches impossible dates cleanly.

**Q: How would this extend to a real FileSure backend / live MCA API?**
> Because `src/lib/` is decoupled from React, we could swap the local `tarangini.json` input for an API fetch (or run the same parser server-side in Node/TypeScript). Adding a new MCA form type only means adding one discriminated union member, its normalizer branch, and optional UI rendering—no rewrite needed.

**Q: What would you build next with more time?**
> Three practical additions: (1) virtualized rows for 5,000+ filings, (2) a printable PDF/audit summary export with all active flags attached, and (3) multi-year CAGR / YoY calculations that automatically disable intervals crossing missing or suspect years. *(Also: running automated Playwright/Cypress E2E checks across desktop and mobile viewports in CI.)*
