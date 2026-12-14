import { useState } from 'react';
import Icon from './Icon';

export default function PillInput({ icon, label, type = 'text', value, onChange, autoComplete, error }) {
  const [show, setShow] = useState(false);
  const isPw = type === 'password';
  return (
    <label className={`pill-in${error ? ' has-err' : ''}`}>
      <span className="pill-in__ic"><Icon name={icon} size={19} color="#fff" /></span>
      <input type={isPw && show ? 'text' : type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} aria-label={label} autoComplete={autoComplete} aria-invalid={!!error} />
      {isPw && (
        <button type="button" className="pill-in__eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>
          <Icon name="eye" size={19} color={show ? 'var(--green)' : 'var(--muted)'} />
        </button>
      )}
    </label>
  );
}
