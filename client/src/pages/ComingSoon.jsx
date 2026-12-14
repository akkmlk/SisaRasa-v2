import { Link } from 'react-router-dom';
import Icon from '../components/Icon';

export default function ComingSoon({ title, icon }) {
  return (
    <div className="wrap--md">
      <div className="state" style={{ paddingTop: 96 }}>
        <span className="sechead__ic" style={{ margin: '0 auto 16px', width: 64, height: 64, borderRadius: 20 }}><Icon name={icon} size={30} /></span>
        <h3>{title}</h3>
        <p>Halaman ini ada di desain dan akan dibangun pada tahap berikutnya.</p>
        <Link to="/" className="btn btn--solid">Kembali ke Beranda</Link>
      </div>
    </div>
  );
}
