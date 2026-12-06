export type WriteMode = 'replace_selection' | 'append_to_document';

export interface Paragraph {
  id: string;
  text: string;
}

export interface DocumentModel {
  id: string;
  title: string;
  kicker: string;
  paragraphs: Paragraph[];
  createdAt: string;
  updatedAt: string;
}

export interface TextSelection {
  paragraphId: string;
  paragraphIndex: number;
  text: string;
  start: number;
  end: number;
  fullParagraph: string;
  isFullParagraph: boolean;
  revision: number;
}

export interface ZhihuSource {
  id: string;
  title: string;
  url: string;
  site: string;
  author: string;
  excerpt: string;
  kind: string;
  mock: boolean;
}

export interface Candidate {
  /** 前端合并自 AssistResponse.mock，用于真实 Agent 接入后取消 MOCK 标注。 */
  mock?: boolean;
  content: string;
  writeMode: WriteMode;
  rationale: string;
  sources: ZhihuSource[];
}

export interface AssistPayload {
  requestId: string;
  documentId: string;
  instruction: string;
  selection: {
    paragraphId: string;
    paragraphIndex: number;
    text: string;
    start: number;
    end: number;
    fullParagraph: string;
    isFullParagraph: boolean;
  };
  context: {
    title: string;
    paragraphs: string[];
    documentRevision: number;
  };
  options: {
    language: 'zh-CN';
    maxSources: number;
  };
}

export interface AssistResponse {
  requestId: string;
  mock: boolean;
  provider: string;
  model: string;
  createdAt: string;
  latencyMs: number;
  candidate: Candidate;
  usage: {
    promptTokens: number;
    completionTokens: number;
  };
  warnings: string[];
}

export type AssistTransport = 'api' | 'local';

export interface AssistResult {
  data: AssistResponse;
  transport: AssistTransport;
}

export type ApiConnection = 'checking' | 'online' | 'local';

export type AssistPhase = 'idle' | 'loading' | 'preview' | 'error' | 'written';

export interface AssistError {
  code: string;
  message: string;
  retryable: boolean;
}

export interface WriteSnapshot {
  docId: string;
  paragraphs: Paragraph[];
  title: string;
  candidate: Candidate;
  insertedIds: string[];
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  port: number;
  agentMode: string;
  timestamp: string;
}
