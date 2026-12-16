import React, { useState } from 'react';
import { MessageSquare, Send, AlertCircle } from 'lucide-react';
import Modal from './Modal';
import { notificationApi } from '../services/api';
import { money } from '../data/formatters';

export default function WhatsAppModal({ transaction = null, customer = null, onClose, onNotify }) {
  const defaultMsg = transaction
    ? `Halo ${customer?.name || transaction.customer?.name || 'Pelanggan'}, informasi pesanan Teteth Laundry (${transaction.code}): status cucian saat ini "${transaction.status}". Total tagihan ${money(transaction.total)} (${transaction.paymentStatus}). Terima kasih!`
    : '';

  const [target, setTarget] = useState(customer?.phone || transaction?.customer?.phone || '');
  const [message, setMessage] = useState(defaultMsg);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) {
      setError('Isi pesan WhatsApp wajib diisi.');
      return;
    }
    if (!transaction && !target.trim()) {
      setError('Nomor WhatsApp tujuan wajib diisi.');
      return;
    }

    setSending(true);
    setError('');
    try {
      const payload = transaction
        ? { transactionId: transaction.id, message: message.trim() }
        : { target: target.trim(), message: message.trim() };

      const res = await notificationApi.sendWhatsapp(payload);
      onNotify(res.message || 'Notifikasi WhatsApp berhasil dikirim');
      onClose();
    } catch (err) {
      const msg = err.message || 'Gagal mengirim notifikasi WhatsApp via Fonnte';
      setError(msg);
      onNotify(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      title="Kirim Notifikasi WhatsApp"
      eyebrow="WHATSAPP GATEWAY (FONNTE)"
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={handleSubmit}>
        {error && (
          <div className="blocked-notice">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {transaction ? (
          <div className="payment-summary-box">
            <div className="psb-row">
              <span>Kode Transaksi:</span>
              <strong>{transaction.code}</strong>
            </div>
            <div className="psb-row">
              <span>Pelanggan:</span>
              <b>{customer?.name || transaction.customer?.name || '-'}</b>
            </div>
            <div className="psb-row">
              <span>Nomor Tujuan:</span>
              <b>{customer?.phone || transaction.customer?.phone || '-'}</b>
            </div>
          </div>
        ) : (
          <label>
            Nomor WhatsApp Tujuan *
            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="Contoh: 085772654880"
              required
            />
          </label>
        )}

        <label>
          Isi Pesan WhatsApp *
          <textarea
            rows="4"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tulis pesan notifikasi status cucian..."
            required
          />
        </label>

        <p className="helper-note">
          <MessageSquare size={15} /> Pesan akan diteruskan ke pelanggan melalui gateway Fonnte pada server backend.
        </p>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={sending}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={sending}>
            <Send size={15} /> {sending ? 'Mengirim...' : 'Kirim WhatsApp'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
