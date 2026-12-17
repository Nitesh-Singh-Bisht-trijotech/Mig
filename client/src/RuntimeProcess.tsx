import { memo, useState } from 'react';
import type { Item } from './types';

export type ProcessItem =
  | Extract<Item, { kind: 'tool' }>
  | Extract<Item, { kind: 'thought' }>
  | Extract<Item, { kind: 'notice' }>;

function summary(args: Record<string, unknown>) {
  if (args.skill && args.reference) return `${args.skill} → ${args.reference}`;
  const v = (args.command ?? args.path ?? args.skill ?? args.query ?? args.task ?? '') as string;
  return String(v).split('\n')[0].slice(0, 90);
}

function toolDisplayMeta(name: string, args: Record<string, unknown>): { label: string; badgeClass: string } {
  if (name === 'delegate_task') {
    const spec = String(args.specialist ?? '').toLowerCase();
    if (spec === 'bw') return { label: 'BW Specialist', badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/20' };
    if (spec === 'bdc') return { label: 'BDC Specialist', badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/20' };
    if (spec === 'migration' || spec === 'bw_bdc_migration') {
      return { label: 'Migration Specialist', badgeClass: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/20' };
    }
    return { label: 'Sub-agent', badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/20' };
  }
  if (name === 'list_skills' || name === 'read_skill' || name === 'read_reference' || name === 'search_skills') {
    return { label: name, badgeClass: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/20' };
  }
  if (name === 'bash') return { label: name, badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/20' };
  if (name === 'write_file' || name === 'edit_file') return { label: name, badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20' };
  if (name === 'read_file' || name === 'grep' || name === 'list_dir') return { label: name, badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20' };
  return { label: name, badgeClass: 'bg-panel text-ink border-line' };
}

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore clipboard error */
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded bg-panel px-2 py-0.5 text-xs text-muted transition-colors hover:text-ink"
      title="Copy to clipboard"
    >
      {copied ? (
        <>
          <svg className="h-3 w-3 text-green-600" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          <span className="text-green-600 font-medium">Copied</span>
        </>
      ) : (
        <>
          <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

function ProcessToolCard({
  item,
  running,
  stepNumber,
  forceOpen,
}: {
  item: Extract<Item, { kind: 'tool' }>;
  running: boolean;
  stepNumber: number;
  forceOpen?: boolean;
}) {
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const isOpen = userOpen !== null ? userOpen : (forceOpen ?? false);

  const pending = item.result === undefined && running;
  const { label: badgeLabel, badgeClass: badgeColor } = toolDisplayMeta(item.name, item.args);

  return (
    <div className="rounded-lg border border-line bg-card text-sm shadow-sm transition-colors hover:border-line/80">
      <div
        className="flex cursor-pointer items-center gap-2.5 px-3 py-2 select-none"
        onClick={() => setUserOpen(!isOpen)}
      >
        <span className="font-mono text-[0.7rem] text-muted font-semibold w-5 text-right">{stepNumber}</span>
        <span className={`rounded border px-1.5 py-0.5 font-mono text-xs font-medium ${badgeColor}`}>
          {badgeLabel}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted" title={String(item.args.command ?? item.args.path ?? item.args.task ?? item.args.skill ?? '')}>
          {summary(item.args)}
        </span>

        {pending ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2 py-0.5 text-xs font-medium text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent motion-safe:animate-ping" />
            running
          </span>
        ) : item.result === undefined ? (
          <span className="text-xs text-muted">no result</span>
        ) : item.result.startsWith('error:') || item.result.includes('exit_code=-1') ? (
          <span className="inline-flex items-center gap-1 rounded bg-danger/10 px-1.5 py-0.5 text-xs font-medium text-danger">
            error
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <svg className="h-3.5 w-3.5 text-emerald-600" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            done
          </span>
        )}

        <svg
          className={`h-4 w-4 text-muted transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </div>

      {isOpen && (
        <div className="space-y-3 border-t border-line/60 bg-panel/30 p-3">
          {Object.entries(item.args).map(([k, v]) => (
            <div key={k}>
              <div className="mb-1 flex items-center justify-between text-xs text-muted">
                <span className="font-mono">{k}</span>
                <CopyButton text={String(v)} label="Copy" />
              </div>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-panel p-2 font-mono text-xs">
                {String(v)}
              </pre>
            </div>
          ))}

          {item.result !== undefined && (
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-muted">
                <span className="font-medium">Output Result</span>
                <CopyButton text={item.result} label="Copy Output" />
              </div>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded bg-panel p-2.5 font-mono text-xs text-ink/90">
                {item.result}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const RuntimeProcess = memo(function RuntimeProcess({
  items,
  running,
  isActive,
  status,
}: {
  items: ProcessItem[];
  running: boolean;
  isActive: boolean;
  status?: string;
}) {
  // If active and running, open by default; once completed, default to collapsed unless toggled by user.
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);
  const [allToolsOpen, setAllToolsOpen] = useState(false);

  const expanded = userExpanded !== null ? userExpanded : isActive;

  const toolCount = items.filter((i) => i.kind === 'tool').length;
  const thoughtCount = items.filter((i) => i.kind === 'thought' && i.text.trim().length > 0).length;

  // Latest tool or action preview
  const lastTool = [...items].reverse().find((i) => i.kind === 'tool') as Extract<Item, { kind: 'tool' }> | undefined;
  const lastThought = [...items].reverse().find((i) => i.kind === 'thought') as Extract<Item, { kind: 'thought' }> | undefined;

  let currentPreview = '';
  if (lastTool) {
    currentPreview = `${lastTool.name}: ${summary(lastTool.args)}`;
  } else if (lastThought) {
    currentPreview = lastThought.text.slice(0, 80);
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-line bg-card shadow-sm transition-colors">
      {/* Header Bar */}
      <div
        className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 select-none hover:bg-panel/40 transition-colors"
        onClick={() => setUserExpanded(!expanded)}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-panel text-ink border border-line">
            {isActive ? (
              <svg className="h-4 w-4 text-accent animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            ) : (
              <svg className="h-4 w-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="4 17 10 11 4 5" />
                <line x1="12" y1="19" x2="20" y2="19" />
              </svg>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-sm text-ink">Runtime Process</span>
              <span className="rounded-md bg-panel px-2 py-0.5 text-xs text-muted font-mono font-medium">
                {items.length} {items.length === 1 ? 'step' : 'steps'}
              </span>

              {isActive ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-medium text-accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                  Running
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  Completed
                </span>
              )}
            </div>

            {!expanded && (
              <p className="mt-1 truncate text-xs text-muted font-mono">
                {isActive && status ? status : currentPreview || 'Click to view execution details'}
              </p>
            )}
          </div>
        </div>

        {/* Right side expand/collapse button */}
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink">
          <span>{expanded ? 'Collapse' : 'Expand'}</span>
          <svg
            className={`h-4 w-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </div>
      </div>

      {/* Expanded Body */}
      {expanded && (
        <div className="border-t border-line/60 bg-panel/20 p-4">
          <div className="mb-3 flex items-center justify-between text-xs text-muted border-b border-line/40 pb-2">
            <span>
              {toolCount} {toolCount === 1 ? 'tool call' : 'tool calls'}
              {thoughtCount > 0 && ` • ${thoughtCount} ${thoughtCount === 1 ? 'thought' : 'thoughts'}`}
            </span>
            {toolCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAllToolsOpen(!allToolsOpen);
                }}
                className="font-medium text-accent hover:underline underline-offset-2"
              >
                {allToolsOpen ? 'Collapse all outputs' : 'Expand all outputs'}
              </button>
            )}
          </div>

          <div className="space-y-3 relative pl-2">
            {/* Connecting line */}
            <div className="absolute left-[1.125rem] top-3 bottom-3 w-0.5 bg-line/60 -z-0" />

            {items.map((item, index) => {
              if (item.kind === 'thought') {
                if (!item.text.trim()) return null;
                return (
                  <div key={index} className="relative z-10 flex items-start gap-2.5 rounded-lg bg-panel/70 p-3 border border-line/60">
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                      <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 2a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V17a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-2.26c1.81-1.27 3-3.36 3-5.74a7 7 0 0 0-7-7z" />
                        <path d="M9 21h6" />
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[0.7rem] uppercase tracking-wider font-semibold text-muted mb-0.5">
                        Thinking / Plan
                      </span>
                      <p className="font-serif italic text-sm text-ink leading-relaxed whitespace-pre-wrap">
                        {item.text}
                      </p>
                    </div>
                  </div>
                );
              }

              if (item.kind === 'tool') {
                return (
                  <div key={item.id ?? index} className="relative z-10">
                    <ProcessToolCard
                      item={item}
                      running={running}
                      stepNumber={index + 1}
                      forceOpen={allToolsOpen}
                    />
                  </div>
                );
              }

              if (item.kind === 'notice') {
                return (
                  <div key={index} className="relative z-10 flex items-center gap-2 rounded-lg bg-panel/50 px-3 py-2 text-xs border border-line">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                    <span className={item.error ? 'text-danger' : 'text-muted'}>{item.text}</span>
                  </div>
                );
              }

              return null;
            })}

            {isActive && status && (
              <div className="relative z-10 flex items-center gap-2 rounded-lg bg-card px-3 py-2 text-xs border border-accent/30 text-ink">
                <span className="h-2 w-2 rounded-full bg-accent animate-ping" />
                <span className="font-mono text-muted">{status}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}, (prev, next) =>
  prev.running === next.running &&
  prev.isActive === next.isActive &&
  prev.status === next.status &&
  prev.items.length === next.items.length &&
  prev.items.every((it, idx) => it === next.items[idx])
);
