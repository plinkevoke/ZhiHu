import {
  Check,
  Cloud,
  Copy,
  Download,
  Loader2,
  Menu,
  Save,
  TriangleAlert,
} from 'lucide-react';
import { formatTime } from '../lib/text';

export type SaveState = 'saved' | 'saving' | 'error';

interface TopbarProps {
  title: string;
  saveState: SaveState;
  lastSavedAt: string;
  onMenu: () => void;
  onSave: () => void;
  onCopy: () => void;
  onExport: () => void;
}

function SaveIndicator({ state, lastSavedAt }: { state: SaveState; lastSavedAt: string }) {
  if (state === 'saving') {
    return (
      <span className="save-indicator is-saving">
        <Loader2 size={13} className="spin" />
        正在保存
      </span>
    );
  }
  if (state === 'error') {
    return (
      <span className="save-indicator is-error">
        <TriangleAlert size={13} />
        保存失败
      </span>
    );
  }
  return (
    <span className="save-indicator">
      <span className="save-indicator__check">
        <Check size={11} strokeWidth={2.6} />
      </span>
      已自动保存 · {formatTime(lastSavedAt)}
    </span>
  );
}

export function Topbar({
  title,
  saveState,
  lastSavedAt,
  onMenu,
  onSave,
  onCopy,
  onExport,
}: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar__left">
        <button className="icon-button topbar__menu" onClick={onMenu} aria-label="打开导航">
          <Menu size={19} />
        </button>
        <div className="topbar__crumb">
          <span>工作台</span>
          <i>/</i>
          <span className="topbar__crumb-current">{title || '未命名文档'}</span>
        </div>
        <SaveIndicator state={saveState} lastSavedAt={lastSavedAt} />
      </div>

      <div className="topbar__right">
        <span className="topbar__cloud" title="文档保存在浏览器本地">
          <Cloud size={14} />
          本地草稿
        </span>
        <button className="ghost-button" onClick={onCopy}>
          <Copy size={15} />
          <span>复制全文</span>
        </button>
        <button className="ghost-button" onClick={onSave}>
          <Save size={15} />
          <span>保存</span>
        </button>
        <button className="primary-button primary-button--small" onClick={onExport}>
          <Download size={15} />
          导出 PDF
        </button>
      </div>
    </header>
  );
}
