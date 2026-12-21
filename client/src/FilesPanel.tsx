import { useMemo, useState } from 'react';
import { fileUrl, zipUrl } from './api';
import { getFilePreviewMeta } from './FilePreviewPanel';
import {
  IconChevronDown,
  IconDownload,
  IconEye,
  IconFile,
  IconFileArchive,
  IconFileCode,
  IconFileText,
  IconFolder,
  IconFolderOpen,
  IconPanelRight,
  IconSearch,
  IconX,
} from './icons';
import type { FileInfo, Files } from './types';

const formatSize = (n: number) =>
  n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;

function fileIcon(name: string) {
  const lower = name.toLowerCase();
  if (/\.(zip|tar|gz|7z|rar)$/.test(lower)) return <IconFileArchive className="h-3.5 w-3.5 shrink-0 text-warn" />;
  if (/\.(json|jsonc|csn|sql|ddl|dml|abap|cds|py|ts|tsx|mts|cts|js|jsx|mjs|cjs|html?|css|scss|less|xml|xsl|xslt|xsd|svg|ya?ml|toml|ini|cfg|conf|sh|bash|zsh|ps1|bat|cmd|go|rs|java|kt|c|h|cpp|hpp|cs|rb|php|swift|graphql|gql)$/.test(lower)) {
    return <IconFileCode className="h-3.5 w-3.5 shrink-0 text-accent" />;
  }
  if (/\.(md|txt|csv|pdf|docx?|xlsx?)$/.test(lower)) {
    return <IconFileText className="h-3.5 w-3.5 shrink-0 text-success" />;
  }
  return <IconFile className="h-3.5 w-3.5 shrink-0 text-muted" />;
}

function FileRow({
  id,
  kind,
  file,
  label,
  onPreview,
  active,
}: {
  id: string;
  kind: 'uploads' | 'outputs';
  file: FileInfo;
  label?: string;
  onPreview?: (file: FileInfo) => void;
  active?: boolean;
}) {
  const displayName = label ?? file.path;
  const canPreview = Boolean(onPreview && kind === 'outputs' && getFilePreviewMeta(file.path));

  return (
    <li
      className={`group flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm transition-colors ${
        active
          ? 'border-accent/60 bg-accent/10'
          : canPreview
            ? 'border-transparent bg-card hover:border-accent/50'
            : 'border-transparent bg-card hover:border-line'
      }`}
    >
      {canPreview ? (
        <button
          type="button"
          onClick={() => onPreview?.(file)}
          title={`Preview ${file.path}`}
          className="flex min-w-0 flex-1 items-center gap-2 rounded text-left outline-none"
        >
          {fileIcon(displayName)}
          <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-ink">
            {displayName}
          </span>
          <span className="shrink-0 font-mono text-[10px] text-muted group-hover:hidden">
            {formatSize(file.size)}
          </span>
          <span className="hidden shrink-0 items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent group-hover:inline-flex">
            <IconEye className="h-3 w-3" />
            <span>Preview</span>
          </span>
        </button>
      ) : (
        <>
          {fileIcon(displayName)}
          <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-ink" title={file.path}>
            {displayName}
          </span>
          <span className="shrink-0 font-mono text-[10px] text-muted">{formatSize(file.size)}</span>
        </>
      )}
      <a
        href={fileUrl(id, kind, file.path)}
        download
        title={`Download ${file.path}`}
        aria-label={`Download ${file.path}`}
        className="shrink-0 rounded-md p-1 text-muted transition-colors hover:bg-panel hover:text-accent"
      >
        <IconDownload className="h-3.5 w-3.5" />
      </a>
    </li>
  );
}

type TreeNode = {
  name: string;
  path: string;
  files: FileInfo[];
  folders: Map<string, TreeNode>;
};

function buildTree(files: FileInfo[]): TreeNode {
  const root: TreeNode = { name: '', path: '', files: [], folders: new Map() };
  for (const f of files) {
    const parts = f.path.split('/');
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      const nextPath = cur.path ? `${cur.path}/${seg}` : seg;
      let child = cur.folders.get(seg);
      if (!child) {
        child = { name: seg, path: nextPath, files: [], folders: new Map() };
        cur.folders.set(seg, child);
      }
      cur = child;
    }
    cur.files.push(f);
  }
  return root;
}

function countTreeFiles(node: TreeNode): number {
  let total = node.files.length;
  for (const child of node.folders.values()) {
    total += countTreeFiles(child);
  }
  return total;
}

function FolderBranch({
  id,
  kind,
  node,
  defaultOpen,
  forceExpand,
  onPreviewFile,
  activePreviewPath,
}: {
  id: string;
  kind: 'uploads' | 'outputs';
  node: TreeNode;
  defaultOpen: boolean;
  forceExpand: boolean | null;
  onPreviewFile?: (file: FileInfo) => void;
  activePreviewPath?: string | null;
}) {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const open = forceExpand !== null ? forceExpand : localOpen;
  const total = countTreeFiles(node);

  return (
    <div className="rounded-xl border border-line/80 bg-card/45">
      <button
        type="button"
        onClick={() => setLocalOpen(!open)}
        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left font-mono text-xs font-medium text-ink transition-colors hover:bg-card"
      >
        <IconChevronDown className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${open ? '' : '-rotate-90'}`} />
        {open ? (
          <IconFolderOpen className="h-3.5 w-3.5 shrink-0 text-accent" />
        ) : (
          <IconFolder className="h-3.5 w-3.5 shrink-0 text-muted" />
        )}
        <span className="min-w-0 flex-1 truncate">{node.name}/</span>
        <span className="shrink-0 rounded-full bg-panel px-1.5 py-0.5 text-[10px] font-medium text-muted">
          {total}
        </span>
      </button>

      {open && (
        <div className="space-y-1.5 border-t border-line/60 p-1.5">
          {Array.from(node.folders.values())
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((child) => (
              <FolderBranch
                key={child.path}
                id={id}
                kind={kind}
                node={child}
                defaultOpen={countTreeFiles(child) <= 6}
                forceExpand={forceExpand}
                onPreviewFile={onPreviewFile}
                activePreviewPath={activePreviewPath}
              />
            ))}
          {node.files.length > 0 && (
            <ul className="space-y-1">
              {node.files
                .sort((a, b) => a.path.localeCompare(b.path))
                .map((f) => (
                  <FileRow
                    key={f.path}
                    id={id}
                    kind={kind}
                    file={f}
                    label={f.path.split('/').pop()}
                    onPreview={onPreviewFile}
                    active={activePreviewPath === f.path}
                  />
                ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function FileSection({
  id,
  kind,
  title,
  files,
  empty,
  primaryZip,
  onPreviewFile,
  activePreviewPath,
}: {
  id: string;
  kind: 'uploads' | 'outputs';
  title: string;
  files: FileInfo[];
  empty: string;
  primaryZip?: boolean;
  onPreviewFile?: (file: FileInfo) => void;
  activePreviewPath?: string | null;
}) {
  const [forceExpand, setForceExpand] = useState<boolean | null>(null);
  const tree = useMemo(() => buildTree(files), [files]);
  const hasFolders = tree.folders.size > 0;

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h3>
          {files.length > 0 && (
            <span className="rounded-full bg-card px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink border border-line/70">
              {files.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {hasFolders && tree.folders.size > 1 && (
            <button
              type="button"
              onClick={() => setForceExpand((v) => (v === true ? false : true))}
              className="text-[11px] font-medium text-muted hover:text-accent"
            >
              {forceExpand === true ? 'Collapse' : 'Expand'}
            </button>
          )}
          {files.length > (primaryZip ? 0 : 1) && (
            <a
              href={zipUrl(id, kind)}
              download
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                primaryZip
                  ? 'bg-accent text-white shadow-soft hover:bg-accent-hover'
                  : 'border border-line bg-card text-ink hover:border-accent/40 hover:bg-bg'
              }`}
            >
              <IconDownload className="h-3 w-3" />
              <span>ZIP</span>
            </a>
          )}
        </div>
      </div>

      {files.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-card/40 px-3 py-4 text-xs leading-relaxed text-muted">
          {empty}
        </div>
      ) : !hasFolders ? (
        <ul className="space-y-1">
          {[...files]
            .sort((a, b) => a.path.localeCompare(b.path))
            .map((f) => (
              <FileRow
                key={f.path}
                id={id}
                kind={kind}
                file={f}
                onPreview={onPreviewFile}
                active={activePreviewPath === f.path}
              />
            ))}
        </ul>
      ) : (
        <div className="space-y-2">
          {tree.files.length > 0 && (
            <ul className="space-y-1">
              {tree.files
                .sort((a, b) => a.path.localeCompare(b.path))
                .map((f) => (
                  <FileRow
                    key={f.path}
                    id={id}
                    kind={kind}
                    file={f}
                    onPreview={onPreviewFile}
                    active={activePreviewPath === f.path}
                  />
                ))}
            </ul>
          )}
          {Array.from(tree.folders.values())
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((node) => (
              <FolderBranch
                key={node.path}
                id={id}
                kind={kind}
                node={node}
                defaultOpen={countTreeFiles(node) <= 8}
                forceExpand={forceExpand}
                onPreviewFile={onPreviewFile}
                activePreviewPath={activePreviewPath}
              />
            ))}
        </div>
      )}
    </section>
  );
}

export default function FilesPanel({
  id,
  files,
  onPreviewFile,
  activePreviewPath,
  onClose,
  onCollapseDesktop,
}: {
  id: string;
  files: Files;
  onPreviewFile?: (file: FileInfo) => void;
  activePreviewPath?: string | null;
  onClose?: () => void;
  onCollapseDesktop?: () => void;
}) {
  const [query, setQuery] = useState('');
  const totalCount = files.uploads.length + files.outputs.length;

  const q = query.trim().toLowerCase();
  const filteredOutputs = useMemo(
    () => (q ? files.outputs.filter((f) => f.path.toLowerCase().includes(q)) : files.outputs),
    [files.outputs, q],
  );
  const filteredUploads = useMemo(
    () => (q ? files.uploads.filter((f) => f.path.toLowerCase().includes(q)) : files.uploads),
    [files.uploads, q],
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
        <div className="flex items-center gap-2">
          <h2 className="font-serif text-base font-semibold text-ink">Workspace Files</h2>
          <span className="rounded-full bg-card px-2 py-0.5 font-mono text-[10px] font-medium text-muted border border-line/70">
            {totalCount}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {onCollapseDesktop && (
            <button
              type="button"
              onClick={onCollapseDesktop}
              title="Collapse files panel"
              aria-label="Collapse files panel"
              className="hidden rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink lg:inline-flex"
            >
              <IconPanelRight className="h-4 w-4" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close files panel"
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-card hover:text-ink lg:hidden"
            >
              <IconX className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {totalCount > 4 && (
        <div className="border-b border-line/70 px-4 py-2.5">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter files..."
              className="w-full rounded-lg border border-line bg-card py-1.5 pl-8 pr-7 text-xs text-ink placeholder:text-muted/75 outline-none focus:border-accent"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
              >
                <IconX className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
        <FileSection
          id={id}
          kind="outputs"
          title="Agent Outputs"
          files={filteredOutputs}
          empty={q ? 'No output files match your filter.' : 'Per-object Datasphere CSN folders, migration plans, and reports created by the agent will appear here.'}
          primaryZip
          onPreviewFile={onPreviewFile}
          activePreviewPath={activePreviewPath}
        />
        <FileSection
          id={id}
          kind="uploads"
          title="Your Uploads"
          files={filteredUploads}
          empty={q ? 'No uploaded files match your filter.' : 'Attach BW metadata ZIP exports, object inventories, or landscape docs.'}
        />
      </div>
    </div>
  );
}
