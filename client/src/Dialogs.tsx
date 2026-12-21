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
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="approve-title"
    >
      <div className="modal-panel w-full max-w-lg overflow-hidden animate-slide-up">
        <div className="flex items-start gap-3 border-b border-divider bg-[var(--color-surface-muted)] px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-status-warning-bg text-[var(--color-warning)]">
            <IconShield className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="approve-title" className="text-[18px] font-semibold leading-snug text-heading">
              Run this sandbox command?
            </h2>
            <p className="mt-0.5 text-[13px] text-text-secondary">
              Review the command before allowing the agent to execute it inside the isolated sandbox.
            </p>
          </div>
        </div>

        <div className="p-5">
          <div className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[#0F172A] text-[#E2E8F0]">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3 py-1.5 text-[12px] text-slate-300">
              <span className="font-mono text-[11px] uppercase tracking-wider">shell</span>
              <button
                type="button"
                onClick={() => void copyCmd()}
                className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[12px] hover:bg-white/10 hover:text-white"
              >
                {copied ? <IconCheck className="h-3.5 w-3.5 text-emerald-400" /> : <IconCopy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words p-3.5 font-mono text-[12px] leading-relaxed">
              {approval.command}
            </pre>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-divider bg-[var(--color-surface-muted)] px-5 py-3">
          <button
            type="button"
            autoFocus
            onClick={() => onAnswer(false)}
            className="btn-secondary"
          >
            Deny
          </button>
          <button
            type="button"
            onClick={() => onAnswer(true, 'session')}
            className="btn-secondary"
          >
            Allow for chat
          </button>
          <button
            type="button"
            onClick={() => onAnswer(true, 'always')}
            className="inline-flex h-9 items-center justify-center rounded border border-primary-border bg-primary-light px-3.5 text-[13px] font-medium text-primary transition-colors duration-fast hover:bg-[#D7EBFF]"
          >
            Auto-approve always
          </button>
          <button
            type="button"
            onClick={() => onAnswer(true, 'once')}
            className="btn-primary"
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
      className="modal-backdrop fixed inset-0 z-50 flex justify-end animate-fade-in"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-dialog animate-slide-in-right"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] px-5 py-3.5">
          <h2 id="settings-title" className="text-[18px] font-semibold text-heading">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="btn-icon"
          >
            <IconX className="h-4 w-4" />
          </button>
        </header>

        {/* Horizontal Tab Bar */}
        <div className="flex border-b border-divider bg-[var(--color-surface)] px-4" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors duration-fast ${
                tab === t.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-secondary hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-[var(--color-background)] p-5">
          {tab === 'general' && (
            <>
              <div className="space-y-2">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
                  Appearance
                </div>
                <div className="grid grid-cols-3 gap-2 rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
                  {themeOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme(opt.value)}
                        className={`flex h-9 items-center justify-center gap-1.5 rounded text-[13px] font-medium transition-colors duration-fast ${
                          active
                            ? 'bg-primary-light text-primary border border-primary-border'
                            : 'text-text-secondary hover:bg-[var(--color-surface-muted)] hover:text-ink border border-transparent'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 border-t border-divider pt-4">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
                  Execution
                </div>

                <label className="surface-card flex cursor-pointer items-start gap-3 p-3.5 transition-colors duration-fast hover:border-primary-border">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                    checked={settings.approve}
                    onChange={(e) => onChange({ ...settings, approve: e.target.checked })}
                  />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium text-ink">
                      Ask before running commands
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-text-muted">
                      Review each sandbox command before execution. Turn off for faster, hands-free analysis.
                    </span>
                  </span>
                </label>

                <label className="surface-card block p-3.5">
                  <span className="block text-[14px] font-medium text-ink">
                    Step limit per question
                  </span>
                  <span className="form-helper mb-2.5">
                    {cap > 0 ? `Server allows up to ${cap} steps.` : '0 = unlimited steps.'} One step is one reply or tool run.
                  </span>
                  <input
                    type="number"
                    min={cap > 0 ? 1 : 0}
                    max={cap > 0 ? cap : undefined}
                    value={settings.maxSteps}
                    onChange={(e) => onChange({ ...settings, maxSteps: Number(e.target.value) })}
                    className="form-control w-28 font-mono tabular-nums"
                  />
                </label>
              </div>

              <div className="surface-card p-3.5 text-[13px]">
                <div className="flex items-center justify-between py-1">
                  <span className="text-text-secondary">Sandbox backend</span>
                  <span className="font-mono font-medium text-ink">{cfg.backend}</span>
                </div>
                <div className="mt-1 flex items-center justify-between border-t border-divider pt-2">
                  <span className="text-text-secondary">Max upload size</span>
                  <span className="font-mono font-medium tabular-nums text-ink">{cfg.max_upload_mb} MB</span>
                </div>
              </div>
            </>
          )}

          {tab === 'instructions' && (
            <div className="space-y-4">
              <div>
                <label htmlFor="custom-instructions" className="form-label">
                  Custom instructions
                </label>
                <span className="form-helper mb-1.5">
                  Applied automatically to all your assessments.
                </span>
                <textarea
                  id="custom-instructions"
                  rows={5}
                  value={prefs.custom_instructions}
                  onChange={(e) => setPrefs({ ...prefs, custom_instructions: e.target.value })}
                  placeholder="e.g. Prioritize Lift + Shift for BW 7.5, highlight Open Hub/APD risks, output executive summary tables."
                  className="form-control"
                />
              </div>

              <div>
                <label htmlFor="memory-context" className="form-label">
                  Remembered landscape context
                </label>
                <span className="form-helper mb-1.5">
                  Persistent baseline facts shared across conversations.
                </span>
                <textarea
                  id="memory-context"
                  rows={5}
                  value={prefs.memory}
                  onChange={(e) => setPrefs({ ...prefs, memory: e.target.value })}
                  placeholder="e.g. BW 7.50 SPS 26 on HANA, 18 TB, BEx + SAC, target BDC + SAP Databricks."
                  className="form-control"
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void savePrefs()}
                className="btn-primary"
              >
                {saved ? (
                  <>
                    <IconCheck className="h-4 w-4" />
                    <span>Saved</span>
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
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
                    Token Usage
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="surface-card p-3">
                      <div className="text-[12px] text-text-muted">Runs</div>
                      <div className="mt-1 font-mono text-[18px] font-semibold tabular-nums text-heading">
                        {usage.runs}
                      </div>
                    </div>
                    <div className="surface-card p-3">
                      <div className="text-[12px] text-text-muted">Input</div>
                      <div className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-heading">
                        {usage.input_tokens.toLocaleString()}
                      </div>
                    </div>
                    <div className="surface-card p-3">
                      <div className="text-[12px] text-text-muted">Output</div>
                      <div className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-heading">
                        {usage.output_tokens.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[13px] text-text-muted">Loading usage summary...</p>
              )}

              {metrics && metrics.total_runs > 0 ? (
                <div className="space-y-3 border-t border-divider pt-4">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
                    <IconActivity className="h-4 w-4 text-primary" />
                    <span>Agent Health</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="surface-card p-3">
                      <div className="text-[12px] text-text-muted">Avg tokens</div>
                      <div className="mt-1 font-mono text-[14px] font-semibold tabular-nums text-heading">
                        {Math.round(metrics.avg_tokens).toLocaleString()}
                      </div>
                    </div>
                    <div className="surface-card p-3">
                      <div className="text-[12px] text-text-muted">Loop rate</div>
                      <div className="mt-1 font-mono text-[14px] font-semibold tabular-nums text-heading">
                        {(metrics.loop_rate * 100).toFixed(1)}%
                      </div>
                    </div>
                    <div className="surface-card p-3">
                      <div className="text-[12px] text-text-muted">P95 latency</div>
                      <div className="mt-1 font-mono text-[14px] font-semibold tabular-nums text-heading">
                        {metrics.p95_latency_s}s
                      </div>
                    </div>
                  </div>

                  {Object.keys(metrics.tool_error_rate).length > 0 && (
                    <div className="surface-card p-3.5">
                      <div className="mb-2.5 text-[13px] font-semibold text-heading">Tool Error Rates</div>
                      <div className="space-y-2.5">
                        {Object.entries(metrics.tool_error_rate).map(([k, v]) => (
                          <div key={k} className="space-y-1">
                            <div className="flex items-center justify-between text-[12px]">
                              <span className="font-mono text-ink">{k}</span>
                              <span className="font-mono tabular-nums text-text-secondary">
                                {(v * 100).toFixed(1)}%
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded bg-neutral-bg">
                              <div
                                className={`h-full rounded ${
                                  v > 0.2 ? 'bg-[var(--color-error)]' : 'bg-primary'
                                }`}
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
                          className="flex items-start gap-2 rounded border border-[var(--color-error)]/30 bg-status-error-bg px-3 py-2 text-[12px] text-[var(--color-error-text)]"
                        >
                          <IconAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{a}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[13px] text-text-muted">
                  Run a few migration assessments to see latency, loop rate, and tool health metrics.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Account Footer */}
        <footer className="flex items-center justify-between gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface-muted)] px-5 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-primary-border bg-primary-light text-[13px] font-semibold uppercase text-primary">
              {username.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold text-ink">{username}</div>
              <div className="text-[12px] text-text-muted">Signed in</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="btn-secondary btn-compact hover:border-[var(--color-error)]/40 hover:bg-status-error-bg hover:text-[var(--color-error-text)]"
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
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="modal-panel w-full max-w-md overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-divider bg-[var(--color-surface-muted)] px-5 py-3.5">
          <h2 className="text-[18px] font-semibold text-heading">
            {project ? 'Edit Project' : 'New Project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="btn-icon"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <label htmlFor="project-name" className="form-label">
              Project name <span className="text-[var(--color-error)]" aria-hidden="true">*</span>
            </label>
            <input
              id="project-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              autoFocus
              className="form-control"
              placeholder="e.g. ERP BW 7.5 → BDC Modernization"
            />
          </div>

          <div>
            <label htmlFor="project-prompt" className="form-label">
              Landscape profile & instructions
            </label>
            <textarea
              id="project-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="form-control"
              placeholder="Shared landscape facts and rules for all chats in this migration project (release, SPS, DB, target, constraints)..."
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded border border-[var(--color-error)]/30 bg-status-error-bg px-3 py-2 text-[13px] text-[var(--color-error-text)]"
            >
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-divider bg-[var(--color-surface-muted)] px-5 py-3">
          {project && onDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                  className="btn-destructive btn-compact"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="btn-secondary btn-compact"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-[12px] font-medium text-[var(--color-error-text)] transition-colors duration-fast hover:bg-status-error-bg"
              >
                <IconTrash className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button
              type="button"
              disabled={!name.trim() || busy}
              onClick={() => void submit()}
              className="btn-primary"
            >
              {busy ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
