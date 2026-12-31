import { ChevronRight, ShoppingBag } from 'lucide-react';
import { formatMoney } from '../../utils/format';

export default function CartBar({ items, disabled, isAddition, onSubmit }) {
  const count = items.reduce((sum, { quantity }) => sum + quantity, 0);
  const total = items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0);
  const label = isAddition ? 'Add to order' : 'Review order';

  return (
    <aside
      aria-label="Your order tray"
      className="fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-1/2 z-30 flex w-[min(680px,calc(100%-24px))] -translate-x-1/2 animate-cm-slide-up items-center justify-between gap-3 rounded-2xl border border-white/15 bg-gradient-to-br from-[#133928] to-[#1d513a] p-2 pl-3 font-sans text-[#fffdf8] shadow-cm-dock min-[421px]:rounded-[18px] min-[421px]:p-2.5 min-[421px]:pl-3.5"
    >
      <div className="flex min-w-0 items-center gap-[11px]">
        <div
          className="relative grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl bg-white/[0.12] min-[421px]:h-[42px] min-[421px]:w-[42px]"
          aria-hidden="true"
        >
          <ShoppingBag size={20} strokeWidth={2.1} />
          <span className="absolute -right-[5px] -top-[5px] grid h-5 min-w-5 place-items-center rounded-full bg-cm-gold-bright px-[5px] text-[11px] font-extrabold tabular-nums text-cm-gold-ink shadow-[0_2px_6px_rgba(0,0,0,0.2)]">
            {count}
          </span>
        </div>
        <div className="flex min-w-0 flex-col leading-[1.2]">
          <span className="whitespace-nowrap text-[11.5px] font-medium text-[#fffdf8]/80">
            {count} {count === 1 ? 'item' : 'items'} in tray
          </span>
          <strong className="text-base font-extrabold tabular-nums tracking-[-0.02em] text-[#fffdf8] min-[421px]:text-[17px]">
            {formatMoney(total)}
          </strong>
        </div>
      </div>

      <button
        type="button"
        onClick={onSubmit}
        disabled={disabled}
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-[13px] border-0 bg-gradient-to-b from-cm-gold-bright to-cm-gold px-3.5 text-[13.5px] font-extrabold text-cm-gold-ink shadow-[0_4px_14px_rgba(0,0,0,0.16)] transition enabled:hover:-translate-y-px enabled:hover:brightness-105 enabled:active:scale-[0.97] min-[421px]:min-h-12 min-[421px]:px-[18px] min-[421px]:text-sm"
      >
        <span>{label}</span>
        <ChevronRight size={18} strokeWidth={2.5} />
      </button>
    </aside>
  );
}
