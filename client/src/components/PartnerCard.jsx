import { Link } from 'react-router-dom';
import Icon from './Icon';
import { photo } from '../lib/images';

export default function PartnerCard({ partner: m }) {
  return (
    <Link to={`/mitra/${m.id}`} className="mcard">
      <div className="mcard__top">
        <div className="mcard__av"><img src={photo(m.image)} alt="" loading="lazy" /></div>
        <div><h3>{m.name}</h3><span className="tag">{m.typeLabel}</span></div>
      </div>
      <div className="mcard__foot">
        <div className="grp">
          <span className="rate"><Icon name="star" size={13} fill />{m.rating.toFixed(1)}</span>
          <span><Icon name="map-pin" size={13} color="var(--green)" />{m.distanceKm.toFixed(1)} km</span>
        </div>
        <span style={{ color: 'var(--muted)' }}>{m.activePackages} paket aktif</span>
      </div>
    </Link>
  );
}
