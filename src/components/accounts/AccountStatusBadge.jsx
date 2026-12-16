import React from 'react';
import { Shield, UserCheck, CheckCircle2, Ban } from 'lucide-react';

export function AccountRoleBadge({ role }) {
  const isAdmin = String(role).toUpperCase() === 'ADMIN';
  return (
    <span className={`account-pill ${isAdmin ? 'pill-role-admin' : 'pill-role-staff'}`}>
      {isAdmin ? <Shield size={12} /> : <UserCheck size={12} />}
      <span>{isAdmin ? 'ADMIN' : 'STAFF'}</span>
    </span>
  );
}

export default function AccountStatusBadge({ status }) {
  const isActive = String(status).toUpperCase() === 'ACTIVE';
  return (
    <span className={`badge ${isActive ? 'done' : 'danger-badge'}`}>
      <i aria-hidden="true" />
      {isActive ? <CheckCircle2 size={11} /> : <Ban size={11} />}
      <span>{isActive ? 'Aktif' : 'Nonaktif'}</span>
    </span>
  );
}
