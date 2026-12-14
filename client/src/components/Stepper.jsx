import Icon from './Icon';

export function QtyStepper({ qty, max, onChange, small }) {
  return (
    <div className={`qty${small ? ' qty--sm' : ''}`}>
      <button onClick={() => onChange(qty - 1)} disabled={qty <= 1} aria-label="Kurangi jumlah"><Icon name="minus" size={14} /></button>
      <b aria-live="polite">{qty}</b>
      <button onClick={() => onChange(qty + 1)} disabled={qty >= max} aria-label="Tambah jumlah"><Icon name="plus" size={14} /></button>
    </div>
  );
}

export function FlowSteps({ step }) {
  const steps = ['Keranjang', 'Checkout', 'Ambil via QR'];
  return (
    <ol className="flow" aria-label="Tahapan pesanan">
      {steps.map((s, i) => (
        <li key={s} className={i + 1 === step ? 'is-cur' : i + 1 < step ? 'is-done' : ''} aria-current={i + 1 === step ? 'step' : undefined}>
          <span className="flow__n">{i + 1 < step ? <Icon name="check" size={14} color="#fff" /> : i + 1}</span>
          <span>{s}</span>
          {i < 2 && <i className="flow__bar" />}
        </li>
      ))}
    </ol>
  );
}
