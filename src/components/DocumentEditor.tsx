import { useLayoutEffect, useRef } from 'react';
import { CheckCircle2, Clock3, Sparkles } from 'lucide-react';
import type { DocumentModel, TextSelection } from '../types';
import { countCharacters, formatPrintDate, getRangeOffsets } from '../lib/text';

interface ParagraphRange {
  text: string;
  start: number;
  end: number;
  isFullParagraph: boolean;
}

interface DocumentEditorProps {
  doc: DocumentModel;
  selection: TextSelection | null;
  staleSelection: boolean;
  flashIds: string[];
  onTitleChange: (title: string) => void;
  onParagraphChange: (paragraphId: string, text: string) => void;
  onSelect: (paragraphId: string, paragraphIndex: number, range: ParagraphRange) => void;
  onAskAi: () => void;
}

interface ParagraphRowProps {
  id: string;
  index: number;
  text: string;
  active: boolean;
  stale: boolean;
  flash: boolean;
  selectedCount: number;
  isPartial: boolean;
  onParagraphChange: (paragraphId: string, text: string) => void;
  onSelect: (paragraphId: string, paragraphIndex: number, range: ParagraphRange) => void;
  onAskAi: () => void;
}

function ParagraphRow({
  id,
  index,
  text,
  active,
  stale,
  flash,
  selectedCount,
  isPartial,
  onParagraphChange,
  onSelect,
  onAskAi,
}: ParagraphRowProps) {
  const ref = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (document.activeElement !== element && element.innerText !== text) {
      element.innerText = text;
    }
  }, [text]);

  const syncSelection = () => {
    const element = ref.current;
    if (!element) return;
    const browserSelection = window.getSelection();
    if (browserSelection && browserSelection.rangeCount > 0 && !browserSelection.isCollapsed) {
      const range = browserSelection.getRangeAt(0);
      const offsets = getRangeOffsets(element, range);
      if (offsets && offsets.text.trim().length > 0) {
        onSelect(id, index, { ...offsets, isFullParagraph: false });
        return;
      }
    }
    onSelect(id, index, {
      text,
      start: 0,
      end: text.length,
      isFullParagraph: true,
    });
  };

  return (
    <div
      className={[
        'paragraph-shell',
        active ? 'is-active' : '',
        stale ? 'is-stale' : '',
        flash ? 'is-flash' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-paragraph-index={index}
    >
      <p
        ref={ref}
        id={`para-${id}`}
        className="editor-paragraph"
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        data-placeholder="从这里开始写，或让 AI 帮你起草…"
        aria-label={`第 ${index + 1} 段`}
        onInput={(event) => {
          onParagraphChange(id, event.currentTarget.innerText.replace(/\n+$/g, ''));
        }}
        onMouseUp={syncSelection}
        onKeyUp={(event) => {
          if (event.shiftKey || event.key.startsWith('Arrow')) syncSelection();
        }}
      />

      {active && (
        <div className={`paragraph-chip ${stale ? 'is-stale' : ''}`}>
          <span className="paragraph-chip__dot" />
          {stale ? (
            <span>正文有变化，请重新选择</span>
          ) : (
            <>
              <span>
                {isPartial ? `已选 ${selectedCount} 字` : '整段已选'}
              </span>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={onAskAi}
              >
                <Sparkles size={12} />
                交给 AI
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function DocumentEditor({
  doc,
  selection,
  staleSelection,
  flashIds,
  onTitleChange,
  onParagraphChange,
  onSelect,
  onAskAi,
}: DocumentEditorProps) {
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const characters = doc.paragraphs.reduce(
    (total, paragraph) => total + countCharacters(paragraph.text),
    0,
  );
  const readingMinutes = Math.max(1, Math.ceil(characters / 420));

  useLayoutEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    element.style.height = '0px';
    element.style.height = `${element.scrollHeight}px`;
  }, [doc.title, doc.id]);

  return (
    <main className="editor-area">
      <div className="editor-scroll">
        <article className="doc-page" aria-label="文档编辑区">
          <div className="doc-page__topline">
            <span className="doc-page__kicker">{doc.kicker}</span>
            <span className="doc-page__edition">ZHIYE / FIELD NOTE</span>
          </div>

          <textarea
            ref={titleRef}
            className="doc-title"
            rows={1}
            value={doc.title}
            placeholder="未命名文档"
            aria-label="文档标题"
            onChange={(event) => onTitleChange(event.target.value)}
          />

          <div className="doc-meta">
            <span>
              <Clock3 size={13} />
              {readingMinutes} 分钟阅读
            </span>
            <span className="doc-meta__divider" />
            <span>{characters} 字</span>
            <span className="doc-meta__divider" />
            <span className="doc-meta__ai">
              <Sparkles size={12} />
              知乎 AI 可协作
            </span>
          </div>

          <div className="doc-rule">
            <span />
          </div>

          {!selection && (
            <div className="editor-hint">
              <span className="editor-hint__icon">
                <Sparkles size={14} />
              </span>
              <p>
                <strong>试着点击任意一段。</strong>
                在右侧输入你的修改意图，AI 会先给出带来源的候选，再由你决定是否写入。
              </p>
            </div>
          )}

          <div className="editor-body">
            {doc.paragraphs.map((paragraph, index) => (
              <ParagraphRow
                key={paragraph.id}
                id={paragraph.id}
                index={index}
                text={paragraph.text}
                active={selection?.paragraphId === paragraph.id}
                stale={selection?.paragraphId === paragraph.id && staleSelection}
                flash={flashIds.includes(paragraph.id)}
                selectedCount={selection?.text.length ?? 0}
                isPartial={Boolean(selection && !selection.isFullParagraph)}
                onParagraphChange={onParagraphChange}
                onSelect={onSelect}
                onAskAi={onAskAi}
              />
            ))}
          </div>

          <div className="doc-page__footer">
            <span className="doc-page__seal">
              <span className="doc-page__seal-mark">知</span>
              <span>
                <strong>仅包含已确认内容</strong>
                <small>AI 候选不会自动进入正文</small>
              </span>
            </span>
            <span className="doc-page__end">
              知页 · 让知识落笔
              <CheckCircle2 size={13} />
            </span>
          </div>

          <div className="print-meta" aria-hidden="true">
            {formatPrintDate()} · 由知页导出 · 共 {characters} 字
          </div>
        </article>
      </div>
    </main>
  );
}
