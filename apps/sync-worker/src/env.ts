import type { AuthUser } from '@fullstack-lab/shared';

export interface SyncBindings {
  DB: D1Database;
  OWNER_GITHUB_ID: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  SESSION_SECRET: string;
  ALLOWED_ORIGIN: string;
}

export interface SyncAppOptions {
  fetchImpl?: typeof fetch;
  now?: () => number;
  rateLimitMax?: number;
}

export interface SyncVariables {
  user?: AuthUser;
}

export interface AppEnv {
  Bindings: SyncBindings;
  Variables: SyncVariables;
}
