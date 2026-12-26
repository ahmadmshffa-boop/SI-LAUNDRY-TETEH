import React, { useCallback, useEffect, useState } from 'react';
import { Users, CheckCircle2, Ban, UserPlus, Shield } from 'lucide-react';
import { accountApi } from '../../services/api';
import AccountSearch from './AccountSearch';
import AccountFilter from './AccountFilter';
import AccountTable from './AccountTable';
import AccountForm from './AccountForm';
import AccountDetailModal from './AccountDetailModal';
import AccountConfirmationDialog from './AccountConfirmationDialog';
import ResetPasswordModal from './ResetPasswordModal';

export default function AccountPage({ currentUser, onNotify }) {
  const isAdmin = currentUser?.role === 'ADMIN';

  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({
    totalAccounts: 0,
    activeAccounts: 0,
    inactiveAccounts: 0
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 1
  });

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal states
  const [formOpen, setFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [detailAccount, setDetailAccount] = useState(null);
  const [resetPasswordAccount, setResetPasswordAccount] = useState(null);
  const [confirmAccount, setConfirmAccount] = useState(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);

  const fetchAccounts = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const res = await accountApi.list({
        search: search.trim(),
        role: roleFilter,
        status: statusFilter,
        sortBy: 'createdAt',
        sortOrder,
        page,
        limit: 10
      });

      setAccounts(Array.isArray(res.data) ? res.data : []);
      if (res.meta?.pagination) {
        setPagination(res.meta.pagination);
      }
      if (res.meta?.summary) {
        setSummary(res.meta.summary);
      }
    } catch (err) {
      setError(err.message || 'Gagal mengambil daftar akun');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, search, roleFilter, statusFilter, sortOrder, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAccounts();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchAccounts]);

  if (!isAdmin) {
    return (
      <div className="panel empty-state">
        <Shield size={32} className="text-amber" />
        <b>Akses Ditolak: Khusus Administrator</b>
        <span>
          Menu Kelola Akun hanya tersedia untuk pengguna dengan peran ADMIN. Staf operasional tidak memiliki izin mengelola akun pengguna.
        </span>
      </div>
    );
  }

  const handleOpenCreate = () => {
    setEditingAccount(null);
    setFormError('');
    setFormOpen(true);
  };

  const handleOpenEdit = (acc) => {
    setEditingAccount(acc);
    setFormError('');
    setFormOpen(true);
  };

  const handleOpenDetail = async (acc) => {
    setDetailAccount(acc);
    try {
      const res = await accountApi.detail(acc.id);
      if (res.data) setDetailAccount(res.data);
    } catch {
      // keep existing row data if detail refresh fails
    }
  };

  const handleSaveForm = async (payload) => {
    setFormSubmitting(true);
    setFormError('');
    try {
      if (editingAccount) {
        const res = await accountApi.update(editingAccount.id, payload);
        onNotify(res.message || 'Data akun berhasil diperbarui');
      } else {
        const res = await accountApi.create(payload);
        onNotify(res.message || 'Akun berhasil ditambahkan');
      }
      setFormOpen(false);
      setEditingAccount(null);
      fetchAccounts();
    } catch (err) {
      const firstFieldErr = err.errors?.[0]?.message;
      const msg = firstFieldErr || err.message || 'Gagal menyimpan data akun';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmAccount) return;
    const nextStatus = confirmAccount.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setStatusSubmitting(true);
    try {
      const res = await accountApi.updateStatus(confirmAccount.id, nextStatus);
      onNotify(
        res.message ||
          `Akun "${confirmAccount.name}" berhasil ${
            nextStatus === 'ACTIVE' ? 'diaktifkan kembali' : 'dinonaktifkan'
          }`
      );
      setConfirmAccount(null);
      fetchAccounts();
    } catch (err) {
      onNotify(err.message || 'Gagal mengubah status akun', 'error');
    } finally {
      setStatusSubmitting(false);
    }
  };

  return (
    <>
      {/* Summary KPI Cards */}
      <div className="account-summary-grid">
        <article className="kpi-card">
          <div className="kpi-top">
            <span>Total Seluruh Akun</span>
            <span className="kpi-icon blue">
              <Users size={18} />
            </span>
          </div>
          <div className="kpi-value">{summary.totalAccounts} Akun</div>
          <div className="kpi-trend">Terdaftar dalam sistem</div>
          <div className="kpi-accent blue" />
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>Akun Aktif</span>
            <span className="kpi-icon green">
              <CheckCircle2 size={18} />
            </span>
          </div>
          <div className="kpi-value">{summary.activeAccounts} Akun</div>
          <div className="kpi-trend">Memiliki akses masuk sistem</div>
          <div className="kpi-accent green" />
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>Akun Nonaktif</span>
            <span className="kpi-icon amber">
              <Ban size={18} />
            </span>
          </div>
          <div className="kpi-value">{summary.inactiveAccounts} Akun</div>
          <div className="kpi-trend">Akses login ditangguhkan</div>
          <div className="kpi-accent amber" />
        </article>
      </div>

      {/* Main Table Panel */}
      <section className="panel list-panel">
        <div className="list-toolbar account-toolbar">
          <AccountSearch
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
          />

          <AccountFilter
            roleFilter={roleFilter}
            onRoleChange={(val) => {
              setRoleFilter(val);
              setPage(1);
            }}
            statusFilter={statusFilter}
            onStatusChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            sortOrder={sortOrder}
            onSortOrderChange={(val) => {
              setSortOrder(val);
              setPage(1);
            }}
          />

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleOpenCreate}
          >
            <UserPlus size={16} /> Tambah Akun
          </button>
        </div>

        <AccountTable
          accounts={accounts}
          pagination={pagination}
          currentUserId={currentUser?.id}
          loading={loading}
          error={error}
          onRetry={fetchAccounts}
          onDetail={handleOpenDetail}
          onEdit={handleOpenEdit}
          onResetPassword={(acc) => setResetPasswordAccount(acc)}
          onToggleStatus={(acc) => setConfirmAccount(acc)}
          onPageChange={(nextPage) => setPage(nextPage)}
          onCreateNew={handleOpenCreate}
        />
      </section>

      {formOpen && (
        <AccountForm
          editingAccount={editingAccount}
          currentUserId={currentUser?.id}
          submitting={formSubmitting}
          serverError={formError}
          onSubmit={handleSaveForm}
          onClose={() => {
            setFormOpen(false);
            setEditingAccount(null);
          }}
        />
      )}

      {detailAccount && (
        <AccountDetailModal
          account={detailAccount}
          onClose={() => setDetailAccount(null)}
        />
      )}

      {resetPasswordAccount && (
        <ResetPasswordModal
          account={resetPasswordAccount}
          currentUser={currentUser}
          onClose={() => setResetPasswordAccount(null)}
          onNotify={onNotify}
        />
      )}

      <AccountConfirmationDialog
        isOpen={Boolean(confirmAccount)}
        account={confirmAccount}
        isSelfAction={confirmAccount?.id === currentUser?.id}
        submitting={statusSubmitting}
        onConfirm={handleConfirmToggleStatus}
        onClose={() => setConfirmAccount(null)}
      />
    </>
  );
}
