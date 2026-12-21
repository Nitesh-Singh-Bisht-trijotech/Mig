import { FormEvent, useState } from 'react';
import { api } from './api';
import {
  IconAlertTriangle,
  IconCompass,
  IconDatabase,
  IconEye,
  IconEyeOff,
  IconLayers,
  IconMoon,
  IconShield,
  IconSun,
  LogoMark,
} from './icons';
import type { AppConfig, User } from './types';

type Props = {
  cfg: AppConfig;
  isDark: boolean;
  onToggleTheme: () => void;
  onUser: (u: User) => void;
};

const HIGHLIGHTS = [
  {
    icon: IconCompass,
    title: 'Grounded route decisions',
    desc: 'Compare Lift/Shift/Innovate, Native Datasphere Rebuild, and Preserve & Integrate with release floors.',
  },
  {
    icon: IconLayers,
    title: 'Automated CSN generation',
    desc: 'Turn BW metadata ZIP exports into typed Datasphere CSN folders, manifests, and gap reports.',
  },
  {
    icon: IconDatabase,
    title: 'Domain specialist agents',
    desc: 'Backed by curated BW, BDC, and Migration skills libraries with verifiable SAP Note references.',
  },
  {
    icon: IconShield,
    title: 'Safe sandboxed analysis',
    desc: 'Isolated execution with optional command approvals—never mutates production systems.',
  },
];

export default function Auth({ cfg, isDark, onToggleTheme, onUser }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onUser(await (mode === 'login' ? api.login : api.register)(username.trim(), password));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const field =
    'w-full rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none transition-colors focus:border-accent focus:bg-card focus:ring-2 focus:ring-accent/15';

  return (
    <div className="relative flex min-h-full bg-bg">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-card/80 text-muted backdrop-blur transition-colors hover:border-accent/40 hover:text-ink"
      >
        {isDark ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
      </button>

      {/* Left Editorial Brand Showcase (desktop) */}
      <aside className="relative hidden w-[48%] max-w-2xl flex-col justify-between overflow-hidden border-r border-line bg-panel p-10 lg:flex">
        <div className="bg-editorial-dots pointer-events-none absolute inset-0 opacity-70" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <LogoMark className="h-9 w-9 shrink-0 shadow-soft" />
          <div>
            <div className="font-serif text-xl font-semibold leading-tight text-ink">TrijoTech Migration</div>
            <div className="text-xs font-medium tracking-wide text-muted">SAP BW → Business Data Cloud</div>
          </div>
        </div>

        <div className="relative z-10 my-auto py-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
            AI Migration Architect
          </span>
          <h1 className="mt-4 font-serif text-4xl font-medium leading-[1.15] tracking-tight text-ink">
            Plan your move from SAP BW to BDC with clarity and proof.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
            Assess releases, compare target architectures, inspect uploaded object inventories, and generate structured Datasphere deliverables in one focused workspace.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {HIGHLIGHTS.map((h) => {
              const Icon = h.icon;
              return (
                <div key={h.title} className="rounded-xl border border-line/80 bg-card/75 p-4 backdrop-blur-sm">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="mt-2.5 text-sm font-semibold text-ink">{h.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{h.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-muted">
          <span>Sandbox: <span className="font-mono text-ink">{cfg.backend}</span></span>
          <span>Max upload: <span className="font-mono text-ink">{cfg.max_upload_mb} MB</span></span>
        </div>
      </aside>

      {/* Right Auth Card */}
      <main className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm animate-slide-up">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <LogoMark className="h-8 w-8 shrink-0" />
            <div>
              <div className="font-serif text-lg font-semibold leading-tight text-ink">TrijoTech Migration</div>
              <div className="text-[11px] font-medium text-muted">SAP BW → BDC</div>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-card p-6 shadow-lift sm:p-7">
            <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {mode === 'login'
                ? 'Sign in to access your migration assessments and deliverables.'
                : 'Start assessing your SAP BW landscape and BDC target routes.'}
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-ink">Username</span>
                <input
                  className={field}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="Enter your username"
                  required
                  minLength={3}
                  autoFocus
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-ink">Password</span>
                <div className="relative">
                  <input
                    className={`${field} pr-10`}
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="Enter your password"
                    required
                    minLength={8}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition-colors hover:text-ink"
                  >
                    {showPw ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === 'register' && (
                  <span className="mt-1 block text-xs text-muted">Must be at least 8 characters.</span>
                )}
              </label>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
                >
                  <IconAlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                disabled={busy}
                className="w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            {cfg.allow_registration && (
              <div className="mt-5 border-t border-line pt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login');
                    setError('');
                  }}
                  className="text-xs font-medium text-muted transition-colors hover:text-accent"
                >
                  {mode === 'login' ? (
                    <>New here? <span className="text-accent underline underline-offset-2">Create an account</span></>
                  ) : (
                    <>Already have an account? <span className="text-accent underline underline-offset-2">Sign in</span></>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
