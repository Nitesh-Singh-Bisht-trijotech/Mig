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
  const [active, setActive] = useState<string | null>(null);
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
        setActive((a) => a ?? c[0]?.id ?? null);
      }).catch(() => undefined);
      api.projects().then(setProjects).catch(() => undefined);
    }
  }, [user]);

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
    setShowSettings(false);
  }

  if (error && !cfg) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <LogoMark className="h-10 w-10" />
        <p className="font-serif text-xl font-semibold text-ink">Connection unavailable</p>
        <p className="max-w-sm text-sm text-danger" role="alert">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-1 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Retry
        </button>
      </div>
    );
  }

  if (user === undefined || !cfg) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-bg text-muted">
        <LogoMark className="h-10 w-10 animate-pulse" />
        <p className="text-sm font-medium">Loading workspace...</p>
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
          <div className="relative flex h-full flex-col items-center justify-center gap-5 p-6 text-center">
            <div className="bg-editorial-dots pointer-events-none absolute inset-0 opacity-60" />
            <button
              type="button"
              onClick={() => setNav(true)}
              aria-label="Open menu"
              className="absolute left-4 top-4 rounded-lg border border-line bg-card p-2 text-ink hover:bg-panel md:hidden"
            >
              <IconMenu className="h-4 w-4" />
            </button>
            <div className="relative z-10 flex flex-col items-center gap-4 animate-slide-up">
              <LogoMark className="h-12 w-12 shadow-soft" />
              <span className="rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
                SAP BW → SAP Business Data Cloud
              </span>
              <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-4xl">
                Start a migration assessment
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-muted">
                Evaluate your BW release, compare BDC routes, analyze uploaded object inventories, and generate grounded migration and validation plans.
              </p>
              <button
                type="button"
                onClick={() => void newChat()}
                className="mt-1 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-accent-hover"
              >
                <IconPlus className="h-4 w-4" />
                <span>New assessment</span>
              </button>
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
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
