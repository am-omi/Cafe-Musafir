export default function PageHeading({ eyebrow, title, detail, className = '', children }) {
  return (
    <div className={`page-heading ${className}`}>
      <div>
        <p>{eyebrow}</p>
        <h1>{title}</h1>
        {detail}
      </div>
      {children}
    </div>
  );
}
