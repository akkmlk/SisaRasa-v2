import { useState } from 'react';
import Modal from './Modal';
import { StarPicker } from './Stars';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';

export default function ReviewModal({ code, title, onClose, onDone }) {
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!rating) return toast('Beri bintang dulu ya.', 'error');
    setBusy(true);
    try { await api(`/orders/${code}/review`, { method: 'POST', body: { rating, comment } }); toast('Terima kasih atas ulasanmu!', 'success'); onDone(); onClose(); }
    catch (x) { toast(x.message, 'error'); } finally { setBusy(false); }
    return undefined;
  }
  return (
    <Modal title="Tulis Ulasan" onClose={onClose}>
      <form className="mform" onSubmit={submit}>
        <p className="mform__sub">{title}</p>
        <StarPicker value={rating} onChange={setRating} />
        <label className="fld"><span>Ceritakan pengalamanmu (opsional)</span><textarea rows={4} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Rasa, kesegaran, dan pelayanan mitra…" /></label>
        <button className="btn btn--solid" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim Ulasan'}</button>
      </form>
    </Modal>
  );
}
