import React, { useState } from 'react';
import {
  KeyRound,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check
} from 'lucide-react';
import Modal from '../Modal';
import { AccountRoleBadge } from './AccountStatusBadge';
import { accountApi } from '../../services/api';

export default function ResetPasswordModal({
  account,
  currentUser,
  onClose,
  onNotify
}) {
  const isAdminActor = currentUser?.role === 'ADMIN';
  const isTargetStaff = account?.role === 'STAFF';

  const [mode, setMode] = useState('set_new'); // 'set_new' | 'instruction'
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmedByAdmin, setConfirmedByAdmin] = useState(false);

  const [recoveryToken, setRecoveryToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completedMessage, setCompletedMessage] = useState('');
  const [error, setError] = useState('');

  if (!account) return null;

  // Enforce RBAC: Staff cannot reset any account; Admin only resets Staff accounts here
  if (!isAdminActor || !isTargetStaff) {
    return (
      <Modal
        title="Reset Password Akun"
        eyebrow="KONTROL AKSES KEAMANAN"
        onClose={onClose}
      >
        <div className="modal-form">
          <div className="blocked-notice">
            <AlertCircle size={16} />
            <span>
              {!isAdminActor
                ? 'Hanya Administrator yang memiliki izin untuk membantu reset password akun Staff.'
                : 'Reset password melalui Kelola Akun hanya diperbolehkan untuk akun dengan peran STAFF. Untuk akun Admin, gunakan fitur Lupa Password pada halaman Login.'}
            </span>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Tutup
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  const handleGenerateInstruction = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await accountApi.resetPassword(account.id, {
        mode: 'instruction'
      });
      const tokenFromServer = res.data?.recoveryToken;
      if (!tokenFromServer) {
        throw new Error('Server tidak mengembalikan token pemulihan.');
      }
      setRecoveryToken(tokenFromServer);
      setCompletedMessage(
        res.message || 'Instruksi dan token pemulihan sementara berhasil dibuat.'
      );
      if (onNotify) {
        onNotify(`Token pemulihan untuk ${account.name} berhasil dibuat`);
      }
    } catch (err) {
      setError(err.message || 'Gagal membuat instruksi pemulihan password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    if (!confirmedByAdmin) {
      setError('Centang konfirmasi verifikasi Admin terlebih dahulu.');
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setError('Password baru minimal 8 karakter.');
      return;
    }
    if (confirmPassword !== newPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await accountApi.resetPassword(account.id, {
        password: newPassword,
        confirmPassword
      });
      setNewPassword('');
      setConfirmPassword('');
      setCompletedMessage(
        res.message || `Password akun "${account.name}" berhasil direset dan di-hash dengan aman.`
      );
      if (onNotify) {
        onNotify(res.message || `Password akun ${account.name} berhasil direset`);
      }
    } catch (err) {
      setError(err.message || 'Gagal mereset password akun Staff.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInstruction = () => {
    const text = `Instruksi Pemulihan Akun Teteth Laundry\nNama: ${account.name}\nEmail: ${account.email}\nToken Pemulihan Sementara: ${recoveryToken}\nBerlaku selama 30 menit. Silakan gunakan token ini melalui halaman Lupa Password.`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      if (onNotify) onNotify('Instruksi pemulihan disalin ke clipboard');
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <Modal
      title="Reset Password Akun Staff"
      eyebrow="PEMULIHAN PASSWORD TERPISAH • KELOLA AKUN"
      onClose={onClose}
    >
      <div className="modal-form">
        {/* Ringkasan Akun Target (Tanpa Password Lama) */}
        <div className="payment-summary-box">
          <div className="psb-row">
            <span>Nama Staff:</span>
            <strong>{account.name}</strong>
          </div>
          <div className="psb-row">
            <span>Email Login:</span>
            <b>{account.email}</b>
          </div>
          <div className="psb-row">
            <span>Role Akun:</span>
            <AccountRoleBadge role={account.role} />
          </div>
        </div>

        {error && (
          <div className="blocked-notice">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {completedMessage ? (
          <>
            <div className="reset-success-box">
              <CheckCircle2 size={28} className="text-success" />
              <h4>Proses Reset Password Selesai</h4>
              <p>{completedMessage}</p>
            </div>

            {recoveryToken && (
              <div className="sim-otp-banner">
                <KeyRound size={17} />
                <div className="recovery-token-box">
                  <strong>Token Pemulihan Sementara (Berlaku 30 Menit):</strong>
                  <div className="recovery-token-row">
                    <code className="sim-otp-code">{recoveryToken}</code>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleCopyInstruction}
                    >
                      {copied ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copied ? 'Tersalin' : 'Salin Instruksi'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Selesai &amp; Tutup
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Pilihan Metode Reset */}
            <div className="reset-mode-tabs">
              <button
                type="button"
                className={`filter-pill ${mode === 'set_new' ? 'active' : ''}`}
                onClick={() => {
                  setMode('set_new');
                  setError('');
                }}
              >
                Atur Password Baru
              </button>
              <button
                type="button"
                className={`filter-pill ${mode === 'instruction' ? 'active' : ''}`}
                onClick={() => {
                  setMode('instruction');
                  setError('');
                }}
              >
                Buat Instruksi Pemulihan
              </button>
            </div>

            {mode === 'set_new' ? (
              <form className="reset-subform" onSubmit={handleResetSubmit} noValidate>
                <label>
                  Password Baru untuk Staff *
                  <input
                    type="password"
                    autoFocus
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Minimal 8 karakter"
                    autoComplete="new-password"
                    required
                  />
                </label>

                <label>
                  Konfirmasi Password Baru *
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Ulangi password baru"
                    autoComplete="new-password"
                    required
                  />
                </label>

                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={confirmedByAdmin}
                    onChange={(e) => {
                      setConfirmedByAdmin(e.target.checked);
                      if (error) setError('');
                    }}
                  />
                  Saya memverifikasi bahwa pemilik akun Staff ini meminta reset password.
                </label>

                <p className="helper-note">
                  <ShieldCheck size={15} /> Password lama tidak pernah ditampilkan dan password baru tidak disimpan dalam teks biasa.
                </p>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={onClose}
                    disabled={submitting}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    <KeyRound size={15} />{' '}
                    {submitting ? 'Memproses...' : 'Reset Password'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="reset-subform">
                <p className="forgot-intro">
                  Buat token dan instruksi pemulihan sementara untuk diberikan kepada{' '}
                  <strong>{account.name}</strong> agar dapat melakukan pemulihan password tanpa mengekspos password lama.
                </p>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={onClose}
                    disabled={submitting}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleGenerateInstruction}
                    disabled={submitting}
                  >
                    <KeyRound size={15} />{' '}
                    {submitting ? 'Membuat...' : 'Buat Instruksi Pemulihan'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
