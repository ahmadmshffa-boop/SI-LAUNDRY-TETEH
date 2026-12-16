import React, { useState } from 'react';
import { UserPlus, Save, AlertCircle } from 'lucide-react';
import Modal from '../Modal';

export default function AccountForm({
  editingAccount = null,
  currentUserId,
  submitting = false,
  serverError = '',
  onSubmit,
  onClose
}) {
  const isEdit = Boolean(editingAccount);

  const [form, setForm] = useState(() =>
    isEdit
      ? {
          name: editingAccount.name || '',
          email: editingAccount.email || '',
          role: editingAccount.role || 'STAFF',
          status: editingAccount.status || 'ACTIVE'
        }
      : {
          name: '',
          email: '',
          password: '',
          confirmPassword: '',
          role: 'STAFF',
          status: 'ACTIVE'
        }
  );

  const [fieldErrors, setFieldErrors] = useState({});

  const validate = () => {
    const errors = {};
    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();

    if (!trimmedName || trimmedName.length < 2) {
      errors.name = 'Nama lengkap wajib diisi (minimal 2 karakter).';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Masukkan alamat email yang valid.';
    }

    if (!isEdit) {
      if (!form.password || form.password.length < 8) {
        errors.password = 'Password minimal 8 karakter.';
      }
      if (form.confirmPassword !== form.password) {
        errors.confirmPassword = 'Konfirmasi password tidak cocok.';
      }
    }

    if (!['ADMIN', 'STAFF'].includes(form.role)) {
      errors.role = 'Role tidak valid.';
    }
    if (!['ACTIVE', 'INACTIVE'].includes(form.status)) {
      errors.status = 'Status akun tidak valid.';
    }

    if (isEdit && editingAccount.id === currentUserId && form.status === 'INACTIVE') {
      errors.status = 'Anda tidak dapat menonaktifkan akun Anda sendiri.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      role: form.role,
      status: form.status
    };

    if (!isEdit) {
      payload.password = form.password;
      payload.confirmPassword = form.confirmPassword;
    }

    onSubmit(payload);
  };

  return (
    <Modal
      title={isEdit ? 'Edit Akun Pengguna' : 'Tambah Akun Pengguna Baru'}
      eyebrow="KELOLA AKUN & HAK AKSES"
      onClose={onClose}
    >
      <form className="modal-form" onSubmit={handleSubmit} noValidate>
        {serverError && (
          <div className="blocked-notice">
            <AlertCircle size={16} />
            <span>{serverError}</span>
          </div>
        )}

        <label>
          Nama Lengkap *
          <input
            autoFocus
            value={form.name}
            onChange={(e) => {
              setForm({ ...form, name: e.target.value });
              if (fieldErrors.name) setFieldErrors({ ...fieldErrors, name: '' });
            }}
            placeholder="Contoh: Siti Kasir Shift 2"
            required
          />
          {fieldErrors.name && <small className="field-error">{fieldErrors.name}</small>}
        </label>

        <label>
          Email Login *
          <input
            type="email"
            value={form.email}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value });
              if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: '' });
            }}
            placeholder="Contoh: siti.kasir@tetehlaundry.local"
            required
          />
          {fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}
        </label>

        {!isEdit && (
          <div className="form-two-col">
            <label>
              Password *
              <input
                type="password"
                value={form.password}
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                  if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: '' });
                }}
                placeholder="Minimal 8 karakter"
                autoComplete="new-password"
                required
              />
              {fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}
            </label>

            <label>
              Konfirmasi Password *
              <input
                type="password"
                value={form.confirmPassword}
                onChange={(e) => {
                  setForm({ ...form, confirmPassword: e.target.value });
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors({ ...fieldErrors, confirmPassword: '' });
                  }
                }}
                placeholder="Ulangi password"
                autoComplete="new-password"
                required
              />
              {fieldErrors.confirmPassword && (
                <small className="field-error">{fieldErrors.confirmPassword}</small>
              )}
            </label>
          </div>
        )}

        <div className="form-two-col">
          <label>
            Role Pengguna *
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            >
              <option value="STAFF">STAFF (Kasir / Operasional)</option>
              <option value="ADMIN">ADMIN (Administrator / Pemilik)</option>
            </select>
            {fieldErrors.role && <small className="field-error">{fieldErrors.role}</small>}
          </label>

          <label>
            Status Akun *
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="ACTIVE">Aktif (Dapat Login)</option>
              <option value="INACTIVE">Nonaktif (Diblokir)</option>
            </select>
            {fieldErrors.status && <small className="field-error">{fieldErrors.status}</small>}
          </label>
        </div>

        {isEdit && (
          <p className="helper-note">
            <AlertCircle size={15} /> Password tidak dapat diubah melalui form edit akun ini.
          </p>
        )}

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
            {isEdit ? <Save size={16} /> : <UserPlus size={16} />}
            {submitting
              ? 'Menyimpan...'
              : isEdit
              ? 'Simpan Perubahan'
              : 'Simpan Akun Baru'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
