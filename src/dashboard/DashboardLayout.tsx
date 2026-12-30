import { useCallback, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import type { CompanyStory, DisplayUnit } from '../lib/types';
import { DataQualitySection } from './DataQualitySection';
import { ExecutiveSummary } from './ExecutiveSummary';
import { FinancialsSection } from './FinancialsSection';
import { GovernanceSection } from './GovernanceSection';
import { LoansSection } from './LoansSection';
import { TimelineSection } from './TimelineSection';

interface DashboardLayoutProps {
  story: CompanyStory;
  displayUnit: DisplayUnit;
  isDark: boolean;
  onOpenJsonModal: () => void;
  onResetSample: () => void;
  isUsingSample: boolean;
}

export function DashboardLayout({
  story,
  displayUnit,
  isDark,
  onOpenJsonModal,
  onResetSample,
  isUsingSample,
}: DashboardLayoutProps) {
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const [highlightToken, setHighlightToken] = useState(0);
  const [showInactiveInLedger, setShowInactiveInLedger] = useState(false);

  const handleJumpToFiling = useCallback(
    (filingId: string, filingKey?: string) => {
      const target =
        (filingKey ? story.allFilings.find((f) => f.internalKey === filingKey) : undefined) ??
        story.allFilings.find((f) => f.id === filingId);

      if (!target) {
        document.getElementById('ledger')?.scrollIntoView({ behavior: 'smooth' });
        return;
      }

      if (target.status !== 'active') {
        setShowInactiveInLedger(true);
      }
      setHighlightedKey(target.internalKey);
      setHighlightToken((n) => n + 1);
    },
    [story.allFilings],
  );

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* 1. Executive Summary & KPIs */}
      <ExecutiveSummary story={story} displayUnit={displayUnit} />

      {story.stats.activeCount === 0 && story.stats.rawCount === 0 ? (
        <EmptyState
          variant="empty"
          title="No filings found in this dataset"
          message={`"${story.company}" loaded cleanly, but its filings array is empty.`}
          details="Upload or paste a dataset containing MCA-style filing objects, or restore the sample company."
          onOpenJsonModal={onOpenJsonModal}
          onResetSample={!isUsingSample ? onResetSample : undefined}
        />
      ) : (
        <>
          {/* 2. Financials (Recharts + FY Table) */}
          <FinancialsSection
            story={story}
            displayUnit={displayUnit}
            isDark={isDark}
            onJumpToFiling={handleJumpToFiling}
          />

          {/* 3. Data Quality & Anomalies */}
          <DataQualitySection
            anomalies={story.anomalies}
            onJumpToFiling={handleJumpToFiling}
          />

          {/* 4. Governance & Loans (stacked on mobile, side-by-side on desktop) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <GovernanceSection
                story={story}
                displayUnit={displayUnit}
                onJumpToFiling={handleJumpToFiling}
              />
            </div>
            <div className="lg:col-span-5">
              <LoansSection
                loans={story.loans}
                displayUnit={displayUnit}
                onJumpToFiling={handleJumpToFiling}
              />
            </div>
          </div>

          {/* 5. Chronological Filing Ledger */}
          <TimelineSection
            allFilings={story.allFilings}
            displayUnit={displayUnit}
            highlightedKey={highlightedKey}
            highlightToken={highlightToken}
            showInactive={showInactiveInLedger}
            onShowInactiveChange={setShowInactiveInLedger}
          />
        </>
      )}

      {/* Calm Trust Footer */}
      <footer className="border-t border-ink-200 pt-5 pb-6 text-xs text-ink-500 dark:border-slate-800 dark:text-slate-400">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Processed locally in your browser · No login required · Uploaded JSON never leaves your
            device.
          </p>
          {story.sourceNote && (
            <p className="text-ink-400 dark:text-slate-500">{story.sourceNote}</p>
          )}
        </div>
      </footer>
    </main>
  );
}
