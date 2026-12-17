import { fileUrl, zipUrl } from './api';
import type { FileInfo, Files } from './types';

const size = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

function FileRow({ id, kind, file, label }: { id: string; kind: 'uploads' | 'outputs'; file: FileInfo; label?: string }) {
  return (
    <li className="flex items-center gap-2 rounded-lg bg-card px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 truncate font-mono text-xs" title={file.path}>{label ?? file.path}</span>
      <span className="shrink-0 text-xs text-muted">{size(file.size)}</span>
      <a href={fileUrl(id, kind, file.path)} download className="shrink-0 text-xs text-accent underline underline-offset-2" aria-label={`Download ${file.path}`}>
        Download
      </a>
    </li>
  );
}

function List({ id, kind, files, empty }: { id: string; kind: 'uploads' | 'outputs'; files: FileInfo[]; empty: string }) {
  if (!files.length) return <p className="text-sm text-muted">{empty}</p>;
  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
  const hasFolders = kind === 'outputs' && sorted.some((f) => f.path.includes('/'));
  if (!hasFolders) {
    return (
      <ul className="space-y-1">
        {sorted.map((f) => <FileRow key={f.path} id={id} kind={kind} file={f} />)}
      </ul>
    );
  }

  const rootFiles: FileInfo[] = [];
  const folders = new Map<string, FileInfo[]>();
  for (const f of sorted) {
    const slash = f.path.indexOf('/');
    if (slash < 0) {
      rootFiles.push(f);
    } else {
      const folder = f.path.slice(0, slash);
      const list = folders.get(folder) ?? [];
      list.push(f);
      folders.set(folder, list);
    }
  }

  return (
    <div className="space-y-2">
      {rootFiles.length > 0 && (
        <ul className="space-y-1">
          {rootFiles.map((f) => <FileRow key={f.path} id={id} kind={kind} file={f} />)}
        </ul>
      )}
      {Array.from(folders.entries()).map(([folder, items]) => (
        <details key={folder} open={items.length <= 8} className="rounded-lg border border-line bg-card/40">
          <summary className="flex cursor-pointer items-center justify-between px-3 py-1.5 font-mono text-xs font-medium text-ink select-none hover:bg-card">
            <span className="truncate">{folder}/</span>
            <span className="ml-2 shrink-0 rounded bg-panel px-1.5 py-0.5 text-[10px] text-muted">{items.length}</span>
          </summary>
          <ul className="space-y-1 border-t border-line/60 p-1.5">
            {items.map((f) => (
              <FileRow key={f.path} id={id} kind={kind} file={f} label={f.path.slice(folder.length + 1)} />
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

export default function FilesPanel({ id, files }: { id: string; files: Files }) {
  return (
    <div className="space-y-6 p-4">
      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold">Files from the assistant</h2>
          {files.outputs.length > 0 && (
            <a
              href={zipUrl(id, 'outputs')}
              download
              className="shrink-0 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
            >
              Download .zip
            </a>
          )}
        </div>
        <List id={id} kind="outputs" files={files.outputs} empty="Per-object Datasphere CSN folders, migration plans, and reports created by the agent will appear here." />
      </section>
      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-semibold">Your uploads</h2>
          {files.uploads.length > 1 && (
            <a
              href={zipUrl(id, 'uploads')}
              download
              className="shrink-0 rounded-md border border-line bg-card px-2 py-1 text-xs hover:bg-bg"
            >
              Download .zip
            </a>
          )}
        </div>
        <List id={id} kind="uploads" files={files.uploads} empty="Attach BW metadata ZIP exports, object inventories, or landscape docs." />
      </section>
    </div>
  );
}
