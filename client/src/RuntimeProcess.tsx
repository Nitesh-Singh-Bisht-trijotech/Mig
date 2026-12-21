import { memo, useState } from 'react';
import {
  IconAlertTriangle,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconLightbulb,
  IconTerminal,
} from './icons';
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
    if (spec === 'bw') return { label: 'BW Specialist', badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25' };
    if (spec === 'bdc') return { label: 'BDC Specialist', badgeClass: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25' };
    if (spec === 'migration' || spec === 'bw_bdc_migration') {
      return { label: 'Migration Specialist', badgeClass: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25' };
    }
    return { label: 'Sub-agent', badgeClass: 'bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25' };
  }
  if (name === 'list_skills' || name === 'read_skill' || name === 'read_reference' || name === 'search_skills') {
    return { label: name, badgeClass: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25' };
  }
  if (name === 'bash') return { label: name, badgeClass: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/25' };
  if (name === 'write_file' || name === 'edit_file') return { label: name, badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25' };
  if (name === 'read_file' || name === 'grep' || name === 'list_dir') return { label: name, badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' };
  return { label: name, badgeClass: 'bg-panel text-ink border-line' };
}

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore clipboard error */
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-md border border-line/70 bg-card px-2 py-0.5 text-[11px] text-muted transition-colors hover:text-ink"
      title="Copy to clipboard"
    >
      {copied ? (
        <>
          <IconCheck className="h-3 w-3 text-success" />
          <span className="font-medium text-success">Copied</span>
        </>
      ) : (
        <>
          <IconCopy className="h-3 w-3" />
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
  const isError =
    item.result !== undefined &&
    (item.result.startsWith('error:') || item.result.includes('exit_code=-1'));
  const { label: badgeLabel, badgeClass: badgeColor } = toolDisplayMeta(item.name, item.args);

  return (
    <div className={`rounded-xl border bg-card text-sm transition-colors ${isError ? 'border-danger/35' : 'border-line hover:border-line/90'}`}>
      <div
        className="flex cursor-pointer items-center gap-2.5 px-3 py-2 select-none"
        onClick={() => setUserOpen(!isOpen)}
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-panel font-mono text-[10px] font-semibold text-muted">
          {stepNumber}
        </span>
        <span className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-medium ${badgeColor}`}>
          {badgeLabel}
        </span>
        <span
          className="min-w-0 flex-1 truncate font-mono text-xs text-muted"
          title={String(item.args.command ?? item.args.path ?? item.args.task ?? item.args.skill ?? '')}
        >
          {summary(item.args)}
        </span>

        {pending ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent motion-safe:animate-ping" />
            running
          </span>
        ) : item.result === undefined ? (
          <span className="shrink-0 text-[11px] text-muted">no result</span>
        ) : isError ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-medium text-danger">
            <IconAlertTriangle className="h-3 w-3" />
            error
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-success">
            <IconCheck className="h-3.5 w-3.5" />
            done
          </span>
        )}

        <IconChevronDown className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} />
      </div>

      {isOpen && (
        <div className="space-y-3 border-t border-line/70 bg-panel/30 p-3">
          {Object.entries(item.args).map(([k, v]) => (
            <div key={k}>
              <div className="mb-1 flex items-center justify-between text-xs text-muted">
                <span className="font-mono text-[11px] font-medium">{k}</span>
                <CopyButton text={String(v)} label="Copy" />
              </div>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line/60 bg-panel p-2.5 font-mono text-xs text-ink">
                {String(v)}
              </pre>
            </div>
          ))}

          {item.result !== undefined && (
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-muted">
                <span className="text-[11px] font-semibold">Output Result</span>
                <CopyButton text={item.result} label="Copy output" />
              </div>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line/60 bg-panel p-2.5 font-mono text-xs text-ink/90">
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
  const [userExpanded, setUserExpanded] = useState<boolean | null>(null);
  const [allToolsOpen, setAllToolsOpen] = useState(false);

  const expanded = userExpanded !== null ? userExpanded : isActive;

  const toolCount = items.filter((i) => i.kind === 'tool').length;
  const thoughtCount = items.filter((i) => i.kind === 'thought' && i.text.trim().length > 0).length;
  const visibleItems = items.filter((i) => i.kind !== 'thought' || i.text.trim().length > 0);
  const errorCount = items.filter(
    (i) =>
      (i.kind === 'tool' &&
        i.result !== undefined &&
        (i.result.startsWith('error:') || i.result.includes('exit_code=-1'))) ||
      (i.kind === 'notice' && i.error),
  ).length;

  const lastTool = [...items].reverse().find((i) => i.kind === 'tool') as Extract<Item, { kind: 'tool' }> | undefined;
  const lastThought = [...items].reverse().find((i) => i.kind === 'thought' && i.text.trim()) as Extract<Item, { kind: 'thought' }> | undefined;

  let currentPreview = '';
  if (lastTool) {
    currentPreview = `${lastTool.name}: ${summary(lastTool.args)}`;
  } else if (lastThought) {
    currentPreview = lastThought.text.slice(0, 90);
  }

  let stepSeq = 0;

  return (
    <div className="my-2 overflow-hidden rounded-2xl border border-line bg-card shadow-soft transition-colors sm:ml-9">
      {/* Header Bar */}
      <button
        type="button"
        onClick={() => setUserExpanded(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-panel/45"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-panel text-accent">
            {isActive ? (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3.5" />
                <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.37 0 0 5.37 0 12h4Z" />
              </svg>
            ) : (
              <IconTerminal className="h-3.5 w-3.5" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold text-ink">Execution steps</span>
              <span className="rounded-md bg-panel px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted">
                {visibleItems.length}
              </span>

              {isActive ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent motion-safe:animate-pulse" />
                  Running
                </span>
              ) : errorCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-warn/15 px-2 py-0.5 text-[11px] font-medium text-warn">
                  <IconAlertTriangle className="h-3 w-3" />
                  {errorCount} warning{errorCount > 1 ? 's' : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-medium text-success">
                  <IconCheck className="h-3 w-3" />
                  Completed
                </span>
              )}
            </div>

            {!expanded && (
              <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                {isActive && status ? status : currentPreview || 'Click to inspect tool calls and reasoning'}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted">
          <span className="hidden sm:inline">{expanded ? 'Hide' : 'Details'}</span>
          <IconChevronDown className={`h-4 w-4 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Expanded Body */}
      {expanded && (
        <div className="border-t border-line/70 bg-panel/20 p-3.5">
          <div className="mb-3 flex items-center justify-between border-b border-line/50 pb-2 text-xs text-muted">
            <span>
              {toolCount} {toolCount === 1 ? 'tool call' : 'tool calls'}
              {thoughtCount > 0 && ` · ${thoughtCount} ${thoughtCount === 1 ? 'thought' : 'thoughts'}`}
            </span>
            {toolCount > 0 && (
              <button
                type="button"
                onClick={() => setAllToolsOpen((v) => !v)}
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                {allToolsOpen ? 'Collapse all outputs' : 'Expand all outputs'}
              </button>
            )}
          </div>

          <div className="relative space-y-2.5 pl-1">
            <div className="absolute bottom-3 left-[1.15rem] top-3 w-px bg-line/80" aria-hidden />

            {visibleItems.map((item, index) => {
              if (item.kind === 'thought') {
                return (
                  <div
                    key={`thought-${index}`}
                    className="relative z-10 flex items-start gap-2.5 rounded-xl border border-line/70 bg-card/85 p-3"
                  >
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                      <IconLightbulb className="h-3 w-3" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Thinking / Plan
                      </span>
                      <p className="whitespace-pre-wrap font-serif text-[13px] italic leading-relaxed text-ink">
                        {item.text}
                      </p>
                    </div>
                  </div>
                );
              }

              if (item.kind === 'tool') {
                stepSeq += 1;
                return (
                  <div key={item.id ?? index} className="relative z-10">
                    <ProcessToolCard
                      item={item}
                      running={running}
                      stepNumber={stepSeq}
                      forceOpen={allToolsOpen}
                    />
                  </div>
                );
              }

              return (
                <div
                  key={`notice-${index}`}
                  className={`relative z-10 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                    item.error
                      ? 'border-danger/30 bg-danger/10 text-danger'
                      : 'border-line bg-card/80 text-muted'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.error ? 'bg-danger' : 'bg-accent'}`} />
                  <span>{item.text}</span>
                </div>
              );
            })}

            {isActive && status && (
              <div className="relative z-10 flex items-center gap-2.5 rounded-xl border border-accent/35 bg-card px-3 py-2 text-xs">
                <span className="h-2 w-2 shrink-0 rounded-full bg-accent motion-safe:animate-ping" />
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
