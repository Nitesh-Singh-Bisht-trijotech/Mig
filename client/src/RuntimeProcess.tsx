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
    if (spec === 'bw') return { label: 'BW Specialist', badgeClass: 'status-info border border-primary-border' };
    if (spec === 'bdc') return { label: 'BDC Specialist', badgeClass: 'bg-primary-light text-heading border border-primary-border' };
    if (spec === 'migration' || spec === 'bw_bdc_migration') {
      return { label: 'Migration Specialist', badgeClass: 'status-success border border-[var(--color-success)]/25' };
    }
    return { label: 'Sub-agent', badgeClass: 'status-neutral border border-[var(--color-border)]' };
  }
  if (name === 'list_skills' || name === 'read_skill' || name === 'read_reference' || name === 'search_skills') {
    return { label: name, badgeClass: 'bg-primary-light text-heading border border-primary-border' };
  }
  if (name === 'bash') return { label: name, badgeClass: 'status-info border border-primary-border' };
  if (name === 'write_file' || name === 'edit_file') return { label: name, badgeClass: 'status-success border border-[var(--color-success)]/25' };
  if (name === 'read_file' || name === 'grep' || name === 'list_dir') return { label: name, badgeClass: 'status-warning border border-[var(--color-warning)]/25' };
  return { label: name, badgeClass: 'status-neutral border border-[var(--color-border)]' };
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
      className="inline-flex items-center gap-1 rounded border border-input-border bg-[var(--color-surface)] px-2 py-0.5 text-[12px] font-medium text-text-secondary transition-colors duration-fast hover:bg-row-hover hover:text-ink"
      title="Copy to clipboard"
    >
      {copied ? (
        <>
          <IconCheck className="h-3 w-3 text-[var(--color-success)]" />
          <span className="text-[var(--color-success)]">Copied</span>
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
    <div
      className={`overflow-hidden rounded border bg-[var(--color-surface)] text-[13px] transition-colors duration-fast ${
        isError ? 'border-[var(--color-error)]/40' : 'border-[var(--color-border)]'
      }`}
    >
      <button
        type="button"
        onClick={() => setUserOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors duration-fast hover:bg-row-hover"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-neutral-bg font-mono text-[11px] font-semibold tabular-nums text-text-secondary">
          {stepNumber}
        </span>
        <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ${badgeColor}`}>
          {badgeLabel}
        </span>
        <span
          className="min-w-0 flex-1 truncate font-mono text-[12px] text-text-muted"
          title={String(item.args.command ?? item.args.path ?? item.args.task ?? item.args.skill ?? '')}
        >
          {summary(item.args)}
        </span>

        {pending ? (
          <span className="status-badge status-info shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-primary motion-safe:animate-ping" />
            running
          </span>
        ) : item.result === undefined ? (
          <span className="shrink-0 text-[12px] text-text-muted">no result</span>
        ) : isError ? (
          <span className="status-badge status-error shrink-0">
            <IconAlertTriangle className="h-3 w-3" />
            error
          </span>
        ) : (
          <span className="status-badge status-success shrink-0">
            <IconCheck className="h-3 w-3" />
            done
          </span>
        )}

        <IconChevronDown
          className={`h-4 w-4 shrink-0 text-text-muted transition-transform duration-fast ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="space-y-3 border-t border-divider bg-[var(--color-surface-muted)] p-3">
          {Object.entries(item.args).map(([k, v]) => (
            <div key={k}>
              <div className="mb-1 flex items-center justify-between text-[12px] text-text-secondary">
                <span className="font-mono text-[11px] font-medium">{k}</span>
                <CopyButton text={String(v)} label="Copy" />
              </div>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 font-mono text-[12px] text-ink">
                {String(v)}
              </pre>
            </div>
          ))}

          {item.result !== undefined && (
            <div>
              <div className="mb-1 flex items-center justify-between text-[12px] text-text-secondary">
                <span className="text-[12px] font-semibold">Output Result</span>
                <CopyButton text={item.result} label="Copy output" />
              </div>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 font-mono text-[12px] text-ink">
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
    <div className="surface-card overflow-hidden">
      {/* Header Bar */}
      <button
        type="button"
        onClick={() => setUserExpanded(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors duration-fast hover:bg-row-hover"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)] text-primary">
            {isActive ? (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3.5" />
                <path className="opacity-85" fill="currentColor" d="M4 12a8 8 0 0 1 8-8V0C5.37 0 0 5.37 0 12h4Z" />
              </svg>
            ) : (
              <IconTerminal className="h-4 w-4" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-semibold text-heading">Execution steps</span>
              <span className="status-badge status-neutral tabular-nums">
                {visibleItems.length}
              </span>

              {isActive ? (
                <span className="status-badge status-info">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
                  Running
                </span>
              ) : errorCount > 0 ? (
                <span className="status-badge status-warning tabular-nums">
                  <IconAlertTriangle className="h-3.5 w-3.5" />
                  {errorCount} warning{errorCount > 1 ? 's' : ''}
                </span>
              ) : (
                <span className="status-badge status-success">
                  <IconCheck className="h-3.5 w-3.5" />
                  Completed
                </span>
              )}
            </div>

            {!expanded && (
              <p className="mt-0.5 truncate font-mono text-[12px] text-text-muted">
                {isActive && status ? status : currentPreview || 'Click to inspect tool calls and reasoning'}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-text-secondary">
          <span className="hidden sm:inline">{expanded ? 'Hide' : 'Details'}</span>
          <IconChevronDown
            className={`h-4 w-4 transition-transform duration-normal ${expanded ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      {/* Expanded Body */}
      {expanded && (
        <div className="border-t border-divider bg-[var(--color-surface-muted)] p-3.5">
          <div className="mb-3 flex items-center justify-between border-b border-divider pb-2 text-[12px] text-text-secondary">
            <span className="tabular-nums">
              {toolCount} {toolCount === 1 ? 'tool call' : 'tool calls'}
              {thoughtCount > 0 && ` · ${thoughtCount} ${thoughtCount === 1 ? 'thought' : 'thoughts'}`}
            </span>
            {toolCount > 0 && (
              <button
                type="button"
                onClick={() => setAllToolsOpen((v) => !v)}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                {allToolsOpen ? 'Collapse all outputs' : 'Expand all outputs'}
              </button>
            )}
          </div>

          <div className="relative space-y-2 pl-1">
            <div className="absolute bottom-3 left-[1.15rem] top-3 w-px bg-[var(--color-border)]" aria-hidden />

            {visibleItems.map((item, index) => {
              if (item.kind === 'thought') {
                return (
                  <div
                    key={`thought-${index}`}
                    className="relative z-10 flex items-start gap-2.5 rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
                  >
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary-light text-primary">
                      <IconLightbulb className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                        Thinking / Plan
                      </span>
                      <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">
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
                  className={`relative z-10 flex items-center gap-2 rounded border px-3 py-2 text-[12px] ${
                    item.error
                      ? 'border-[var(--color-error)]/30 bg-status-error-bg text-[var(--color-error-text)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-text-secondary'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      item.error ? 'bg-[var(--color-error)]' : 'bg-primary'
                    }`}
                  />
                  <span>{item.text}</span>
                </div>
              );
            })}

            {isActive && status && (
              <div className="relative z-10 flex items-center gap-2.5 rounded border border-primary-border bg-primary-light px-3 py-2 text-[12px]">
                <span className="h-2 w-2 shrink-0 rounded-full bg-primary motion-safe:animate-ping" />
                <span className="font-mono text-primary">{status}</span>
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
