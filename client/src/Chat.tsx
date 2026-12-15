import { ClipboardEvent, DragEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api, attachStream, streamMessage } from './api';
import ArtifactPanel from './ArtifactPanel';
import { ApprovalDialog } from './Dialogs';
import FilesPanel from './FilesPanel';
import MessageView from './Message';
import { RuntimeProcess, type ProcessItem } from './RuntimeProcess';
import type { AppConfig, Approval, Artifact, Conv, Files, Item, Settings } from './types';

type Props = {
  conv: Conv;
  cfg?: AppConfig;
  settings: Settings;
  onChangeSettings?: (s: Settings) => void;
  onChanged: () => void;
  onSelectConv?: (id: string) => void;
  onMenu: () => void;
};

type ChatBlock =
  | { kind: 'user'; id: string; itemIndex: number; item: Extract<Item, { kind: 'user' }> }
  | { kind: 'assistant'; id: string; itemIndex: number; item: Extract<Item, { kind: 'assistant' }> }
  | { kind: 'artifact'; id: string; item: Extract<Item, { kind: 'artifact' }> }
  | { kind: 'notice'; id: string; item: Extract<Item, { kind: 'notice' }> }
  | { kind: 'process'; id: string; items: ProcessItem[]; isActive: boolean };

function groupChatBlocks(items: Item[], running: boolean): ChatBlock[] {
  const blocks: ChatBlock[] = [];
  let currentProcess: ProcessItem[] = [];
  let processIndex = 0;

  function flushProcess() {
    if (currentProcess.length > 0) {
      blocks.push({
        kind: 'process',
        id: `process-${processIndex++}`,
        items: [...currentProcess],
        isActive: false,
      });
      currentProcess = [];
    }
  }

  items.forEach((it, idx) => {
    if (it.kind === 'tool' || it.kind === 'thought') {
      currentProcess.push(it);
    } else if (it.kind === 'notice') {
      if (currentProcess.length > 0) {
        currentProcess.push(it);
      } else {
        blocks.push({ kind: 'notice', id: `notice-${idx}`, item: it });
      }
    } else {
      flushProcess();
      if (it.kind === 'user') {
        blocks.push({ kind: 'user', id: `user-${idx}`, itemIndex: idx, item: it });
      } else if (it.kind === 'assistant') {
        blocks.push({ kind: 'assistant', id: `assistant-${idx}`, itemIndex: idx, item: it });
      } else if (it.kind === 'artifact') {
        blocks.push({ kind: 'artifact', id: `artifact-${idx}`, item: it });
      }
    }
  });

  flushProcess();

  if (running && blocks.length > 0 && blocks[blocks.length - 1].kind === 'process') {
    (blocks[blocks.length - 1] as Extract<ChatBlock, { kind: 'process' }>).isActive = true;
  }

  return blocks;
}

export default function Chat({ conv, cfg, settings, onChangeSettings, onChanged, onSelectConv, onMenu }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [activeArt, setActiveArt] = useState<{ id: string; version: number } | null>(null);
  const [files, setFiles] = useState<Files>({ uploads: [], outputs: [] });
  const [input, setInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState('');
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [showFiles, setShowFiles] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const note = (text: string, error = false) => setItems((p) => [...p, { kind: 'notice', text, error }]);
  const loadFiles = useCallback(() => { api.files(conv.id).then(setFiles).catch(() => undefined); }, [conv.id]);

  useEffect(() => {
    const ac = new AbortController();
    abort.current = ac;
    setActiveArt(null);
    api.history(conv.id).then(setItems).catch((e) => note((e as Error).message, true));
    api.artifacts(conv.id).then(setArtifacts).catch(() => undefined);
    loadFiles();
    api.status(conv.id).then((st) => {
      if (!st.running || ac.signal.aborted) return;
      setRunning(true);
      setStatus('Working...');
      attachStream(conv.id, handle, ac.signal)
        .catch((e) => { if (!ac.signal.aborted) note((e as Error).message, true); })
        .finally(() => {
          if (!ac.signal.aborted) {
            setRunning(false); setStatus(''); setApprovals([]);
            loadFiles(); onChanged();
          }
        });
    }).catch(() => undefined);
    return () => ac.abort();   // close only the client SSE reader; backend run continues unless stopped
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv.id]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [items, status]);
  useEffect(() => {
    const el = box.current;
    if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 200)}px`; }
  }, [input]);

  function handle(event: string, d: Record<string, any>) {
    switch (event) {
      case 'status': setStatus(d.text); break;
      case 'thought_delta':
        setItems((p) => {
          const last = p[p.length - 1];
          if (last && last.kind === 'thought' && last.streaming) {
            return [...p.slice(0, -1), { ...last, text: last.text + d.text }];
          }
          return [...p, { kind: 'thought', text: d.text, streaming: true }];
        });
        break;
      case 'answer_delta':
        setItems((p) => {
          const last = p[p.length - 1];
          if (last && last.kind === 'assistant' && last.streaming) {
            return [...p.slice(0, -1), { ...last, text: last.text + d.text }];
          }
          return [...p, { kind: 'assistant', text: d.text, streaming: true }];
        });
        break;
      case 'tool_call': setItems((p) => [...p, { kind: 'tool', id: d.id, name: d.name, args: d.args }]); break;
      case 'tool_result':
        setItems((p) => p.map((i) => (i.kind === 'tool' && i.id === d.id ? { ...i, result: d.content } : i)));
        break;
      case 'thought':
        setItems((p) => {
          const text = String(d.text ?? '').trim();
          if (d.streamed) {
            const idx = [...p].reverse().findIndex((i) => (i.kind === 'thought' || i.kind === 'assistant') && i.streaming);
            if (idx >= 0) {
              const realIdx = p.length - 1 - idx;
              if (!text) return p.filter((_, i) => i !== realIdx);
              const copy = [...p];
              copy[realIdx] = { kind: 'thought', text };
              return copy;
            }
          }
          return text ? [...p, { kind: 'thought', text }] : p;
        });
        break;
      case 'answer':
        setItems((p) => {
          if (d.streamed) {
            const idx = [...p].reverse().findIndex((i) => i.kind === 'assistant' && i.streaming);
            if (idx >= 0) {
              const realIdx = p.length - 1 - idx;
              const copy = [...p];
              copy[realIdx] = { kind: 'assistant', text: d.text };
              return copy;
            }
          }
          return [...p, { kind: 'assistant', text: d.text }];
        });
        break;
      case 'done':
        setItems((p) => p.map((i) => ((i.kind === 'assistant' || i.kind === 'thought') && i.streaming ? { ...i, streaming: false } : i)));
        break;
      case 'notice': note(d.text); break;
      case 'error': note(d.message, true); break;
      case 'approval_request':
        setApprovals((p) => (p.some((a) => a.id === d.id) ? p : [...p, { id: d.id, command: d.command }]));
        break;
      case 'artifact': {
        const art: Artifact = {
          id: d.id,
          title: d.title,
          type: d.type,
          language: d.language,
          content: d.content,
          version: d.version,
          created: d.created,
        };
        setArtifacts((p) => [...p.filter((a) => !(a.id === art.id && a.version === art.version)), art]);
        setActiveArt({ id: art.id, version: art.version });
        setItems((p) => [...p, { kind: 'artifact', id: art.id, title: art.title, type: art.type, language: art.language, version: art.version }]);
        break;
      }
      case 'files': loadFiles(); break;
    }
  }

  async function send() {
    const text = input.trim();
    if (!text || running) return;
    const attachedImages = [...images];
    setInput('');
    setImages([]);
    setItems((p) => [...p, { kind: 'user', text, images: attachedImages.length ? attachedImages : undefined }]);
    setRunning(true);
    setStatus('Starting...');
    const ac = new AbortController();
    abort.current = ac;
    try {
      await streamMessage(
        conv.id,
        {
          text,
          approve: settings.approve,
          max_steps: settings.maxSteps,
          images: attachedImages,
          model: settings.model || cfg?.default_model || undefined,
          thinking: settings.thinking,
        },
        handle,
        ac.signal,
      );
    } catch (e) {
      if (!ac.signal.aborted) note((e as Error).message, true);
    } finally {
      setRunning(false); setStatus(''); setApprovals([]);
      loadFiles(); onChanged();
    }
  }

  function onPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const fileItems = Array.from(e.clipboardData?.items ?? []).filter((i) => i.type.startsWith('image/'));
    if (!fileItems.length) return;
    e.preventDefault();
    for (const item of fileItems) {
      const f = item.getAsFile();
      if (!f) continue;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImages((prev) => prev.slice(0, 4).concat(reader.result as string));
        }
      };
      reader.readAsDataURL(f);
    }
  }

  async function forkAt(itemIndex: number) {
    try {
      const branched = await api.forkConv(conv.id, itemIndex);
      onSelectConv?.(branched.id);
    } catch (e) {
      note((e as Error).message, true);
    }
  }

  async function upload(list: FileList | File[]) {
    const picked = Array.from(list);
    if (!picked.length) return;
    try {
      const r = await api.upload(conv.id, picked);
      note(`Attached ${r.saved.join(', ')}. Ask a question about ${r.saved.length > 1 ? 'them' : 'it'}.`);
      loadFiles();
    } catch (e) { note((e as Error).message, true); }
  }

  async function answer(ok: boolean, scope: 'once' | 'session' = 'once') {
    const [a, ...rest] = approvals;
    if (!a) return;
    if (ok && scope === 'session') {
      setApprovals([]);
      await Promise.all([a, ...rest].map((item) => api.approve(item.id, true, 'session')))
        .catch((e) => note((e as Error).message, true));
      return;
    }
    setApprovals(rest);
    await api.approve(a.id, ok, scope).catch((e) => note((e as Error).message, true));
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
  }
  function onDrop(e: DragEvent) { e.preventDefault(); void upload(e.dataTransfer.files); }

  const fileCount = files.uploads.length + files.outputs.length;
  const blocks = groupChatBlocks(items, running);
  const hasActiveProcess = blocks.some((b) => b.kind === 'process' && b.isActive);

  return (
    <div className="flex h-full" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-line px-4 py-3">
          <button onClick={onMenu} className="rounded-md px-2 py-1 hover:bg-panel md:hidden" aria-label="Open conversations">Menu</button>
          <h1 className="min-w-0 flex-1 truncate font-serif text-lg font-semibold">{conv.title}</h1>
          <button onClick={() => setShowFiles((v) => !v)} className="rounded-md px-2 py-1 text-sm hover:bg-panel lg:hidden" aria-expanded={showFiles}>
            Files{fileCount ? ` (${fileCount})` : ''}
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
            {items.length === 0 && !running && (
              <div className="py-16 text-center">
                <h2 className="font-serif text-3xl font-semibold">What do you want to find out?</h2>
                <p className="mt-2 text-muted">Attach a file, then ask about it. Drag and drop works too.</p>
              </div>
            )}
            {blocks.map((b) => {
              if (b.kind === 'process') {
                return (
                  <RuntimeProcess
                    key={b.id}
                    items={b.items}
                    running={running}
                    isActive={b.isActive}
                    status={b.isActive ? status : undefined}
                  />
                );
              }
              return (
                <MessageView
                  key={b.id}
                  item={b.item}
                  running={running}
                  onOpenArtifact={(id, version) => setActiveArt({ id, version })}
                  onFork={b.kind === 'user' || b.kind === 'assistant' ? () => void forkAt(b.itemIndex) : undefined}
                />
              );
            })}
            {running && status && !hasActiveProcess && (
              <p className="text-sm text-muted motion-safe:animate-pulse" role="status">
                {status}
              </p>
            )}
            <div ref={bottom} />
          </div>
        </div>

        <div className="mx-auto w-full max-w-3xl px-4 pb-4">
          {images.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {images.map((src, idx) => (
                <div key={idx} className="relative">
                  <img src={src} alt="Pasted" className="h-16 w-16 rounded-lg border border-line object-cover" />
                  <button
                    type="button"
                    onClick={() => setImages((p) => p.filter((_, i) => i !== idx))}
                    className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-xs text-white"
                  >
                    &times;
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2 rounded-2xl border border-line bg-card p-2 focus-within:border-accent">
            <input ref={picker} type="file" multiple hidden onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = ''; }} />
            <button onClick={() => picker.current?.click()} className="rounded-lg px-3 py-2 text-sm hover:bg-panel" aria-label="Attach a file">Attach</button>
            <textarea ref={box} rows={1} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} onPaste={onPaste}
              placeholder="Ask about your files or paste an image" aria-label="Your question"
              className="max-h-52 min-h-[2.5rem] flex-1 resize-none bg-transparent px-1 py-2 outline-none" />
            {running ? (
              <button onClick={() => void api.stop(conv.id)} className="rounded-lg border border-line px-4 py-2">Stop</button>
            ) : (
              <button onClick={() => void send()} disabled={!input.trim()} className="rounded-lg bg-accent px-4 py-2 font-medium text-white disabled:opacity-40">Send</button>
            )}
          </div>
          {cfg && onChangeSettings && (
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted">
              <div className="flex items-center gap-2">
                {(cfg.models?.length ?? 0) > 0 && (
                  <select
                    aria-label="Model"
                    value={settings.model || cfg.default_model || ''}
                    onChange={(e) => onChangeSettings({ ...settings, model: e.target.value })}
                    className="rounded border border-line bg-card px-2 py-0.5 text-xs text-ink"
                  >
                    {(cfg.models ?? []).map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, thinking: !settings.thinking })}
                  className={`rounded border px-2 py-0.5 text-xs transition-colors ${
                    settings.thinking ? 'border-accent bg-accent/10 text-accent' : 'border-line bg-card text-muted hover:text-ink'
                  }`}
                >
                  Thinking {settings.thinking ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {activeArt ? (
        <ArtifactPanel
          artifacts={artifacts}
          activeId={activeArt.id}
          activeVersion={activeArt.version}
          onSelect={(id, version) => setActiveArt({ id, version })}
          onClose={() => setActiveArt(null)}
        />
      ) : (
        <aside className={`${showFiles ? 'fixed inset-y-0 right-0 z-30 w-80 max-w-full' : 'hidden'} overflow-y-auto border-l border-line bg-panel lg:static lg:block lg:w-80 lg:shrink-0`}>
          <FilesPanel id={conv.id} files={files} />
        </aside>
      )}
      {approvals[0] && <ApprovalDialog approval={approvals[0]} onAnswer={(ok, scope) => void answer(ok, scope)} />}
    </div>
  );
}
