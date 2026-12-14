// Ikon berasal dari ekspor Figma (SVG). Warna diwarisi dari CSS `color`.
const files = import.meta.glob('../assets/icons/*.svg', { query: '?raw', import: 'default', eager: true });
const icons = Object.fromEntries(
  Object.entries(files).map(([k, v]) => [k.split('/').pop().replace('.svg', ''), v]),
);

export default function Icon({ name, size = 16, color, fill = false, rotate, className = '', style }) {
  const svg = icons[name];
  if (!svg) return null;
  return (
    <span
      aria-hidden="true"
      className={`icon${fill ? ' icon--fill' : ''} ${className}`}
      style={{ width: size, height: size, color, transform: rotate ? `rotate(${rotate}deg)` : undefined, ...style }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
