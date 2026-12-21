import { useEffect, useState } from 'react';
import { api } from './api';
import {
  IconActivity,
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconLogOut,
  IconMonitor,
  IconMoon,
  IconShield,
  IconSun,
  IconTrash,
  IconX,
} from './icons';
import type { ThemePref } from './theme';
import type {
  Approval,
  AppConfig,
  MetricsSummary,
  Project,
  Settings,
  UsageSummary,
  UserPreferences,
} from './types';

export function ApprovalDialog({
  approval,
  onAnswer,
}: {
  approval: Approval;
  onAnswer: (ok: boolean, scope?: 'once' | 'session' | 'always') => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copyCmd() {
    try {
      await navigator.clipboard.writeText(approval.command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approve-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-line bg-bg p-5 shadow-lift animate-slide-up">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warn/15 text-warn">
            <IconShield className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="approve-title" className="font-serif text-xl font-semibold text-ink">
              Run this sandbox command?
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Review the command before allowing the agent to execute it inside the isolated sandbox.
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-line bg-[#0d1117] text-[#e6edf3]">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] text-white/60">
            <span className="font-mono uppercase tracking-wider">shell</span>
            <button
              type="button"
              onClick={() => void copyCmd()}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-white/10 hover:text-white"
            >
              {copied ? <IconCheck className="h-3 w-3 text-emerald-400" /> : <IconCopy className="h-3 w-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words p-3 font-mono text-xs leading-relaxed">
            {approval.command}
          </pre>
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={() => onAnswer(false)}
            className="rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-panel"
          >
            Deny
          </button>
          <button
            type="button"
            onClick={() => onAnswer(true, 'session')}
            className="rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-panel"
          >
            Allow for chat
          </button>
          <button
            type="button"
            onClick={() => onAnswer(true, 'always')}
            className="rounded-xl border border-accent/35 bg-accent/10 px-3.5 py-2 text-xs font-semibold text-accent transition-colors hover:bg-accent/20"
          >
            Auto-approve always
          </button>
          <button
            type="button"
            onClick={() => onAnswer(true, 'once')}
            className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-soft transition-colors hover:bg-accent-hover"
          >
            Allow once
          </button>
        </div>
      </div>
    </div>
  );
}

type SettingsTab = 'general' | 'instructions' | 'metrics';

type SettingsProps = {
  settings: Settings;
  cfg: AppConfig;
  username: string;
  theme: ThemePref;
  onChangeTheme: (t: ThemePref) => void;
  onChange: (s: Settings) => void;
  onToast?: (msg: string, tone?: 'info' | 'success' | 'error') => void;
  onLogout: () => void;
  onClose: () => void;
};

export function SettingsPanel({
  settings,
  cfg,
  username,
  theme,
  onChangeTheme,
  onChange,
  onToast,
  onLogout,
  onClose,
}: SettingsProps) {
  const cap = cfg.max_steps_cap;
  const [tab, setTab] = useState<SettingsTab>('general');
  const [prefs, setPrefs] = useState<UserPreferences>({ custom_instructions: '', memory: '' });
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [metrics, setMetrics] = useState<MetricsSummary | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.preferences().then(setPrefs).catch(() => undefined);
    api.usage().then(setUsage).catch(() => undefined);
    api.metrics().then(setMetrics).catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function savePrefs() {
    setSaving(true);
    try {
      await api.savePreferences(prefs);
      setSaved(true);
      onToast?.('Instructions & memory saved', 'success');
      setTimeout(() => setSaved(false), 1800);
    } catch (e) {
      onToast?.((e as Error).message || 'Failed to save preferences', 'error');
    } finally {
      setSaving(false);
    }
  }

  const themeOptions: { value: ThemePref; label: string; icon: typeof IconSun }[] = [
    { value: 'light', label: 'Light', icon: IconSun },
    { value: 'dark', label: 'Dark', icon: IconMoon },
    { value: 'system', label: 'System', icon: IconMonitor },
  ];

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'general', label: 'General' },
    { id: 'instructions', label: 'Instructions' },
    { id: 'metrics', label: 'Usage & Health' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-line bg-bg shadow-lift animate-slide-in-right"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-line bg-panel/60 px-5 py-4">
          <h2 id="settings-title" className="font-serif text-xl font-semibold text-ink">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink"
          >
            <IconX className="h-4 w-4" />
          </button>
        </header>

        {/* Tab Bar */}
        <div className="flex border-b border-line bg-surface/60 px-4 pt-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'border-accent text-accent'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          {tab === 'general' && (
            <>
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted">Appearance</div>
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-panel/60 p-1">
                  {themeOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme(opt.value)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-card text-ink shadow-soft ring-1 ring-line/80'
                            : 'text-muted hover:text-ink'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 border-t border-line pt-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted">Execution</div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-card p-3.5 transition-colors hover:border-accent/40">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-[rgb(var(--accent))]"
                    checked={settings.approve}
                    onChange={(e) => onChange({ ...settings, approve: e.target.checked })}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">Ask before running commands</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                      Review each sandbox command before execution. Turn off for faster, hands-free analysis.
                    </span>
                  </span>
                </label>

                <label className="block rounded-xl border border-line bg-card p-3.5">
                  <span className="block text-sm font-medium text-ink">Step limit per question</span>
                  <span className="mt-0.5 mb-2.5 block text-xs text-muted">
                    {cap > 0 ? `Server allows up to ${cap} steps.` : '0 = unlimited steps.'} One step is one reply or tool run.
                  </span>
                  <input
                    type="number"
                    min={cap > 0 ? 1 : 0}
                    max={cap > 0 ? cap : undefined}
                    value={settings.maxSteps}
                    onChange={(e) => onChange({ ...settings, maxSteps: Number(e.target.value) })}
                    className="w-28 rounded-lg border border-line bg-bg px-3 py-1.5 font-mono text-sm text-ink outline-none focus:border-accent"
                  />
                </label>
              </div>

              <div className="rounded-xl border border-line/80 bg-panel/50 p-3.5 text-xs text-muted">
                <div className="flex items-center justify-between py-1">
                  <span>Sandbox backend</span>
                  <span className="font-mono font-medium text-ink">{cfg.backend}</span>
                </div>
                <div className="flex items-center justify-between border-t border-line/60 py-1 pt-2 mt-1">
                  <span>Max upload size</span>
                  <span className="font-mono font-medium text-ink">{cfg.max_upload_mb} MB</span>
                </div>
              </div>
            </>
          )}

          {tab === 'instructions' && (
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-ink">Custom instructions</span>
                <span className="mb-1.5 block text-xs text-muted">Applied automatically to all your assessments.</span>
                <textarea
                  rows={5}
                  value={prefs.custom_instructions}
                  onChange={(e) => setPrefs({ ...prefs, custom_instructions: e.target.value })}
                  placeholder="e.g. Prioritize Lift + Shift for BW 7.5, highlight Open Hub/APD risks, output executive summary tables."
                  className="w-full rounded-xl border border-line bg-card p-3 text-sm text-ink placeholder:text-muted/70 outline-none focus:border-accent"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-ink">Remembered landscape context</span>
                <span className="mb-1.5 block text-xs text-muted">Persistent baseline facts shared across conversations.</span>
                <textarea
                  rows={5}
                  value={prefs.memory}
                  onChange={(e) => setPrefs({ ...prefs, memory: e.target.value })}
                  placeholder="e.g. BW 7.50 SPS 26 on HANA, 18 TB, BEx + SAC, target BDC + SAP Databricks."
                  className="w-full rounded-xl border border-line bg-card p-3 text-sm text-ink placeholder:text-muted/70 outline-none focus:border-accent"
                />
              </label>

              <button
                type="button"
                disabled={saving}
                onClick={() => void savePrefs()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-soft transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {saved ? (
                  <>
                    <IconCheck className="h-3.5 w-3.5" />
                    <span>Saved!</span>
                  </>
                ) : (
                  <span>{saving ? 'Saving...' : 'Save instructions'}</span>
                )}
              </button>
            </div>
          )}

          {tab === 'metrics' && (
            <div className="space-y-4">
              {usage ? (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted">Token Usage</div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-line bg-card p-3">
                      <div className="text-[11px] text-muted">Runs</div>
                      <div className="mt-1 font-mono text-lg font-semibold text-ink">{usage.runs}</div>
                    </div>
                    <div className="rounded-xl border border-line bg-card p-3">
                      <div className="text-[11px] text-muted">Input</div>
                      <div className="mt-1 font-mono text-sm font-semibold text-ink">
                        {usage.input_tokens.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl border border-line bg-card p-3">
                      <div className="text-[11px] text-muted">Output</div>
                      <div className="mt-1 font-mono text-sm font-semibold text-ink">
                        {usage.output_tokens.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted">Loading usage summary...</p>
              )}

              {metrics && metrics.total_runs > 0 ? (
                <div className="space-y-3 border-t border-line pt-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
                    <IconActivity className="h-3.5 w-3.5 text-accent" />
                    <span>Agent Health</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-line bg-card p-3">
                      <div className="text-[11px] text-muted">Avg tokens</div>
                      <div className="mt-1 font-mono text-sm font-semibold text-ink">
                        {Math.round(metrics.avg_tokens).toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl border border-line bg-card p-3">
                      <div className="text-[11px] text-muted">Loop rate</div>
                      <div className="mt-1 font-mono text-sm font-semibold text-ink">
                        {(metrics.loop_rate * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div className="rounded-xl border border-line bg-card p-3">
                      <div className="text-[11px] text-muted">P95 latency</div>
                      <div className="mt-1 font-mono text-sm font-semibold text-ink">
                        {metrics.p95_latency_s}s
                      </div>
                    </div>
                  </div>

                  {Object.keys(metrics.tool_error_rate).length > 0 && (
                    <div className="rounded-xl border border-line bg-card p-3.5">
                      <div className="mb-2 text-xs font-semibold text-ink">Tool Error Rates</div>
                      <div className="space-y-2">
                        {Object.entries(metrics.tool_error_rate).map(([k, v]) => (
                          <div key={k} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-mono text-ink">{k}</span>
                              <span className="font-mono text-muted">{(v * 100).toFixed(1)}%</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-panel">
                              <div
                                className={`h-full rounded-full ${v > 0.2 ? 'bg-danger' : 'bg-accent'}`}
                                style={{ width: `${Math.min(100, Math.max(2, v * 100))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {metrics.alerts.length > 0 && (
                    <div className="space-y-1.5">
                      {metrics.alerts.map((a, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
                        >
                          <IconAlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{a}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-line bg-card/50 p-4 text-xs text-muted">
                  Run a few migration assessments to see latency, loop rate, and tool health metrics.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Account Footer */}
        <footer className="flex items-center justify-between gap-3 border-t border-line bg-panel/60 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold uppercase text-accent">
              {username.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-ink">{username}</div>
              <div className="text-[11px] text-muted">Signed in</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-danger/40 hover:text-danger"
          >
            <IconLogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </footer>
      </div>
    </div>
  );
}

export function ProjectDialog({
  project,
  onSave,
  onDelete,
  onClose,
}: {
  project?: Project | null;
  onSave: (name: string, systemPrompt: string) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(project?.name ?? '');
  const [prompt, setPrompt] = useState(project?.system_prompt ?? '');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await onSave(name.trim(), prompt);
    } catch (e) {
      setError((e as Error).message || 'Failed to save project.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!onDelete || busy) return;
    setBusy(true);
    setError('');
    try {
      await onDelete();
    } catch (e) {
      setError((e as Error).message || 'Failed to delete project.');
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-bg p-5 shadow-lift animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-ink">
            {project ? 'Edit Project' : 'New Project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-muted hover:bg-panel hover:text-ink"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink">Project name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            autoFocus
            className="w-full rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            placeholder="e.g. ERP BW 7.5 → BDC Modernization"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-ink">Landscape profile & instructions</span>
          <textarea
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full rounded-xl border border-line bg-card p-3 text-sm text-ink placeholder:text-muted/70 outline-none focus:border-accent"
            placeholder="Shared landscape facts and rules for all chats in this migration project (release, SPS, DB, target, constraints)..."
          />
        </label>

        {error && (
          <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          {project && onDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                  className="rounded-xl bg-danger px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl border border-line px-2.5 py-1.5 text-xs text-muted hover:text-ink"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-danger transition-colors hover:bg-danger/10"
              >
                <IconTrash className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-medium text-ink hover:bg-panel"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!name.trim() || busy}
              onClick={() => void submit()}
              className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-soft transition-colors hover:bg-accent-hover disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
