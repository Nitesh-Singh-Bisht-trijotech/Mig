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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="skills-modal-title"
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-lift animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line bg-panel/60 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <IconBookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 id="skills-modal-title" className="font-serif text-xl font-semibold text-ink">
                Migration Skills Library
              </h2>
              <p className="text-xs text-muted">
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
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink"
          >
            <IconX className="h-4 w-4" />
          </button>
        </header>

        <div className="space-y-3 border-b border-line bg-surface/60 px-5 py-3">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search skills, SAP topics, or reference files..."
              className="w-full rounded-xl border border-line bg-card py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted/75 outline-none focus:border-accent"
              autoFocus
            />
          </div>

          {domains.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDomain('all')}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  selectedDomain === 'all'
                    ? 'border-accent bg-accent text-white'
                    : 'border-line bg-card text-muted hover:border-accent/40 hover:text-ink'
                }`}
              >
                All ({skills?.total_skills ?? 0})
              </button>
              {domains.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedDomain(d.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    selectedDomain === d.id
                      ? 'border-accent bg-accent text-white'
                      : 'border-line bg-card text-muted hover:border-accent/40 hover:text-ink'
                  }`}
                >
                  {domainTitle(d.id, d.label)} ({d.skills.length})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {!skills?.available ? (
            <div className="rounded-xl border border-line bg-card p-6 text-center text-sm text-muted">
              Skills library is currently unavailable or loading.
            </div>
          ) : filteredDomains.length === 0 ? (
            <div className="rounded-xl border border-line bg-card p-6 text-center text-sm text-muted">
              No skills match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filteredDomains.map((d) => (
              <section key={d.id} className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {domainTitle(d.id, d.label)}
                  </h3>
                  <span className="font-mono text-[11px] text-muted">{d.skills.length} skills</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {d.skills.map((s) => (
                    <div
                      key={s.path}
                      className="flex flex-col rounded-xl border border-line bg-card p-3.5 shadow-soft"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-mono text-xs font-semibold text-ink">{s.name}</div>
                        {s.references.length > 0 && (
                          <span className="shrink-0 rounded-full bg-panel px-2 py-0.5 text-[10px] font-medium text-muted">
                            {s.references.length} refs
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 flex-1 text-xs leading-relaxed text-muted">{s.description}</p>
                      {s.references.length > 0 && (
                        <details className="group mt-2.5 border-t border-line/70 pt-2">
                          <summary className="flex cursor-pointer list-none items-center gap-1 text-[11px] font-medium text-accent select-none">
                            <IconChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" />
                            <span>View references</span>
                          </summary>
                          <ul className="mt-1.5 space-y-1">
                            {s.references.map((r) => (
                              <li key={r} className="flex items-center gap-1.5 truncate font-mono text-[11px] text-muted">
                                <IconFileText className="h-3 w-3 shrink-0 text-muted/70" />
                                <span className="truncate" title={r}>{r}</span>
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
