import { MessageSquare, X } from 'lucide-react';

export default function OrderNoteToast({ notification, onDismiss }) {
  if (!notification?.note?.message) return null;

  const { note, tokenNumber, tableName } = notification;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-3 z-[120] flex w-[min(560px,calc(100%-24px))] -translate-x-1/2 items-start gap-3 rounded-xl border border-[#e7d28f] bg-[#fff5cd] px-4 py-3 text-[#4d0004] shadow-[0_8px_28px_rgba(38,17,17,0.2)]"
    >
      <MessageSquare size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="m-0 text-[12px] font-extrabold">
          New message · Token No. {tokenNumber}{tableName ? ` · ${tableName}` : ''}
        </p>
        <p className="m-0 mt-0.5 break-words text-[12px] leading-snug">
          {note.authorName || 'Staff'}: {note.message}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message notification"
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border-0 bg-transparent text-[#4d0004] hover:bg-[#f1e4bb]"
      >
        <X size={15} />
      </button>
    </div>
  );
}
