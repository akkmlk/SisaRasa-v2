import Icon from './Icon';

export function StarPicker({ value, onChange }) {
  return (
    <div className="stars" role="radiogroup" aria-label="Penilaian">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} bintang`} onClick={() => onChange(n)}>
          <Icon name="star" size={30} fill={n <= value} color={n <= value ? 'var(--yellow)' : '#c9d3bb'} />
        </button>
      ))}
    </div>
  );
}

