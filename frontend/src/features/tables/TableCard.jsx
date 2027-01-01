import { QrCode, Trash2 } from 'lucide-react';
import { downloadPng } from '../../utils/download';

export default function TableCard({ table, onToggleActive, onDelete }) {
  return (
    <article className="resource-card">
      <div className="resource-icon"><QrCode /></div>
      <div>
        <h3>{table.name}</h3>
        <p>{table.active ? 'Active' : 'Inactive'} · Location ID {table.number}</p>
      </div>
      <div className="resource-actions">
        <button onClick={() => downloadPng(`/tables/${table._id}/qr`, `table-${table.number}-qr.png`)}>Download PNG</button>
        <button onClick={() => onToggleActive(table)}>{table.active ? 'Deactivate' : 'Activate'}</button>
        <button className="icon-danger" onClick={() => onDelete(table)} aria-label={`Delete ${table.name}`}><Trash2 size={16} /></button>
      </div>
    </article>
  );
}
