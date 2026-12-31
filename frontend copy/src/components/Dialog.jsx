import { useEffect, useId } from 'react';
import { X } from 'lucide-react';

export default function Dialog({ eyebrow, title, onClose, children }) {
  const titleId = useId();

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const closeOnBackdrop = (event) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <div className="dialog-backdrop" onMouseDown={closeOnBackdrop}>
      <section className="orders-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="orders-dialog-heading">
          <div><p>{eyebrow}</p><h2 id={titleId}>{title}</h2></div>
          <button className="dialog-close" type="button" onClick={onClose} aria-label="Close dialog"><X size={20} /></button>
        </div>
        {children}
      </section>
    </div>
  );
}
