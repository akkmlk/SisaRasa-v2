import { Link } from 'react-router-dom';

export const GridSkeleton = ({ n = 4, h = 363 }) => (
  <div className="grid4">{Array.from({ length: n }, (_, i) => <div key={i} className="skeleton" style={{ height: h }} />)}</div>
);

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state" role="alert">
      <h3>Gagal memuat data</h3>
      <p>{error?.message || 'Terjadi kesalahan.'}</p>
      {onRetry && <button className="btn btn--solid" onClick={onRetry}>Coba lagi</button>}
    </div>
  );
}

export const EmptyState = ({ title, text, to, cta }) => (
  <div className="state">
    <h3>{title}</h3>
    <p>{text}</p>
    {to && <Link to={to} className="btn btn--solid">{cta}</Link>}
  </div>
);
