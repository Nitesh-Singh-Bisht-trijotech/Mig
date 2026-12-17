import { memo, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import type { Item } from './types';

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (node && typeof node === 'object' && 'props' in node) {
    return extractText((node as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

function CodeBlock({ className, children }: { className?: string; children?: ReactNode }) {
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
    <div className="my-3 overflow-hidden rounded-xl border border-line bg-[#0d1117] text-[#e6edf3]">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/5 px-3 py-1.5 font-sans text-xs text-white/70">
        <span className="font-mono">{lang}</span>
        <button
          type="button"
          onClick={copy}
          className="rounded px-2 py-0.5 text-xs transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="!my-0 !rounded-none !bg-transparent p-3 overflow-x-auto text-sm leading-relaxed">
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
      {streaming && <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-accent align-middle" />}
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
    <details className="group rounded-lg border border-line bg-card text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2">
        <span className="rounded bg-panel px-1.5 py-0.5 font-mono text-xs">{item.name}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">{summary(item.args)}</span>
        <span className="text-xs text-muted">{pending ? 'running' : item.result === undefined ? 'no result' : 'done'}</span>
      </summary>
      <div className="space-y-2 border-t border-line p-3">
        {Object.entries(item.args).map(([k, v]) => (
          <div key={k}>
            <div className="mb-0.5 text-xs text-muted">{k}</div>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-panel p-2 font-mono text-xs">{String(v)}</pre>
          </div>
        ))}
        {item.result !== undefined && (
          <div>
            <div className="mb-0.5 text-xs text-muted">Result</div>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded bg-panel p-2 font-mono text-xs">{item.result}</pre>
          </div>
        )}
      </div>
    </details>
  );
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
  switch (item.kind) {
    case 'user':
      return (
        <div className="group flex flex-col items-end gap-1">
          <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-panel px-4 py-2.5">
            {item.images && item.images.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {item.images.map((src, idx) => (
                  <img key={idx} src={src} alt="Attached" className="max-h-48 rounded-lg border border-line object-contain" />
                ))}
              </div>
            )}
            {item.text}
          </div>
          {onFork && itemIndex !== undefined && !running && (
            <button type="button" onClick={() => onFork(itemIndex)} className="px-2 text-xs text-muted opacity-0 transition-opacity hover:text-ink group-hover:opacity-100">
              Branch from here
            </button>
          )}
        </div>
      );
    case 'assistant':
      return (
        <div className="group">
          <Markdown text={item.text} streaming={item.streaming} />
          {onFork && itemIndex !== undefined && !running && !item.streaming && (
            <div className="mt-1 flex gap-3 opacity-0 transition-opacity group-hover:opacity-100">
              <button type="button" onClick={() => void navigator.clipboard?.writeText(item.text)} className="text-xs text-muted hover:text-ink">
                Copy
              </button>
              <button type="button" onClick={() => onFork(itemIndex)} className="text-xs text-muted hover:text-ink">
                Branch from here
              </button>
            </div>
          )}
        </div>
      );
    case 'thought':
      return <p className="font-serif italic text-muted">{item.text}</p>;
    case 'artifact':
      return (
        <button
          type="button"
          onClick={() => onOpenArtifact?.(item.id, item.version)}
          className="flex w-full max-w-md items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 text-left shadow-sm transition-colors hover:border-accent"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/10 font-mono text-xs font-semibold text-accent">
            {item.type.slice(0, 4).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-sm text-ink">{item.title}</div>
            <div className="text-xs text-muted">Artifact • v{item.version} • Click to preview</div>
          </div>
          <span className="text-xs font-medium text-accent">Open &rarr;</span>
        </button>
      );
    case 'tool':
      return <ToolCard item={item} running={running} />;
    case 'notice':
      return <p role={item.error ? 'alert' : 'status'} className={`text-sm ${item.error ? 'text-danger' : 'text-muted'}`}>{item.text}</p>;
  }
});

export default MessageView;
