/**
 * 文档持久化适配器（当前阶段：浏览器 localStorage）。
 *
 * 对应流程图中的 documentService.js。crysis 接入后端文档接口时，
 * 保持 loadWorkspace / persistWorkspace 的签名不变即可替换为 REST 调用，
 * UI 与 AI 协作流程不需要改动。预留接口见 docs/API.md。
 */
import type { DocumentModel } from '../types';

const STORE_KEY = 'zhiye:documents:v1';
const ACTIVE_KEY = 'zhiye:active-document:v1';

interface StoredWorkspace {
  documents: DocumentModel[];
  activeId: string;
}

function isDocument(value: unknown): value is DocumentModel {
  if (!value || typeof value !== 'object') return false;
  const doc = value as Partial<DocumentModel>;
  return (
    typeof doc.id === 'string' &&
    typeof doc.title === 'string' &&
    typeof doc.kicker === 'string' &&
    Array.isArray(doc.paragraphs) &&
    doc.paragraphs.every(
      (paragraph) =>
        paragraph &&
        typeof paragraph.id === 'string' &&
        typeof paragraph.text === 'string',
    )
  );
}

export function loadWorkspace(fallback: DocumentModel[]): StoredWorkspace {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      return { documents: fallback, activeId: fallback[0]?.id ?? '' };
    }
    const parsed = JSON.parse(raw) as { documents?: unknown };
    if (!Array.isArray(parsed.documents)) {
      return { documents: fallback, activeId: fallback[0]?.id ?? '' };
    }
    const documents = parsed.documents.filter(isDocument);
    if (documents.length === 0) {
      return { documents: fallback, activeId: fallback[0]?.id ?? '' };
    }
    const storedActive = localStorage.getItem(ACTIVE_KEY);
    const activeId = documents.some((doc) => doc.id === storedActive)
      ? (storedActive as string)
      : documents[0].id;
    return { documents, activeId };
  } catch {
    return { documents: fallback, activeId: fallback[0]?.id ?? '' };
  }
}

export function persistWorkspace(documents: DocumentModel[], activeId: string): void {
  localStorage.setItem(STORE_KEY, JSON.stringify({ documents }));
  localStorage.setItem(ACTIVE_KEY, activeId);
}

export function resetWorkspace(): void {
  localStorage.removeItem(STORE_KEY);
  localStorage.removeItem(ACTIVE_KEY);
}
