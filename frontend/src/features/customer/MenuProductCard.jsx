import { Minus, Plus } from 'lucide-react';
import { formatMoney } from '../../utils/format';
import { getCategoryMeta } from './categoryMeta';

export default function MenuProductCard({
  product,
  quantity,
  onChangeQuantity,
  showCategoryLabel = false,
}) {
  const { Icon, toneClass } = getCategoryMeta(product.category);
  const isSelected = quantity > 0;

  return (
    <article
      className={`group relative grid min-h-[108px] grid-cols-[96px_1fr] overflow-hidden rounded-2xl border bg-white font-sans transition-all duration-200 min-[421px]:min-h-[114px] min-[421px]:grid-cols-[108px_1fr] min-[421px]:rounded-[18px] sm:min-h-[132px] sm:grid-cols-[124px_1fr] sm:hover:-translate-y-0.5 sm:hover:border-cm-line-strong sm:hover:shadow-cm-hover lg:min-h-[136px] lg:grid-cols-[118px_1fr] ${
        isSelected
          ? 'border-cm-green bg-gradient-to-b from-white to-[#f7fbf8] shadow-[0_0_0_1px_rgba(35,99,71,0.22),0_8px_24px_rgba(21,62,45,0.08)]'
          : 'border-cm-line shadow-cm-card'
      }`}
    >
      <div className="relative h-full min-h-[108px] w-[96px] shrink-0 overflow-hidden min-[421px]:min-h-[114px] min-[421px]:w-[108px] sm:min-h-[132px] sm:w-[124px] lg:min-h-[136px] lg:w-[118px]">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            className="block h-full w-full object-cover transition-transform duration-300 sm:group-hover:scale-105"
          />
        ) : (
          <div
            className={`relative grid h-full w-full place-items-center overflow-hidden ${toneClass}`}
            aria-hidden="true"
          >
            <span className="absolute h-[82px] w-[82px] rounded-full border border-dashed border-[#1c221e]/10 bg-white/45 sm:h-[92px] sm:w-[92px]" />
            <Icon
              size={30}
              strokeWidth={1.7}
              className="relative z-10 transition-transform duration-200 sm:group-hover:scale-110"
            />
          </div>
        )}
        {isSelected && (
          <span
            className="absolute left-2 top-2 grid h-6 min-w-6 animate-cm-pop place-items-center rounded-full border-2 border-white bg-cm-forest px-1.5 text-xs font-extrabold tabular-nums text-[#fffdf8] shadow-[0_4px_10px_rgba(21,62,45,0.32)]"
            aria-label={`${quantity} in tray`}
          >
            {quantity}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-1 px-3 py-2.5 min-[421px]:gap-1.5 min-[421px]:px-3.5 min-[421px]:py-3.5">
        {showCategoryLabel && (
          <span className="w-fit rounded-full bg-cm-surface-warm px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-cm-muted">
            {product.category}
          </span>
        )}
        <div className="flex items-start justify-between gap-2">
          <h3 className="m-0 text-[14.5px] font-bold leading-snug tracking-[-0.012em] text-cm-ink min-[421px]:text-[15.5px]">
            {product.name}
          </h3>
        </div>

        {product.description && (
          <p className="m-0 line-clamp-2 text-[12.5px] leading-[1.42] text-cm-muted">
            {product.description}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2.5 pt-2">
          <div className="flex flex-col leading-[1.1]">
            <strong className="text-[16.5px] font-extrabold tabular-nums tracking-[-0.02em] text-cm-forest">
              {formatMoney(product.price)}
            </strong>
            {isSelected && (
              <span className="mt-0.5 text-[10.5px] font-semibold text-cm-muted">
                {formatMoney(product.price * quantity)} subtotal
              </span>
            )}
          </div>

          {isSelected ? (
            <div
              className="inline-flex shrink-0 items-center gap-0.5 rounded-[11px] border border-[#bcd5c5] bg-cm-green-soft p-[3px]"
              role="group"
              aria-label={`Quantity for ${product.name}`}
            >
              <button
                type="button"
                onClick={() => onChangeQuantity(-1)}
                aria-label={`Remove one ${product.name}`}
                className="grid h-8 w-8 place-items-center rounded-lg border-0 bg-white text-cm-forest shadow-[0_1px_2px_rgba(21,62,45,0.1)] transition hover:bg-cm-forest hover:text-[#fffdf8] active:scale-90"
              >
                <Minus size={15} strokeWidth={2.5} />
              </button>
              <span
                className="min-w-6 text-center text-sm font-extrabold tabular-nums text-cm-forest"
                aria-live="polite"
              >
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => onChangeQuantity(1)}
                aria-label={`Add one more ${product.name}`}
                className="grid h-8 w-8 place-items-center rounded-lg border-0 bg-white text-cm-forest shadow-[0_1px_2px_rgba(21,62,45,0.1)] transition hover:bg-cm-forest hover:text-[#fffdf8] active:scale-90"
              >
                <Plus size={15} strokeWidth={2.5} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onChangeQuantity(1)}
              aria-label={`Add ${product.name} to order`}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-[11px] border-0 bg-cm-forest px-3.5 text-[13.5px] font-bold text-[#fffdf8] shadow-[0_3px_10px_rgba(21,62,45,0.2)] transition hover:-translate-y-px hover:bg-cm-forest-mid active:scale-95"
            >
              <Plus size={15} strokeWidth={2.6} />
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
