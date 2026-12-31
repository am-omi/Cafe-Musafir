import { UtensilsCrossed } from 'lucide-react';

export default function Brand({ compact = false, subtitle = 'Table ordering', variant = 'default' }) {
  if (variant === 'customer') {
    return (
      <div className="flex min-w-0 items-center gap-2.5 text-cm-forest">
        <span
          className={`grid shrink-0 place-items-center bg-gradient-to-br from-cm-green to-cm-forest text-white shadow-[0_4px_12px_rgba(21,62,45,0.22)] ${
            compact ? 'h-9 w-9 rounded-[10px]' : 'h-10 w-10 rounded-xl'
          }`}
        >
          <UtensilsCrossed size={compact ? 18 : 21} />
        </span>
        <div className="min-w-0">
          <strong
            className={`block truncate font-display font-bold leading-[1.15] tracking-[-0.02em] text-cm-forest ${
              compact ? 'text-[17px]' : 'text-[17.5px] sm:text-[19px]'
            }`}
          >
            Café Musafir
          </strong>
          {!compact && subtitle && (
            <small className="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-cm-muted">
              {subtitle}
            </small>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`}>
      <span className="brand-mark"><UtensilsCrossed size={compact ? 19 : 24} /></span>
      <div>
        <strong>Café Musafir</strong>
        {!compact && subtitle && <small>{subtitle}</small>}
      </div>
    </div>
  );
}
