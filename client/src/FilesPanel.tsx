import { fileUrl, zipUrl } from './api';
import type { FileInfo, Files } from './types';

const size = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

function List({ id, kind, files, empty }: { id: string; kind: 'uploads' | 'outputs'; files: FileInfo[]; empty: string }) {
  if (!files.length) return <p className="text-sm text-muted">{empty}</p>;
  const sorted = [...files].sort((a, b) => a.path.localeCompare(b.path));
  return (
    <ul className="space-y-1">
      {sorted.map((f) => (
        <li key={f.path} className="flex items-center gap-2 rounded-lg bg-card px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 truncate font-mono text-xs" title={f.path}>{f.path}</span>
          <span className="shrink-0 text-xs text-muted">{size(f.size)}</span>
          <a href={fileUrl(id, kind, f.path)} download className="shrink-0 text-xs text-accent underline underline-offset-2" aria-label={`Download ${f.path}`}>
            Download
          </a>
        </li>
      ))}
    </ul>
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
        <List id={id} kind="outputs" files={files.outputs} empty="Reports and spreadsheets the assistant makes will appear here." />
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
        <List id={id} kind="uploads" files={files.uploads} empty="Attach a file to ask questions about it." />
      </section>
    </div>
  );
}
