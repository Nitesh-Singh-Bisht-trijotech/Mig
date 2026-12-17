import { useEffect, useState } from 'react';
import { api } from './api';
import type { Approval, AppConfig, MetricsSummary, Project, Settings, UsageSummary, UserPreferences } from './types';

export function ApprovalDialog({
  approval,
  onAnswer,
}: {
  approval: Approval;
  onAnswer: (ok: boolean, scope?: 'once' | 'session' | 'always') => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="approve-title">
      <div className="w-full max-w-lg rounded-2xl bg-bg p-5 shadow-xl">
        <h2 id="approve-title" className="font-serif text-xl font-semibold">Run this command?</h2>
        <p className="mt-1 text-sm text-muted">The assistant wants to run this in the sandbox.</p>
        <pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-panel p-3 font-mono text-sm">{approval.command}</pre>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button autoFocus onClick={() => onAnswer(false)} className="rounded-lg border border-line px-4 py-2">Deny</button>
          <button onClick={() => onAnswer(true, 'session')} className="rounded-lg border border-line px-4 py-2 hover:bg-panel">Allow for this chat</button>
          <button onClick={() => onAnswer(true, 'always')} className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 font-medium text-accent hover:bg-accent/20">Auto-approve always</button>
          <button onClick={() => onAnswer(true, 'once')} className="rounded-lg bg-accent px-4 py-2 font-medium text-white">Allow once</button>
        </div>
      </div>
    </div>
  );
}

type SettingsProps = {
  settings: Settings; cfg: AppConfig; username: string;
  onChange: (s: Settings) => void; onLogout: () => void; onClose: () => void;
};

export function SettingsPanel({ settings, cfg, username, onChange, onLogout, onClose }: SettingsProps) {
  const cap = cfg.max_steps_cap;
  const [prefs, setPrefs] = useState<UserPreferences>({ custom_instructions: '', memory: '' });
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [metrics, setMetrics] = useState<MetricsSummary | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.preferences().then(setPrefs).catch(() => undefined);
    api.usage().then(setUsage).catch(() => undefined);
    api.metrics().then(setMetrics).catch(() => undefined);
  }, []);

  async function savePrefs() {
    await api.savePreferences(prefs).catch(() => undefined);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="h-full w-full max-w-sm space-y-6 overflow-y-auto bg-bg p-5" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 id="settings-title" className="font-serif text-xl font-semibold">Settings</h2>
          <button onClick={onClose} className="rounded-md px-2 py-1 hover:bg-panel" aria-label="Close settings">&times;</button>
        </div>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[rgb(var(--accent))]" checked={settings.approve}
            onChange={(e) => onChange({ ...settings, approve: e.target.checked })} />
          <span>
            <span className="block font-medium">Ask before running commands</span>
            <span className="block text-sm text-muted">You approve each command before it runs. Turn off for faster, hands-free runs.</span>
          </span>
        </label>
        <label className="block">
          <span className="block font-medium">Step limit per question</span>
          <span className="mb-2 block text-sm text-muted">
            {cap > 0 ? `The server allows up to ${cap} steps.` : '0 = unlimited steps.'} A step is one model reply or one tool run.
          </span>
          <input type="number" min={cap > 0 ? 1 : 0} max={cap > 0 ? cap : undefined} value={settings.maxSteps}
            onChange={(e) => onChange({ ...settings, maxSteps: Number(e.target.value) })}
            className="w-28 rounded-lg border border-line bg-card px-3 py-2" />
        </label>
        <div className="space-y-3 border-t border-line pt-4">
          <h3 className="font-medium">Custom Instructions & Memory</h3>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Custom instructions (applied to all chats)</span>
            <textarea rows={3} value={prefs.custom_instructions}
              onChange={(e) => setPrefs({ ...prefs, custom_instructions: e.target.value })}
              placeholder="e.g. Prioritize Lift + Shift for BW 7.5, highlight Open Hub/APD risks, output executive tables"
              className="w-full rounded-lg border border-line bg-card p-2 text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Remembered landscape context</span>
            <textarea rows={3} value={prefs.memory}
              onChange={(e) => setPrefs({ ...prefs, memory: e.target.value })}
              placeholder="e.g. BW 7.50 SPS 26 on HANA, 18 TB, BEx + SAC, target BDC + SAP Databricks"
              className="w-full rounded-lg border border-line bg-card p-2 text-sm" />
          </label>
          <button type="button" onClick={() => void savePrefs()} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white">
            {saved ? 'Saved!' : 'Save instructions'}
          </button>
        </div>
        <p className="text-sm text-muted">Sandbox: {cfg.backend}. Uploads up to {cfg.max_upload_mb} MB.</p>
        {usage && (
          <div className="rounded-lg border border-line bg-card p-3 text-xs text-muted">
            <div className="font-medium text-ink">Token Usage</div>
            <div className="mt-1">
              Runs: {usage.runs} • Input: {usage.input_tokens.toLocaleString()} • Output: {usage.output_tokens.toLocaleString()}
            </div>
          </div>
        )}
        {metrics && metrics.total_runs > 0 && (
          <div className="rounded-lg border border-line bg-card p-3 text-xs text-muted">
            <div className="font-medium text-ink">Agent Health & Metrics</div>
            <div className="mt-1">
              Runs: {metrics.total_runs} • Loop Rate: {(metrics.loop_rate * 100).toFixed(1)}% • P95 Latency: {metrics.p95_latency_s}s
            </div>
            {Object.keys(metrics.tool_error_rate).length > 0 && (
              <div className="mt-1">
                Tool Errors: {Object.entries(metrics.tool_error_rate).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}%`).join(', ')}
              </div>
            )}
            {metrics.alerts.length > 0 && (
              <div className="mt-2 space-y-1">
                {metrics.alerts.map((a, i) => (
                  <div key={i} className="rounded bg-red-500/10 px-2 py-1 text-red-400">
                    {a}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="border-t border-line pt-4">
          <p className="mb-2 text-sm text-muted">Signed in as {username}</p>
          <button onClick={onLogout} className="rounded-lg border border-line px-4 py-2">Sign out</button>
        </div>
      </div>
    </div>
  );
}

export function ProjectDialog({
  project,
  onSave,
  onClose,
}: {
  project?: Project | null;
  onSave: (name: string, systemPrompt: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(project?.name ?? '');
  const [prompt, setPrompt] = useState(project?.system_prompt ?? '');
  const [busy, setBusy] = useState(false);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-bg p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-serif text-xl font-semibold">{project ? 'Edit Project' : 'New Project'}</h2>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Project name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-line bg-card px-3 py-2" placeholder="e.g. ERP BW 7.5 → BDC Modernization" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Landscape profile & instructions</span>
          <textarea rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} className="w-full rounded-lg border border-line bg-card p-2.5 text-sm" placeholder="Shared landscape facts and rules for all chats in this migration project (release, SPS, DB, target, constraints)..." />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-line px-4 py-2">Cancel</button>
          <button type="button" disabled={!name.trim() || busy} onClick={() => void submit()} className="rounded-lg bg-accent px-4 py-2 font-medium text-white disabled:opacity-50">
            {busy ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
