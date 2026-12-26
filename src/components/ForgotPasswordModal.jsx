import React, { useState } from 'react';
import {
  Mail,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import Modal from './Modal';
import { authApi } from '../services/api';

export default function ForgotPasswordModal({
  initialEmail = '',
  onClose,
  onSuccessReturn,
  onNotify
}) {
  const [step, setStep] = useState(1); // 1: Email, 2: Verifikasi OTP/Token, 3: Password Baru, 4: Selesai
  const [email, setEmail] = useState(initialEmail);
  const [otpInput, setOtpInput] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleRequestReset = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Masukkan alamat email akun yang valid.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await authApi.requestPasswordReset({ email: trimmedEmail });
      setStep(2);
      if (onNotify) {
        onNotify(res.message || 'Jika email terdaftar dan aktif, kode OTP pemulihan telah dikirim.');
      }
    } catch (err) {
      setError(err.message || 'Gagal memproses permintaan pemulihan password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const token = otpInput.trim();
    if (!token || token.length < 4) {
      setError('Masukkan kode OTP atau token verifikasi yang valid.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await authApi.verifyResetToken({ email: email.trim(), token });
      setStep(3);
    } catch (err) {
      setError(err.message || 'Kode OTP/token tidak valid atau sudah kedaluwarsa.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 8) {
      setError('Password baru minimal harus 8 karakter.');
      return;
    }
    if (confirmPassword !== newPassword) {
      setError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await authApi.resetPassword({
        email: email.trim(),
        token: otpInput.trim(),
        password: newPassword,
        confirmPassword
      });
      if (onNotify) {
        onNotify(res.message || 'Password baru berhasil diperbarui. Silakan login kembali.');
      }
      setNewPassword('');
      setConfirmPassword('');
      setStep(4);
    } catch (err) {
      setError(err.message || 'Gagal memperbarui password baru.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackToLogin = () => {
    if (onSuccessReturn) {
      onSuccessReturn(email.trim());
    }
    onClose();
  };

  return (
    <Modal
      title="Pemulihan Password Akun"
      eyebrow="LUPA PASSWORD • ADMIN & STAFF"
      onClose={onClose}
    >
      <div className="forgot-steps-bar" aria-label="Tahapan pemulihan password">
        <span className={`forgot-step ${step >= 1 ? 'active' : ''}`}>1. Email</span>
        <span className={`forgot-step ${step >= 2 ? 'active' : ''}`}>2. Verifikasi</span>
        <span className={`forgot-step ${step >= 3 ? 'active' : ''}`}>3. Password Baru</span>
        <span className={`forgot-step ${step >= 4 ? 'active' : ''}`}>4. Selesai</span>
      </div>

      {error && (
        <div className="blocked-notice mx-20 mt-12">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {step === 1 && (
        <form className="modal-form" onSubmit={handleRequestReset} noValidate>
          <p className="forgot-intro">
            Masukkan email akun <strong>Admin</strong> atau <strong>Staff</strong> Anda yang terdaftar untuk menerima kode OTP pemulihan password.
          </p>

          <label>
            Email Akun Terdaftar *
            <input
              type="email"
              autoFocus
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="Contoh: admin@tetehlaundry.local"
              required
            />
          </label>

          <p className="helper-note">
            <Mail size={14} /> Jika sudah memiliki token pemulihan dari Admin, Anda tetap dapat menggunakannya pada tahap verifikasi.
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
              <Mail size={15} />{' '}
              {submitting ? 'Mengirim...' : 'Kirim Kode OTP'}
            </button>
          </div>
        </form>
      )}

      {step === 2 && (
        <form className="modal-form" onSubmit={handleVerifyOtp} noValidate>
          <p className="forgot-intro">
            Masukkan kode OTP 6 digit yang dikirim ke <strong>{email}</strong> (atau token pemulihan <code>RST-...</code> dari Admin).
          </p>

          <label>
            Kode OTP / Token Verifikasi *
            <input
              type="text"
              autoFocus
              value={otpInput}
              onChange={(e) => {
                setOtpInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="Masukkan kode OTP / token pemulihan"
              required
            />
          </label>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setStep(1);
                setError('');
              }}
              disabled={submitting}
            >
              <ArrowLeft size={15} /> Kembali
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Memverifikasi...' : 'Verifikasi Kode'}{' '}
              <ArrowRight size={15} />
            </button>
          </div>
        </form>
      )}

      {step === 3 && (
        <form className="modal-form" onSubmit={handleResetPassword} noValidate>
          <p className="forgot-intro">
            Buat password baru untuk akun <strong>{email}</strong>. Password akan di-hash di server sebelum disimpan.
          </p>

          <label>
            Password Baru *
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
              {submitting ? 'Menyimpan...' : 'Simpan Password Baru'}
            </button>
          </div>
        </form>
      )}

      {step === 4 && (
        <div className="modal-form">
          <div className="reset-success-box">
            <CheckCircle2 size={32} className="text-success" />
            <h4>Pemulihan Password Berhasil</h4>
            <p>
              Password baru untuk akun <strong>{email}</strong> telah diperbarui dengan aman. Silakan masuk kembali menggunakan password baru Anda.
            </p>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleBackToLogin}
            >
              Kembali ke Halaman Login <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
