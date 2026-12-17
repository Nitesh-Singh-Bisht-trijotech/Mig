import { useState } from 'react';
import type { Conv, Project, User } from './types';

type Props = {
  user: User;
  convs: Conv[];
  projects: Project[];
  activeProject: string | null;
  active: string | null;
  open: boolean;
  onSelect: (id: string) => void;
  onSelectProject: (id: string | null) => void;
  onNewProject: () => void;
  onNew: () => void;
  onRename: (id: string, title: string) => void;
  onPin: (id: string, pinned: boolean) => void;
  onDelete: (id: string) => void;
  onSettings: () => void;
  onClose: () => void;
};

export default function Sidebar({
  user,
  convs,
  projects,
  activeProject,
  active,
  open,
  onSelect,
  onSelectProject,
  onNewProject,
  onNew,
  onRename,
  onPin,
  onDelete,
  onSettings,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const filtered = convs.filter((c) => {
    if (activeProject && c.project_id !== activeProject) return false;
    if (query.trim() && !c.title.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <>
      {open && <div className="fixed inset-0 z-20 bg-black/40 md:hidden" onClick={onClose} aria-hidden />}
      <aside className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-line bg-panel transition-transform md:static md:translate-x-0 ${open ? '' : '-translate-x-full'}`}>
        <div className="space-y-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="font-serif text-xl font-semibold">TrijoTech Migration</div>
            <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
              BW → BDC
            </span>
          </div>
          <button onClick={() => { onNew(); onClose(); }} className="w-full rounded-lg bg-accent px-3 py-2 font-medium text-white">
            New assessment
          </button>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Filter by project"
              value={activeProject ?? ''}
              onChange={(e) => onSelectProject(e.target.value || null)}
              className="min-w-0 flex-1 rounded-lg border border-line bg-card px-2 py-1.5 text-xs"
            >
              <option value="">All chats</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button type="button" onClick={onNewProject} className="rounded-lg border border-line bg-card px-2 py-1.5 text-xs hover:bg-bg" title="Create project">
              + Project
            </button>
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search assessments..."
            className="w-full rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs outline-none focus:border-accent"
          />
        </div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2" aria-label="Conversations">
          {filtered.length === 0 && <p className="px-2 py-3 text-sm text-muted">No conversations found.</p>}
          {filtered.map((c) => (
            <div key={c.id} className={`group flex items-center rounded-lg ${c.id === active ? 'bg-card' : 'hover:bg-card/60'}`}>
              <button onClick={() => { onSelect(c.id); onClose(); }} className="flex min-w-0 flex-1 items-center gap-1.5 truncate px-3 py-2 text-left text-sm" title={c.title}>
                {c.running && <span className="h-2 w-2 shrink-0 rounded-full bg-accent animate-pulse" title="Running" />}
                <span className="truncate">{c.pinned ? '📌 ' : ''}{c.title}</span>
              </button>
              <button
                onClick={() => onPin(c.id, !c.pinned)}
                className="px-1 text-xs text-muted opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100"
                title={c.pinned ? 'Unpin' : 'Pin'}
                aria-label={`Pin ${c.title}`}
              >
                {c.pinned ? '★' : '☆'}
              </button>
              <button
                onClick={() => {
                  const next = prompt('Rename conversation', c.title);
                  if (next && next.trim()) onRename(c.id, next.trim());
                }}
                className="px-1 text-xs text-muted opacity-0 hover:text-ink focus:opacity-100 group-hover:opacity-100"
                title="Rename"
                aria-label={`Rename ${c.title}`}
              >
                ✎
              </button>
              <button onClick={() => { if (confirm(`Delete "${c.title}" and its files?`)) onDelete(c.id); }}
                className="px-2 text-muted opacity-0 hover:text-danger focus:opacity-100 group-hover:opacity-100"
                aria-label={`Delete ${c.title}`}>
                &times;
              </button>
            </div>
          ))}
        </nav>
        <div className="flex items-center justify-between border-t border-line p-3 text-sm">
          <span className="truncate text-muted">{user.username}</span>
          <button onClick={onSettings} className="rounded-md px-2 py-1 hover:bg-card">Settings</button>
        </div>
      </aside>
    </>
  );
}
