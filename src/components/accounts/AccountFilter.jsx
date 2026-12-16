import React from 'react';

export default function AccountFilter({
  roleFilter,
  onRoleChange,
  statusFilter,
  onStatusChange,
  sortOrder,
  onSortOrderChange
}) {
  return (
    <div className="account-filters">
      <label className="compact-select">
        <span>Role</span>
        <select
          value={roleFilter}
          onChange={(e) => onRoleChange(e.target.value)}
          aria-label="Filter role akun"
        >
          <option value="ALL">Semua Role</option>
          <option value="ADMIN">ADMIN</option>
          <option value="STAFF">STAFF</option>
        </select>
      </label>

      <label className="compact-select">
        <span>Status</span>
        <select
          value={statusFilter}
          onChange={(e) => onStatusChange(e.target.value)}
          aria-label="Filter status akun"
        >
          <option value="ALL">Semua Status</option>
          <option value="ACTIVE">Aktif</option>
          <option value="INACTIVE">Nonaktif</option>
        </select>
      </label>

      <label className="compact-select">
        <span>Urutkan</span>
        <select
          value={sortOrder}
          onChange={(e) => onSortOrderChange(e.target.value)}
          aria-label="Urutkan tanggal pembuatan"
        >
          <option value="desc">Terbaru Dibuat</option>
          <option value="asc">Terlama Dibuat</option>
        </select>
      </label>
    </div>
  );
}
