import React, { useEffect } from 'react';
import { AlertTriangle, Ban, CheckCircle2, X, AlertCircle } from 'lucide-react';

export default function AccountConfirmationDialog({
  isOpen,
  account,
  isSelfAction = false,
  submitting = false,
  onConfirm,
  onClose
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen || !account) return null;

  const willDeactivate = account.status === 'ACTIVE';
  const isBlocked = willDeactivate && isSelfAction;

  return (
    <div
      className="overlay"
      role="alertdialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal confirm-modal">
        <div className="confirm-head">
          <div
            className={`confirm-icon ${
              isBlocked ? 'icon-warning' : willDeactivate ? 'icon-danger' : 'icon-success'
            }`}
          >
            {isBlocked ? (
              <AlertCircle size={22} />
            ) : willDeactivate ? (
              <Ban size={22} />
            ) : (
              <CheckCircle2 size={22} />
            )}
          </div>
          <div>
            <h3>
              {isBlocked
                ? 'Tindakan Tidak Diizinkan'
                : willDeactivate
                ? 'Nonaktifkan Akun Pengguna?'
                : 'Aktifkan Kembali Akun?'}
            </h3>
            <p className="confirm-desc">
              {isBlocked
                ? `Anda sedang login sebagai "${account.name}".`
                : willDeactivate
                ? `Akun "${account.name}" (${account.email}) tidak akan dapat login atau menggunakan sesi aktif setelah dinonaktifkan.`
                : `Akun "${account.name}" (${account.email}) akan diaktifkan kembali dan dapat login sesuai role ${account.role}.`}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn close-confirm"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup konfirmasi"
          >
            <X size={17} />
          </button>
        </div>

        {isBlocked && (
          <div className="blocked-notice">
            <AlertTriangle size={16} />
            <span>
              Untuk keamanan operasional, Admin tidak diperbolehkan menonaktifkan akun dirinya sendiri.
            </span>
          </div>
        )}

        <div className="modal-actions confirm-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
            {isBlocked ? 'Tutup' : 'Batal'}
          </button>
          {!isBlocked && (
            <button
              type="button"
              className={`btn ${willDeactivate ? 'btn-danger' : 'btn-primary'}`}
              disabled={submitting}
              onClick={onConfirm}
            >
              {willDeactivate ? <Ban size={15} /> : <CheckCircle2 size={15} />}
              {submitting
                ? 'Memproses...'
                : willDeactivate
                ? 'Ya, Nonaktifkan'
                : 'Ya, Aktifkan'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
