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
    <div className="my-3.5 overflow-hidden rounded-xl border border-line/80 bg-[#0d1117] text-[#e6edf3] shadow-soft">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-3.5 py-2 font-sans text-xs text-white/70">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-white/60">{lang}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors hover:bg-white/10 hover:text-white"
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
      <pre className="!my-0 overflow-x-auto !rounded-none !border-0 !bg-transparent p-3.5 text-[0.84rem] leading-relaxed">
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
          className="ml-1 inline-block h-[1.05em] w-[3px] rounded-full bg-accent align-middle motion-safe:animate-pulse"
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
    <details className="group overflow-hidden rounded-xl border border-line bg-card text-sm shadow-soft">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3 py-2 select-none hover:bg-panel/40">
        <span className="rounded-md border border-line bg-panel px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink">
          {item.name}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">{summary(item.args)}</span>
        <span className={`text-xs font-medium ${pending ? 'text-accent' : 'text-muted'}`}>
          {pending ? 'running' : item.result === undefined ? 'no result' : 'done'}
        </span>
        <IconChevronDown className="h-3.5 w-3.5 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2.5 border-t border-line/70 bg-panel/25 p-3">
        {Object.entries(item.args).map(([k, v]) => (
          <div key={k}>
            <div className="mb-1 font-mono text-[11px] text-muted">{k}</div>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line/60 bg-panel p-2.5 font-mono text-xs">
              {String(v)}
            </pre>
          </div>
        ))}
        {item.result !== undefined && (
          <div>
            <div className="mb-1 font-mono text-[11px] text-muted">Result</div>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line/60 bg-panel p-2.5 font-mono text-xs">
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
  if (t === 'html' || t === 'react') return 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25';
  if (t === 'mermaid' || t === 'svg') return 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25';
  if (t === 'markdown') return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
  return 'bg-accent/12 text-accent border-accent/25';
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
        <div className="group flex flex-col items-end gap-1.5 animate-slide-up">
          <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-md border border-line/80 bg-panel px-4 py-2.5 text-[0.95rem] leading-relaxed text-ink shadow-soft">
            {item.images && item.images.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {item.images.map((src, idx) => (
                  <img
                    key={idx}
                    src={src}
                    alt="Attached"
                    className="max-h-52 rounded-xl border border-line bg-card object-contain shadow-soft"
                  />
                ))}
              </div>
            )}
            {item.text}
          </div>
          <div className="flex items-center gap-2 pr-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
            <button
              type="button"
              onClick={() => void copyMessage(item.text)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted transition-colors hover:bg-panel hover:text-ink"
            >
              {copied ? <IconCheck className="h-3 w-3 text-success" /> : <IconCopy className="h-3 w-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {onFork && itemIndex !== undefined && !running && (
              <button
                type="button"
                onClick={() => onFork(itemIndex)}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted transition-colors hover:bg-panel hover:text-ink"
              >
                <IconGitBranch className="h-3 w-3" />
                <span>Branch</span>
              </button>
            )}
          </div>
        </div>
      );

    case 'assistant':
      return (
        <div className="group flex items-start gap-3 animate-fade-in">
          <div className="mt-1 hidden shrink-0 sm:block">
            <LogoMark className="h-6 w-6 rounded-md shadow-soft" />
          </div>
          <div className="min-w-0 flex-1">
            <Markdown text={item.text} streaming={item.streaming} />
            {!item.streaming && (
              <div className="mt-2 flex items-center gap-1.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                <button
                  type="button"
                  onClick={() => void copyMessage(item.text)}
                  className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-xs text-muted transition-colors hover:border-line hover:bg-card hover:text-ink"
                >
                  {copied ? (
                    <>
                      <IconCheck className="h-3.5 w-3.5 text-success" />
                      <span className="font-medium text-success">Copied</span>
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
                    className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-xs text-muted transition-colors hover:border-line hover:bg-card hover:text-ink"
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
        <div className="flex items-start gap-2.5 rounded-xl border border-line/70 bg-panel/50 px-3.5 py-2.5 text-sm text-muted">
          <IconLightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <p className="font-serif italic leading-relaxed">{item.text}</p>
        </div>
      );

    case 'artifact':
      return (
        <button
          type="button"
          onClick={() => onOpenArtifact?.(item.id, item.version)}
          className="group flex w-full max-w-md items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-left shadow-soft transition-all hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-lift sm:ml-9"
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-mono text-[10px] font-bold uppercase ${artifactBadgeStyle(item.type)}`}
          >
            {item.type === 'code' ? <IconFileCode className="h-4 w-4" /> : item.type.slice(0, 4)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-ink">{item.title}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <span className="rounded bg-panel px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink">
                v{item.version}
              </span>
              <span className="capitalize">{item.type} artifact</span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-accent transition-transform group-hover:translate-x-0.5">
            <span>Open</span>
            <IconArrowRight className="h-3.5 w-3.5" />
          </span>
        </button>
      );

    case 'tool':
      return <ToolCard item={item} running={running} />;

    case 'notice':
      return (
        <div
          role={item.error ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2 text-xs leading-relaxed ${
            item.error
              ? 'border-danger/30 bg-danger/10 text-danger'
              : 'border-line/80 bg-panel/60 text-muted'
          }`}
        >
          {item.error ? (
            <IconAlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <IconInfo className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
          )}
          <span>{item.text}</span>
        </div>
      );
  }
});

export default MessageView;
