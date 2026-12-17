import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import Auth from './Auth';
import Chat from './Chat';
import { ProjectDialog, SettingsPanel } from './Dialogs';
import Sidebar from './Sidebar';
import type { AppConfig, Conv, Project, Settings, User } from './types';

const KEY = 'agent-sandbox-settings';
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
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  const [user, setUser] = useState<User | null | undefined>(undefined);   // undefined = still checking
  const [convs, setConvs] = useState<Conv[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [showSettings, setShowSettings] = useState(false);
  const [showProjectDialog, setShowProjectDialog] = useState(false);
  const [nav, setNav] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.config().then(setCfg).catch(() => setError('Cannot reach the server. Is it running?'));
    api.me().then(setUser).catch(() => setUser(null));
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
      api.convs().then((c) => { setConvs(c); setActive((a) => a ?? c[0]?.id ?? null); }).catch(() => undefined);
      api.projects().then(setProjects).catch(() => undefined);
    }
  }, [user]);

  function changeSettings(s: Settings) {
    setSettings(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
  }

  async function newChat() {
    try {
      const c = await api.createConv(activeProject);
      setConvs((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);
      setActive(c.id);
      void refresh();
    } catch (e) { setError((e as Error).message); }
  }
  async function rename(id: string, title: string) {
    try { await api.renameConv(id, title); await refresh(); } catch (e) { setError((e as Error).message); }
  }
  async function pin(id: string, pinned: boolean) {
    try { await api.pinConv(id, pinned); await refresh(); } catch (e) { setError((e as Error).message); }
  }
  async function remove(id: string) {
    try {
      await api.deleteConv(id);
      const rest = await api.convs();
      setConvs(rest);
      if (active === id) setActive(rest[0]?.id ?? null);
    } catch (e) { setError((e as Error).message); }
  }
  async function saveProject(name: string, systemPrompt: string) {
    const p = await api.createProject(name, systemPrompt);
    await refresh();
    setActiveProject(p.id);
    setShowProjectDialog(false);
  }
  async function logout() {
    await api.logout().catch(() => undefined);
    setUser(null); setConvs([]); setProjects([]); setActive(null); setShowSettings(false);
  }

  if (error && !cfg) return <p className="p-6 text-danger" role="alert">{error}</p>;
  if (user === undefined || !cfg) return <p className="p-6 text-muted">Loading...</p>;
  if (!user) return <Auth cfg={cfg} onUser={setUser} />;

  const conv = convs.find((c) => c.id === active);
  return (
    <div className="flex h-full">
      <Sidebar
        user={user}
        convs={convs}
        projects={projects}
        activeProject={activeProject}
        active={active}
        open={nav}
        onSelect={setActive}
        onSelectProject={setActiveProject}
        onNewProject={() => setShowProjectDialog(true)}
        onNew={() => void newChat()}
        onRename={(id, t) => void rename(id, t)}
        onPin={(id, p) => void pin(id, p)}
        onDelete={(id) => void remove(id)}
        onSettings={() => setShowSettings(true)}
        onClose={() => setNav(false)}
      />
      <main className="min-w-0 flex-1">
        {conv ? (
          <Chat
            key={conv.id}
            conv={conv}
            cfg={cfg}
            settings={settings}
            onChangeSettings={changeSettings}
            onChanged={() => void refresh()}
            onSelectConv={(id) => { void refresh(); setActive(id); }}
            onMenu={() => setNav(true)}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
            <button onClick={() => setNav(true)} className="rounded-md px-2 py-1 hover:bg-panel md:hidden">Menu</button>
            <span className="rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
              SAP BW → SAP Business Data Cloud
            </span>
            <h1 className="font-serif text-3xl font-semibold">Start a migration assessment</h1>
            <p className="max-w-md text-muted">
              Evaluate your BW release, compare BDC routes, analyze uploaded object inventories, and generate grounded migration and validation plans.
            </p>
            <button onClick={() => void newChat()} className="rounded-lg bg-accent px-5 py-2.5 font-medium text-white">New assessment</button>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          </div>
        )}
      </main>
      {showSettings && <SettingsPanel settings={settings} cfg={cfg} username={user.username} onChange={changeSettings}
        onLogout={() => void logout()} onClose={() => setShowSettings(false)} />}
      {showProjectDialog && <ProjectDialog onSave={saveProject} onClose={() => setShowProjectDialog(false)} />}
    </div>
  );
}
