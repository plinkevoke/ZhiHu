import { CheckCircle2, Info, TriangleAlert } from 'lucide-react';

export type ToastKind = 'success' | 'info' | 'error';

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          className={`toast toast--${toast.kind}`}
          onClick={() => onDismiss(toast.id)}
        >
          <span className="toast__icon">
            {toast.kind === 'success' && <CheckCircle2 size={16} />}
            {toast.kind === 'info' && <Info size={16} />}
            {toast.kind === 'error' && <TriangleAlert size={16} />}
          </span>
          <span>{toast.text}</span>
        </button>
      ))}
    </div>
  );
}
