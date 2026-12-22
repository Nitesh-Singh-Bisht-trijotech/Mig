import { useEffect, useRef, useState } from 'react';
import {
  IconBookOpen,
  IconCheck,
  IconChevronDown,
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
        <div
          key={c.id}
          className="flex items-center gap-1 rounded border border-nav-indicator bg-nav-deep px-2 py-1.5"
        >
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
            className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-white outline-none placeholder:text-nav-icon/70"
          />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => commitRename(c.id)}
            aria-label="Save name"
            title="Save"
            className="rounded p-1 text-emerald-300 transition-colors duration-fast hover:bg-nav-hover"
          >
            <IconCheck className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setEditingId(null)}
            aria-label="Cancel rename"
            title="Cancel"
            className="rounded p-1 text-nav-icon transition-colors duration-fast hover:bg-nav-hover hover:text-white"
          >
            <IconX className="h-3.5 w-3.5" />
          </button>
        </div>
      );
    }

    if (isConfirmingDelete) {
      return (
        <div
          key={c.id}
          className="flex items-center justify-between gap-2 rounded border border-red-400/50 bg-red-950/60 px-2.5 py-1.5 text-[12px]"
        >
          <span className="truncate font-medium text-red-200">Delete chat?</span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteId(null);
                onDelete(c.id);
              }}
              className="rounded bg-[var(--color-error)] px-2 py-0.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(null)}
              className="rounded border border-white/20 bg-nav-deep px-2 py-0.5 text-[12px] text-white hover:bg-nav-hover"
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
        className={`group relative flex items-center rounded transition-colors duration-fast ${
          isActive
            ? 'bg-nav-selected text-white'
            : 'text-white/90 hover:bg-nav-hover hover:text-white'
        }`}
      >
        {isActive && (
          <span
            className="absolute left-0 top-1 bottom-1 w-[3px] rounded-r bg-nav-indicator"
            aria-hidden
          />
        )}
        <button
          type="button"
          onClick={() => {
            onSelect(c.id);
            onClose();
          }}
          title={`${c.title} · ${formatRelative(c.updated)}`}
          className="flex min-w-0 flex-1 items-center gap-2.5 py-2 pl-3 pr-1 text-left focus-visible:outline-offset-[-2px]"
        >
          {c.running ? (
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-nav-indicator motion-safe:animate-pulse"
              title="Running"
            />
          ) : c.pinned ? (
            <IconPin className="h-[18px] w-[18px] shrink-0 text-nav-indicator" />
          ) : (
            <IconMessageSquare className="h-[18px] w-[18px] shrink-0 text-nav-icon" />
          )}
          <span className={`min-w-0 flex-1 truncate text-[13px] ${isActive ? 'font-medium text-white' : 'font-normal'}`}>
            {c.title}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5 pr-1 opacity-0 transition-opacity duration-fast focus-within:opacity-100 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onPin(c.id, !c.pinned)}
            className={`rounded p-1 transition-colors duration-fast hover:bg-nav-deep ${
              c.pinned ? 'text-nav-indicator' : 'text-nav-icon hover:text-white'
            }`}
            title={c.pinned ? 'Unpin' : 'Pin'}
            aria-label={`${c.pinned ? 'Unpin' : 'Pin'} ${c.title}`}
          >
            <IconPin className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => startRename(c)}
            className="rounded p-1 text-nav-icon transition-colors duration-fast hover:bg-nav-deep hover:text-white"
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
            className="rounded p-1 text-nav-icon transition-colors duration-fast hover:bg-red-900/60 hover:text-red-200"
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
          className="modal-backdrop fixed inset-0 z-20 animate-fade-in md:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-[17.5rem] flex-col border-r border-nav-dark bg-nav text-nav-text transition-all duration-normal md:static ${
          open ? 'translate-x-0 shadow-dialog' : '-translate-x-full'
        } ${
          desktopOpen
            ? 'md:w-[17.5rem] md:translate-x-0 md:opacity-100'
            : 'md:w-0 md:overflow-hidden md:border-r-0 md:opacity-0'
        }`}
      >
        {/* Top Brand & Controls */}
        <div className="space-y-3 border-b border-white/10 p-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <LogoMark onDark className="h-8 w-auto" />
              <div className="min-w-0">
                <div className="truncate text-[15px] font-semibold leading-tight text-white">
                  TrijoTech
                </div>
                <div className="text-[11px] font-medium tracking-wide text-nav-indicator">
                  SAP BW → BDC
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleDesktop}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden h-8 w-8 items-center justify-center rounded text-nav-icon transition-colors duration-fast hover:bg-nav-hover hover:text-white md:inline-flex"
            >
              <IconPanelLeft className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded text-nav-icon transition-colors duration-fast hover:bg-nav-hover hover:text-white md:hidden"
            >
              <IconX className="h-[18px] w-[18px]" />
            </button>
          </div>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={() => {
              onNew();
              onClose();
            }}
            className="btn-primary w-full"
          >
            <IconPlus className="h-4 w-4" />
            <span>New assessment</span>
          </button>

          {/* Project Filter Row */}
          <div className="flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <IconFolder className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-nav-icon" />
              <select
                aria-label="Filter by project"
                value={activeProject ?? ''}
                onChange={(e) => onSelectProject(e.target.value || null)}
                className="h-9 w-full appearance-none truncate rounded border border-white/15 bg-nav-deep pl-8 pr-7 text-[13px] font-medium text-white outline-none transition-colors duration-fast focus:border-nav-indicator"
              >
                <option value="" className="bg-nav-dark text-white">All projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-nav-dark text-white">
                    {p.name}
                  </option>
                ))}
              </select>
              <IconChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-nav-icon" />
            </div>
            {selectedProjectObj && (
              <button
                type="button"
                onClick={() => onEditProject(selectedProjectObj)}
                title={`Edit project "${selectedProjectObj.name}"`}
                aria-label={`Edit project ${selectedProjectObj.name}`}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-white/15 bg-nav-deep text-nav-icon transition-colors duration-fast hover:bg-nav-hover hover:text-white"
              >
                <IconEdit className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onNewProject}
              title="Create project"
              aria-label="Create project"
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded border border-white/15 bg-nav-deep px-2.5 text-[12px] font-medium text-white transition-colors duration-fast hover:bg-nav-hover"
            >
              <IconPlus className="h-3.5 w-3.5 text-nav-icon" />
              <span>Project</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-nav-icon" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search assessments..."
              className="h-9 w-full rounded border border-white/15 bg-nav-deep pl-8 pr-7 text-[13px] text-white placeholder:text-nav-icon/75 outline-none transition-colors duration-fast focus:border-nav-indicator"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-nav-icon hover:text-white"
              >
                <IconX className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Conversations List */}
        <nav className="nav-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-2 py-3" aria-label="Conversations">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[13px] font-medium text-nav-icon">
                {query ? 'No matching assessments' : 'No assessments yet'}
              </p>
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="mt-2 text-[12px] font-medium text-nav-indicator hover:underline"
                >
                  Clear filter
                </button>
              )}
            </div>
          ) : (
            <>
              {pinned.length > 0 && (
                <div className="space-y-0.5">
                  <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-nav-icon">
                    Pinned
                  </div>
                  {pinned.map(renderConvRow)}
                </div>
              )}
              {recent.length > 0 && (
                <div className="space-y-0.5">
                  {pinned.length > 0 && (
                    <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-nav-icon">
                      Recent
                    </div>
                  )}
                  {recent.map(renderConvRow)}
                </div>
              )}
            </>
          )}
        </nav>

        {/* Bottom Navigation Footer */}
        <div className="border-t border-white/10 bg-nav-deep p-2.5">
          <button
            type="button"
            onClick={() => {
              onOpenSkills();
              onClose();
            }}
            className="mb-2 flex h-9 w-full items-center gap-2.5 rounded border border-white/10 bg-nav px-2.5 text-[13px] font-medium text-white transition-colors duration-fast hover:bg-nav-hover"
          >
            <IconBookOpen className="h-[18px] w-[18px] text-nav-indicator" />
            <span className="flex-1 text-left">Skills Library</span>
            <span className="text-[12px] text-nav-icon">Browse</span>
          </button>

          <div className="flex items-center gap-2 px-1">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-white/20 bg-nav-selected text-[12px] font-semibold uppercase text-white">
              {user.username.slice(0, 1)}
            </div>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-white">
              {user.username}
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded text-nav-icon transition-colors duration-fast hover:bg-nav-hover hover:text-white"
            >
              {isDark ? <IconSun className="h-[18px] w-[18px]" /> : <IconMoon className="h-[18px] w-[18px]" />}
            </button>
            <button
              type="button"
              onClick={() => {
                onSettings();
                onClose();
              }}
              title="Settings"
              aria-label="Settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded text-nav-icon transition-colors duration-fast hover:bg-nav-hover hover:text-white"
            >
              <IconSettings className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
