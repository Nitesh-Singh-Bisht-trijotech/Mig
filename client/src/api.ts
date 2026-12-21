import type { AppConfig, Artifact, Conv, Files, Item, MetricsSummary, Project, SkillsSummary, UsageSummary, User, UserPreferences } from './types';

async function errText(res: Response): Promise<string> {
  try {
    const j = await res.json();
    if (typeof j.detail === 'string') return j.detail;
    if (Array.isArray(j.detail)) return j.detail.map((d: { msg: string }) => d.msg).join('; ');
  } catch {
    /* response was not JSON */
  }
  return `Request failed (${res.status}).`;
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', ...init });
  if (!res.ok) throw new Error(await errText(res));
  return res.json() as Promise<T>;
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const api = {
  config: () => req<AppConfig>('/api/config'),
  skills: () => req<SkillsSummary>('/api/skills'),
  me: () => req<User>('/api/auth/me'),
  register: (username: string, password: string) => req<User>('/api/auth/register', send('POST', { username, password })),
  login: (username: string, password: string) => req<User>('/api/auth/login', send('POST', { username, password })),
  logout: () => req<{ ok: boolean }>('/api/auth/logout', send('POST')),
  convs: () => req<Conv[]>('/api/conversations'),
  createConv: (projectId?: string | null) => req<Conv>('/api/conversations', send('POST', projectId ? { project_id: projectId } : undefined)),
  renameConv: (id: string, title: string) => req<{ ok: boolean }>(`/api/conversations/${id}`, send('PATCH', { title })),
  pinConv: (id: string, pinned: boolean) => req<{ ok: boolean }>(`/api/conversations/${id}`, send('PATCH', { pinned })),
  updateConv: (id: string, data: { title?: string; pinned?: boolean; project_id?: string | null }) =>
    req<{ ok: boolean }>(`/api/conversations/${id}`, send('PATCH', data)),
  forkConv: (id: string, upToIndex?: number) =>
    req<Conv>(`/api/conversations/${id}/fork`, send('POST', upToIndex !== undefined ? { up_to_index: upToIndex } : undefined)),
  deleteConv: (id: string) => req<{ ok: boolean }>(`/api/conversations/${id}`, send('DELETE')),
  projects: () => req<Project[]>('/api/projects'),
  createProject: (name: string, system_prompt = '') => req<Project>('/api/projects', send('POST', { name, system_prompt })),
  updateProject: (id: string, data: { name?: string; system_prompt?: string }) => req<Project>(`/api/projects/${id}`, send('PATCH', data)),
  deleteProject: (id: string) => req<{ ok: boolean }>(`/api/projects/${id}`, send('DELETE')),
  preferences: () => req<UserPreferences>('/api/user/preferences'),
  savePreferences: (prefs: UserPreferences) => req<{ ok: boolean }>('/api/user/preferences', send('PUT', prefs)),
  usage: () => req<UsageSummary>('/api/user/usage'),
  metrics: () => req<MetricsSummary>('/api/metrics'),
  history: (id: string) => req<Item[]>(`/api/conversations/${id}/messages`),
  artifacts: (id: string) => req<Artifact[]>(`/api/conversations/${id}/artifacts`),
  files: (id: string) => req<Files>(`/api/conversations/${id}/files`),
  upload: (id: string, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    return req<{ saved: string[] }>(`/api/conversations/${id}/files`, { method: 'POST', body: form });
  },
  stop: (id: string) => req<{ stopped: boolean }>(`/api/conversations/${id}/stop`, send('POST')),
  status: (id: string) => req<{ running: boolean }>(`/api/conversations/${id}/status`),
  approve: (aid: string, approve: boolean, scope: 'once' | 'session' = 'once') =>
    req<{ ok: boolean }>(`/api/approvals/${aid}`, send('POST', { approve, scope })),
};

export const fileUrl = (id: string, kind: 'uploads' | 'outputs', path: string) =>
  `/api/conversations/${id}/files/${kind}/${path.split('/').map(encodeURIComponent).join('/')}`;

export const zipUrl = (id: string, kind: 'uploads' | 'outputs') =>
  `/api/conversations/${id}/files/${kind}.zip`;

export async function fetchFileText(
  id: string,
  kind: 'uploads' | 'outputs',
  path: string,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch(fileUrl(id, kind, path), { credentials: 'same-origin', signal });
  if (!res.ok) throw new Error(await errText(res));
  return res.text();
}

export type SseHandler = (event: string, data: Record<string, any>) => void;

async function readSse(res: Response, onEvent: SseHandler): Promise<void> {
  if (!res.ok || !res.body) throw new Error(await errText(res));
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let end: number;
    while ((end = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, end);
      buf = buf.slice(end + 2);
      let event = 'message';
      let data = '';
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) data += line.slice(5).trim();
      }
      if (data) onEvent(event, JSON.parse(data));
    }
  }
}

/** POST a question and read the Server-Sent Events stream (EventSource cannot POST, so we parse it by hand). */
export async function streamMessage(
  id: string,
  body: { text: string; approve: boolean; max_steps: number; images?: string[]; model?: string; thinking?: boolean },
  onEvent: SseHandler,
  signal: AbortSignal,
): Promise<void> {
  const res = await fetch(`/api/conversations/${id}/messages`, { ...send('POST', body), signal, credentials: 'same-origin' });
  await readSse(res, onEvent);
}

/** Re-attach to an already-running conversation SSE stream. */
export async function attachStream(id: string, onEvent: SseHandler, signal: AbortSignal): Promise<void> {
  const res = await fetch(`/api/conversations/${id}/stream`, { signal, credentials: 'same-origin' });
  await readSse(res, onEvent);
}
