import { useEffect, useMemo, useState } from 'react';
import { Loader2, Minus, Plus, X } from 'lucide-react';
import { getProducts } from '../../api/products';
import ErrorMessage from '../../components/ErrorMessage';
import { MAX_ITEM_QUANTITY } from '../../constants/orders';
import { useFetch } from '../../hooks/useFetch';
import { formatMoney } from '../../utils/format';

export default function OrderAddItemsModal({ order, onClose, onConfirm, busy, actionError }) {
  const { data: products, error, loading } = useFetch(getProducts, 'Could not load products.');
  const [quantities, setQuantities] = useState({});
  const [saving, setSaving] = useState(false);
  const availableProducts = useMemo(() => (products || []).filter((product) => product.active), [products]);
  const selectedItems = availableProducts
    .filter((product) => quantities[product._id])
    .map((product) => ({ product: product._id, quantity: quantities[product._id] }));

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, saving]);

  const changeQuantity = (productId, delta) => {
    setQuantities((current) => {
      const quantity = Math.min(MAX_ITEM_QUANTITY, Math.max(0, (current[productId] || 0) + delta));
      return { ...current, [productId]: quantity };
    });
  };

  const confirm = async () => {
    if (!selectedItems.length || saving || busy) return;
    setSaving(true);
    try {
      await onConfirm(selectedItems);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-order-items-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
      className="fixed inset-0 z-[100] grid animate-cm-fade-in place-items-center bg-[#1d0c0c]/50 p-4 font-sans backdrop-blur-[4px]"
    >
      <section className="flex max-h-[85vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-cm-line bg-white shadow-[0_24px_70px_rgba(31,14,14,0.28)]">
        <header className="flex items-start justify-between border-b border-cm-line bg-cm-canvas/55 px-5 py-4">
          <div>
            <p className="m-0 text-[11px] font-extrabold uppercase tracking-[0.1em] text-cm-green">Token No. {order.tokenNumber}</p>
            <h2 id="add-order-items-title" className="m-0 mt-0.5 font-display text-xl font-bold text-cm-ink">Add requested items</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="grid h-9 w-9 place-items-center rounded-full border border-cm-line bg-white text-cm-muted">
            <X size={17} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">
          <ErrorMessage>{actionError || error}</ErrorMessage>
          {loading ? <p className="text-sm text-cm-muted">Loading menu…</p> : (
            <div className="divide-y divide-cm-line">
              {availableProducts.map((product) => (
                <div key={product._id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <strong className="block truncate text-sm text-cm-ink">{product.name}</strong>
                    <span className="text-xs text-cm-muted">{product.category} · {formatMoney(product.price)}</span>
                  </div>
                  <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-cm-line bg-cm-canvas/50 p-1">
                    <button type="button" onClick={() => changeQuantity(product._id, -1)} aria-label={`Remove ${product.name}`} className="grid h-7 w-7 place-items-center rounded-md border-0 bg-white text-cm-forest">
                      <Minus size={13} />
                    </button>
                    <span className="min-w-5 text-center text-xs font-extrabold tabular-nums">{quantities[product._id] || 0}</span>
                    <button type="button" onClick={() => changeQuantity(product._id, 1)} aria-label={`Add ${product.name}`} className="grid h-7 w-7 place-items-center rounded-md border-0 bg-white text-cm-forest">
                      <Plus size={13} />
                    </button>
                  </div>
                </div>
              ))}
              {!availableProducts.length && <p className="py-4 text-sm text-cm-muted">No active menu items available.</p>}
            </div>
          )}
        </div>
        <footer className="flex justify-end gap-2 border-t border-cm-line bg-cm-canvas/45 p-4">
          <button type="button" onClick={onClose} disabled={saving} className="min-h-10 rounded-lg border border-cm-line bg-white px-4 text-sm font-bold text-cm-ink-soft">Cancel</button>
          <button type="button" onClick={confirm} disabled={loading || saving || busy || !selectedItems.length} className="inline-flex min-h-10 items-center gap-2 rounded-lg border-0 bg-cm-forest px-4 text-sm font-bold text-white disabled:opacity-50">
            {saving || busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            Add to order
          </button>
        </footer>
      </section>
    </div>
  );
}
