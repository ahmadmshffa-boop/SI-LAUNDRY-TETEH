import React from 'react';
import { Menu, Bell, Shield, UserCheck, LogOut } from 'lucide-react';

export default function Header({
  page,
  username,
  role,
  apiStatus = 'online',
  setMobileNav,
  onLogout,
  onNotify
}) {
  const isAdmin = String(role).toUpperCase() === 'ADMIN';
  const roleDisplay = isAdmin ? 'Admin' : 'Pegawai';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn menu-toggle"
          onClick={() => setMobileNav(true)}
          aria-label="Buka menu navigasi"
        >
          <Menu size={20} />
        </button>
        <div className="breadcrumbs">
          <span>Teteh OS</span>
          <span className="crumb-slash">/</span>
          <b>{page}</b>
        </div>
      </div>

      <div className="topbar-right">
        <div className={`live-chip ${apiStatus === 'offline' ? 'live-chip-offline' : ''}`}>
          <span /> {apiStatus === 'offline' ? 'Server API Tidak Terjangkau' : 'Terhubung ke API'}
        </div>

        <div className="top-role-pill" title={`Login sebagai ${roleDisplay}`}>
          {isAdmin ? <Shield size={12} /> : <UserCheck size={12} />}
          <span>
            Peran: <strong>{roleDisplay}</strong>
          </span>
        </div>

        <button
          type="button"
          className="icon-btn notification-btn"
          onClick={() => onNotify('Semua data tersinkronisasi dengan server backend')}
          aria-label="Notifikasi sistem"
        >
          <Bell size={18} />
          <i />
        </button>

        <div className="top-profile">
          <div className="avatar small-avatar">
            {(username || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div>
            <b>{username}</b>
            <span>{roleDisplay} &bull; Aktif</span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm header-logout-btn"
          onClick={onLogout}
          title="Keluar / Logout"
        >
          <LogOut size={14} />
          <span>Keluar</span>
        </button>
      </div>
    </header>
  );
}
