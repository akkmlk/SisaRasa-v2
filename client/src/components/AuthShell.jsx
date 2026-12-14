import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { bakery, dimsum, nasi, produce } from '../lib/images';

// Panggung desain 1920×1080; diskalakan mengikuti lebar layar (≥1100px). Di bawah itu hanya kartu.
function useStageScale() {
  const calc = () => (window.innerWidth >= 1100 ? window.innerWidth / 1920 : 0);
  const [k, setK] = useState(calc);
  useEffect(() => { const f = () => setK(calc()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);
  return k;
}

const doodles = [
  ['croissant', 78, 67, 245, 14, 'd'], ['soup', 84, 1740, 438, -12, 'd'], ['utensils', 72, 1715, 695, 16, 'd'],
  ['heart', 36, 850, 356, -14, 'd'], ['leaf', 42, 905, 485, -28, 'd'], ['leaf', 40, 1454, 65, 32, 'd'], ['leaf', 44, 1810, 312, -40, 'd'],
];

export default function AuthShell({ children, cardTop = 222 }) {
  const k = useStageScale();
  const cardRef = useRef(null);
  const [cardH, setCardH] = useState(0);
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;
    setCardH(el.offsetHeight);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setCardH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [k]);
  const minH = k ? Math.max(1080, cardTop + cardH + 72) * k : undefined;
  return (
    <div className="auth" style={minH ? { minHeight: minH } : undefined}>
      {k > 0 && (
        <div className="stage" style={{ transform: `scale(${k})` }} aria-hidden="true">
          <svg className="abs" style={{ left: 0, top: 0 }} width="390" height="240" viewBox="0 0 390 240"><path d="M0 0h390C380 70 300 100 230 140 150 185 70 230 0 232z" fill="#577624" /><path d="M0 232C80 230 150 185 230 140" fill="none" stroke="#fffdf7" strokeOpacity=".6" strokeDasharray="5 6" /></svg>
          <svg className="abs" style={{ left: 1360, top: 820 }} width="560" height="260" viewBox="0 0 560 260"><path d="M560 20C470 40 430 120 320 150 220 180 130 230 60 260H560z" fill="#fdf1c9" /><path d="M560 60C480 80 440 150 340 175 250 200 190 240 150 260" fill="none" stroke="#f4bf35" strokeOpacity=".5" /></svg>
          <svg className="abs" style={{ left: 180, top: 780 }} width="560" height="260"><ellipse cx="280" cy="130" rx="280" ry="130" fill="#fef7e0" /></svg>
          <svg className="abs" style={{ left: 1068, top: 148 }} width="520" height="780" viewBox="0 0 520 780"><path d="M260 0C420 10 520 110 510 270 500 420 520 560 440 680 350 790 130 790 60 660 0 540 20 420 20 300 20 150 110 0 260 0z" fill="#577624" /><circle cx="90" cy="690" r="38" fill="#f4bf35" /></svg>
          {doodles.map(([n, s, x, y, r], i) => (
            <span key={i} className="abs" style={{ left: x, top: y, transform: `rotate(${r}deg)` }}><Icon name={n} size={s} color="#d5dfbd" /></span>
          ))}
          <div className="lockup">
            <svg width="160" height="106" viewBox="0 0 160 106"><g stroke="#f4bf35" strokeWidth="3" strokeLinecap="round"><path d="M80 8v-0M52 18l-10-10M108 18l10-10M30 44l-14-4M130 44l14-4" /></g><path d="M28 86a52 52 0 0 1 104 0z" fill="#577624" /><rect x="14" y="86" width="132" height="8" rx="4" fill="#f4bf35" /><circle cx="80" cy="30" r="7" fill="#577624" /><path d="M80 52c-8-8-8-18 0-24 8 6 8 16 0 24z" fill="#fff" opacity=".9" /></svg>
            <div className="lockup__name"><span>Sisa</span><span style={{ color: 'var(--green)' }}>Rasa</span><i>Sira</i></div>
            <svg width="320" height="16" viewBox="0 0 320 16"><path d="M4 8q19-12 38 0t38 0 38 0 38 0 38 0 38 0 38 0 38 0" fill="none" stroke="#f4bf35" strokeWidth="3" strokeLinecap="round" /></svg>
            <div className="lockup__tag"><span>Jaga Rasa,</span><span style={{ color: 'var(--green-light)' }}>Rawat Sesama!</span></div>
            <p>Platform makanan surplus bermartabat berbasis geolocation</p>
          </div>
          <div className="plate" style={{ left: -70, top: 700, width: 390, borderWidth: 10 }}><img src={bakery} alt="" /></div>
          <div className="plate" style={{ left: 245, top: 548, width: 450, borderWidth: 12 }}><img src={nasi} alt="" /></div>
          <div className="plate" style={{ left: 640, top: 790, width: 230, borderWidth: 9 }}><img src={produce} alt="" /></div>
          <div className="plate" style={{ left: 1650, top: -75, width: 340, borderWidth: 10 }}><img src={dimsum} alt="" /></div>
          <div className="promo-pill" style={{ left: 570, top: 568 }}><i />Hemat s/d 70% · Mulai Rp 8.000</div>
        </div>
      )}
      <div className="authcard-wrap" style={k ? { top: cardTop * k, left: 1032 * k, width: 590 * k } : undefined}>
        <div ref={cardRef} className="authcard" style={k ? { transform: `scale(${k})`, transformOrigin: 'top left', width: 590 } : undefined}>{children}</div>
      </div>
    </div>
  );
}
