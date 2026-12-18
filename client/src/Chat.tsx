import { ClipboardEvent, DragEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, attachStream, streamMessage } from './api';
import ArtifactPanel from './ArtifactPanel';
import { ApprovalDialog } from './Dialogs';
import FilesPanel from './FilesPanel';
import MessageView from './Message';
import { RuntimeProcess, type ProcessItem } from './RuntimeProcess';
import type { AppConfig, Approval, Artifact, Conv, Files, Item, Settings, SkillsSummary } from './types';

const MIGRATION_STARTERS = [
  {
    title: '1. Start Migration Intake',
    desc: 'Collect the 5 blocking landscape facts before selecting a route.',
    prompt: 'Start a BW-to-BDC migration intake for our landscape. Ask only for the missing blocking facts needed to choose candidate routes.',
  },
  {
    title: '2. Compare BDC Migration Routes',
    desc: 'Evaluate Lift/Shift/Innovate, Native Datasphere Rebuild, and Preserve & Integrate.',
    prompt: 'Compare the candidate SAP BW-to-BDC migration routes (Preserve & Integrate, Lift/Shift/Innovate, Native Datasphere Rebuild) including prerequisites, limitations, and "do not choose if" rules (excluding BW Bridge).',
  },
  {
    title: '3. Check Release & SP Floors',
    desc: 'Verify BW 7.5 / BW/4HANA floors for Lift to BDC Private Cloud and DPG.',
    prompt: 'Summarize the exact release, support package, and database prerequisites for Lifting BW to BDC Private Cloud and Data Product Generator (DPG), with SAP Notes to verify.',
  },
  {
    title: '4. Generate Datasphere CSNs from ZIP',
    desc: 'Parse uploaded BW metadata ZIP into per-object CSN folders in outputs/.',
    prompt: 'Extract and inspect the BW metadata archive in uploads/, then generate per-object SAP Datasphere CSN JSON files organized into typed folders under outputs/ (remote_tables, dimensions, texts, hierarchies, local_tables, views, analytic_models, plus companion replication_flows, transformation_flows, task_chains, data_access_controls, sac_stories) along with 00_csn_generation_manifest.json and 00_gaps_and_review_report.md.',
  },
];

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
  const [skillsSummary, setSkillsSummary] = useState<SkillsSummary | null>(null);
  const abort = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const pendingDeltaRef = useRef<{ kind: 'thought' | 'assistant'; text: string } | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const note = useCallback((text: string, error = false) => setItems((p) => [...p, { kind: 'notice', text, error }]), []);
  const loadFiles = useCallback(() => { api.files(conv.id).then(setFiles).catch(() => undefined); }, [conv.id]);
  const openArtifact = useCallback((id: string, version: number) => setActiveArt({ id, version }), []);

  const flushPendingDelta = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const delta = pendingDeltaRef.current;
    if (!delta) return;
    pendingDeltaRef.current = null;
    setItems((p) => {
      const last = p[p.length - 1];
      if (last && last.kind === delta.kind && last.streaming) {
        return [...p.slice(0, -1), { ...last, text: last.text + delta.text }];
      }
      return [...p, { kind: delta.kind, text: delta.text, streaming: true }];
    });
  }, []);

  useEffect(() => {
    api.skills().then(setSkillsSummary).catch(() => undefined);
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    abort.current = ac;
    pendingDeltaRef.current = null;
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    stickToBottomRef.current = true;
    setActiveArt(null);
    api.history(conv.id).then(setItems).catch((e) => note((e as Error).message, true));
    api.artifacts(conv.id).then(setArtifacts).catch(() => undefined);
    loadFiles();
    api.status(conv.id).then((st) => {
      if (!st.running || ac.signal.aborted) return;
      setRunning(true);
      setStatus('Working...');
      attachStream(conv.id, (ev, d) => { if (!ac.signal.aborted) handle(ev, d); }, ac.signal)
        .catch((e) => { if (!ac.signal.aborted) note((e as Error).message, true); })
        .finally(() => {
          flushPendingDelta();
          if (!ac.signal.aborted) {
            setRunning(false); setStatus(''); setApprovals([]);
            loadFiles(); onChanged();
          }
        });
    }).catch(() => undefined);
    return () => {
      ac.abort();   // close only the client SSE reader; backend run continues unless stopped
      pendingDeltaRef.current = null;
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv.id]);

  useEffect(() => {
    if (!stickToBottomRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(raf);
  }, [items, status]);
  useEffect(() => {
    const el = box.current;
    if (el) { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 200)}px`; }
  }, [input]);

  function handle(event: string, d: Record<string, any>) {
    if (event === 'thought_delta' || event === 'answer_delta') {
      const kind = event === 'thought_delta' ? 'thought' : 'assistant';
      if (pendingDeltaRef.current && pendingDeltaRef.current.kind !== kind) {
        flushPendingDelta();
      }
      if (pendingDeltaRef.current) {
        pendingDeltaRef.current.text += d.text;
      } else {
        pendingDeltaRef.current = { kind, text: d.text };
      }
      if (flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(flushPendingDelta, 50);
      }
      return;
    }

    flushPendingDelta();
    switch (event) {
      case 'status': setStatus((prev) => (prev === d.text ? prev : d.text)); break;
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

  async function send(overrideText?: string) {
    const rawText = (overrideText ?? input).trim();
    const attachedImages = [...images];
    if ((!rawText && attachedImages.length === 0) || running) return;
    const text = rawText || 'Analyze the attached image(s).';
    if (overrideText === undefined) setInput('');
    setImages([]);
    stickToBottomRef.current = true;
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
        (ev, d) => { if (!ac.signal.aborted) handle(ev, d); },
        ac.signal,
      );
    } catch (e) {
      if (!ac.signal.aborted) note((e as Error).message, true);
    } finally {
      flushPendingDelta();
      setRunning(false); setStatus(''); setApprovals([]);
      loadFiles(); onChanged();
    }
  }

  const isImageFile = (f: File) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(f.name);

  function addImageFiles(fileList: File[]) {
    for (const f of fileList) {
      if (!isImageFile(f)) continue;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImages((prev) => (prev.length >= 5 ? prev : prev.concat(reader.result as string)));
        }
      };
      reader.readAsDataURL(f);
    }
  }

  function onPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const fileItems = Array.from(e.clipboardData?.items ?? []).filter((i) => i.type.startsWith('image/'));
    if (!fileItems.length) return;
    e.preventDefault();
    const files = fileItems.map((item) => item.getAsFile()).filter((f): f is File => f !== null);
    addImageFiles(files);
  }

  const forkAt = useCallback(async (itemIndex: number) => {
    try {
      const branched = await api.forkConv(conv.id, itemIndex);
      onSelectConv?.(branched.id);
    } catch (e) {
      note((e as Error).message, true);
    }
  }, [conv.id, note, onSelectConv]);

  async function upload(list: FileList | File[]) {
    const picked = Array.from(list);
    if (!picked.length) return;
    try {
      const r = await api.upload(conv.id, picked);
      note(`Attached ${r.saved.join(', ')}. Ask the migration agent to analyze ${r.saved.length > 1 ? 'them' : 'it'}.`);
      loadFiles();
    } catch (e) { note((e as Error).message, true); }
  }

  async function answer(ok: boolean, scope: 'once' | 'session' | 'always' = 'once') {
    const [a, ...rest] = approvals;
    if (!a) return;
    if (ok && (scope === 'session' || scope === 'always')) {
      if (scope === 'always' && onChangeSettings) {
        onChangeSettings({ ...settings, approve: false });
      }
      setApprovals([]);
      await Promise.all([a, ...rest].map((item) => api.approve(item.id, true, 'session')))
        .catch((e) => note((e as Error).message, true));
      return;
    }
    setApprovals(rest);
    await api.approve(a.id, ok, 'once').catch((e) => note((e as Error).message, true));
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
  }
  function handlePickedFiles(list: FileList | File[]) {
    const picked = Array.from(list);
    if (!picked.length) return;
    const imgFiles = picked.filter(isImageFile);
    const otherFiles = picked.filter((f) => !isImageFile(f));
    if (imgFiles.length) addImageFiles(imgFiles);
    if (otherFiles.length) void upload(otherFiles);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    handlePickedFiles(e.dataTransfer.files);
  }

  const fileCount = files.uploads.length + files.outputs.length;
  const blocks = useMemo(() => groupChatBlocks(items, running), [items, running]);
  const hasActiveProcess = blocks.some((b) => b.kind === 'process' && b.isActive);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }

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

        <div ref={scrollRef} onScroll={handleScroll} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
            {items.length === 0 && !running && (
              <div className="py-10">
                <div className="text-center">
                  <span className="inline-block rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
                    SAP BW → SAP Business Data Cloud
                  </span>
                  <h2 className="mt-3 font-serif text-3xl font-semibold">Migration Architect</h2>
                  <p className="mx-auto mt-2 max-w-xl text-sm text-muted">
                    Describe your SAP BW landscape or attach object inventories / Readiness Check exports. Guidance is grounded in verified SAP migration skills—never executes production changes.
                  </p>
                </div>
                {skillsSummary?.available && (
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
                    {skillsSummary.domains.map((d) => (
                      <span key={d.id} className="rounded-lg border border-line bg-card px-2.5 py-1 text-muted">
                        <span className="font-medium text-ink">{d.id === 'bw_bdc_migration' ? 'Migration' : d.id.toUpperCase()} Specialist</span>
                        {' · '}{d.skills.length} skills
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {MIGRATION_STARTERS.map((s) => (
                    <button
                      key={s.title}
                      type="button"
                      onClick={() => {
                        if (s.title.startsWith('4.') && files.uploads.length === 0) {
                          note('Attach your BW metadata .zip export first (opening file picker), then click Generate Datasphere CSNs from ZIP.');
                          picker.current?.click();
                          return;
                        }
                        void send(s.prompt);
                      }}
                      className="rounded-xl border border-line bg-card p-3.5 text-left transition-colors hover:border-accent hover:bg-panel/60"
                    >
                      <div className="text-sm font-medium text-ink">{s.title}</div>
                      <div className="mt-1 text-xs text-muted">
                        {s.title.startsWith('4.') && files.uploads.length === 0
                          ? 'Click to attach your BW metadata .zip first (no file uploaded yet).'
                          : s.desc}
                      </div>
                    </button>
                  ))}
                </div>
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
                  itemIndex={b.kind === 'user' || b.kind === 'assistant' ? b.itemIndex : undefined}
                  running={running}
                  onOpenArtifact={openArtifact}
                  onFork={b.kind === 'user' || b.kind === 'assistant' ? forkAt : undefined}
                />
              );
            })}
            {running && status && !hasActiveProcess && (
              <p className="text-sm text-muted motion-safe:animate-pulse" role="status">
                {status}
              </p>
            )}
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
            <input ref={picker} type="file" multiple hidden onChange={(e) => { if (e.target.files) handlePickedFiles(e.target.files); e.target.value = ''; }} />
            <button type="button" onClick={() => picker.current?.click()} className="rounded-lg px-3 py-2 text-sm hover:bg-panel" aria-label="Attach a file or image">Attach</button>
            <textarea ref={box} rows={1} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKey} onPaste={onPaste}
              placeholder="Describe your BW release, SPS, DB, and target—or attach an inventory export" aria-label="Your migration question"
              className="max-h-52 min-h-[2.5rem] flex-1 resize-none bg-transparent px-1 py-2 outline-none" />
            {running ? (
              <button onClick={() => void api.stop(conv.id)} className="rounded-lg border border-line px-4 py-2">Stop</button>
            ) : (
              <button onClick={() => void send()} disabled={!input.trim() && images.length === 0} className="rounded-lg bg-accent px-4 py-2 font-medium text-white disabled:opacity-40">Send</button>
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
                <button
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, approve: !settings.approve })}
                  title="Automatically run sandbox commands without asking for confirmation"
                  className={`rounded border px-2 py-0.5 text-xs transition-colors ${
                    !settings.approve ? 'border-accent bg-accent/10 text-accent' : 'border-line bg-card text-muted hover:text-ink'
                  }`}
                >
                  Auto-approve {!settings.approve ? 'On' : 'Off'}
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
