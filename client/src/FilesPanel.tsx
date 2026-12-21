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
  if (/\.(zip|tar|gz|7z|rar)$/.test(lower)) return <IconFileArchive className="h-4 w-4 shrink-0 text-[var(--color-warning)]" />;
  if (/\.(json|jsonc|csn|sql|ddl|dml|abap|cds|py|ts|tsx|mts|cts|js|jsx|mjs|cjs|html?|css|scss|less|xml|xsl|xslt|xsd|svg|ya?ml|toml|ini|cfg|conf|sh|bash|zsh|ps1|bat|cmd|go|rs|java|kt|c|h|cpp|hpp|cs|rb|php|swift|graphql|gql)$/.test(lower)) {
    return <IconFileCode className="h-4 w-4 shrink-0 text-primary" />;
  }
  if (/\.(md|txt|csv|pdf|docx?|xlsx?)$/.test(lower)) {
    return <IconFileText className="h-4 w-4 shrink-0 text-[var(--color-success)]" />;
  }
  return <IconFile className="h-4 w-4 shrink-0 text-text-muted" />;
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
      className={`group flex items-center gap-2 rounded border px-2.5 py-1.5 text-[13px] transition-colors duration-fast ${
        active
          ? 'border-primary-border bg-row-selected'
          : canPreview
            ? 'border-transparent bg-[var(--color-surface)] hover:border-primary-border hover:bg-row-hover'
            : 'border-transparent bg-[var(--color-surface)] hover:border-[var(--color-border)] hover:bg-row-hover'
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
          <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink">
            {displayName}
          </span>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-text-muted group-hover:hidden">
            {formatSize(file.size)}
          </span>
          <span className="status-badge status-info hidden shrink-0 group-hover:inline-flex">
            <IconEye className="h-3 w-3" />
            <span>Preview</span>
          </span>
        </button>
      ) : (
        <>
          {fileIcon(displayName)}
          <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink" title={file.path}>
            {displayName}
          </span>
          <span className="shrink-0 font-mono text-[11px] tabular-nums text-text-muted">
            {formatSize(file.size)}
          </span>
        </>
      )}
      <a
        href={fileUrl(id, kind, file.path)}
        download
        title={`Download ${file.path}`}
        aria-label={`Download ${file.path}`}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-text-muted transition-colors duration-fast hover:bg-primary-light hover:text-primary"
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
    <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface)]">
      <button
        type="button"
        onClick={() => setLocalOpen(!open)}
        className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-mono text-[12px] font-medium text-ink transition-colors duration-fast hover:bg-row-hover"
      >
        <IconChevronDown className={`h-3.5 w-3.5 shrink-0 text-text-muted transition-transform duration-fast ${open ? '' : '-rotate-90'}`} />
        {open ? (
          <IconFolderOpen className="h-3.5 w-3.5 shrink-0 text-primary" />
        ) : (
          <IconFolder className="h-3.5 w-3.5 shrink-0 text-text-muted" />
        )}
        <span className="min-w-0 flex-1 truncate" title={node.path}>{node.name}/</span>
        <span className="shrink-0 rounded bg-neutral-bg px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-text-secondary">
          {total}
        </span>
      </button>

      {open && (
        <div className="space-y-1.5 border-t border-divider bg-[var(--color-surface-muted)] p-1.5">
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
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-text-secondary">
            {title}
          </h3>
          {files.length > 0 && (
            <span className="rounded bg-neutral-bg px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-text-secondary">
              {files.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {hasFolders && tree.folders.size > 1 && (
            <button
              type="button"
              onClick={() => setForceExpand((v) => (v === true ? false : true))}
              className="text-[12px] font-medium text-primary hover:underline"
            >
              {forceExpand === true ? 'Collapse' : 'Expand'}
            </button>
          )}
          {files.length > (primaryZip ? 0 : 1) && (
            <a
              href={zipUrl(id, kind)}
              download
              className={primaryZip ? 'btn-primary btn-compact' : 'btn-secondary btn-compact'}
            >
              <IconDownload className="h-3.5 w-3.5" />
              <span>ZIP</span>
            </a>
          )}
        </div>
      </div>

      {files.length === 0 ? (
        <div className="rounded border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3 py-4 text-[12px] leading-relaxed text-text-muted">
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
    <div className="flex h-full flex-col bg-[var(--color-surface)]">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-semibold text-heading">Workspace Files</h2>
          <span className="status-badge status-neutral tabular-nums">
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
              className="btn-icon hidden lg:inline-flex"
            >
              <IconPanelRight className="h-4 w-4" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close files panel"
              className="btn-icon lg:hidden"
            >
              <IconX className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {totalCount > 4 && (
        <div className="border-b border-divider px-4 py-2.5">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter files..."
              className="form-control h-9 pl-8 pr-7 text-[13px]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-text-muted hover:text-ink"
              >
                <IconX className="h-3.5 w-3.5" />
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
