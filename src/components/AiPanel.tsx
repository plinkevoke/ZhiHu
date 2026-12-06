import { useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CornerDownLeft,
  ExternalLink,
  FilePlus2,
  Link2,
  Loader2,
  MousePointer2,
  RefreshCw,
  Replace,
  ShieldCheck,
  Sparkles,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  ApiConnection,
  AssistError,
  AssistPhase,
  AssistTransport,
  Candidate,
  TextSelection,
} from '../types';
import { excerpt, splitCandidate } from '../lib/text';

interface AiPanelProps {
  selection: TextSelection | null;
  staleSelection: boolean;
  instruction: string;
  phase: AssistPhase;
  candidate: Candidate | null;
  error: AssistError | null;
  transport: AssistTransport | null;
  apiConnection: ApiConnection;
  agentMode: string;
  apiPort: number;
  canUndo: boolean;
  focusSignal: number;
  quickPrompts: string[];
  onInstructionChange: (instruction: string) => void;
  onGenerate: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  onUndo: () => void;
  onClearSelection: () => void;
}

function ConnectionBadge({
  connection,
  agentMode,
  apiPort,
}: {
  connection: ApiConnection;
  agentMode: string;
  apiPort: number;
}) {
  if (connection === 'checking') {
    return (
      <span className="connection-badge is-checking">
        <span className="connection-badge__dot" />
        检测 API
      </span>
    );
  }
  if (connection === 'online') {
    return (
      <span className="connection-badge is-online" title="浏览器经 BFF 3001 连接">
        <span className="connection-badge__dot" />
        {agentMode === 'remote' ? 'Agent 在线' : `Mock BFF · ${apiPort}`}
      </span>
    );
  }
  return (
    <span className="connection-badge is-local" title="API 不可达，自动使用浏览器内置 Mock">
      <span className="connection-badge__dot" />
      本地演示
    </span>
  );
}

function ModeBadge({ mode }: { mode: Candidate['writeMode'] }) {
  if (mode === 'append_to_document') {
    return (
      <span className="mode-badge is-append">
        <FilePlus2 size={11} />
        追加到正文
      </span>
    );
  }
  return (
    <span className="mode-badge is-replace">
      <Replace size={11} />
      替换选中段落
    </span>
  );
}

function StepRail({ phase, hasSelection }: { phase: AssistPhase; hasSelection: boolean }) {
  const activeStep = phase === 'written' ? 3 : !hasSelection ? 1 : phase === 'preview' ? 3 : 2;
  return (
    <div className="step-rail" aria-label="AI 协作步骤">
      {[
        { index: 1, label: '选段' },
        { index: 2, label: '指令' },
        { index: 3, label: '写入' },
      ].map((step, index) => (
        <div
          key={step.index}
          className={[
            'step-rail__item',
            activeStep === step.index ? 'is-active' : '',
            activeStep > step.index ? 'is-complete' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <span className="step-rail__number">
            {activeStep > step.index ? <Check size={10} strokeWidth={3} /> : `0${step.index}`}
          </span>
          <span>{step.label}</span>
          {index < 2 && <i className="step-rail__line" />}
        </div>
      ))}
    </div>
  );
}

function LoadingCard() {
  return (
    <div className="loading-card">
      <div className="loading-card__head">
        <span className="loading-orb">
          <Sparkles size={16} />
        </span>
        <div>
          <strong>正在组织候选内容</strong>
          <span>搜索知乎讨论 · 核对来源 · 对齐原段落</span>
        </div>
      </div>
      <div className="skeleton-lines">
        <span style={{ width: '94%' }} />
        <span style={{ width: '88%' }} />
        <span style={{ width: '76%' }} />
        <span style={{ width: '91%' }} />
        <span style={{ width: '56%' }} />
      </div>
      <div className="loading-card__foot">
        <Loader2 size={13} className="spin" />
        正在等待 Agent 返回 writeMode 与 sources…
      </div>
    </div>
  );
}

function SourceList({ candidate, transport }: { candidate: Candidate; transport: AssistTransport | null }) {
  return (
    <section className="sources" aria-label="来源">
      <div className="section-heading">
        <span>
          <Link2 size={14} />
          来源与依据
        </span>
        <span className="section-heading__count">{candidate.sources.length}</span>
      </div>

      <div className="source-list">
        {candidate.sources.map((source, index) => (
          <a
            className="source-card"
            key={source.id}
            href={source.url}
            target="_blank"
            rel="noreferrer noopener"
          >
            <span className="source-card__rank">{String(index + 1).padStart(2, '0')}</span>
            <span className="source-card__body">
              <span className="source-card__site">
                知乎
                <i>{source.kind === 'zhihu_search' ? '站内搜索' : '内容'}</i>
              </span>
              <strong>{source.title}</strong>
              <span className="source-card__excerpt">{source.excerpt}</span>
              <span className="source-card__domain">
                zhihu.com
                <ArrowUpRight size={11} />
              </span>
            </span>
          </a>
        ))}
      </div>

      <p className="source-note">
        <ShieldCheck size={12} />
        {transport === 'local' || candidate.mock
          ? '来源为 Mock 演示入口，均可在知乎站内打开；真实 Agent 接入后将返回具体讨论链接。'
          : '来源已由 BFF 原样透传，可点击核对具体知乎内容。'}
      </p>
    </section>
  );
}

function CandidateCard({
  candidate,
  selection,
  transport,
}: {
  candidate: Candidate;
  selection: TextSelection;
  transport: AssistTransport | null;
}) {
  const parts = splitCandidate(candidate.content);
  return (
    <>
      <section className="candidate-card" aria-label="AI 候选内容">
        <div className="candidate-card__head">
          <div className="candidate-card__title">
            <span className="eyebrow">候选内容</span>
            {candidate.mock && <span className="mock-pill">MOCK</span>}
          </div>
          <ModeBadge mode={candidate.writeMode} />
        </div>
        <div className="candidate-content">
          {parts.map((part, index) => (
            <p key={`${candidate.content.slice(0, 8)}-${index}`}>{part}</p>
          ))}
        </div>
        <div className="candidate-rationale">
          <Sparkles size={12} />
          <span>{candidate.rationale}</span>
        </div>
      </section>

      <details className="original-compare">
        <summary>
          <span>
            <ChevronDown size={13} />
            对照选中的原文
          </span>
          <span>{selection.text.length} 字</span>
        </summary>
        <blockquote>{excerpt(selection.text, 180)}</blockquote>
      </details>

      <SourceList candidate={candidate} transport={transport} />
    </>
  );
}

function EmptySelection() {
  return (
    <>
      <div className="empty-selection">
        <span className="empty-selection__icon">
          <MousePointer2 size={20} />
        </span>
        <h3>从左侧正文开始</h3>
        <p>点击任意段落，或拖选一句话。选中的原文会成为 AI 唯一的修改范围。</p>
        <div className="empty-selection__steps">
          <span>
            <i>1</i>选一段
          </span>
          <span className="empty-selection__arrow">→</span>
          <span>
            <i>2</i>说意图
          </span>
          <span className="empty-selection__arrow">→</span>
          <span>
            <i>3</i>再确认
          </span>
        </div>
      </div>

      <div className="capability-card">
        <div className="capability-card__head">
          <span className="capability-card__orb">
            <Sparkles size={12} />
          </span>
          <strong>这次协作可以做什么</strong>
          <span className="capability-card__tag">3 种能力</span>
        </div>
        <div className="capability-card__list">
          <div>
            <span className="capability-card__icon">改</span>
            <span>
              <strong>局部改写</strong>
              <small>只重写选中范围，保留上下文</small>
            </span>
          </div>
          <div>
            <span className="capability-card__icon">续</span>
            <span>
              <strong>连续写作</strong>
              <small>承接语气续写，追加到文末</small>
            </span>
          </div>
          <div>
            <span className="capability-card__icon">源</span>
            <span>
              <strong>来源核对</strong>
              <small>候选内容附带知乎站内入口</small>
            </span>
          </div>
        </div>
        <p className="capability-card__hint">
          演示提示：点击第 2 段，再选「延续这一段」看追加写入。
        </p>
      </div>

      <blockquote className="ambient-quote">
        <span className="ambient-quote__mark">“</span>
        <p>AI 可以加速整理，但不能替代署名者对事实的判断。</p>
        <cite>知页 · 写作原则 01</cite>
      </blockquote>
    </>
  );
}

function ErrorCard({ error, onRetry }: { error: AssistError; onRetry: () => void }) {
  return (
    <div className="error-card" role="alert">
      <span className="error-card__icon">
        <AlertCircle size={18} />
      </span>
      <div>
        <strong>这次没有拿到结果</strong>
        <p>{error.message}</p>
        <span className="error-card__code">{error.code}</span>
        {error.retryable && (
          <button className="text-button" onClick={onRetry}>
            <RefreshCw size={12} />
            重新尝试
          </button>
        )}
      </div>
    </div>
  );
}

function WrittenCard({
  candidate,
  canUndo,
  onUndo,
}: {
  candidate: Candidate;
  canUndo: boolean;
  onUndo: () => void;
}) {
  return (
    <div className="written-card">
      <span className="written-card__check">
        <CheckCircle2 size={26} />
      </span>
      <h3>已精准写入正文</h3>
      <p>
        {candidate.writeMode === 'replace_selection'
          ? '选中的内容已被替换，正文只保留你确认过的版本。'
          : '候选内容已追加到文档末尾，来源信息保留在本次协作记录中。'}
      </p>
      <div className="written-card__stats">
        <span>
          <Check size={12} />
          {candidate.writeMode === 'replace_selection' ? '替换完成' : '追加完成'}
        </span>
        <span>
          <ShieldCheck size={12} />
          可撤销
        </span>
        <span>
          <Link2 size={12} />
          {candidate.sources.length} 个来源
        </span>
      </div>
      {canUndo && (
        <button className="secondary-button" onClick={onUndo}>
          <Undo2 size={14} />
          撤销本次写入
        </button>
      )}
      <p className="written-card__hint">选中下一段，继续你的写作。</p>
    </div>
  );
}

export function AiPanel({
  selection,
  staleSelection,
  instruction,
  phase,
  candidate,
  error,
  transport,
  apiConnection,
  agentMode,
  apiPort,
  canUndo,
  focusSignal,
  quickPrompts,
  onInstructionChange,
  onGenerate,
  onCancel,
  onConfirm,
  onUndo,
  onClearSelection,
}: AiPanelProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const candidateAnchorRef = useRef<HTMLDivElement>(null);
  const writtenAnchorRef = useRef<HTMLDivElement>(null);
  const canGenerate =
    Boolean(selection?.text.trim()) &&
    !staleSelection &&
    instruction.trim().length > 0 &&
    phase !== 'loading';

  useEffect(() => {
    if (focusSignal > 0) {
      textareaRef.current?.focus();
    }
  }, [focusSignal]);

  useEffect(() => {
    if (phase !== 'preview' && phase !== 'written') return;
    const timer = window.setTimeout(() => {
      const target =
        phase === 'preview' ? candidateAnchorRef.current : writtenAnchorRef.current;
      const container = scrollRef.current;
      if (!target || !container) return;
      target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [phase]);

  return (
    <aside className={`ai-panel ${phase === 'preview' ? 'has-action-tray' : ''}`} aria-label="知乎 AI 助手">
      <header className="ai-panel__header">
        <div className="ai-panel__identity">
          <span className="ai-orb">
            <Sparkles size={17} />
          </span>
          <span>
            <strong>知乎 AI 助手</strong>
            <small>检索 · 判断 · 精准写入</small>
          </span>
        </div>
        <ConnectionBadge connection={apiConnection} agentMode={agentMode} apiPort={apiPort} />
      </header>

      <div className="ai-panel__scroll" ref={scrollRef}>
        <StepRail phase={phase} hasSelection={Boolean(selection)} />

        {phase === 'written' && candidate ? (
          <div className="written-anchor" ref={writtenAnchorRef}>
            <WrittenCard candidate={candidate} canUndo={canUndo} onUndo={onUndo} />
            <details className="written-sources">
              <summary>
                <span>
                  <Link2 size={12} />
                  查看本次使用来源
                </span>
                <span>{candidate.sources.length} 个</span>
              </summary>
              <SourceList candidate={candidate} transport={transport} />
            </details>
          </div>
        ) : !selection ? (
          <EmptySelection />
        ) : (
          <>
            {(phase !== 'preview' && phase !== 'written') && (
              <>
            <section className="selection-block">
              <div className="section-heading">
                <span>
                  <span className="section-index">01</span>
                  已选原文
                </span>
                <button className="section-clear" onClick={onClearSelection}>
                  <X size={12} />
                  取消选择
                </button>
              </div>
              <div className={`selection-card ${staleSelection ? 'is-stale' : ''}`}>
                <span className="selection-card__quote">“</span>
                <p>{excerpt(selection.text, 120)}</p>
                <div className="selection-card__meta">
                  <span>第 {selection.paragraphIndex + 1} 段</span>
                  <i />
                  <span>{selection.text.length} 字</span>
                  <i />
                  <span>{selection.isFullParagraph ? '整段' : '局部选区'}</span>
                </div>
              </div>
              {staleSelection && (
                <div className="stale-warning">
                  <AlertCircle size={14} />
                  <span>正文已经变化，旧选区可能不再准确。请回到正文重新选择。</span>
                </div>
              )}
            </section>

            <section className="prompt-block">
              <div className="section-heading">
                <span>
                  <span className="section-index">02</span>
                  告诉 AI 怎么改
                </span>
                <span className="char-counter">{instruction.length}/300</span>
              </div>

              <div className="prompt-box">
                <textarea
                  ref={textareaRef}
                  value={instruction}
                  maxLength={300}
                  rows={4}
                  disabled={staleSelection || phase === 'loading'}
                  placeholder="例如：把这段改写得更专业，并补充一条可核对的行业判断…"
                  onChange={(event) => onInstructionChange(event.target.value)}
                  onKeyDown={(event) => {
                    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && canGenerate) {
                      event.preventDefault();
                      onGenerate();
                    }
                  }}
                />
                <div className="prompt-box__foot">
                  <span>
                    <CornerDownLeft size={12} />
                    Ctrl / ⌘ + Enter
                  </span>
                  <span>{staleSelection ? '请重新选择正文' : 'AI 只修改选中范围'}</span>
                </div>
              </div>

              <div className="quick-prompts">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    disabled={staleSelection || phase === 'loading'}
                    className={instruction === prompt ? 'is-active' : ''}
                    onClick={() => onInstructionChange(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <button
                className="generate-button"
                disabled={!canGenerate}
                onClick={onGenerate}
              >
                {phase === 'loading' ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    正在检索与生成…
                  </>
                ) : (
                  <>
                    <Wand2 size={16} />
                    生成候选内容
                    <span className="generate-button__spark">✦</span>
                  </>
                )}
              </button>
            </section>
              </>
            )}

            {phase === 'loading' && <LoadingCard />}

            {phase === 'error' && error && <ErrorCard error={error} onRetry={onGenerate} />}

            {phase === 'preview' && candidate && (
              <div className="candidate-anchor" ref={candidateAnchorRef}>
                {transport === 'local' && (
                  <div className="fallback-banner">
                    <AlertCircle size={13} />
                    API 未连接，本次结果由浏览器内置 Mock 生成。
                  </div>
                )}
                <CandidateCard candidate={candidate} selection={selection} transport={transport} />
              </div>
            )}

            {(phase === 'idle' || phase === 'error') && (
              <div className="safety-card">
                <div className="safety-card__head">
                  <ShieldCheck size={15} />
                  <strong>写入保护已开启</strong>
                </div>
                <ul>
                  <li>候选内容先预览，来源可点击核对</li>
                  <li>只有点击「确认写入」才会修改正文</li>
                  <li>写入后可一键撤销，回到原始版本</li>
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {phase === 'preview' && candidate && (
        <div className="action-tray">
          <div className="action-tray__mode">
            <ModeBadge mode={candidate.writeMode} />
            <small>
              {candidate.writeMode === 'replace_selection'
                ? '将替换你刚刚选中的原文'
                : '将追加到文档末尾'}
            </small>
          </div>
          <div className="action-tray__buttons">
            <button className="ghost-button" onClick={onCancel}>
              放弃
            </button>
            <button className="primary-button" onClick={onConfirm}>
              <Check size={15} strokeWidth={2.6} />
              确认写入
            </button>
          </div>
          <p className="action-tray__safety">
            <ShieldCheck size={11} />
            确认前不会修改正文 · 写入后可撤销
          </p>
        </div>
      )}

      <footer className="ai-panel__footer">
        <span>
          <span className="ai-panel__footer-dot" />
          {transport === 'local' || apiConnection === 'local'
            ? '浏览器本地 Mock · 不发送账号数据'
            : candidate && !candidate.mock
              ? 'BFF 已连接 · 真实 Agent 结果'
              : 'BFF 已连接 · Mock 结果明确标注'}
        </span>
        <a
          href="https://www.zhihu.com"
          target="_blank"
          rel="noreferrer noopener"
          aria-label="打开知乎"
        >
          知乎内容能力
          <ExternalLink size={10} />
        </a>
      </footer>
    </aside>
  );
}
