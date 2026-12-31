export default function MetricCard({ label, value, type, onClick }) {
  const className = ['metric-card', type && `metric-${type}`, onClick && 'metric-card-button'].filter(Boolean).join(' ');
  const content = <><p>{label}</p><strong>{value}</strong></>;
  if (onClick) return <button type="button" className={className} onClick={onClick}>{content}</button>;
  return <article className={className}>{content}</article>;
}
