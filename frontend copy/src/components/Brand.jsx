import { UtensilsCrossed } from 'lucide-react';

export default function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand--compact' : ''}`}>
      <span className="brand-mark"><UtensilsCrossed size={compact ? 19 : 24} /></span>
      <div>
        <strong>Café Musafir</strong>
        {!compact && <small>Table ordering</small>}
      </div>
    </div>
  );
}
