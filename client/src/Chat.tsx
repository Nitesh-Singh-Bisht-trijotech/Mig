import { ClipboardEvent, DragEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, attachStream, streamMessage } from './api';
import ArtifactPanel from './ArtifactPanel';
import { ApprovalDialog } from './Dialogs';
import FilePreviewPanel from './FilePreviewPanel';
import FilesPanel from './FilesPanel';
import {
  IconArrowDown,
  IconBookOpen,
  IconCompass,
  IconCpu,
  IconDatabase,
  IconFileArchive,
  IconFolder,
  IconLayers,
  IconMenu,
  IconPanelLeft,
  IconPanelRight,
  IconPaperclip,
  IconSend,
  IconShield,
  IconSquare,
  IconUploadCloud,
  IconX,
  LogoMark,
} from './icons';
import MessageView from './Message';
import { RuntimeProcess, type ProcessItem } from './RuntimeProcess';
import type { AppConfig, Approval, Artifact, Conv, FileInfo, Files, Item, Settings, SkillsSummary } from './types';

const MIGRATION_STARTERS = [
  {
    id: 'intake',
    badge: '01',
    icon: IconCompass,
    title: 'Start Migration Intake',
    desc: 'Collect the 5 blocking landscape facts before selecting a route.',
    prompt: 'Start a BW-to-BDC migration intake for our landscape. Ask only for the missing blocking facts needed to choose candidate routes.',
  },
  {
    id: 'routes',
    badge: '02',
    icon: IconLayers,
    title: 'Compare BDC Migration Routes',
    desc: 'Evaluate Lift/Shift/Innovate, Native Datasphere Rebuild, and Preserve & Integrate.',
    prompt: 'Compare the candidate SAP BW-to-BDC migration routes (Preserve & Integrate, Lift/Shift/Innovate, Native Datasphere Rebuild) including prerequisites, limitations, and "do not choose if" rules (excluding BW Bridge).',
  },
  {
    id: 'floors',
    badge: '03',
    icon: IconDatabase,
    title: 'Check Release & SP Floors',
    desc: 'Verify BW 7.5 / BW/4HANA floors for Lift to BDC Private Cloud and DPG.',
    prompt: 'Summarize the exact release, support package, and database prerequisites for Lifting BW to BDC Private Cloud and Data Product Generator (DPG), with SAP Notes to verify.',
  },
  {
    id: 'csn',
    badge: '04',
    icon: IconFileArchive,
    title: 'Generate Datasphere CSNs from ZIP',
    desc: 'Parse uploaded BW metadata ZIP into per-object CSN folders in outputs/.',
    prompt: 'Extract and inspect the BW metadata archive in uploads/, then generate per-object SAP Datasphere CSN JSON files organized into typed folders under outputs/ (remote_tables, dimensions, texts, hierarchies, local_tables, views, analytic_models, plus companion replication_flows, transformation_flows, task_chains, data_access_controls, sac_stories) along with 00_csn_generation_manifest.json and 00_gaps_and_review_report.md.',
  },
];

type Props = {
  conv: Conv;
  projectName?: string | null;
  cfg?: AppConfig;
  settings: Settings;
  skillsSummary?: SkillsSummary | null;
  desktopSidebarOpen?: boolean;
  desktopFilesOpen?: boolean;
  onToggleDesktopSidebar?: () => void;
  onToggleDesktopFiles?: () => void;
  onChangeSettings?: (s: Settings) => void;
  onChanged: () => void;
  onSelectConv?: (id: string) => void;
  onOpenSkills?: (domain?: string) => void;
  onToast?: (msg: string, tone?: 'info' | 'success' | 'error') => void;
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

export default function Chat({
  conv,
  projectName,
  cfg,
  settings,
  skillsSummary: skillsProp,
  desktopSidebarOpen = true,
  desktopFilesOpen = true,
  onToggleDesktopSidebar,
  onToggleDesktopFiles,
  onChangeSettings,
  onChanged,
  onSelectConv,
  onOpenSkills,
  onToast,
  onMenu,
}: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [activeArt, setActiveArt] = useState<{ id: string; version: number } | null>(null);
  const [previewFile, setPreviewFile] = useState<FileInfo | null>(null);
  const [files, setFiles] = useState<Files>({ uploads: [], outputs: [] });
  const [input, setInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState('');
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [showFiles, setShowFiles] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [localSkills, setLocalSkills] = useState<SkillsSummary | null>(null);
  const dragDepthRef = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const pendingDeltaRef = useRef<{ kind: 'thought' | 'assistant'; text: string } | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const skillsSummary = skillsProp ?? localSkills;

  const note = useCallback((text: string, error = false) => setItems((p) => [...p, { kind: 'notice', text, error }]), []);
  const loadFiles = useCallback(() => { api.files(conv.id).then(setFiles).catch(() => undefined); }, [conv.id]);
  const openArtifact = useCallback((id: string, version: number) => {
    setPreviewFile(null);
    setActiveArt({ id, version });
  }, []);
  const openMarkdownPreview = useCallback((file: FileInfo) => {
    setActiveArt(null);
    setPreviewFile(file);
    setShowFiles(false);
  }, []);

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
    if (!skillsProp) {
      api.skills().then(setLocalSkills).catch(() => undefined);
    }
  }, [skillsProp]);

  useEffect(() => {
    const ac = new AbortController();
    abort.current = ac;
    pendingDeltaRef.current = null;
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    stickToBottomRef.current = true;
    setShowScrollBtn(false);
    setActiveArt(null);
    setPreviewFile(null);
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
      ac.abort();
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
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    }
  }, [input]);

  function scrollToBottom() {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottomRef.current = true;
    setShowScrollBtn(false);
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }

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
        setPreviewFile(null);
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
    setShowScrollBtn(false);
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
    const pasted = fileItems.map((item) => item.getAsFile()).filter((f): f is File => f !== null);
    addImageFiles(pasted);
  }

  const forkAt = useCallback(async (itemIndex: number) => {
    try {
      const branched = await api.forkConv(conv.id, itemIndex);
      onToast?.('Created conversation branch', 'success');
      onSelectConv?.(branched.id);
    } catch (e) {
      note((e as Error).message, true);
    }
  }, [conv.id, note, onSelectConv, onToast]);

  async function upload(list: FileList | File[]) {
    const picked = Array.from(list);
    if (!picked.length) return;
    try {
      const r = await api.upload(conv.id, picked);
      note(`Attached ${r.saved.join(', ')}. Ask the migration agent to analyze ${r.saved.length > 1 ? 'them' : 'it'}.`);
      onToast?.(`Uploaded ${r.saved.length} file${r.saved.length > 1 ? 's' : ''}`, 'success');
      loadFiles();
    } catch (e) {
      note((e as Error).message, true);
      onToast?.((e as Error).message, 'error');
    }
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
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  }

  function handlePickedFiles(list: FileList | File[]) {
    const picked = Array.from(list);
    if (!picked.length) return;
    const imgFiles = picked.filter(isImageFile);
    const otherFiles = picked.filter((f) => !isImageFile(f));
    if (imgFiles.length) addImageFiles(imgFiles);
    if (otherFiles.length) void upload(otherFiles);
  }

  function onDragEnter(e: DragEvent) {
    e.preventDefault();
    if (!e.dataTransfer.types.includes('Files')) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function onDragLeave(e: DragEvent) {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragging(false);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);
    handlePickedFiles(e.dataTransfer.files);
  }

  const fileCount = files.uploads.length + files.outputs.length;
  const blocks = useMemo(() => groupChatBlocks(items, running), [items, running]);
  const hasActiveProcess = blocks.some((b) => b.kind === 'process' && b.isActive);

  function handleScroll() {
    const el = scrollRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = dist < 120;
    setShowScrollBtn(dist > 280);
  }

  return (
    <div
      className="relative flex h-full"
      onDragEnter={onDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {/* Drag & Drop Upload Overlay */}
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[var(--color-background)]/85 p-6 animate-fade-in">
          <div className="modal-panel flex max-w-md flex-col items-center gap-3 border-2 border-dashed border-primary px-10 py-8 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-light text-primary">
              <IconUploadCloud className="h-6 w-6" />
            </div>
            <div className="text-[18px] font-semibold text-heading">Drop files to attach</div>
            <p className="text-[13px] text-text-secondary">
              BW metadata ZIP exports, CSV/Excel inventories, documents, or screenshots.
            </p>
          </div>
        </div>
      )}

      <section className="relative flex min-w-0 flex-1 flex-col bg-[var(--color-background)]">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-3 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={onMenu}
              className="btn-icon md:hidden"
              aria-label="Open conversations"
            >
              <IconMenu className="h-4 w-4" />
            </button>

            {!desktopSidebarOpen && onToggleDesktopSidebar && (
              <button
                type="button"
                onClick={onToggleDesktopSidebar}
                title="Show sidebar"
                aria-label="Show sidebar"
                className="btn-icon hidden md:inline-flex"
              >
                <IconPanelLeft className="h-4 w-4" />
              </button>
            )}

            <div className="flex min-w-0 items-center gap-2.5">
              <h1 className="truncate text-[17px] font-semibold leading-tight text-heading">
                {conv.title}
              </h1>
              {projectName && (
                <span className="status-badge status-neutral hidden shrink-0 border border-[var(--color-border)] sm:inline-flex">
                  <IconFolder className="h-3.5 w-3.5 text-text-muted" />
                  <span className="max-w-[160px] truncate">{projectName}</span>
                </span>
              )}
              {running && (
                <span className="status-badge status-info shrink-0 border border-primary-border">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
                  Working
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onOpenSkills && (
              <button
                type="button"
                onClick={() => onOpenSkills('all')}
                title="Browse migration skills"
                className="btn-secondary btn-compact hidden sm:inline-flex"
              >
                <IconBookOpen className="h-3.5 w-3.5 text-primary" />
                <span>Skills</span>
              </button>
            )}

            {/* Mobile Files Drawer Toggle */}
            <button
              type="button"
              onClick={() => {
                if (previewFile) {
                  setPreviewFile(null);
                  setShowFiles(true);
                } else {
                  setShowFiles((v) => !v);
                }
              }}
              className="btn-secondary btn-compact lg:hidden"
              aria-expanded={showFiles}
            >
              <IconPanelRight className="h-3.5 w-3.5 text-text-secondary" />
              <span className="tabular-nums">Files{fileCount ? ` (${fileCount})` : ''}</span>
            </button>

            {/* Desktop Files Panel Toggle */}
            {!activeArt && onToggleDesktopFiles && (
              <button
                type="button"
                onClick={() => {
                  if (previewFile) {
                    setPreviewFile(null);
                    if (!desktopFilesOpen) onToggleDesktopFiles();
                  } else {
                    onToggleDesktopFiles();
                  }
                }}
                title={previewFile ? 'Back to files panel' : desktopFilesOpen ? 'Hide files panel' : 'Show files panel'}
                aria-label={previewFile ? 'Back to files panel' : desktopFilesOpen ? 'Hide files panel' : 'Show files panel'}
                className={`btn-compact hidden items-center gap-1.5 rounded border text-[12px] font-medium transition-colors duration-fast lg:inline-flex ${
                  desktopFilesOpen && !previewFile
                    ? 'border-primary-border bg-primary-light text-primary'
                    : 'border-input-border bg-[var(--color-surface)] text-text-secondary hover:bg-[var(--color-surface-muted)] hover:text-ink'
                }`}
              >
                <IconPanelRight className="h-3.5 w-3.5" />
                <span className="tabular-nums">Files{fileCount ? ` (${fileCount})` : ''}</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Transcript */}
        <div ref={scrollRef} onScroll={handleScroll} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-4xl space-y-4 px-4 py-5 sm:px-6">
            {items.length === 0 && !running && (
              <div className="py-4 sm:py-8 animate-fade-in">
                <div className="surface-card p-6 sm:p-8">
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                    <LogoMark className="h-10 w-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[20px] font-semibold leading-snug text-heading">
                          Migration Architect
                        </h2>
                        <span className="status-badge status-info border border-primary-border">
                          SAP BW → SAP Business Data Cloud
                        </span>
                      </div>
                      <p className="mt-1 max-w-2xl text-[14px] leading-relaxed text-text-secondary">
                        Describe your SAP BW landscape or attach object inventories and Readiness Check exports. Every recommendation is grounded in verified SAP skills—never executes production changes.
                      </p>
                    </div>
                  </div>

                  {skillsSummary?.available && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-divider pt-4 text-[12px]">
                      <span className="font-medium text-text-muted">Specialists:</span>
                      {skillsSummary.domains.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => onOpenSkills?.(d.id)}
                          className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-1 text-text-secondary transition-colors duration-fast hover:border-primary-border hover:bg-primary-light hover:text-primary"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                          <span className="font-medium text-ink">
                            {d.id === 'bw_bdc_migration' ? 'Migration' : d.id.toUpperCase()} Specialist
                          </span>
                          <span className="tabular-nums text-text-muted">({d.skills.length})</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {MIGRATION_STARTERS.map((s) => {
                      const Icon = s.icon;
                      const needsZip = s.id === 'csn' && files.uploads.length === 0;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            if (needsZip) {
                              onToast?.('Select your BW metadata .zip export first, then run the CSN starter.', 'info');
                              picker.current?.click();
                              return;
                            }
                            void send(s.prompt);
                          }}
                          className="group flex flex-col rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-left transition-colors duration-fast hover:border-primary-border hover:bg-row-hover"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded bg-primary-light text-primary transition-colors duration-fast group-hover:bg-primary group-hover:text-white">
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="font-mono text-[12px] font-medium tabular-nums text-text-muted">
                              {s.badge}
                            </span>
                          </div>
                          <div className="mt-3 text-[14px] font-semibold text-heading">{s.title}</div>
                          <div className="mt-1 text-[13px] leading-snug text-text-secondary">
                            {needsZip
                              ? 'Attach your BW metadata .zip export first (click to browse).'
                              : s.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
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
              <div className="flex items-center gap-2 text-[13px] text-text-secondary sm:ml-9" role="status">
                <span className="flex h-4 w-4 items-center justify-center">
                  <span className="h-2 w-2 rounded-full bg-primary motion-safe:animate-ping" />
                </span>
                <span className="font-medium">{status}</span>
              </div>
            )}
          </div>
        </div>

        {/* Floating Scroll to Bottom Button */}
        {showScrollBtn && (
          <button
            type="button"
            onClick={scrollToBottom}
            aria-label="Scroll to latest message"
            className="btn-secondary btn-compact absolute bottom-32 left-1/2 z-10 -translate-x-1/2 shadow-card animate-slide-up"
          >
            <IconArrowDown className="h-3.5 w-3.5 text-primary" />
            <span>Latest</span>
          </button>
        )}

        {/* Composer */}
        <div className="shrink-0 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3 sm:px-6">
          <div className="mx-auto w-full max-w-4xl">
            {images.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {images.map((src, idx) => (
                  <div key={idx} className="group relative">
                    <img
                      src={src}
                      alt="Pasted preview"
                      className="h-16 w-16 rounded border border-[var(--color-border)] bg-[var(--color-surface)] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImages((p) => p.filter((_, i) => i !== idx))}
                      aria-label="Remove image"
                      title="Remove image"
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded bg-[var(--color-error)] text-white hover:opacity-90"
                    >
                      <IconX className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-lg border border-input-border bg-[var(--color-surface)] p-2 transition-colors duration-fast focus-within:border-primary focus-within:ring-2 focus-within:ring-[#0070D2]/15">
              {files.uploads.length > 0 && (
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5 px-1">
                  <span className="status-badge status-info border border-primary-border tabular-nums">
                    <IconPaperclip className="h-3 w-3" />
                    {files.uploads.length} uploaded {files.uploads.length === 1 ? 'file' : 'files'} in workspace
                  </span>
                </div>
              )}

              <div className="flex items-end gap-2">
                <input
                  ref={picker}
                  type="file"
                  multiple
                  hidden
                  onChange={(e) => {
                    if (e.target.files) handlePickedFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => picker.current?.click()}
                  title="Attach file or image"
                  aria-label="Attach a file or image"
                  className="btn-icon h-9 w-9"
                >
                  <IconPaperclip className="h-4 w-4" />
                </button>

                <textarea
                  ref={box}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKey}
                  onPaste={onPaste}
                  placeholder="Describe your BW release, SPS, DB, and target—or attach an inventory export"
                  aria-label="Your migration question"
                  className="max-h-52 min-h-[36px] flex-1 resize-none bg-transparent px-1 py-1.5 text-[14px] leading-snug text-ink placeholder:text-placeholder outline-none"
                />

                {running ? (
                  <button
                    type="button"
                    onClick={() => void api.stop(conv.id)}
                    title="Stop generation"
                    className="btn-destructive"
                  >
                    <IconSquare className="h-3 w-3" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void send()}
                    disabled={!input.trim() && images.length === 0}
                    title="Send message (Enter)"
                    aria-label="Send message"
                    className="btn-primary"
                  >
                    <IconSend className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                )}
              </div>
            </div>

            {/* Controls Bar below Composer */}
            {cfg && onChangeSettings && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-text-muted">
                <div className="flex flex-wrap items-center gap-2">
                  {(cfg.models?.length ?? 0) > 0 && (
                    <select
                      aria-label="Model"
                      value={settings.model || cfg.default_model || ''}
                      onChange={(e) => onChangeSettings({ ...settings, model: e.target.value })}
                      className="h-8 rounded border border-input-border bg-[var(--color-surface)] px-2 font-mono text-[12px] font-medium text-ink outline-none transition-colors duration-fast focus:border-primary"
                    >
                      {(cfg.models ?? []).map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, thinking: !settings.thinking })}
                    className={`inline-flex h-8 items-center gap-1.5 rounded border px-2.5 text-[12px] font-medium transition-colors duration-fast ${
                      settings.thinking
                        ? 'border-primary-border bg-primary-light text-primary'
                        : 'border-input-border bg-[var(--color-surface)] text-text-secondary hover:bg-[var(--color-surface-muted)] hover:text-ink'
                    }`}
                  >
                    <IconCpu className="h-3.5 w-3.5" />
                    <span>Thinking {settings.thinking ? 'On' : 'Off'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onChangeSettings({ ...settings, approve: !settings.approve })}
                    title="Automatically run sandbox commands without asking for confirmation"
                    className={`inline-flex h-8 items-center gap-1.5 rounded border px-2.5 text-[12px] font-medium transition-colors duration-fast ${
                      !settings.approve
                        ? 'border-primary-border bg-primary-light text-primary'
                        : 'border-input-border bg-[var(--color-surface)] text-text-secondary hover:bg-[var(--color-surface-muted)] hover:text-ink'
                    }`}
                  >
                    <IconShield className="h-3.5 w-3.5" />
                    <span>Auto-approve {!settings.approve ? 'On' : 'Off'}</span>
                  </button>
                </div>

                <span className="hidden text-[12px] text-text-muted sm:inline">
                  Enter to send · Shift+Enter for new line
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Mobile backdrop for Files panel */}
      {showFiles && !activeArt && !previewFile && (
        <div
          className="modal-backdrop fixed inset-0 z-20 animate-fade-in lg:hidden"
          onClick={() => setShowFiles(false)}
          aria-hidden
        />
      )}

      {/* Right Panel: Artifact Viewer OR Markdown Preview OR Files Panel */}
      {activeArt ? (
        <ArtifactPanel
          artifacts={artifacts}
          activeId={activeArt.id}
          activeVersion={activeArt.version}
          onSelect={(id, version) => setActiveArt({ id, version })}
          onClose={() => setActiveArt(null)}
        />
      ) : previewFile ? (
        <FilePreviewPanel
          convId={conv.id}
          file={files.outputs.find((f) => f.path === previewFile.path) ?? previewFile}
          onClose={() => setPreviewFile(null)}
        />
      ) : (
        <aside
          className={`${
            showFiles ? 'fixed inset-y-0 right-0 z-30 w-80 max-w-[90vw] shadow-dialog animate-slide-in-right' : 'hidden'
          } border-l border-[var(--color-border)] bg-[var(--color-surface)] transition-all duration-normal ${
            desktopFilesOpen
              ? 'lg:static lg:block lg:w-80 lg:shrink-0 lg:shadow-none'
              : 'lg:hidden'
          }`}
        >
          <FilesPanel
            id={conv.id}
            files={files}
            onPreviewFile={openMarkdownPreview}
            activePreviewPath={null}
            onClose={() => setShowFiles(false)}
            onCollapseDesktop={onToggleDesktopFiles}
          />
        </aside>
      )}

      {approvals[0] && (
        <ApprovalDialog approval={approvals[0]} onAnswer={(ok, scope) => void answer(ok, scope)} />
      )}
    </div>
  );
}
