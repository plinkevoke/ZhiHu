/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_ALLOW_LOCAL_MOCK?: string;
  readonly VITE_API_PROXY_TARGET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*/mockAgent.mjs' {
  import type { AssistPayload, AssistResponse } from './types';
  export function createMockResponse(payload: AssistPayload): AssistResponse;
  export function detectMockCategory(instruction: string): string;
}
