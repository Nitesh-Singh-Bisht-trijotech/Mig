import { memo, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconFileCode,
  IconGitBranch,
  IconInfo,
  IconLightbulb,
  LogoMark,
} from './icons';
import type { Item } from './types';

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return extractText((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

export function CodeBlock({ className, children }: { className?: string; children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const langMatch = /language-([^\s]+)/.exec(className || '');
  const lang = langMatch?.[1] ?? 'text';
  const raw = extractText(children).replace(/\n$/, '');

  async function copy() {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore clipboard error */
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-[var(--color-border)] bg-[#0F172A] text-[#E2E8F0] shadow-card">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3 py-1.5 text-[12px] text-slate-300">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-300">
          {lang}
        </span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[12px] font-medium transition-colors duration-fast hover:bg-white/10 hover:text-white"
        >
          {copied ? (
            <>
              <IconCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <IconCopy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="!my-0 overflow-x-auto !rounded-none !border-0 !bg-transparent p-3.5 text-[13px] leading-relaxed">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

export const Markdown = memo(function Markdown({ text, streaming }: { text: string; streaming?: boolean }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={{
          a: (p) => <a {...p} target="_blank" rel="noreferrer" />,
          pre: ({ children }) => {
            const child = Array.isArray(children) ? children[0] : children;
            if (child && typeof child === 'object' && 'props' in child) {
              const props = (child as { props: { className?: string; children?: ReactNode } }).props;
              return <CodeBlock className={props.className}>{props.children}</CodeBlock>;
            }
            return <pre>{children}</pre>;
          },
        }}
      >
        {text}
      </ReactMarkdown>
      {streaming && (
        <span
          className="ml-1 inline-block h-[1.05em] w-[2px] bg-primary align-middle motion-safe:animate-pulse"
          aria-hidden
        />
      )}
    </div>
  );
});

function summary(args: Record<string, unknown>) {
  const v = (args.command ?? args.path ?? '') as string;
  return String(v).split('\n')[0].slice(0, 90);
}

function ToolCard({ item, running }: { item: Extract<Item, { kind: 'tool' }>; running: boolean }) {
  const pending = item.result === undefined && running;
  return (
    <details className="surface-card group overflow-hidden text-[13px]">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3 py-2 select-none transition-colors duration-fast hover:bg-row-hover">
        <span className="rounded border border-[var(--color-border)] bg-neutral-bg px-1.5 py-0.5 font-mono text-[11px] font-medium text-heading">
          {item.name}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-text-muted">
          {summary(item.args)}
        </span>
        <span className={`status-badge ${pending ? 'status-info' : item.result === undefined ? 'status-neutral' : 'status-success'}`}>
          {pending ? 'running' : item.result === undefined ? 'no result' : 'done'}
        </span>
        <IconChevronDown className="h-4 w-4 text-text-muted transition-transform duration-fast group-open:rotate-180" />
      </summary>
      <div className="space-y-2.5 border-t border-divider bg-[var(--color-surface-muted)] p-3">
        {Object.entries(item.args).map(([k, v]) => (
          <div key={k}>
            <div className="mb-1 font-mono text-[11px] font-medium text-text-secondary">{k}</div>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 font-mono text-[12px] text-ink">
              {String(v)}
            </pre>
          </div>
        ))}
        {item.result !== undefined && (
          <div>
            <div className="mb-1 font-mono text-[11px] font-medium text-text-secondary">Result</div>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 font-mono text-[12px] text-ink">
              {item.result}
            </pre>
          </div>
        )}
      </div>
    </details>
  );
}

function artifactBadgeStyle(type: string): string {
  const t = type.toLowerCase();
  if (t === 'html' || t === 'react') return 'bg-status-info-bg text-status-info border-primary-border';
  if (t === 'mermaid' || t === 'svg') return 'bg-primary-light text-heading border-primary-border';
  if (t === 'markdown') return 'bg-status-success-bg text-[var(--color-success)] border-[var(--color-success)]/25';
  return 'bg-neutral-bg text-text-secondary border-[var(--color-border)]';
}

const MessageView = memo(function MessageView({
  item,
  itemIndex,
  running,
  onOpenArtifact,
  onFork,
}: {
  item: Item;
  itemIndex?: number;
  running: boolean;
  onOpenArtifact?: (id: string, version: number) => void;
  onFork?: (index: number) => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copyMessage(text: string) {
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  switch (item.kind) {
    case 'user':
      return (
        <div className="group flex flex-col items-end gap-1 animate-slide-up">
          <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-lg border border-primary-border bg-primary-light px-4 py-2.5 text-[14px] leading-[1.5] text-ink">
            {item.images && item.images.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {item.images.map((src, idx) => (
                  <img
                    key={idx}
                    src={src}
                    alt="Attached"
                    className="max-h-52 rounded border border-[var(--color-border)] bg-[var(--color-surface)] object-contain"
                  />
                ))}
              </div>
            )}
            {item.text}
          </div>
          <div className="flex items-center gap-1 pr-1 opacity-0 transition-opacity duration-fast focus-within:opacity-100 group-hover:opacity-100">
            <button
              type="button"
              onClick={() => void copyMessage(item.text)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] text-text-muted transition-colors duration-fast hover:bg-neutral-bg hover:text-ink"
            >
              {copied ? <IconCheck className="h-3.5 w-3.5 text-[var(--color-success)]" /> : <IconCopy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {onFork && itemIndex !== undefined && !running && (
              <button
                type="button"
                onClick={() => onFork(itemIndex)}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] text-text-muted transition-colors duration-fast hover:bg-neutral-bg hover:text-ink"
              >
                <IconGitBranch className="h-3.5 w-3.5" />
                <span>Branch</span>
              </button>
            )}
          </div>
        </div>
      );

    case 'assistant':
      return (
        <div className="surface-card group flex items-start gap-3 p-4 sm:p-5 animate-fade-in">
          <div className="mt-0.5 hidden shrink-0 sm:block">
            <LogoMark className="h-6 w-auto" />
          </div>
          <div className="min-w-0 flex-1">
            <Markdown text={item.text} streaming={item.streaming} />
            {!item.streaming && (
              <div className="mt-3 flex items-center gap-1.5 border-t border-divider pt-2 opacity-70 transition-opacity duration-fast focus-within:opacity-100 group-hover:opacity-100">
                <button
                  type="button"
                  onClick={() => void copyMessage(item.text)}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[12px] font-medium text-text-secondary transition-colors duration-fast hover:bg-row-hover hover:text-ink"
                >
                  {copied ? (
                    <>
                      <IconCheck className="h-3.5 w-3.5 text-[var(--color-success)]" />
                      <span className="text-[var(--color-success)]">Copied</span>
                    </>
                  ) : (
                    <>
                      <IconCopy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                {onFork && itemIndex !== undefined && !running && (
                  <button
                    type="button"
                    onClick={() => onFork(itemIndex)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[12px] font-medium text-text-secondary transition-colors duration-fast hover:bg-row-hover hover:text-ink"
                  >
                    <IconGitBranch className="h-3.5 w-3.5" />
                    <span>Branch from here</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      );

    case 'thought':
      return (
        <div className="flex items-start gap-2.5 rounded-lg border border-divider bg-[var(--color-surface-muted)] px-3.5 py-2.5 text-[13px] text-text-secondary">
          <IconLightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="leading-relaxed">{item.text}</p>
        </div>
      );

    case 'artifact':
      return (
        <button
          type="button"
          onClick={() => onOpenArtifact?.(item.id, item.version)}
          className="surface-card group flex w-full max-w-md items-center gap-3 px-4 py-3 text-left transition-colors duration-fast hover:border-primary-border hover:bg-row-hover sm:ml-9"
        >
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded border font-mono text-[11px] font-semibold uppercase ${artifactBadgeStyle(item.type)}`}
          >
            {item.type === 'code' ? <IconFileCode className="h-4 w-4" /> : item.type.slice(0, 4)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold text-heading">{item.title}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-text-muted">
              <span className="rounded bg-neutral-bg px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-ink">
                v{item.version}
              </span>
              <span className="capitalize">{item.type} artifact</span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[13px] font-medium text-primary">
            <span>Open</span>
            <IconArrowRight className="h-3.5 w-3.5 transition-transform duration-fast group-hover:translate-x-0.5" />
          </span>
        </button>
      );

    case 'tool':
      return <ToolCard item={item} running={running} />;

    case 'notice':
      return (
        <div
          role={item.error ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded border px-3 py-2 text-[13px] leading-relaxed ${
            item.error
              ? 'border-[var(--color-error)]/30 bg-status-error-bg text-[var(--color-error-text)]'
              : 'border-[var(--color-border)] bg-status-info-bg text-text-secondary'
          }`}
        >
          {item.error ? (
            <IconAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-status-info" />
          )}
          <span>{item.text}</span>
        </div>
      );
  }
});

export default MessageView;
