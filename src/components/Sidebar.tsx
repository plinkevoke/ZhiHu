import { useMemo, useState } from 'react';
import {
  FileText,
  Search,
  Plus,
  ChevronRight,
  Sparkles,
  X,
} from 'lucide-react';
import type { DocumentModel } from '../types';
import { formatTime } from '../lib/text';
import { Logo } from './Logo';

interface SidebarProps {
  documents: DocumentModel[];
  activeId: string;
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
}

export function Sidebar({
  documents,
  activeId,
  open,
  onClose,
  onSelect,
  onNew,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return documents;
    return documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(normalized) ||
        doc.paragraphs.some((paragraph) => paragraph.text.toLowerCase().includes(normalized)),
    );
  }, [documents, query]);

  return (
    <>
      <div
        className={`sidebar-scrim ${open ? 'is-visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="文档导航">
        <div className="sidebar__top">
          <Logo />
          <button className="icon-button sidebar__close" onClick={onClose} aria-label="关闭导航">
            <X size={17} />
          </button>
        </div>

        <button className="new-doc-button" onClick={onNew}>
          <Plus size={17} strokeWidth={2.2} />
          <span>新建文档</span>
          <kbd>N</kbd>
        </button>

        <div className="sidebar__search">
          <Search size={15} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索文档"
            aria-label="搜索文档"
          />
          {query && (
            <button onClick={() => setQuery('')} aria-label="清除搜索">
              <X size={13} />
            </button>
          )}
        </div>

        <div className="sidebar__section-label">
          <span>我的文档</span>
          <span className="count">{documents.length}</span>
        </div>

        <div className="doc-list">
          {filtered.map((doc) => {
            const count = doc.paragraphs.reduce(
              (total, paragraph) => total + paragraph.text.replace(/\s/g, '').length,
              0,
            );
            const isActive = doc.id === activeId;
            return (
              <button
                key={doc.id}
                className={`doc-item ${isActive ? 'is-active' : ''}`}
                onClick={() => {
                  onSelect(doc.id);
                  onClose();
                }}
              >
                <span className="doc-item__icon">
                  <FileText size={15} />
                </span>
                <span className="doc-item__body">
                  <span className="doc-item__title">{doc.title || '未命名文档'}</span>
                  <span className="doc-item__meta">
                    {formatTime(doc.updatedAt)}
                    <i />
                    {count} 字
                  </span>
                </span>
                {isActive && <ChevronRight size={14} className="doc-item__arrow" />}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className="doc-list__empty">
              <Search size={18} />
              <span>没有匹配的文档</span>
            </div>
          )}
        </div>

        <div className="sidebar__foot">
          <div className="demo-path-card">
            <div className="demo-path-card__head">
              <span className="demo-path-card__icon">
                <Sparkles size={13} />
              </span>
              <strong>演示路径</strong>
              <span className="demo-path-card__badge">DEMO</span>
            </div>
            <ol>
              <li>
                <span>01</span>选中一段原文
              </li>
              <li>
                <span>02</span>用自然语言描述修改
              </li>
              <li>
                <span>03</span>核对来源并确认写入
              </li>
            </ol>
            <p>全程可撤销，未确认内容不会进入正文。</p>
          </div>

          <div className="profile">
            <span className="profile__avatar">P</span>
            <span className="profile__copy">
              <strong>Plinkevoke</strong>
              <span>前端负责人</span>
            </span>
            <span className="profile__status" title="在线" />
          </div>
        </div>
      </aside>
    </>
  );
}
