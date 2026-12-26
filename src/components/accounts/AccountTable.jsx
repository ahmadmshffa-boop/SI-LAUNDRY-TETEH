import React from 'react';
import {
  Eye,
  Pencil,
  Ban,
  CheckCircle2,
  Users,
  AlertTriangle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  KeyRound
} from 'lucide-react';
import AccountStatusBadge, { AccountRoleBadge } from './AccountStatusBadge';
import { dateFmt } from '../../data/formatters';

export default function AccountTable({
  accounts = [],
  pagination = { page: 1, limit: 10, totalItems: 0, totalPages: 1 },
  currentUserId,
  loading = false,
  error = '',
  onRetry,
  onDetail,
  onEdit,
  onResetPassword,
  onToggleStatus,
  onPageChange,
  onCreateNew
}) {
  if (loading) {
    return (
      <div className="empty-state">
        <RefreshCw size={24} className="spin-icon" />
        <b>Memuat Daftar Akun...</b>
        <span>Mengambil data akun pengguna dari server database.</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-state">
        <AlertTriangle size={26} className="text-danger" />
        <b>Gagal Memuat Data Akun</b>
        <span>{error}</span>
        {onRetry && (
          <button type="button" className="btn btn-secondary mt-8" onClick={onRetry}>
            <RefreshCw size={14} /> Coba Lagi
          </button>
        )}
      </div>
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="empty-state">
        <div>
          <Users size={22} />
        </div>
        <b>Tidak Ada Akun Ditemukan</b>
        <span>Belum ada akun pengguna yang sesuai dengan pencarian atau filter aktif.</span>
        {onCreateNew && (
          <button type="button" className="btn btn-primary mt-8" onClick={onCreateNew}>
            Tambah Akun Baru
          </button>
        )}
      </div>
    );
  }

  const startIndex = (pagination.page - 1) * pagination.limit;

  return (
    <>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>NO.</th>
              <th>NAMA</th>
              <th>EMAIL</th>
              <th>ROLE</th>
              <th>STATUS</th>
              <th>TANGGAL DIBUAT</th>
              <th className="align-right">AKSI</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((acc, idx) => {
              const isSelf = acc.id === currentUserId;
              const isActive = acc.status === 'ACTIVE';
              return (
                <tr key={acc.id}>
                  <td>
                    <span className="subtle-text">{startIndex + idx + 1}</span>
                  </td>
                  <td>
                    <div className="customer-cell">
                      <div className="mini-avatar">
                        {(acc.name || 'U').slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <b>
                          {acc.name}{' '}
                          {isSelf && <span className="self-tag">(Anda)</span>}
                        </b>
                        {acc.username && (
                          <small className="cell-sub">@{acc.username}</small>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span>{acc.email}</span>
                  </td>
                  <td>
                    <AccountRoleBadge role={acc.role} />
                  </td>
                  <td>
                    <AccountStatusBadge status={acc.status} />
                  </td>
                  <td>{dateFmt(acc.createdAt)}</td>
                  <td>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Lihat Detail Akun"
                        onClick={() => onDetail(acc)}
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Edit Akun"
                        onClick={() => onEdit(acc)}
                      >
                        <Pencil size={16} />
                      </button>
                      {acc.role === 'STAFF' && onResetPassword && (
                        <button
                          type="button"
                          className="icon-btn"
                          title="Reset Password Staff"
                          onClick={() => onResetPassword(acc)}
                        >
                          <KeyRound size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        className={`icon-btn ${isActive ? 'danger-icon' : 'success-icon'}`}
                        title={
                          isActive
                            ? isSelf
                              ? 'Tidak dapat menonaktifkan akun sendiri'
                              : 'Nonaktifkan Akun'
                            : 'Aktifkan Kembali Akun'
                        }
                        onClick={() => onToggleStatus(acc)}
                      >
                        {isActive ? <Ban size={16} /> : <CheckCircle2 size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="panel-footer account-pagination-footer">
        <span>
          Menampilkan {startIndex + 1}–{startIndex + accounts.length} dari {pagination.totalItems} akun
        </span>
        <div className="pagination-controls">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(pagination.page - 1)}
          >
            <ChevronLeft size={14} /> Sebelumnya
          </button>
          <span className="page-indicator">
            Hal. {pagination.page} / {Math.max(1, pagination.totalPages)}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Berikutnya <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </>
  );
}
