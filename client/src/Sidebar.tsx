import { useEffect, useRef, useState } from 'react';
import {
  IconBookOpen,
  IconCheck,
  IconEdit,
  IconFolder,
  IconMessageSquare,
  IconMoon,
  IconPanelLeft,
  IconPin,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSun,
  IconTrash,
  IconX,
  LogoMark,
} from './icons';
import type { Conv, Project, User } from './types';

type Props = {
  user: User;
  convs: Conv[];
  projects: Project[];
  activeProject: string | null;
  active: string | null;
  open: boolean;
  desktopOpen: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onToggleDesktop: () => void;
  onSelect: (id: string) => void;
  onSelectProject: (id: string | null) => void;
  onNewProject: () => void;
  onEditProject: (project: Project) => void;
  onNew: () => void;
  onRename: (id: string, title: string) => void;
  onPin: (id: string, pinned: boolean) => void;
  onDelete: (id: string) => void;
  onOpenSkills: () => void;
  onSettings: () => void;
  onClose: () => void;
};

function formatRelative(ts: number): string {
  const diff = Math.max(0, Date.now() / 1000 - ts);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(ts * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function Sidebar({
  user,
  convs,
  projects,
  activeProject,
  active,
  open,
  desktopOpen,
  isDark,
  onToggleTheme,
  onToggleDesktop,
  onSelect,
  onSelectProject,
  onNewProject,
  onEditProject,
  onNew,
  onRename,
  onPin,
  onDelete,
  onOpenSkills,
  onSettings,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [editingId]);

  const filtered = convs.filter((c) => {
    if (activeProject && c.project_id !== activeProject) return false;
    if (query.trim() && !c.title.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  const pinned = filtered.filter((c) => Boolean(c.pinned));
  const recent = filtered.filter((c) => !c.pinned);
  const selectedProjectObj = activeProject ? projects.find((p) => p.id === activeProject) ?? null : null;

  function startRename(c: Conv) {
    setConfirmDeleteId(null);
    setEditingId(c.id);
    setDraftTitle(c.title);
  }

  function commitRename(id: string) {
    const next = draftTitle.trim();
    const original = convs.find((c) => c.id === id)?.title;
    setEditingId(null);
    if (next && next !== original) onRename(id, next);
  }

  function renderConvRow(c: Conv) {
    const isActive = c.id === active;
    const isEditing = editingId === c.id;
    const isConfirmingDelete = confirmDeleteId === c.id;

    if (isEditing) {
      return (
        <div key={c.id} className="flex items-center gap-1 rounded-xl border border-accent bg-card px-2 py-1.5 shadow-soft">
          <input
            ref={renameInputRef}
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename(c.id);
              if (e.key === 'Escape') setEditingId(null);
            }}
            onBlur={() => commitRename(c.id)}
            maxLength={80}
            aria-label="Rename conversation"
            className="min-w-0 flex-1 bg-transparent text-xs font-medium text-ink outline-none"
          />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => commitRename(c.id)}
            aria-label="Save name"
            className="rounded p-1 text-success hover:bg-panel"
          >
            <IconCheck className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setEditingId(null)}
            aria-label="Cancel rename"
            className="rounded p-1 text-muted hover:bg-panel hover:text-ink"
          >
            <IconX className="h-3.5 w-3.5" />
          </button>
        </div>
      );
    }

    if (isConfirmingDelete) {
      return (
        <div key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-danger/35 bg-danger/10 px-2.5 py-2 text-xs">
          <span className="truncate font-medium text-danger">Delete chat?</span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteId(null);
                onDelete(c.id);
              }}
              className="rounded-md bg-danger px-2 py-0.5 font-medium text-white hover:opacity-90"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="rounded-md border border-line bg-card px-2 py-0.5 text-ink hover:bg-panel"
            >
              Cancel
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        key={c.id}
        className={`group relative flex items-center rounded-xl transition-colors ${
          isActive
            ? 'bg-card text-ink shadow-soft ring-1 ring-line/80'
            : 'text-ink/85 hover:bg-card/65 hover:text-ink'
        }`}
      >
        {isActive && (
          <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-accent" aria-hidden />
        )}
        <button
          type="button"
          onClick={() => {
            onSelect(c.id);
            onClose();
          }}
          title={`${c.title} · ${formatRelative(c.updated)}`}
          className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-3 pr-1.5 text-left"
        >
          {c.running ? (
            <span className="h-2 w-2 shrink-0 rounded-full bg-accent motion-safe:animate-pulse" title="Running" />
          ) : c.pinned ? (
            <IconPin className="h-3.5 w-3.5 shrink-0 text-accent" />
          ) : (
            <IconMessageSquare className="h-3.5 w-3.5 shrink-0 text-muted/70" />
          )}
          <span className={`min-w-0 flex-1 truncate text-[13px] ${isActive ? 'font-medium' : ''}`}>{c.title}</span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5 pr-1.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onPin(c.id, !c.pinned)}
            className={`rounded-md p-1 transition-colors hover:bg-panel ${c.pinned ? 'text-accent' : 'text-muted hover:text-ink'}`}
            title={c.pinned ? 'Unpin' : 'Pin'}
            aria-label={`${c.pinned ? 'Unpin' : 'Pin'} ${c.title}`}
          >
            <IconPin className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => startRename(c)}
            className="rounded-md p-1 text-muted transition-colors hover:bg-panel hover:text-ink"
            title="Rename"
            aria-label={`Rename ${c.title}`}
          >
            <IconEdit className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setConfirmDeleteId(c.id);
            }}
            className="rounded-md p-1 text-muted transition-colors hover:bg-danger/10 hover:text-danger"
            title="Delete"
            aria-label={`Delete ${c.title}`}
          >
            <IconTrash className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-20 bg-black/45 backdrop-blur-[1px] animate-fade-in md:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-[18rem] flex-col border-r border-line bg-panel transition-all duration-200 md:static ${
          open ? 'translate-x-0 shadow-lift' : '-translate-x-full'
        } ${desktopOpen ? 'md:w-[18rem] md:translate-x-0 md:opacity-100' : 'md:w-0 md:overflow-hidden md:border-r-0 md:opacity-0'}`}
      >
        <div className="space-y-2.5 p-3.5">
          {/* Brand Row */}
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <LogoMark className="h-7 w-7 shrink-0" />
              <div className="min-w-0">
                <div className="truncate font-serif text-[1.08rem] font-semibold leading-tight text-ink">
                  TrijoTech
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-accent">
                  BW → BDC Agent
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleDesktop}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink md:inline-flex"
            >
              <IconPanelLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink md:hidden"
            >
              <IconX className="h-4 w-4" />
            </button>
          </div>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={() => {
              onNew();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2 text-sm font-medium text-white shadow-soft transition-colors hover:bg-accent-hover"
          >
            <IconPlus className="h-4 w-4" />
            <span>New assessment</span>
          </button>

          {/* Project Selector */}
          <div className="flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <IconFolder className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <select
                aria-label="Filter by project"
                value={activeProject ?? ''}
                onChange={(e) => onSelectProject(e.target.value || null)}
                className="w-full appearance-none truncate rounded-lg border border-line bg-card py-1.5 pl-8 pr-6 text-xs font-medium text-ink outline-none transition-colors focus:border-accent"
              >
                <option value="">All projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            {selectedProjectObj && (
              <button
                type="button"
                onClick={() => onEditProject(selectedProjectObj)}
                title={`Edit project "${selectedProjectObj.name}"`}
                aria-label={`Edit project ${selectedProjectObj.name}`}
                className="rounded-lg border border-line bg-card p-1.5 text-muted transition-colors hover:border-accent/40 hover:text-ink"
              >
                <IconEdit className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onNewProject}
              title="Create project"
              aria-label="Create project"
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent/40 hover:bg-bg"
            >
              <IconPlus className="h-3.5 w-3.5" />
              <span>Project</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search assessments..."
              className="w-full rounded-lg border border-line bg-card py-1.5 pl-8 pr-7 text-xs text-ink placeholder:text-muted/75 outline-none transition-colors focus:border-accent"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink"
              >
                <IconX className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Conversations List */}
        <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto px-2.5 py-1" aria-label="Conversations">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-xs font-medium text-muted">
                {query ? 'No matching assessments' : 'No assessments yet'}
              </p>
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="mt-2 text-xs font-medium text-accent hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>
          ) : (
            <>
              {pinned.length > 0 && (
                <div className="space-y-0.5">
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted/80">
                    Pinned
                  </div>
                  {pinned.map(renderConvRow)}
                </div>
              )}
              {recent.length > 0 && (
                <div className="space-y-0.5">
                  {pinned.length > 0 && (
                    <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted/80">
                      Recent
                    </div>
                  )}
                  {recent.map(renderConvRow)}
                </div>
              )}
            </>
          )}
        </nav>

        {/* Footer */}
        <div className="border-t border-line bg-panel/80 p-2.5">
          <button
            type="button"
            onClick={() => {
              onOpenSkills();
              onClose();
            }}
            className="mb-2 flex w-full items-center gap-2 rounded-lg border border-line/80 bg-card/70 px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent/40 hover:bg-card"
          >
            <IconBookOpen className="h-3.5 w-3.5 text-accent" />
            <span className="flex-1 text-left">Skills Library</span>
            <span className="text-[10px] text-muted">Browse</span>
          </button>

          <div className="flex items-center gap-2 px-1">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold uppercase text-accent">
              {user.username.slice(0, 1)}
            </div>
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">{user.username}</span>
            <button
              type="button"
              onClick={onToggleTheme}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink"
            >
              {isDark ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                onSettings();
                onClose();
              }}
              title="Settings"
              aria-label="Settings"
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink"
            >
              <IconSettings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
