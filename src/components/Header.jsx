import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  Bell,
  Shield,
  UserCheck,
  LogOut,
  CheckCircle2,
  AlertCircle,
  CheckCheck,
  Trash2
} from 'lucide-react';
import { dateTime } from '../data/formatters';

export default function Header({
  page,
  username,
  role,
  apiStatus = 'online',
  notifications = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onClearNotifications,
  setMobileNav,
  onLogout
}) {
  const isAdmin = String(role).toUpperCase() === 'ADMIN';
  const roleDisplay = isAdmin ? 'Admin' : 'Pegawai';

  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!notifOpen) return undefined;

    const handleOutsideClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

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

        {/* Notification Center */}
        <div className="notif-wrap" ref={notifRef}>
          <button
            type="button"
            className={`icon-btn notification-btn ${notifOpen ? 'active' : ''}`}
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifikasi aktivitas"
            aria-expanded={notifOpen}
            title="Riwayat Notifikasi Aktivitas"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="notif-count-badge">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="notif-dropdown" role="dialog" aria-label="Daftar notifikasi">
              <div className="notif-head">
                <div>
                  <strong>Notifikasi Aktivitas</strong>
                  <span>
                    {unreadCount > 0
                      ? `${unreadCount} belum dibaca`
                      : 'Semua notifikasi sudah dibaca'}
                  </span>
                </div>
                <div className="notif-head-actions">
                  {unreadCount > 0 && onMarkAllNotificationsRead && (
                    <button
                      type="button"
                      className="notif-action-link"
                      onClick={onMarkAllNotificationsRead}
                      title="Tandai semua sudah dibaca"
                    >
                      <CheckCheck size={13} /> Baca Semua
                    </button>
                  )}
                  {notifications.length > 0 && onClearNotifications && (
                    <button
                      type="button"
                      className="notif-action-link danger"
                      onClick={onClearNotifications}
                      title="Hapus semua notifikasi"
                    >
                      <Trash2 size={13} /> Bersihkan
                    </button>
                  )}
                </div>
              </div>

              <div className="notif-list">
                {notifications.length === 0 ? (
                  <div className="notif-empty">
                    <Bell size={22} />
                    <b>Belum Ada Notifikasi</b>
                    <span>
                      Aktivitas tambah layanan, transaksi, perubahan status, dan pembaruan data akan muncul di sini.
                    </span>
                  </div>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`notif-item ${item.read ? '' : 'unread'}`}
                      onClick={() => {
                        if (!item.read && onMarkNotificationRead) {
                          onMarkNotificationRead(item.id);
                        }
                      }}
                    >
                      <span className={`notif-item-icon ${item.type === 'error' ? 'err' : 'ok'}`}>
                        {item.type === 'error' ? (
                          <AlertCircle size={15} />
                        ) : (
                          <CheckCircle2 size={15} />
                        )}
                      </span>
                      <div className="notif-item-body">
                        <p>{item.message}</p>
                        <small>{dateTime(item.at)}</small>
                      </div>
                      {!item.read && <span className="notif-unread-dot" aria-label="Belum dibaca" />}
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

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
