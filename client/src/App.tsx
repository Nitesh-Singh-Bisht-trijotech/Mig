import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import Auth from './Auth';
import Chat from './Chat';
import { ProjectDialog, SettingsPanel } from './Dialogs';
import { IconMenu, IconPlus, LogoMark } from './icons';
import Sidebar from './Sidebar';
import SkillsModal from './SkillsModal';
import { useTheme } from './theme';
import { ToastStack, useToasts } from './Toast';
import type { AppConfig, Conv, Project, Settings, SkillsSummary, User } from './types';

const KEY = 'agent-sandbox-settings';
const SIDEBAR_KEY = 'agent-sandbox-sidebar-open';
const FILES_KEY = 'agent-sandbox-files-open';
const ACTIVE_CONV_KEY = 'agent-sandbox-active-conv';

function loadActiveConv(): string | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('c');
    if (fromUrl) return fromUrl;
    return localStorage.getItem(ACTIVE_CONV_KEY) || null;
  } catch {
    return null;
  }
}

function saveActiveConv(id: string | null) {
  try {
    if (id) localStorage.setItem(ACTIVE_CONV_KEY, id);
    else localStorage.removeItem(ACTIVE_CONV_KEY);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('c', id);
    else url.searchParams.delete('c');
    if (url.href !== window.location.href) {
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch {
    /* storage/history blocked */
  }
}

function loadBool(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    /* storage blocked */
  }
  return fallback;
}

function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '');
    return {
      approve: Boolean(s.approve),
      maxSteps: Number.isFinite(s.maxSteps) && s.maxSteps !== 25 ? s.maxSteps : 0,
      model: typeof s.model === 'string' ? s.model : '',
      thinking: Boolean(s.thinking),
    };
  } catch {
    return { approve: false, maxSteps: 0, model: '', thinking: false };
  }
}

export default function App() {
  const { theme, isDark, setTheme, toggleTheme } = useTheme();
  const { toasts, pushToast, dismiss } = useToasts();
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [convs, setConvs] = useState<Conv[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [skillsSummary, setSkillsSummary] = useState<SkillsSummary | null>(null);
  const [activeProject, setActiveProject] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(loadActiveConv);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [showSkills, setShowSkills] = useState<{ open: boolean; domain?: string | null }>({ open: false });
  const [projectDialog, setProjectDialog] = useState<{ open: boolean; project?: Project | null }>({ open: false });
  const [nav, setNav] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() => loadBool(SIDEBAR_KEY, true));
  const [desktopFilesOpen, setDesktopFilesOpen] = useState(() => loadBool(FILES_KEY, true));
  const [error, setError] = useState('');

  useEffect(() => {
    api.config().then(setCfg).catch(() => setError('Cannot reach the server. Is it running?'));
    api.me().then(setUser).catch(() => setUser(null));
    api.skills().then(setSkillsSummary).catch(() => undefined);
  }, []);

  const refresh = useCallback(async () => {
    try {
      setConvs(await api.convs());
    } catch { /* signed out; the auth screen handles it */ }
    try {
      setProjects(await api.projects());
    } catch { /* ignore if projects endpoint unavailable */ }
  }, []);

  useEffect(() => {
    if (user) {
      api.convs().then((c) => {
        setConvs(c);
        setActive((a) => {
          const candidate = a ?? loadActiveConv();
          if (candidate && c.some((x) => x.id === candidate)) return candidate;
          const fallback = c[0]?.id ?? null;
          saveActiveConv(fallback);
          return fallback;
        });
      }).catch(() => undefined);
      api.projects().then(setProjects).catch(() => undefined);
    }
  }, [user]);

  useEffect(() => {
    if (user && active && convs.some((x) => x.id === active)) {
      saveActiveConv(active);
    }
  }, [user, convs, active]);

  function changeSettings(s: Settings) {
    setSettings(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
  }

  function toggleDesktopSidebar() {
    setDesktopSidebarOpen((v) => {
      const next = !v;
      try { localStorage.setItem(SIDEBAR_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  }

  function toggleDesktopFiles() {
    setDesktopFilesOpen((v) => {
      const next = !v;
      try { localStorage.setItem(FILES_KEY, String(next)); } catch { /* ignore */ }
      return next;
    });
  }

  async function newChat() {
    try {
      const c = await api.createConv(activeProject);
      setConvs((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);
      setActive(c.id);
      void refresh();
    } catch (e) {
      pushToast((e as Error).message, 'error');
    }
  }

  async function rename(id: string, title: string) {
    try {
      await api.renameConv(id, title);
      await refresh();
      pushToast('Assessment renamed', 'success');
    } catch (e) {
      pushToast((e as Error).message, 'error');
    }
  }

  async function pin(id: string, pinned: boolean) {
    try {
      await api.pinConv(id, pinned);
      await refresh();
      pushToast(pinned ? 'Assessment pinned' : 'Assessment unpinned', 'info');
    } catch (e) {
      pushToast((e as Error).message, 'error');
    }
  }

  async function remove(id: string) {
    try {
      await api.deleteConv(id);
      const rest = await api.convs();
      setConvs(rest);
      if (active === id) setActive(rest[0]?.id ?? null);
      pushToast('Assessment deleted', 'info');
    } catch (e) {
      pushToast((e as Error).message, 'error');
    }
  }

  async function saveProject(name: string, systemPrompt: string) {
    if (projectDialog.project) {
      await api.updateProject(projectDialog.project.id, { name, system_prompt: systemPrompt });
      await refresh();
      setProjectDialog({ open: false });
      pushToast('Project updated', 'success');
      return;
    }
    const p = await api.createProject(name, systemPrompt);
    await refresh();
    setActiveProject(p.id);
    setProjectDialog({ open: false });
    pushToast(`Created project "${p.name}"`, 'success');
  }

  async function deleteProject(pid: string) {
    await api.deleteProject(pid);
    if (activeProject === pid) setActiveProject(null);
    await refresh();
    setProjectDialog({ open: false });
    pushToast('Project deleted', 'info');
  }

  async function logout() {
    await api.logout().catch(() => undefined);
    setUser(null);
    setConvs([]);
    setProjects([]);
    setActive(null);
    setActiveProject(null);
    saveActiveConv(null);
    setShowSettings(false);
  }

  if (error && !cfg) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-[var(--color-background)] p-6 text-center">
        <div className="surface-card flex max-w-md flex-col items-center gap-3 p-6">
          <LogoMark className="h-12 w-auto" />
          <h1 className="text-[20px] font-semibold text-heading">Connection unavailable</h1>
          <p className="text-[14px] text-[var(--color-error)]" role="alert">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary mt-1"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (user === undefined || !cfg) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-[var(--color-background)] text-text-muted">
        <LogoMark className="h-12 w-auto motion-safe:animate-pulse" />
        <p className="text-[14px] font-medium">Loading workspace...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Auth cfg={cfg} isDark={isDark} onToggleTheme={toggleTheme} onUser={setUser} />
        <ToastStack toasts={toasts} onDismiss={dismiss} />
      </>
    );
  }

  const conv = convs.find((c) => c.id === active);
  const convProject = conv?.project_id ? projects.find((p) => p.id === conv.project_id) ?? null : null;

  return (
    <div className="flex h-full overflow-hidden bg-bg">
      <Sidebar
        user={user}
        convs={convs}
        projects={projects}
        activeProject={activeProject}
        active={active}
        open={nav}
        desktopOpen={desktopSidebarOpen}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onToggleDesktop={toggleDesktopSidebar}
        onSelect={setActive}
        onSelectProject={setActiveProject}
        onNewProject={() => setProjectDialog({ open: true, project: null })}
        onEditProject={(project) => setProjectDialog({ open: true, project })}
        onNew={() => void newChat()}
        onRename={(id, t) => void rename(id, t)}
        onPin={(id, p) => void pin(id, p)}
        onDelete={(id) => void remove(id)}
        onOpenSkills={() => setShowSkills({ open: true, domain: 'all' })}
        onSettings={() => setShowSettings(true)}
        onClose={() => setNav(false)}
      />

      <main className="min-w-0 flex-1">
        {conv ? (
          <Chat
            key={conv.id}
            conv={conv}
            projectName={convProject?.name ?? null}
            cfg={cfg}
            settings={settings}
            skillsSummary={skillsSummary}
            desktopSidebarOpen={desktopSidebarOpen}
            desktopFilesOpen={desktopFilesOpen}
            onToggleDesktopSidebar={toggleDesktopSidebar}
            onToggleDesktopFiles={toggleDesktopFiles}
            onChangeSettings={changeSettings}
            onChanged={() => void refresh()}
            onSelectConv={(id) => {
              void refresh();
              setActive(id);
            }}
            onOpenSkills={(domain) => setShowSkills({ open: true, domain: domain ?? 'all' })}
            onToast={pushToast}
            onMenu={() => setNav(true)}
          />
        ) : (
          <div className="relative flex h-full flex-col items-center justify-center gap-4 bg-[var(--color-background)] p-6 text-center">
            <button
              type="button"
              onClick={() => setNav(true)}
              aria-label="Open menu"
              className="btn-icon absolute left-4 top-4 h-9 w-9 md:hidden"
            >
              <IconMenu className="h-4 w-4" />
            </button>
            <div className="surface-card relative z-10 flex max-w-lg flex-col items-center gap-4 p-8 animate-slide-up">
              <LogoMark className="h-14 w-auto" />
              <span className="status-badge status-info border border-primary-border">
                SAP BW → SAP Business Data Cloud
              </span>
              <h1 className="text-[22px] font-semibold leading-snug text-heading">
                Start a migration assessment
              </h1>
              <p className="text-[14px] leading-relaxed text-text-secondary">
                Evaluate your BW release, compare BDC routes, analyze uploaded object inventories, and generate grounded migration and validation plans.
              </p>
              <button
                type="button"
                onClick={() => void newChat()}
                className="btn-primary h-10 px-5 text-[14px]"
              >
                <IconPlus className="h-4 w-4" />
                <span>New assessment</span>
              </button>
              {error && <p role="alert" className="text-[13px] text-[var(--color-error)]">{error}</p>}
            </div>
          </div>
        )}
      </main>

      {showSettings && (
        <SettingsPanel
          settings={settings}
          cfg={cfg}
          username={user.username}
          theme={theme}
          onChangeTheme={setTheme}
          onChange={changeSettings}
          onToast={pushToast}
          onLogout={() => void logout()}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showSkills.open && (
        <SkillsModal
          skills={skillsSummary}
          initialDomain={showSkills.domain}
          onClose={() => setShowSkills({ open: false })}
        />
      )}

      {projectDialog.open && (
        <ProjectDialog
          project={projectDialog.project}
          onSave={saveProject}
          onDelete={projectDialog.project ? () => deleteProject(projectDialog.project!.id) : undefined}
          onClose={() => setProjectDialog({ open: false })}
        />
      )}

      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
