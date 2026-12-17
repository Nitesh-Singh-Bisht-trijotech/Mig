export type User = { id: number; username: string };
export type Conv = { id: string; title: string; updated: number; project_id?: string | null; pinned?: number; running?: boolean };
export type Project = { id: string; name: string; system_prompt: string; created: number };
export type UserPreferences = { custom_instructions: string; memory: string };
export type AppConfig = {
  backend: string;
  allow_registration: boolean;
  max_steps_cap: number;
  max_upload_mb: number;
  models: string[];
  default_model: string;
};
export type Settings = { approve: boolean; maxSteps: number; model: string; thinking: boolean };
export type UsageSummary = { input_tokens: number; output_tokens: number; runs: number };
export type MetricsSummary = {
  total_runs: number;
  loop_rate: number;
  avg_tokens: number;
  p95_latency_s: number;
  tool_error_rate: Record<string, number>;
  alerts: string[];
};
export type FileInfo = { path: string; size: number; modified: number };
export type Files = { uploads: FileInfo[]; outputs: FileInfo[] };
export type Approval = { id: string; command: string };

export type Artifact = {
  id: string;
  title: string;
  type: 'html' | 'svg' | 'mermaid' | 'react' | 'markdown' | 'code' | string;
  language?: string;
  content: string;
  version: number;
  created: number;
};

export type SkillSummaryItem = {
  name: string;
  path: string;
  description: string;
  references: string[];
};

export type SkillDomainSummary = {
  id: string;
  label: string;
  skills: SkillSummaryItem[];
};

export type SkillsSummary = {
  available: boolean;
  total_skills: number;
  total_references: number;
  domains: SkillDomainSummary[];
};

export type Item =
  | { kind: 'user'; text: string; images?: string[] }
  | { kind: 'assistant'; text: string; streaming?: boolean }
  | { kind: 'thought'; text: string; streaming?: boolean }
  | { kind: 'notice'; text: string; error?: boolean }
  | { kind: 'artifact'; id: string; title: string; type: string; language?: string; version: number }
  | { kind: 'tool'; id: string; name: string; args: Record<string, unknown>; result?: string };
