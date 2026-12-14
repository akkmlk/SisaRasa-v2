import Icon from './Icon';

export default function Checkbox({ checked, onChange, label, size = 18, className = '' }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`cb${checked ? ' is-on' : ''} ${className}`} style={{ width: size, height: size }}>
      {checked && <Icon name="check" size={Math.round(size * 0.66)} color="#fff" />}
    </button>
  );
}
