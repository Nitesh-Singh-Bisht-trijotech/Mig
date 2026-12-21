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

  return (
    <div className="relative flex min-h-full bg-[var(--color-background)]">
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        className="btn-icon absolute right-4 top-4 z-10 h-9 w-9"
      >
        {isDark ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
      </button>

      {/* Left Dark Teal Brand Panel (desktop) */}
      <aside className="relative hidden w-[46%] max-w-xl flex-col justify-between overflow-hidden border-r border-nav-dark bg-nav p-10 text-nav-text lg:flex">
        <div className="relative z-10 flex items-center gap-3">
          <LogoMark className="h-9 w-9 shrink-0" />
          <div>
            <div className="text-[18px] font-semibold leading-tight tracking-tight text-white">
              TrijoTech Migration
            </div>
            <div className="text-[12px] font-medium text-nav-icon">
              SAP BW → Business Data Cloud
            </div>
          </div>
        </div>

        <div className="relative z-10 my-auto py-8">
          <span className="inline-flex items-center gap-1.5 rounded border border-nav-indicator bg-nav-deep px-2.5 py-1 text-[12px] font-medium text-nav-indicator">
            AI Migration Architect
          </span>
          <h1 className="mt-4 text-[26px] font-semibold leading-[1.3] tracking-tight text-white">
            Plan your move from SAP BW to BDC with clarity and proof.
          </h1>
          <p className="mt-3 max-w-md text-[14px] leading-relaxed text-nav-icon">
            Assess releases, compare target architectures, inspect uploaded object inventories, and generate structured Datasphere deliverables in one focused workspace.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {HIGHLIGHTS.map((h) => {
              const Icon = h.icon;
              return (
                <div
                  key={h.title}
                  className="rounded-lg border border-white/10 bg-nav-deep p-4"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded bg-nav-hover text-nav-indicator">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="mt-2.5 text-[14px] font-semibold text-white">{h.title}</div>
                  <p className="mt-1 text-[12px] leading-relaxed text-nav-icon">{h.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-[12px] text-nav-icon tabular-nums">
          <span>
            Sandbox: <span className="font-mono font-medium text-white">{cfg.backend}</span>
          </span>
          <span>
            Max upload: <span className="font-mono font-medium text-white">{cfg.max_upload_mb} MB</span>
          </span>
        </div>
      </aside>

      {/* Right Sign-in Surface */}
      <main className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[400px] animate-slide-up">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <LogoMark className="h-8 w-8 shrink-0" />
            <div>
              <div className="text-[16px] font-semibold leading-tight text-heading">
                TrijoTech Migration
              </div>
              <div className="text-[12px] font-medium text-text-muted">SAP BW → BDC</div>
            </div>
          </div>

          <div className="surface-card p-6 sm:p-7">
            <h2 className="text-[20px] font-semibold leading-snug text-heading">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-[14px] text-text-secondary">
              {mode === 'login'
                ? 'Sign in to access your migration assessments and deliverables.'
                : 'Start assessing your SAP BW landscape and BDC target routes.'}
            </p>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="auth-username" className="form-label">
                  Username <span className="text-[var(--color-error)]" aria-hidden="true">*</span>
                </label>
                <input
                  id="auth-username"
                  className="form-control"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="Enter your username"
                  required
                  minLength={3}
                  autoFocus
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="form-label">
                  Password <span className="text-[var(--color-error)]" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    className="form-control pr-10"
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
                    title={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-text-muted transition-colors duration-fast hover:bg-neutral-bg hover:text-ink"
                  >
                    {showPw ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === 'register' && (
                  <span className="form-helper">Must be at least 8 characters.</span>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded border border-[var(--color-error)]/30 bg-status-error-bg px-3 py-2 text-[13px] text-[var(--color-error-text)]"
                >
                  <IconAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-primary h-10 w-full text-[14px]"
              >
                {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            {cfg.allow_registration && (
              <div className="mt-5 border-t border-divider pt-4 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login');
                    setError('');
                  }}
                  className="text-[13px] text-text-secondary transition-colors duration-fast hover:text-primary"
                >
                  {mode === 'login' ? (
                    <>
                      New here?{' '}
                      <span className="font-medium text-primary underline underline-offset-2">
                        Create an account
                      </span>
                    </>
                  ) : (
                    <>
                      Already have an account?{' '}
                      <span className="font-medium text-primary underline underline-offset-2">
                        Sign in
                      </span>
                    </>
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
