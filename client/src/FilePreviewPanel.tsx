import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import { fetchFileText, fileUrl } from './api';
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconDownload,
  IconMaximize,
  IconMinimize,
  IconX,
} from './icons';
import { Markdown } from './Message';
import type { FileInfo } from './types';

const MAX_PREVIEW_BYTES = 2 * 1024 * 1024;
const MAX_HIGHLIGHT_BYTES = 300 * 1024;

export type FilePreviewMeta = {
  kind: 'markdown' | 'code';
  label: string;
  lang: string;
  isJson?: boolean;
};

const EXT_MAP: Record<string, FilePreviewMeta> = {
  // Markdown
  md: { kind: 'markdown', label: 'MD', lang: 'markdown' },
  markdown: { kind: 'markdown', label: 'MD', lang: 'markdown' },
  // JSON / SAP Datasphere CSN
  json: { kind: 'code', label: 'JSON', lang: 'json', isJson: true },
  csn: { kind: 'code', label: 'CSN', lang: 'json', isJson: true },
  jsonc: { kind: 'code', label: 'JSONC', lang: 'json' },
  // Web & markup
  html: { kind: 'code', label: 'HTML', lang: 'xml' },
  htm: { kind: 'code', label: 'HTML', lang: 'xml' },
  xml: { kind: 'code', label: 'XML', lang: 'xml' },
  xsl: { kind: 'code', label: 'XSL', lang: 'xml' },
  xslt: { kind: 'code', label: 'XSLT', lang: 'xml' },
  xsd: { kind: 'code', label: 'XSD', lang: 'xml' },
  svg: { kind: 'code', label: 'SVG', lang: 'xml' },
  css: { kind: 'code', label: 'CSS', lang: 'css' },
  scss: { kind: 'code', label: 'SCSS', lang: 'scss' },
  less: { kind: 'code', label: 'LESS', lang: 'less' },
  // Scripts & programming languages
  py: { kind: 'code', label: 'PY', lang: 'python' },
  pyw: { kind: 'code', label: 'PY', lang: 'python' },
  js: { kind: 'code', label: 'JS', lang: 'javascript' },
  mjs: { kind: 'code', label: 'MJS', lang: 'javascript' },
  cjs: { kind: 'code', label: 'CJS', lang: 'javascript' },
  jsx: { kind: 'code', label: 'JSX', lang: 'javascript' },
  ts: { kind: 'code', label: 'TS', lang: 'typescript' },
  mts: { kind: 'code', label: 'MTS', lang: 'typescript' },
  cts: { kind: 'code', label: 'CTS', lang: 'typescript' },
  tsx: { kind: 'code', label: 'TSX', lang: 'typescript' },
  sql: { kind: 'code', label: 'SQL', lang: 'sql' },
  ddl: { kind: 'code', label: 'DDL', lang: 'sql' },
  dml: { kind: 'code', label: 'DML', lang: 'sql' },
  java: { kind: 'code', label: 'JAVA', lang: 'java' },
  kt: { kind: 'code', label: 'KT', lang: 'kotlin' },
  go: { kind: 'code', label: 'GO', lang: 'go' },
  rs: { kind: 'code', label: 'RS', lang: 'rust' },
  c: { kind: 'code', label: 'C', lang: 'c' },
  h: { kind: 'code', label: 'H', lang: 'c' },
  cpp: { kind: 'code', label: 'CPP', lang: 'cpp' },
  cc: { kind: 'code', label: 'CPP', lang: 'cpp' },
  hpp: { kind: 'code', label: 'HPP', lang: 'cpp' },
  cs: { kind: 'code', label: 'CS', lang: 'csharp' },
  rb: { kind: 'code', label: 'RB', lang: 'ruby' },
  php: { kind: 'code', label: 'PHP', lang: 'php' },
  swift: { kind: 'code', label: 'SWIFT', lang: 'swift' },
  r: { kind: 'code', label: 'R', lang: 'r' },
  sh: { kind: 'code', label: 'SH', lang: 'bash' },
  bash: { kind: 'code', label: 'BASH', lang: 'bash' },
  zsh: { kind: 'code', label: 'ZSH', lang: 'bash' },
  ps1: { kind: 'code', label: 'PS1', lang: 'text' },
  psm1: { kind: 'code', label: 'PSM1', lang: 'text' },
  bat: { kind: 'code', label: 'BAT', lang: 'text' },
  cmd: { kind: 'code', label: 'CMD', lang: 'text' },
  // SAP & schema
  abap: { kind: 'code', label: 'ABAP', lang: 'text' },
  cds: { kind: 'code', label: 'CDS', lang: 'text' },
  graphql: { kind: 'code', label: 'GQL', lang: 'graphql' },
  gql: { kind: 'code', label: 'GQL', lang: 'graphql' },
  // Config & structured text
  yaml: { kind: 'code', label: 'YAML', lang: 'yaml' },
  yml: { kind: 'code', label: 'YAML', lang: 'yaml' },
  toml: { kind: 'code', label: 'TOML', lang: 'ini' },
  ini: { kind: 'code', label: 'INI', lang: 'ini' },
  cfg: { kind: 'code', label: 'CFG', lang: 'ini' },
  conf: { kind: 'code', label: 'CONF', lang: 'ini' },
  properties: { kind: 'code', label: 'PROPS', lang: 'ini' },
  env: { kind: 'code', label: 'ENV', lang: 'bash' },
  diff: { kind: 'code', label: 'DIFF', lang: 'diff' },
  patch: { kind: 'code', label: 'PATCH', lang: 'diff' },
  csv: { kind: 'code', label: 'CSV', lang: 'text' },
  tsv: { kind: 'code', label: 'TSV', lang: 'text' },
  txt: { kind: 'code', label: 'TXT', lang: 'text' },
  log: { kind: 'code', label: 'LOG', lang: 'text' },
};

const NAME_MAP: Record<string, FilePreviewMeta> = {
  dockerfile: { kind: 'code', label: 'DOCKER', lang: 'dockerfile' },
  makefile: { kind: 'code', label: 'MAKE', lang: 'makefile' },
  '.gitignore': { kind: 'code', label: 'GIT', lang: 'text' },
  '.dockerignore': { kind: 'code', label: 'DOCKER', lang: 'text' },
  '.env': { kind: 'code', label: 'ENV', lang: 'bash' },
};

export function getFilePreviewMeta(path: string): FilePreviewMeta | null {
  const base = (path.split('/').pop() ?? path).toLowerCase();
  if (NAME_MAP[base]) return NAME_MAP[base];
  const dot = base.lastIndexOf('.');
  if (dot < 0 || dot === base.length - 1) return null;
  const ext = base.slice(dot + 1);
  return EXT_MAP[ext] ?? null;
}

const formatSize = (n: number) =>
  n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;

function fenceFor(code: string): string {
  const matches = code.match(/`+/g);
  const longest = matches ? Math.max(...matches.map((m) => m.length)) : 0;
  return '`'.repeat(Math.max(3, longest + 1));
}

const HighlightedCode = memo(function HighlightedCode({
  code,
  lang,
  wrap,
}: {
  code: string;
  lang: string;
  wrap: boolean;
}) {
  const preClass = `overflow-x-auto p-4 font-mono text-[0.82rem] leading-relaxed ${
    wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
  }`;
  const tooBigToHighlight = code.length > MAX_HIGHLIGHT_BYTES;

  if (lang === 'text' || tooBigToHighlight) {
    return (
      <pre className={preClass} style={{ tabSize: 2 }}>
        <code className="text-[#e6edf3]">{code}</code>
      </pre>
    );
  }

  const fence = fenceFor(code);
  const fenced = `${fence}${lang}\n${code}\n${fence}`;

  return (
    <pre className={preClass} style={{ tabSize: 2 }}>
      <ReactMarkdown
        rehypePlugins={[rehypeHighlight]}
        components={{
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => (
            <code className={`${className ?? ''} !border-0 !bg-transparent !p-0 text-[0.82rem] leading-relaxed`}>
              {children}
            </code>
          ),
        }}
      >
        {fenced}
      </ReactMarkdown>
    </pre>
  );
});

type Props = {
  convId: string;
  file: FileInfo;
  onClose: () => void;
};

export default function FilePreviewPanel({ convId, file, onClose }: Props) {
  const meta = useMemo(
    () => getFilePreviewMeta(file.path) ?? { kind: 'code' as const, label: 'FILE', lang: 'text' },
    [file.path],
  );
  const isMarkdown = meta.kind === 'markdown';

  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'primary' | 'raw'>('primary');
  const [wrap, setWrap] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const tooLarge = file.size > MAX_PREVIEW_BYTES;
  const slashIdx = file.path.lastIndexOf('/');
  const fileName = slashIdx >= 0 ? file.path.slice(slashIdx + 1) : file.path;
  const folderPath = slashIdx >= 0 ? file.path.slice(0, slashIdx) : '';
  const downloadHref = fileUrl(convId, 'outputs', file.path);

  useEffect(() => {
    setTab('primary');
    setCopied(false);
  }, [file.path]);

  useEffect(() => {
    setCopied(false);
    if (tooLarge) {
      setContent(null);
      setError('');
      setLoading(false);
      return;
    }

    const ac = new AbortController();
    setLoading(true);
    setError('');
    fetchFileText(convId, 'outputs', file.path, ac.signal)
      .then((text) => {
        if (!ac.signal.aborted) {
          setContent(text);
          setLoading(false);
        }
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) {
          setError(e instanceof Error ? e.message : 'Failed to load file preview.');
          setLoading(false);
        }
      });

    return () => ac.abort();
  }, [convId, file.path, file.modified, file.size, tooLarge, reloadTick]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (expanded) setExpanded(false);
      else onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded, onClose]);

  const isBinary = useMemo(() => content !== null && content.includes('\0'), [content]);

  const prettyJson = useMemo(() => {
    if (!meta.isJson || content === null || isBinary || content.length > MAX_HIGHLIGHT_BYTES) return null;
    try {
      const formatted = JSON.stringify(JSON.parse(content), null, 2);
      return formatted !== content.trim() ? formatted : null;
    } catch {
      return null;
    }
  }, [meta.isJson, content, isBinary]);

  const activeCode = tab === 'primary' && prettyJson !== null ? prettyJson : (content ?? '');
  const lineCount = useMemo(
    () => (activeCode.length === 0 ? 0 : activeCode.split('\n').length),
    [activeCode],
  );
  const highlightSkipped = !isMarkdown && activeCode.length > MAX_HIGHLIGHT_BYTES;

  const copy = useCallback(async () => {
    if (content === null || isBinary) return;
    const textToCopy = isMarkdown ? content : activeCode;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }, [content, isBinary, isMarkdown, activeCode]);

  const showTabs = !tooLarge && !loading && !error && !isBinary && (isMarkdown || prettyJson !== null);

  const panelClass = expanded
    ? 'fixed inset-0 z-40 flex h-full w-full flex-col bg-bg shadow-lift animate-fade-in'
    : 'fixed inset-0 z-30 flex h-full w-full flex-col border-l border-line bg-bg shadow-lift animate-slide-in-right lg:static lg:z-auto lg:w-[48%] lg:min-w-[440px] lg:max-w-[760px] lg:shadow-none';

  return (
    <aside className={panelClass} aria-label={`File preview for ${file.path}`}>
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line bg-panel/70 px-3 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-serif text-base font-semibold leading-tight text-ink" title={file.path}>
              {fileName}
            </h2>
            {folderPath && (
              <div className="truncate font-mono text-[10px] leading-tight text-muted" title={folderPath}>
                {folderPath}/
              </div>
            )}
          </div>
          <span className="shrink-0 rounded-md border border-line bg-card px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-muted">
            {meta.label}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {showTabs && (
            <div className="flex rounded-lg border border-line bg-card p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setTab('primary')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  tab === 'primary' ? 'bg-accent text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {isMarkdown ? 'Preview' : 'Pretty'}
              </button>
              <button
                type="button"
                onClick={() => setTab('raw')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  tab === 'raw' ? 'bg-accent text-white' : 'text-muted hover:text-ink'
                }`}
              >
                Raw
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void copy()}
            disabled={content === null || loading || isBinary}
            title="Copy file content"
            aria-label="Copy file content"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-muted transition-colors hover:bg-panel hover:text-ink disabled:opacity-40"
          >
            {copied ? <IconCheck className="h-3.5 w-3.5 text-success" /> : <IconCopy className="h-3.5 w-3.5" />}
          </button>

          <a
            href={downloadHref}
            download
            title={`Download ${file.path}`}
            aria-label={`Download ${file.path}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-muted transition-colors hover:bg-panel hover:text-ink"
          >
            <IconDownload className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Restore panel size' : 'Expand fullscreen'}
            aria-label={expanded ? 'Restore panel size' : 'Expand fullscreen'}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-line bg-card text-muted transition-colors hover:bg-panel hover:text-ink lg:inline-flex"
          >
            {expanded ? <IconMinimize className="h-3.5 w-3.5" /> : <IconMaximize className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            title="Close preview (Esc)"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-panel hover:text-ink"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-hidden">
        {tooLarge ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <IconAlertTriangle className="h-6 w-6 text-warn" />
            <p className="text-sm font-medium text-ink">File is too large to preview inline ({formatSize(file.size)})</p>
            <p className="max-w-xs text-xs text-muted">Download the file to open it in a local editor.</p>
            <a
              href={downloadHref}
              download
              className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-soft transition-colors hover:bg-accent-hover"
            >
              <IconDownload className="h-3.5 w-3.5" />
              <span>Download {fileName}</span>
            </a>
          </div>
        ) : loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-sm text-muted">
            <span className="h-2 w-2 rounded-full bg-accent motion-safe:animate-ping" />
            <span>Loading preview...</span>
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <IconAlertTriangle className="h-6 w-6 text-danger" />
            <p className="max-w-sm text-sm text-danger" role="alert">{error}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-panel"
              >
                Retry
              </button>
              <a
                href={downloadHref}
                download
                className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <IconDownload className="h-3.5 w-3.5" />
                <span>Download</span>
              </a>
            </div>
          </div>
        ) : isBinary ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <IconAlertTriangle className="h-6 w-6 text-warn" />
            <p className="text-sm font-medium text-ink">Binary file cannot be previewed</p>
            <a
              href={downloadHref}
              download
              className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-soft transition-colors hover:bg-accent-hover"
            >
              <IconDownload className="h-3.5 w-3.5" />
              <span>Download {fileName}</span>
            </a>
          </div>
        ) : isMarkdown && tab === 'primary' ? (
          <div className="h-full overflow-y-auto p-6">
            <div className="mx-auto max-w-3xl">
              {content && content.trim() ? (
                <Markdown text={content} />
              ) : (
                <p className="text-sm italic text-muted">This markdown file is empty.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col overflow-hidden p-4">
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line/80 bg-[#0d1117] text-[#e6edf3] shadow-soft">
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs text-white/70">
                <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-white/60">
                  <span className="uppercase tracking-wider">{meta.label}</span>
                  <span>·</span>
                  <span>{lineCount} {lineCount === 1 ? 'line' : 'lines'}</span>
                  <span>·</span>
                  <span>{formatSize(file.size)}</span>
                  {highlightSkipped && (
                    <span className="hidden rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/70 sm:inline">
                      Plain text (large file)
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setWrap((v) => !v)}
                  aria-pressed={wrap}
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    wrap ? 'bg-white/20 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {wrap ? 'Wrapped' : 'Wrap'}
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-auto">
                {activeCode.length > 0 ? (
                  <HighlightedCode code={activeCode} lang={meta.lang} wrap={wrap} />
                ) : (
                  <p className="p-4 text-sm italic text-white/50">This file is empty.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
