import type { SqlEvaluationReport } from '@fullstack-lab/shared';

export interface CodeRunResult {
  ok: boolean;
  logs: string[];
  durationMs: number;
  error?: string;
}

export interface SqlRunResult {
  ok: boolean;
  report: SqlEvaluationReport;
  durationMs: number;
  error?: string;
}

export type RuntimeStatus = 'idle' | 'loading' | 'ready' | 'error';
