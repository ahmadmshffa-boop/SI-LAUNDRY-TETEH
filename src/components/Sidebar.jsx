import React, { useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  Shirt,
  ClipboardList,
  ScanSearch,
  FileText,
  UserCog,
  Store,
  Waves,
  X,
  CircleHelp,
  LogOut,
  Shield,
  UserCheck
} from 'lucide-react';

export default function Sidebar({
  page,
  setPage,
  role,
  username,
  mobileNav,
  setMobileNav,
  activeCount,
  storeSettings,
  onLogout,
  onShowHelp
}) {
  const isAdmin = String(role).toUpperCase() === 'ADMIN';
  const roleDisplay = isAdmin ? 'Admin' : 'Pegawai';

  const allNavItems = [
    { name: 'Dashboard', icon: LayoutDashboard, adminOnly: false },
    { name: 'Pelanggan', icon: Users, adminOnly: false },
    { name: 'Layanan & Harga', icon: Shirt, adminOnly: true },
    { name: 'Transaksi', icon: ClipboardList, adminOnly: false },
    { name: 'Tracking Cucian', icon: ScanSearch, adminOnly: false },
    { name: 'Laporan', icon: FileText, adminOnly: true },
    { name: 'Kelola Akun', icon: UserCog, adminOnly: true },
    { name: 'Pengaturan Outlet', icon: Store, adminOnly: true }
  ];

  const visibleNav = allNavItems.filter((item) => (isAdmin ? true : !item.adminOnly));

  const handleNavClick = (name) => {
    setPage(name);
    setMobileNav(false);
  };

  useEffect(() => {
    if (!mobileNav) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileNav]);

  return (
    <>
      <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
        {/* Brand Header */}
        <div className="sidebar-brand">
          <div className="brand-mark">
            <Waves size={22} />
          </div>
          <div>
            <b>
              TETEH<span>OS</span>
            </b>
            <small>LAUNDRY MANAGEMENT</small>
          </div>
          <button
            type="button"
            className="icon-btn close-nav"
            onClick={() => setMobileNav(false)}
            aria-label="Tutup Menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Workspace Card with Authenticated Role Badge */}
        <div className="workspace">
          <div className="workspace-icon">
            <Shirt size={17} />
          </div>
          <div>
            <b>{storeSettings?.outletName || 'TETEH Laundry'}</b>
            <small>{storeSettings?.branchLabel || 'BUKIT DURI'}</small>
          </div>
          <span
            className="role-switch-badge"
            title={`Hak akses aktif: ${roleDisplay}`}
          >
            {isAdmin ? <Shield size={11} /> : <UserCheck size={11} />}
            <span>{roleDisplay}</span>
          </span>
        </div>

        {/* Navigation Section */}
        <div className="nav-label">NAVIGASI UTAMA</div>
        <nav>
          {visibleNav.map((n) => {
            const Icon = n.icon;
            const isActive = page === n.name;
            return (
              <button
                key={n.name}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleNavClick(n.name)}
              >
                <Icon size={18} />
                <span>{n.name}</span>
                {n.name === 'Tracking Cucian' && activeCount > 0 && (
                  <span className="nav-count">{activeCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Staff Notice */}
        {!isAdmin && (
          <div className="pegawai-role-note">
            <small>
              <strong>Mode Staff:</strong> Akses layanan, laporan keuangan, dan kelola akun khusus untuk Admin/Pemilik.
            </small>
          </div>
        )}

        {/* Sidebar Footer */}
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={18} />
            </div>
            <b>Panduan Operasional</b>
            <p>Kelola pencatatan cucian, update status pengerjaan, dan cetak nota.</p>
            <button type="button" onClick={onShowHelp}>
              Buka Bantuan &rarr;
            </button>
          </div>

          <div className="profile">
            <div className="avatar">{(username || 'U').slice(0, 1).toUpperCase()}</div>
            <div className="profile-info">
              <b>{username}</b>
              <span>{roleDisplay} &bull; Terhubung API</span>
            </div>
            <button
              type="button"
              className="icon-btn profile-out"
              title="Keluar / Logout"
              onClick={onLogout}
              aria-label="Logout"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {mobileNav && (
        <div
          className="mobile-scrim"
          onClick={() => setMobileNav(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
}
