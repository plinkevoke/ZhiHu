import { useCallback, useEffect, useRef, useState } from 'react';
import { AiPanel } from './components/AiPanel';
import { DocumentEditor } from './components/DocumentEditor';
import { Sidebar } from './components/Sidebar';
import { ToastStack, type ToastKind, type ToastMessage } from './components/Toast';
import { Topbar, type SaveState } from './components/Topbar';
import { quickPrompts, seedDocuments } from './data/seed';
import { countWords, safeId, splitCandidate } from './lib/text';
import { loadWorkspace, persistWorkspace } from './services/documentService';
import { ApiRequestError, checkHealth, requestAssist } from './services/zhihuApi';
import type {
  ApiConnection,
  AssistError,
  AssistPayload,
  AssistPhase,
  AssistTransport,
  Candidate,
  DocumentModel,
  TextSelection,
  WriteSnapshot,
} from './types';

interface ParagraphRange {
  text: string;
  start: number;
  end: number;
  isFullParagraph: boolean;
}

function cloneSeed(): DocumentModel[] {
  return seedDocuments.map((doc) => ({
    ...doc,
    paragraphs: doc.paragraphs.map((paragraph) => ({ ...paragraph })),
  }));
}

function asAssistError(error: unknown): AssistError {
  if (error instanceof ApiRequestError) {
    return {
      code: error.code,
      message: error.message,
      retryable: error.retryable,
    };
  }
  return {
    code: 'UNKNOWN_ERROR',
    message: '生成过程中出现了意外错误，请重试。',
    retryable: true,
  };
}

function resetInteraction(
  setSelection: (selection: TextSelection | null) => void,
  setStale: (stale: boolean) => void,
  setInstruction: (instruction: string) => void,
  setPhase: (phase: AssistPhase) => void,
  setCandidate: (candidate: Candidate | null) => void,
  setError: (error: AssistError | null) => void,
  setTransport: (transport: AssistTransport | null) => void,
) {
  setSelection(null);
  setStale(false);
  setInstruction('');
  setPhase('idle');
  setCandidate(null);
  setError(null);
  setTransport(null);
}

export default function App() {
  const [initial] = useState(() => loadWorkspace(cloneSeed()));
  const [documents, setDocuments] = useState<DocumentModel[]>(initial.documents);
  const [activeId, setActiveId] = useState(initial.activeId);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [lastSavedAt, setLastSavedAt] = useState(
    initial.documents.find((doc) => doc.id === initial.activeId)?.updatedAt ??
      new Date().toISOString(),
  );

  const activeDoc =
    documents.find((doc) => doc.id === activeId) ?? documents[0] ?? null;
  const activeIdRef = useRef(activeId);
  const [revision, setRevision] = useState(0);
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const [staleSelection, setStaleSelection] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [phase, setPhase] = useState<AssistPhase>('idle');
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [error, setError] = useState<AssistError | null>(null);
  const [transport, setTransport] = useState<AssistTransport | null>(null);
  const [lastWrite, setLastWrite] = useState<WriteSnapshot | null>(null);
  const [flashIds, setFlashIds] = useState<string[]>([]);
  const [focusSignal, setFocusSignal] = useState(0);
  const [apiConnection, setApiConnection] = useState<ApiConnection>('checking');
  const [agentMode, setAgentMode] = useState('mock');
  const [apiPort, setApiPort] = useState(3001);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastSequence = useRef(0);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    let cancelled = false;
    checkHealth().then((health) => {
      if (cancelled) return;
      if (health) {
        setApiConnection('online');
        setAgentMode(health.agentMode);
        setApiPort(health.port);
      } else {
        setApiConnection('local');
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title = activeDoc ? `${activeDoc.title || '未命名文档'} · 知页` : '知页';
  }, [activeDoc]);

  useEffect(() => {
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      try {
        persistWorkspace(documents, activeId);
        setLastSavedAt(new Date().toISOString());
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    }, 480);
    return () => window.clearTimeout(timer);
  }, [documents, activeId]);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback(
    (kind: ToastKind, text: string) => {
      toastSequence.current += 1;
      const id = toastSequence.current;
      setToasts((current) => [...current.slice(-2), { id, kind, text }]);
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
      }, 4200);
    },
    [],
  );

  const saveNow = useCallback(() => {
    try {
      persistWorkspace(documents, activeId);
      setLastSavedAt(new Date().toISOString());
      setSaveState('saved');
      pushToast('success', '文档已保存到浏览器本地');
    } catch {
      setSaveState('error');
      pushToast('error', '保存失败，请检查浏览器存储空间');
    }
  }, [documents, activeId, pushToast]);

  const handleTitleChange = useCallback(
    (title: string) => {
      if (!activeDoc) return;
      setDocuments((current) =>
        current.map((doc) =>
          doc.id === activeDoc.id
            ? { ...doc, title, updatedAt: new Date().toISOString() }
            : doc,
        ),
      );
    },
    [activeDoc],
  );

  const handleParagraphChange = useCallback(
    (paragraphId: string, text: string) => {
      if (!activeDoc) return;
      setDocuments((current) =>
        current.map((doc) =>
          doc.id === activeDoc.id
            ? {
                ...doc,
                paragraphs: doc.paragraphs.map((paragraph) =>
                  paragraph.id === paragraphId ? { ...paragraph, text } : paragraph,
                ),
                updatedAt: new Date().toISOString(),
              }
            : doc,
        ),
      );
      setRevision((current) => current + 1);
      if (selection) setStaleSelection(true);
      if (phase === 'preview' || phase === 'written') {
        setPhase('idle');
        setCandidate(null);
        setError(null);
        setTransport(null);
      }
    },
    [activeDoc, selection, phase],
  );

  const handleSelectParagraph = useCallback(
    (paragraphId: string, paragraphIndex: number, range: ParagraphRange) => {
      if (!activeDoc) return;
      const paragraph = activeDoc.paragraphs[paragraphIndex];
      if (!paragraph) return;
      if (paragraph.text.trim().length === 0) {
        setSelection(null);
        setStaleSelection(false);
        return;
      }

      const rawText = range.text;
      if (!range.isFullParagraph && rawText.trim().length === 0) {
        setSelection({
          paragraphId,
          paragraphIndex,
          text: paragraph.text,
          start: 0,
          end: paragraph.text.length,
          fullParagraph: paragraph.text,
          isFullParagraph: true,
          revision,
        });
      } else {
        setSelection({
          paragraphId,
          paragraphIndex,
          text: rawText,
          start: range.start,
          end: range.end,
          fullParagraph: paragraph.text,
          isFullParagraph: range.isFullParagraph,
          revision,
        });
      }

      setStaleSelection(false);
      setPhase('idle');
      setCandidate(null);
      setError(null);
      setTransport(null);
    },
    [activeDoc, revision],
  );

  const handleClearSelection = useCallback(() => {
    setSelection(null);
    setStaleSelection(false);
    setPhase('idle');
    setCandidate(null);
    setError(null);
    setTransport(null);
  }, []);

  const handleInstructionChange = useCallback(
    (value: string) => {
      setInstruction(value);
      if (phase === 'preview' || phase === 'written' || phase === 'error') {
        setPhase('idle');
        setCandidate(null);
        setError(null);
        setTransport(null);
      }
    },
    [phase],
  );

  const handleGenerate = useCallback(async () => {
    if (!activeDoc || !selection) return;
    if (selection.text.trim().length === 0) {
      setError({
        code: 'EMPTY_SELECTION',
        message: '选中的内容为空，请先输入正文或重新选择一段。',
        retryable: false,
      });
      setPhase('error');
      return;
    }
    if (staleSelection || selection.revision !== revision) {
      setError({
        code: 'SELECTION_STALE',
        message: '正文已经变化，请重新选中要修改的内容后再试。',
        retryable: false,
      });
      setPhase('error');
      return;
    }
    if (!instruction.trim()) return;

    const requestId =
      typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : safeId('req');
    const payload: AssistPayload = {
      requestId,
      documentId: activeDoc.id,
      instruction: instruction.trim(),
      selection: {
        paragraphId: selection.paragraphId,
        paragraphIndex: selection.paragraphIndex,
        text: selection.text,
        start: selection.start,
        end: selection.end,
        fullParagraph: selection.fullParagraph,
        isFullParagraph: selection.isFullParagraph,
      },
      context: {
        title: activeDoc.title,
        paragraphs: activeDoc.paragraphs.map((paragraph) => paragraph.text),
        documentRevision: revision,
      },
      options: {
        language: 'zh-CN',
        maxSources: 3,
      },
    };

    setPhase('loading');
    setError(null);
    setCandidate(null);
    setTransport(null);

    try {
      const result = await requestAssist(payload, {
        allowNetwork: apiConnection !== 'local',
      });
      if (activeIdRef.current !== activeDoc.id) return;
      setCandidate({ ...result.data.candidate, mock: result.data.mock });
      setTransport(result.transport);
      setPhase('preview');
      if (result.transport === 'local') {
        setApiConnection('local');
        pushToast('info', 'API 未连接，已自动切换到浏览器本地 Mock');
      }
    } catch (caught) {
      if (activeIdRef.current !== activeDoc.id) return;
      setError(asAssistError(caught));
      setPhase('error');
    }
  }, [
    activeDoc,
    selection,
    staleSelection,
    revision,
    instruction,
    apiConnection,
    pushToast,
  ]);

  const flashParagraphs = useCallback((ids: string[]) => {
    setFlashIds(ids);
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashIds([]), 2600);
  }, []);

  const handleConfirm = useCallback(() => {
    if (!activeDoc || !candidate || !selection) return;
    if (staleSelection || selection.revision !== revision) {
      setError({
        code: 'SELECTION_STALE',
        message: '正文已经变化，请重新选择后再生成候选。',
        retryable: false,
      });
      setPhase('error');
      return;
    }

    const parts = splitCandidate(candidate.content);
    if (parts.length === 0) return;

    const insertParagraphs = (texts: string[]) =>
      texts.map((text) => ({ id: safeId('p'), text }));

    let nextParagraphs: DocumentModel['paragraphs'];
    let insertedIds: string[];

    if (candidate.writeMode === 'append_to_document') {
      const additions = insertParagraphs(parts);
      nextParagraphs = [...activeDoc.paragraphs, ...additions];
      insertedIds = additions.map((paragraph) => paragraph.id);
    } else if (selection.isFullParagraph) {
      const additions = insertParagraphs(parts);
      nextParagraphs = [
        ...activeDoc.paragraphs.slice(0, selection.paragraphIndex),
        ...additions,
        ...activeDoc.paragraphs.slice(selection.paragraphIndex + 1),
      ];
      insertedIds = additions.map((paragraph) => paragraph.id);
    } else {
      const flattened = parts.join('\n');
      const target = activeDoc.paragraphs[selection.paragraphIndex];
      if (!target) return;
      const nextText =
        target.text.slice(0, selection.start) + flattened + target.text.slice(selection.end);
      nextParagraphs = activeDoc.paragraphs.map((paragraph) =>
        paragraph.id === target.id ? { ...paragraph, text: nextText } : paragraph,
      );
      insertedIds = [target.id];
    }

    const snapshot: WriteSnapshot = {
      docId: activeDoc.id,
      paragraphs: activeDoc.paragraphs.map((paragraph) => ({ ...paragraph })),
      title: activeDoc.title,
      candidate,
      insertedIds,
    };

    setDocuments((current) =>
      current.map((doc) =>
        doc.id === activeDoc.id
          ? {
              ...doc,
              paragraphs: nextParagraphs,
              updatedAt: new Date().toISOString(),
            }
          : doc,
      ),
    );
    setLastWrite(snapshot);
    setRevision((current) => current + 1);
    setSelection(null);
    setStaleSelection(false);
    setPhase('written');
    setInstruction('');
    setError(null);
    flashParagraphs(insertedIds);
    pushToast(
      'success',
      candidate.writeMode === 'replace_selection'
        ? '已替换选中内容，正文只保留确认后的版本'
        : '已追加到正文末尾，可随时撤销',
    );

    window.setTimeout(() => {
      document.getElementById(`para-${insertedIds[0]}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 180);
  }, [
    activeDoc,
    candidate,
    selection,
    staleSelection,
    revision,
    flashParagraphs,
    pushToast,
  ]);

  const handleCancel = useCallback(() => {
    setPhase('idle');
    setCandidate(null);
    setError(null);
    setTransport(null);
  }, []);

  const handleUndo = useCallback(() => {
    if (!lastWrite || !activeDoc || lastWrite.docId !== activeDoc.id) return;
    setDocuments((current) =>
      current.map((doc) =>
        doc.id === lastWrite.docId
          ? {
              ...doc,
              title: lastWrite.title,
              paragraphs: lastWrite.paragraphs.map((paragraph) => ({ ...paragraph })),
              updatedAt: new Date().toISOString(),
            }
          : doc,
      ),
    );
    setLastWrite(null);
    setPhase('idle');
    setCandidate(null);
    setTransport(null);
    setInstruction('');
    setRevision((current) => current + 1);
    setFlashIds([]);
    pushToast('info', '已撤销本次写入，正文回到写入前');
  }, [lastWrite, activeDoc, pushToast]);

  const handleSelectDocument = useCallback(
    (id: string) => {
      if (id === activeId) {
        setSidebarOpen(false);
        return;
      }
      setActiveId(id);
      setSidebarOpen(false);
      setRevision(0);
      setLastWrite(null);
      resetInteraction(
        setSelection,
        setStaleSelection,
        setInstruction,
        setPhase,
        setCandidate,
        setError,
        setTransport,
      );
    },
    [activeId],
  );

  const handleNewDocument = useCallback(() => {
    const nextNumber = documents.length + 1;
    const documentId = safeId('doc');
    const now = new Date().toISOString();
    const doc: DocumentModel = {
      id: documentId,
      title: '未命名文档',
      kicker: `DRAFT · ${String(nextNumber).padStart(2, '0')}`,
      createdAt: now,
      updatedAt: now,
      paragraphs: [{ id: safeId('p'), text: '' }],
    };
    setDocuments((current) => [doc, ...current]);
    setActiveId(documentId);
    setSidebarOpen(false);
    setRevision(0);
    setLastWrite(null);
    resetInteraction(
      setSelection,
      setStaleSelection,
      setInstruction,
      setPhase,
      setCandidate,
      setError,
      setTransport,
    );
    pushToast('info', '已新建空白文档，标题和正文都可以直接编辑');
  }, [documents.length, pushToast]);

  const handleCopy = useCallback(async () => {
    if (!activeDoc) return;
    const content = [activeDoc.title, ...activeDoc.paragraphs.map((p) => p.text)]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(content);
      pushToast('success', '全文已复制到剪贴板');
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = content;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      pushToast('success', '全文已复制到剪贴板');
    }
  }, [activeDoc, pushToast]);

  const handleExport = useCallback(() => {
    if (!activeDoc) return;
    pushToast('info', '已打开打印预览，在目标打印机中选择「另存为 PDF」');
    const previousTitle = document.title;
    document.title = activeDoc.title || '知页文档';
    window.setTimeout(() => {
      window.print();
      document.title = previousTitle;
    }, 80);
  }, [activeDoc, pushToast]);

  if (!activeDoc) {
    return <div className="boot-failure">文档加载失败，请刷新页面。</div>;
  }

  const totalWords = countWords(activeDoc.paragraphs.map((paragraph) => paragraph.text));

  return (
    <div className="app-shell">
      <Sidebar
        documents={documents}
        activeId={activeId}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSelect={handleSelectDocument}
        onNew={handleNewDocument}
      />

      <section className="workspace">
        <Topbar
          title={activeDoc.title}
          saveState={saveState}
          lastSavedAt={lastSavedAt}
          onMenu={() => setSidebarOpen(true)}
          onSave={saveNow}
          onCopy={handleCopy}
          onExport={handleExport}
        />
        <DocumentEditor
          doc={activeDoc}
          selection={selection}
          staleSelection={staleSelection}
          flashIds={flashIds}
          onTitleChange={handleTitleChange}
          onParagraphChange={handleParagraphChange}
          onSelect={handleSelectParagraph}
          onAskAi={() => {
            if (!selection) return;
            setFocusSignal((current) => current + 1);
          }}
        />
      </section>

      <AiPanel
        selection={selection}
        staleSelection={staleSelection}
        instruction={instruction}
        phase={phase}
        candidate={candidate}
        error={error}
        transport={transport}
        apiConnection={apiConnection}
        agentMode={agentMode}
        apiPort={apiPort}
        canUndo={Boolean(lastWrite && lastWrite.docId === activeId)}
        focusSignal={focusSignal}
        quickPrompts={quickPrompts}
        onInstructionChange={handleInstructionChange}
        onGenerate={handleGenerate}
        onCancel={handleCancel}
        onConfirm={handleConfirm}
        onUndo={handleUndo}
        onClearSelection={handleClearSelection}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <div className="print-footer">
        <span>知页 · 知乎 AI 协同文档</span>
        <span>{totalWords} 字 · 仅包含已确认内容</span>
      </div>
    </div>
  );
}
