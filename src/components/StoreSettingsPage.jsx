import React, { useEffect, useState } from 'react';
import { Store, Save, Shield, AlertCircle, CheckCircle2 } from 'lucide-react';
import { settingsApi } from '../services/api';

export default function StoreSettingsPage({
  isAdmin,
  initialSettings,
  onSettingsUpdated,
  onNotify
}) {
  const [form, setForm] = useState({
    outletName: initialSettings?.outletName || 'TETEH LAUNDRY',
    outletTagline: initialSettings?.outletTagline || 'WET CLEAN & EXPRESS SERVICE',
    branchLabel: initialSettings?.branchLabel || 'BUKIT DURI',
    outletAddress: initialSettings?.outletAddress || 'Jl. ROOS BARAT 4 Jakarta Selatan',
    outletPhone: initialSettings?.outletPhone || '0857-7265-4880',
    outletNib: initialSettings?.outletNib || '021 8304279',
    defaultNoteFooter:
      initialSettings?.defaultNoteFooter ||
      'Simpan nota ini sebagai bukti pengambilan & pelacakan status cucian.'
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await settingsApi.getStore();
        if (active && res.data) {
          setForm({
            outletName: res.data.outletName || '',
            outletTagline: res.data.outletTagline || '',
            branchLabel: res.data.branchLabel || '',
            outletAddress: res.data.outletAddress || '',
            outletPhone: res.data.outletPhone || '',
            outletNib: res.data.outletNib || '',
            defaultNoteFooter: res.data.defaultNoteFooter || ''
          });
        }
      } catch (err) {
        if (active) setError(err.message || 'Gagal memuat pengaturan outlet');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  if (!isAdmin) {
    return (
      <div className="panel empty-state">
        <Shield size={32} className="text-amber" />
        <b>Akses Terbatas: Khusus Admin / Pemilik</b>
        <span>Pengaturan identitas outlet dan header nota hanya dapat diubah oleh Administrator.</span>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.outletName.trim() || !form.outletAddress.trim() || !form.outletPhone.trim()) {
      onNotify('Nama outlet, alamat, dan nomor telepon wajib diisi', 'error');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const res = await settingsApi.updateStore({
        outletName: form.outletName.trim(),
        outletTagline: form.outletTagline.trim(),
        branchLabel: form.branchLabel.trim(),
        outletAddress: form.outletAddress.trim(),
        outletPhone: form.outletPhone.trim(),
        outletNib: form.outletNib.trim(),
        defaultNoteFooter: form.defaultNoteFooter.trim()
      });
      if (res.data && onSettingsUpdated) {
        onSettingsUpdated(res.data);
      }
      onNotify(res.message || 'Pengaturan outlet berhasil diperbarui');
    } catch (err) {
      const msg = err.message || 'Gagal menyimpan pengaturan outlet';
      setError(msg);
      onNotify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="panel list-panel">
      <div className="panel-heading">
        <div>
          <h3>Identitas &amp; Pengaturan Outlet</h3>
          <p>Data ini ditampilkan pada sidebar aplikasi dan kop struk thermal maupun nota A4.</p>
        </div>
        <Store size={20} className="muted-icon" />
      </div>

      {error && (
        <div className="blocked-notice mx-20 mt-12">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <form className="modal-form" onSubmit={handleSubmit}>
        <div className="form-two-col">
          <label>
            Nama Outlet *
            <input
              value={form.outletName}
              onChange={(e) => setForm({ ...form, outletName: e.target.value })}
              disabled={loading || saving}
              required
            />
          </label>
          <label>
            Label Cabang
            <input
              value={form.branchLabel}
              onChange={(e) => setForm({ ...form, branchLabel: e.target.value })}
              disabled={loading || saving}
            />
          </label>
        </div>

        <div className="form-two-col">
          <label>
            Tagline Outlet
            <input
              value={form.outletTagline}
              onChange={(e) => setForm({ ...form, outletTagline: e.target.value })}
              disabled={loading || saving}
            />
          </label>
          <label>
            Nomor Telepon / WhatsApp *
            <input
              value={form.outletPhone}
              onChange={(e) => setForm({ ...form, outletPhone: e.target.value })}
              disabled={loading || saving}
              required
            />
          </label>
        </div>

        <div className="form-two-col">
          <label>
            Alamat Outlet *
            <input
              value={form.outletAddress}
              onChange={(e) => setForm({ ...form, outletAddress: e.target.value })}
              disabled={loading || saving}
              required
            />
          </label>
          <label>
            Nomor NIB / Legalitas
            <input
              value={form.outletNib}
              onChange={(e) => setForm({ ...form, outletNib: e.target.value })}
              disabled={loading || saving}
            />
          </label>
        </div>

        <label>
          Catatan Footer Nota Resmi
          <textarea
            rows="2"
            value={form.defaultNoteFooter}
            onChange={(e) => setForm({ ...form, defaultNoteFooter: e.target.value })}
            disabled={loading || saving}
          />
        </label>

        <div className="modal-actions">
          <button type="submit" className="btn btn-primary" disabled={loading || saving}>
            {saving ? (
              'Menyimpan...'
            ) : (
              <>
                <Save size={16} /> Simpan Pengaturan Outlet
              </>
            )}
          </button>
        </div>
      </form>

      <div className="panel-footer">
        <span>
          <CheckCircle2 size={13} /> Tersinkronisasi dengan database backend MySQL
        </span>
      </div>
    </section>
  );
}
