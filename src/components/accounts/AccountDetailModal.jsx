import React from 'react';
import { Mail, User, Calendar, Clock3, Shield } from 'lucide-react';
import Modal from '../Modal';
import AccountStatusBadge, { AccountRoleBadge } from './AccountStatusBadge';
import { dateTime } from '../../data/formatters';

export default function AccountDetailModal({ account, onClose }) {
  if (!account) return null;

  return (
    <Modal
      title="Detail Akun Pengguna"
      eyebrow="INFORMASI HAK AKSES & PROFIL"
      onClose={onClose}
    >
      <div className="customer-detail-content">
        <div className="customer-info-strip">
          <div className="cust-avatar-large">
            {(account.name || 'U').slice(0, 2).toUpperCase()}
          </div>
          <div className="cust-info-main">
            <h3>{account.name}</h3>
            <div className="cust-meta-row">
              <span>
                <Mail size={13} /> {account.email}
              </span>
              {account.username && (
                <span>
                  <User size={13} /> @{account.username}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="info-list">
          <div className="info-row">
            <span>Nama Lengkap</span>
            <b>{account.name}</b>
          </div>
          <div className="info-row">
            <span>Email Login</span>
            <b>{account.email}</b>
          </div>
          {account.username && (
            <div className="info-row">
              <span>Username</span>
              <b>{account.username}</b>
            </div>
          )}
          <div className="info-row">
            <span>Role / Hak Akses</span>
            <AccountRoleBadge role={account.role} />
          </div>
          <div className="info-row">
            <span>Status Akun</span>
            <AccountStatusBadge status={account.status} />
          </div>
          <div className="info-row">
            <span>
              <Calendar size={13} /> Tanggal Dibuat
            </span>
            <b>{dateTime(account.createdAt)}</b>
          </div>
          <div className="info-row">
            <span>
              <Clock3 size={13} /> Terakhir Diperbarui
            </span>
            <b>{dateTime(account.updatedAt)}</b>
          </div>
        </div>

        <div className="helper-note mt-12">
          <Shield size={15} />
          <span>
            Demi keamanan sistem, password dan password hash tidak pernah ditampilkan atau dikirim melalui API.
          </span>
        </div>

        <div className="modal-actions mt-16">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Tutup Detail
          </button>
        </div>
      </div>
    </Modal>
  );
}
