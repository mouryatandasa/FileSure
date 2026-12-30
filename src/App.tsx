import { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyState } from './components/EmptyState';
import { JsonInputModal } from './components/JsonInputModal';
import { DashboardLayout } from './dashboard/DashboardLayout';
import { DashboardToolbar } from './dashboard/DashboardToolbar';
import taranginiData from './data/tarangini.json';
import { parseCompanyJson } from './lib/parseFilings';
import type { DisplayUnit } from './lib/types';

type ThemeMode = 'light' | 'dark';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem('filesure-theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function App() {
  const [rawInput, setRawInput] = useState<string | unknown | null>(taranginiData);
  const [sourceLabel, setSourceLabel] = useState<string>('Sample dataset · Synthetic data');
  const [isUsingSample, setIsUsingSample] = useState<boolean>(true);
  const [displayUnit, setDisplayUnit] = useState<DisplayUnit>('auto');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem('filesure-theme', theme);
    } catch {
      // Ignore storage errors (private browsing, etc.)
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const parseResult = useMemo(() => {
    if (rawInput === null) return null;
    return parseCompanyJson(rawInput);
  }, [rawInput]);

  const handleApplyJson = useCallback((rawText: string, label: string) => {
    setRawInput(rawText);
    setSourceLabel(`Custom JSON · ${label}`);
    setIsUsingSample(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleResetSample = useCallback(() => {
    setRawInput(taranginiData);
    setSourceLabel('Sample dataset · Synthetic data');
    setIsUsingSample(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleClearData = useCallback(() => {
    setRawInput(null);
    setSourceLabel('No data loaded');
    setIsUsingSample(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen bg-ink-50 text-ink-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <DashboardToolbar
        sourceLabel={sourceLabel}
        isUsingSample={isUsingSample}
        displayUnit={displayUnit}
        onDisplayUnitChange={setDisplayUnit}
        anomalyCount={parseResult?.ok ? parseResult.story.anomalies.length : 0}
        criticalCount={parseResult?.ok ? parseResult.story.stats.criticalCount : 0}
        onOpenJsonModal={() => setIsModalOpen(true)}
        onResetSample={handleResetSample}
        onClearData={handleClearData}
        hasStory={Boolean(parseResult?.ok)}
        hasData={rawInput !== null}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {parseResult === null ? (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <EmptyState
            variant="no_data"
            title="No company filings loaded yet"
            message="Upload an MCA-style JSON file or paste raw JSON to generate a clean, anomaly-aware company story—with mixed units normalized and suspicious numbers transparently flagged."
            onOpenJsonModal={() => setIsModalOpen(true)}
            onResetSample={handleResetSample}
          />
        </main>
      ) : parseResult.ok ? (
        <DashboardLayout
          story={parseResult.story}
          displayUnit={displayUnit}
          isDark={theme === 'dark'}
          onOpenJsonModal={() => setIsModalOpen(true)}
          onResetSample={handleResetSample}
          isUsingSample={isUsingSample}
        />
      ) : (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <EmptyState
            variant="error"
            title={parseResult.message}
            message="The dataset could not be parsed safely."
            details={parseResult.details}
            onOpenJsonModal={() => setIsModalOpen(true)}
            onResetSample={!isUsingSample ? handleResetSample : undefined}
          />
        </main>
      )}

      <JsonInputModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onApplyJson={handleApplyJson}
        onResetSample={handleResetSample}
        onClearData={handleClearData}
        isUsingSample={isUsingSample}
        hasData={rawInput !== null}
      />
    </div>
  );
}

export default App;
