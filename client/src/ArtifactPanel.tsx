import { useEffect, useMemo, useState } from 'react';
import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconMaximize,
  IconMinimize,
  IconX,
} from './icons';
import { CodeBlock, Markdown } from './Message';
import type { Artifact } from './types';

type Props = {
  artifacts: Artifact[];
  activeId: string;
  activeVersion: number;
  onSelect: (id: string, version: number) => void;
  onClose: () => void;
};

function extFor(art: Artifact): string {
  const map: Record<string, string> = {
    html: 'html',
    svg: 'svg',
    mermaid: 'mmd',
    react: 'jsx',
    markdown: 'md',
  };
  if (map[art.type]) return map[art.type];
  if (art.language) return art.language;
  return 'txt';
}

function buildPreviewDoc(art: Artifact): string {
  if (art.type === 'html') return art.content;
  if (art.type === 'svg') {
    return `<!DOCTYPE html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fff;">${art.content}</body></html>`;
  }
  if (art.type === 'mermaid') {
    const escaped = art.content.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<!DOCTYPE html><html><head><script type="module">
import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
mermaid.initialize({ startOnLoad: true, theme: 'default' });
</script></head><body style="margin:16px;background:#fff;display:flex;justify-content:center;"><pre class="mermaid">${escaped}</pre></body></html>`;
  }
  if (art.type === 'react') {
    const code = art.content.replace(/<\/script>/gi, '<\\/script>');
    return `<!DOCTYPE html><html><head>
<script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
<script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
<script src="https://cdn.tailwindcss.com"></script>
</head><body style="margin:0;background:#fff;"><div id="root"></div>
<script type="text/babel">
${code}
const target = document.getElementById('root');
if (typeof App !== 'undefined') { ReactDOM.createRoot(target).render(<App />); }
</script></body></html>`;
  }
  return '';
}

export default function ArtifactPanel({ artifacts, activeId, activeVersion, onSelect, onClose }: Props) {
  const versions = useMemo(
    () => artifacts.filter((a) => a.id === activeId).sort((a, b) => a.version - b.version),
    [artifacts, activeId],
  );
  const current = versions.find((v) => v.version === activeVersion) ?? versions[versions.length - 1];
  const uniqueIds = useMemo(() => {
    const map = new Map<string, Artifact>();
    artifacts.forEach((a) => map.set(a.id, a));
    return Array.from(map.values());
  }, [artifacts]);

  const canPreview = current ? current.type !== 'code' : false;
  const [tab, setTab] = useState<'preview' | 'code'>(canPreview ? 'preview' : 'code');
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setTab(current && current.type !== 'code' ? 'preview' : 'code');
  }, [current?.id, current?.type]);

  if (!current) return null;

  async function copy() {
    try {
      await navigator.clipboard.writeText(current.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  function download() {
    const blob = new Blob([current.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${current.id}-v${current.version}.${extFor(current)}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const panelClass = expanded
    ? 'fixed inset-0 z-40 flex h-full w-full flex-col bg-[var(--color-surface)] shadow-dialog animate-fade-in'
    : 'fixed inset-0 z-30 flex h-full w-full flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-dialog animate-slide-in-right lg:static lg:z-auto lg:w-[48%] lg:min-w-[440px] lg:max-w-[760px] lg:shadow-none';

  return (
    <aside className={panelClass}>
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {uniqueIds.length > 1 ? (
            <select
              value={current.id}
              onChange={(e) => {
                const list = artifacts.filter((a) => a.id === e.target.value);
                const latest = list[list.length - 1];
                if (latest) onSelect(latest.id, latest.version);
              }}
              className="h-8 max-w-[210px] truncate rounded border border-input-border bg-[var(--color-surface)] px-2 text-[13px] font-semibold text-heading outline-none focus:border-primary"
            >
              {uniqueIds.map((u) => (
                <option key={u.id} value={u.id}>{u.title}</option>
              ))}
            </select>
          ) : (
            <h2 className="truncate text-[15px] font-semibold text-heading">{current.title}</h2>
          )}
          <span className="status-badge status-neutral shrink-0 border border-[var(--color-border)] font-mono text-[11px] uppercase">
            {current.type}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {versions.length > 1 && (
            <select
              aria-label="Artifact version"
              value={current.version}
              onChange={(e) => onSelect(current.id, Number(e.target.value))}
              className="h-8 rounded border border-input-border bg-[var(--color-surface)] px-2 font-mono text-[12px] tabular-nums text-ink outline-none focus:border-primary"
            >
              {versions.map((v) => (
                <option key={v.version} value={v.version}>v{v.version}</option>
              ))}
            </select>
          )}

          {canPreview && (
            <div className="flex rounded border border-[var(--color-border)] bg-[var(--color-surface)]">
              <button
                type="button"
                onClick={() => setTab('preview')}
                className={`border-b-2 px-2.5 py-1 text-[12px] font-medium transition-colors duration-fast ${
                  tab === 'preview'
                    ? 'border-primary bg-primary-light text-primary'
                    : 'border-transparent text-text-secondary hover:text-ink'
                }`}
              >
                Preview
              </button>
              <button
                type="button"
                onClick={() => setTab('code')}
                className={`border-b-2 px-2.5 py-1 text-[12px] font-medium transition-colors duration-fast ${
                  tab === 'code'
                    ? 'border-primary bg-primary-light text-primary'
                    : 'border-transparent text-text-secondary hover:text-ink'
                }`}
              >
                Code
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={copy}
            title="Copy artifact"
            aria-label="Copy artifact"
            className="btn-icon"
          >
            {copied ? <IconCheck className="h-4 w-4 text-[var(--color-success)]" /> : <IconCopy className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={download}
            title="Download artifact"
            aria-label="Download artifact"
            className="btn-icon"
          >
            <IconDownload className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Restore panel size' : 'Expand fullscreen'}
            aria-label={expanded ? 'Restore panel size' : 'Expand fullscreen'}
            className="btn-icon hidden lg:inline-flex"
          >
            {expanded ? <IconMinimize className="h-4 w-4" /> : <IconMaximize className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close artifact"
            title="Close"
            className="btn-icon"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === 'preview' && canPreview ? (
          current.type === 'markdown' ? (
            <div className="h-full overflow-y-auto bg-[var(--color-surface)] p-6">
              <div className="mx-auto max-w-3xl">
                <Markdown text={current.content} />
              </div>
            </div>
          ) : (
            <iframe
              key={`${current.id}-${current.version}`}
              title={current.title}
              sandbox="allow-scripts"
              srcDoc={buildPreviewDoc(current)}
              className="h-full w-full border-0 bg-white"
            />
          )
        ) : (
          <div className="h-full overflow-y-auto bg-[var(--color-background)] p-4">
            <CodeBlock className={`language-${current.language || current.type}`}>
              {current.content}
            </CodeBlock>
          </div>
        )}
      </div>
    </aside>
  );
}
