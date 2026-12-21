import { useEffect, useMemo, useState } from 'react';
import { IconBookOpen, IconChevronDown, IconFileText, IconSearch, IconX } from './icons';
import type { SkillsSummary } from './types';

type Props = {
  skills: SkillsSummary | null;
  initialDomain?: string | null;
  onClose: () => void;
};

function domainTitle(id: string, fallback: string) {
  if (id === 'bw') return 'BW Specialist';
  if (id === 'bdc') return 'BDC Specialist';
  if (id === 'bw_bdc_migration') return 'Migration Specialist';
  return fallback;
}

export default function SkillsModal({ skills, initialDomain, onClose }: Props) {
  const [selectedDomain, setSelectedDomain] = useState<string>(initialDomain ?? 'all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const domains = skills?.domains ?? [];
  const filteredDomains = useMemo(() => {
    const q = query.trim().toLowerCase();
    return domains
      .filter((d) => selectedDomain === 'all' || d.id === selectedDomain)
      .map((d) => ({
        ...d,
        skills: d.skills.filter(
          (s) =>
            !q ||
            s.name.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            s.references.some((r) => r.toLowerCase().includes(q)),
        ),
      }))
      .filter((d) => d.skills.length > 0);
  }, [domains, selectedDomain, query]);

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="skills-modal-title"
    >
      <div
        className="modal-panel flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary-light text-primary border border-primary-border">
              <IconBookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 id="skills-modal-title" className="text-[18px] font-semibold leading-tight text-heading">
                Migration Skills Library
              </h2>
              <p className="mt-0.5 text-[13px] tabular-nums text-text-secondary">
                {skills?.available
                  ? `${skills.total_skills} verified skills · ${skills.total_references} SAP reference documents`
                  : 'Curated SAP BW, BDC, and migration playbooks'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close skills library"
            className="btn-icon"
          >
            <IconX className="h-4 w-4" />
          </button>
        </header>

        <div className="space-y-3 border-b border-divider bg-[var(--color-surface)] px-5 pt-3">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search skills, SAP topics, or reference files..."
              className="form-control pl-9 pr-3"
              autoFocus
            />
          </div>

          {domains.length > 0 && (
            <div className="flex flex-wrap items-center gap-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={selectedDomain === 'all'}
                onClick={() => setSelectedDomain('all')}
                className={`border-b-2 px-3 py-2 text-[13px] font-medium tabular-nums transition-colors duration-fast ${
                  selectedDomain === 'all'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-text-secondary hover:text-ink'
                }`}
              >
                All ({skills?.total_skills ?? 0})
              </button>
              {domains.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedDomain === d.id}
                  onClick={() => setSelectedDomain(d.id)}
                  className={`border-b-2 px-3 py-2 text-[13px] font-medium tabular-nums transition-colors duration-fast ${
                    selectedDomain === d.id
                      ? 'border-primary text-primary'
                      : 'border-transparent text-text-secondary hover:text-ink'
                  }`}
                >
                  {domainTitle(d.id, d.label)} ({d.skills.length})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-[var(--color-background)] p-5">
          {!skills?.available ? (
            <div className="surface-card p-6 text-center text-[14px] text-text-muted">
              Skills library is currently unavailable or loading.
            </div>
          ) : filteredDomains.length === 0 ? (
            <div className="surface-card p-6 text-center text-[14px] text-text-muted">
              No skills match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredDomains.map((d) => (
              <section key={d.id} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-divider pb-1.5">
                  <h3 className="text-[13px] font-semibold uppercase tracking-wider text-heading">
                    {domainTitle(d.id, d.label)}
                  </h3>
                  <span className="font-mono text-[12px] tabular-nums text-text-muted">
                    {d.skills.length} skills
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {d.skills.map((s) => (
                    <div key={s.path} className="surface-card flex flex-col p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-mono text-[13px] font-semibold text-heading" title={s.name}>
                          {s.name}
                        </div>
                        {s.references.length > 0 && (
                          <span className="status-badge status-neutral shrink-0 tabular-nums">
                            {s.references.length} refs
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-text-secondary">
                        {s.description}
                      </p>
                      {s.references.length > 0 && (
                        <details className="group mt-2.5 border-t border-divider pt-2">
                          <summary className="flex cursor-pointer list-none items-center gap-1 text-[12px] font-medium text-primary select-none">
                            <IconChevronDown className="h-3.5 w-3.5 transition-transform duration-fast group-open:rotate-180" />
                            <span>View references</span>
                          </summary>
                          <ul className="mt-1.5 space-y-1">
                            {s.references.map((r) => (
                              <li
                                key={r}
                                className="flex items-center gap-1.5 truncate font-mono text-[12px] text-text-muted"
                              >
                                <IconFileText className="h-3.5 w-3.5 shrink-0 text-text-muted" />
                                <span className="truncate" title={r}>
                                  {r}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
