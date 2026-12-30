import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  id?: string;
  ariaLabelledBy?: string;
}

export function Card({ children, className = '', id, ariaLabelledBy }: CardProps) {
  return (
    <section
      id={id}
      aria-labelledby={ariaLabelledBy}
      className={`scroll-mt-28 rounded-xl border border-ink-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-none ${className}`}
    >
      {children}
    </section>
  );
}

interface SectionHeaderProps {
  id: string;
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
}

export function SectionHeader({
  id,
  title,
  description,
  badge,
  actions,
}: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-ink-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 dark:border-slate-800">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id={id}
            className="text-base font-semibold tracking-tight text-ink-900 dark:text-slate-100"
          >
            {title}
          </h2>
          {badge}
        </div>
        {description && (
          <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
