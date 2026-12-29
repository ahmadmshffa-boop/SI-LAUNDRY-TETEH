import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Search,
  Plus,
  Clock3,
  CheckCircle2,
  Wallet,
  PackageCheck,
  Eye,
  Pencil,
  Trash2,
  Download,
  Printer,
  CalendarDays,
  Sparkles,
  Waves,
  CircleHelp,
  ScanSearch,
  ArrowRight,
  CreditCard,
  Check,
  AlertCircle,
  Phone,
  MapPin,
  FileText,
  Shield,
  UserCheck,
  XCircle,
  RefreshCw,
  TrendingUp,
  Shirt,
  MessageSquare
} from 'lucide-react';

import {
  money,
  dateFmt,
  dateTime,
  timeOnly,
  statusClass,
  STATUSES
} from './data/formatters';
import { exportReportToExcel } from './utils/excelExporter';

import {
  healthApi,
  authApi,
  dashboardApi,
  customerApi,
  serviceApi,
  transactionApi,
  trackingApi,
  reportApi,
  settingsApi,
  tokenStorage,
  setUnauthorizedHandler
} from './services/api';

import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Badge from './components/Badge';
import Modal from './components/Modal';
import ConfirmDialog from './components/ConfirmDialog';
import Toast from './components/Toast';
import ReceiptModal from './components/ReceiptModal';
import PaymentModal from './components/PaymentModal';
import StatusModal from './components/StatusModal';
import CustomerDetailModal from './components/CustomerDetailModal';
import PublicTrackingModal from './components/PublicTrackingModal';
import AccountPage from './components/accounts/AccountPage';
import StoreSettingsPage from './components/StoreSettingsPage';
import WhatsAppModal from './components/WhatsAppModal';
import ForgotPasswordModal from './components/ForgotPasswordModal';

export default function App() {
  // Authentication & Session State
  const [currentUser, setCurrentUser] = useState(() => tokenStorage.getUser());
  const [authChecking, setAuthChecking] = useState(() => Boolean(tokenStorage.getToken()));
  const [loginName, setLoginName] = useState('admin');
  const [password, setPassword] = useState('laundry123');
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [initialPublicTrackCode, setInitialPublicTrackCode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('tracking') || params.get('track') || '').trim();
    } catch {
      return '';
    }
  });
  const [showPublicTracking, setShowPublicTracking] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return Boolean((params.get('tracking') || params.get('track') || '').trim());
    } catch {
      return false;
    }
  });
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [apiStatus, setApiStatus] = useState('checking'); // 'checking' | 'online' | 'offline'

  const logged = Boolean(currentUser && tokenStorage.getToken());
  const role = currentUser?.role || 'STAFF';
  const isAdmin = role === 'ADMIN';
  const username = currentUser?.name || currentUser?.username || 'Pengguna';

  // Navigation & Shell State
  const [page, setPage] = useState('Dashboard');
  const [mobileNav, setMobileNav] = useState(false);

  // Core Data State (persisted on MySQL via REST API)
  const [customers, setCustomers] = useState([]);
  const [services, setServices] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [storeSettings, setStoreSettings] = useState(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');

  // Search & Filter State
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [trackCode, setTrackCode] = useState('');
  const [trackedTx, setTrackedTx] = useState(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [reportStart, setReportStart] = useState('');
  const [reportEnd, setReportEnd] = useState('');
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  // Notifications & Modals
  const [toast, setToast] = useState(null);
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem('teteh_os_notifications');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [modal, setModal] = useState(null); // 'customer' | 'service' | 'transaction' | 'help'
  const [editingItem, setEditingItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [selectedTxForReceipt, setSelectedTxForReceipt] = useState(null);
  const [selectedTxForPayment, setSelectedTxForPayment] = useState(null);
  const [selectedTxForStatus, setSelectedTxForStatus] = useState(null);
  const [selectedTxForWhatsapp, setSelectedTxForWhatsapp] = useState(null);
  const [selectedCustomerForDetail, setSelectedCustomerForDetail] = useState(null);
  const [customerDetailLoading, setCustomerDetailLoading] = useState(false);

  // Confirm Dialog State
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Hapus',
    isBlocked: false,
    blockedReason: '',
    onConfirm: () => {}
  });

  // Forms State
  const [customerForm, setCustomerForm] = useState({ name: '', phone: '', address: '' });
  const [serviceForm, setServiceForm] = useState({
    name: '',
    unit: 'kg',
    price: '',
    durationHours: '48',
    active: true
  });
  const [txForm, setTxForm] = useState({
    customerId: '',
    serviceId: '',
    quantity: '1',
    paymentStatus: 'Belum Bayar',
    paymentMethod: 'Tunai',
    note: ''
  });
  const [txCustomerSearch, setTxCustomerSearch] = useState('');
  const [txCustomerDropdownOpen, setTxCustomerDropdownOpen] = useState(false);

  // Helper Toast + Notification Center Log
  const notify = useCallback((msg, type = 'success') => {
    setToast({ message: msg, type });
    setTimeout(() => setToast(null), 3500);

    if (msg) {
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        message: msg,
        type,
        read: false,
        at: new Date().toISOString()
      };
      setNotifications((prev) => {
        const next = [entry, ...prev].slice(0, 30);
        try {
          localStorage.setItem('teteh_os_notifications', JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    }
  }, []);

  const handleMarkNotificationRead = useCallback((id) => {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      try {
        localStorage.setItem('teteh_os_notifications', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleMarkAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      try {
        localStorage.setItem('teteh_os_notifications', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleClearNotifications = useCallback(() => {
    setNotifications([]);
    try {
      localStorage.removeItem('teteh_os_notifications');
    } catch {
      // ignore
    }
  }, []);

  // Check API Health & Verify Existing Session
  useEffect(() => {
    let active = true;

    healthApi
      .check()
      .then(() => {
        if (active) setApiStatus('online');
      })
      .catch(() => {
        if (active) setApiStatus('offline');
      });

    const existingToken = tokenStorage.getToken();
    if (existingToken) {
      authApi
        .me()
        .then((res) => {
          if (!active) return;
          if (res.data) {
            setCurrentUser(res.data);
            tokenStorage.setUser(res.data);
            setApiStatus('online');
          }
        })
        .catch(() => {
          if (!active) return;
          tokenStorage.clear();
          setCurrentUser(null);
        })
        .finally(() => {
          if (active) setAuthChecking(false);
        });
    } else {
      setAuthChecking(false);
    }

    return () => {
      active = false;
    };
  }, []);

  // Global Unauthorized / Inactive Handler
  useEffect(() => {
    setUnauthorizedHandler((err) => {
      tokenStorage.clear();
      setCurrentUser(null);
      setPage('Dashboard');
      setLoginError(err.message || 'Sesi berakhir atau akun nonaktif.');
      notify(err.message || 'Sesi berakhir, silakan login ulang.', 'error');
    });
    return () => setUnauthorizedHandler(null);
  }, [notify]);

  const loadWorkspaceData = useCallback(async () => {
    if (!tokenStorage.getToken()) return;
    setWorkspaceLoading(true);
    setWorkspaceError('');
    try {
      const [dashRes, custRes, svcRes, txRes, storeRes] = await Promise.all([
        dashboardApi.summary(),
        customerApi.list({ limit: 50 }),
        serviceApi.list({ activeOnly: false }),
        transactionApi.list({ limit: 50 }),
        settingsApi.getStore().catch(() => ({ data: null }))
      ]);

      setDashboardSummary(dashRes.data || null);
      setCustomers(Array.isArray(custRes.data) ? custRes.data : []);
      setServices(Array.isArray(svcRes.data) ? svcRes.data : []);
      setTransactions(Array.isArray(txRes.data) ? txRes.data : []);
      if (storeRes?.data) setStoreSettings(storeRes.data);
      setApiStatus('online');
    } catch (err) {
      setWorkspaceError(err.message || 'Gagal memuat data workspace dari server API.');
      if (err.status === 0) setApiStatus('offline');
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (logged) {
      loadWorkspaceData();
    }
  }, [logged, loadWorkspaceData]);

  const refreshDashboardAndTransactions = useCallback(async () => {
    try {
      const [dashRes, txRes] = await Promise.all([
        dashboardApi.summary(),
        transactionApi.list({ limit: 50 })
      ]);
      setDashboardSummary(dashRes.data || null);
      setTransactions(Array.isArray(txRes.data) ? txRes.data : []);
    } catch {
      // ignore background refresh error
    }
  }, []);

  // Fetch Reports when on Laporan page
  const loadReport = useCallback(async () => {
    if (!logged || !isAdmin || page !== 'Laporan') return;
    setReportLoading(true);
    try {
      const res = await reportApi.getTransactions({
        startDate: reportStart,
        endDate: reportEnd
      });
      setReportData(res.data || null);
    } catch (err) {
      notify(err.message || 'Gagal memuat laporan transaksi', 'error');
    } finally {
      setReportLoading(false);
    }
  }, [logged, isAdmin, page, reportStart, reportEnd, notify]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  // Lookups
  const customerById = (id) => customers.find((c) => c.id === Number(id));
  const serviceById = (id) => services.find((s) => s.id === Number(id));

  // Filtered Lists
  const filteredCustomers = useMemo(() => {
    const q = query.toLowerCase();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.address && c.address.toLowerCase().includes(q))
    );
  }, [customers, query]);

  const filteredServices = useMemo(() => {
    const q = query.toLowerCase();
    return services.filter(
      (s) => s.name.toLowerCase().includes(q) || s.unit.toLowerCase().includes(q)
    );
  }, [services, query]);

  const filteredTransactions = useMemo(() => {
    const q = query.toLowerCase();
    return transactions.filter((t) => {
      const c = t.customer || customerById(t.customerId);
      const s = t.service || serviceById(t.serviceId);
      const matchesQuery =
        t.code.toLowerCase().includes(q) ||
        (c?.name && c.name.toLowerCase().includes(q)) ||
        (s?.name && s.name.toLowerCase().includes(q)) ||
        t.status.toLowerCase().includes(q);

      const matchesStatus = statusFilter === 'Semua' ? true : t.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [transactions, query, statusFilter, customers, services]);

  const reportTransactions = useMemo(() => {
    if (reportData?.transactions) return reportData.transactions;
    return transactions.filter((t) => {
      const txDate = new Date(t.createdAt);
      if (reportStart) {
        const start = new Date(reportStart + 'T00:00:00');
        if (txDate < start) return false;
      }
      if (reportEnd) {
        const end = new Date(reportEnd + 'T23:59:59');
        if (txDate > end) return false;
      }
      return true;
    });
  }, [reportData, transactions, reportStart, reportEnd]);

  // KPI Values (from backend summary with fallback)
  const todayKey = new Date().toDateString();
  const todayCount =
    dashboardSummary?.kpis?.todayTransactionsCount ??
    transactions.filter((t) => new Date(t.createdAt).toDateString() === todayKey).length;
  const revenuePaid =
    dashboardSummary?.kpis?.revenuePaid ??
    transactions
      .filter((t) => t.paymentStatus === 'Lunas')
      .reduce((sum, t) => sum + t.total, 0);
  const activeCount =
    dashboardSummary?.kpis?.activeCount ??
    transactions.filter((t) => !['Siap Diambil', 'Selesai/Diserahkan'].includes(t.status)).length;
  const readyCount =
    dashboardSummary?.kpis?.readyCount ??
    transactions.filter((t) => t.status === 'Siap Diambil').length;

  // Login handler (POST /api/v1/auth/login)
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginName.trim()) {
      setLoginError('Silakan masukkan username atau email.');
      return;
    }
    if (!password) {
      setLoginError('Silakan masukkan kata sandi.');
      return;
    }

    setLoginSubmitting(true);
    setLoginError('');
    try {
      const res = await authApi.login({
        identifier: loginName.trim(),
        password
      });
      const { token, user } = res.data || {};
      if (!token || !user) {
        throw new Error('Respons login dari server tidak valid.');
      }
      tokenStorage.setToken(token);
      tokenStorage.setUser(user);
      setCurrentUser(user);
      setApiStatus('online');
      setPage('Dashboard');
      notify(`Selamat datang, ${user.name} (${user.role === 'ADMIN' ? 'Admin' : 'Pegawai'})`);
    } catch (err) {
      setLoginError(err.message || 'Gagal masuk ke sistem.');
      if (err.status === 0) setApiStatus('offline');
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // proceed clearing client session even if server logout call fails
    } finally {
      tokenStorage.clear();
      setCurrentUser(null);
      setTransactions([]);
      setCustomers([]);
      setServices([]);
      setDashboardSummary(null);
      setTrackedTx(null);
      setPage('Dashboard');
      notify('Berhasil keluar dari sesi');
    }
  };

  // Quick login credential presets (still authenticates against real backend!)
  const applyDemoPreset = (presetRole) => {
    if (presetRole === 'Admin') {
      setLoginName('admin');
      setPassword('laundry123');
    } else {
      setLoginName('pegawai');
      setPassword('laundry123');
    }
  };

  // Customer Management Handlers
  const handleOpenCustomer = (customer = null) => {
    setEditingItem(customer);
    setCustomerForm(
      customer
        ? { name: customer.name, phone: customer.phone, address: customer.address || '' }
        : { name: '', phone: '', address: '' }
    );
    setModal('customer');
  };

  const handleSaveCustomer = async (e) => {
    e.preventDefault();
    if (!customerForm.name.trim()) {
      notify('Nama pelanggan wajib diisi', 'error');
      return;
    }
    if (!customerForm.phone.trim() || customerForm.phone.trim().length < 8) {
      notify('Nomor telepon harus valid (minimal 8 angka)', 'error');
      return;
    }

    const payload = {
      name: customerForm.name.trim(),
      phone: customerForm.phone.trim(),
      address: customerForm.address.trim()
    };

    setSubmitting(true);
    try {
      if (editingItem) {
        const res = await customerApi.update(editingItem.id, payload);
        const updated = res.data || { ...editingItem, ...payload };
        setCustomers((prev) => prev.map((c) => (c.id === editingItem.id ? { ...c, ...updated } : c)));
        notify(res.message || `Data pelanggan "${payload.name}" berhasil diperbarui`);
      } else {
        const res = await customerApi.create(payload);
        const created = res.data;
        if (created) {
          setCustomers((prev) => [created, ...prev]);
        } else {
          const listRes = await customerApi.list({ limit: 50 });
          setCustomers(listRes.data || []);
        }
        notify(res.message || `Pelanggan "${payload.name}" berhasil ditambahkan`);
      }
      setModal(null);
    } catch (err) {
      notify(err.message || 'Gagal menyimpan data pelanggan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenCustomerDetail = async (customer) => {
    setSelectedCustomerForDetail(customer);
    setCustomerDetailLoading(true);
    try {
      const res = await customerApi.detail(customer.id);
      if (res.data) {
        setSelectedCustomerForDetail(res.data);
      }
    } catch {
      // keep fallback customer info
    } finally {
      setCustomerDetailLoading(false);
    }
  };

  const handleDeleteCustomer = (customer) => {
    const localTxCount =
      customer.transactionCount ?? transactions.filter((t) => t.customerId === customer.id).length;
    if (localTxCount > 0) {
      setConfirmDialog({
        isOpen: true,
        title: 'Tidak Dapat Menghapus Pelanggan',
        message: `Pelanggan "${customer.name}" memiliki ${localTxCount} riwayat transaksi dalam sistem.`,
        isBlocked: true,
        blockedReason:
          'Untuk menjaga konsistensi riwayat nota cucian, pelanggan dengan transaksi aktif tidak dapat dihapus.',
        onConfirm: () => {},
        onClose: () => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
      });
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: 'Hapus Data Pelanggan?',
      message: `Apakah Anda yakin ingin menghapus pelanggan "${customer.name}"? Tindakan ini tidak dapat dibatalkan.`,
      confirmText: 'Ya, Hapus Pelanggan',
      isBlocked: false,
      onConfirm: async () => {
        try {
          const res = await customerApi.remove(customer.id);
          setCustomers((prev) => prev.filter((c) => c.id !== customer.id));
          notify(res.message || `Pelanggan "${customer.name}" berhasil dihapus`);
        } catch (err) {
          notify(err.message || 'Gagal menghapus pelanggan', 'error');
        }
      },
      onClose: () => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
    });
  };

  // Service Management Handlers (Admin Only)
  const handleOpenService = (service = null) => {
    setEditingItem(service);
    setServiceForm(
      service
        ? {
            name: service.name,
            unit: service.unit,
            price: String(service.price),
            durationHours: String(service.durationHours),
            active: service.active
          }
        : { name: '', unit: 'kg', price: '', durationHours: '48', active: true }
    );
    setModal('service');
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    if (!serviceForm.name.trim()) {
      notify('Nama layanan wajib diisi', 'error');
      return;
    }
    const priceNum = Number(serviceForm.price);
    if (isNaN(priceNum) || priceNum <= 0) {
      notify('Tarif layanan harus berupa angka positif', 'error');
      return;
    }
    const durationNum = Number(serviceForm.durationHours);
    if (isNaN(durationNum) || durationNum <= 0) {
      notify('Durasi pengerjaan harus lebih besar dari 0 jam', 'error');
      return;
    }

    const serviceData = {
      name: serviceForm.name.trim(),
      unit: serviceForm.unit,
      price: priceNum,
      durationHours: durationNum,
      active: serviceForm.active
    };

    setSubmitting(true);
    try {
      if (editingItem) {
        const res = await serviceApi.update(editingItem.id, serviceData);
        const updated = res.data || { ...editingItem, ...serviceData };
        setServices((prev) => prev.map((s) => (s.id === editingItem.id ? updated : s)));
        notify(res.message || `Layanan "${serviceData.name}" berhasil diperbarui`);
      } else {
        const res = await serviceApi.create(serviceData);
        if (res.data) {
          setServices((prev) => [...prev, res.data]);
        }
        notify(res.message || `Layanan baru "${serviceData.name}" berhasil ditambahkan`);
      }
      setModal(null);
    } catch (err) {
      notify(err.message || 'Gagal menyimpan data layanan', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleServiceActive = async (service) => {
    try {
      const nextActive = !service.active;
      const res = await serviceApi.updateStatus(service.id, nextActive);
      setServices((prev) =>
        prev.map((s) => (s.id === service.id ? { ...s, active: nextActive } : s))
      );
      notify(
        res.message ||
          `Status layanan "${service.name}" diubah menjadi ${nextActive ? 'Aktif' : 'Nonaktif'}`
      );
    } catch (err) {
      notify(err.message || 'Gagal mengubah status layanan', 'error');
    }
  };

  const handleDeleteService = (service) => {
    const serviceTx = transactions.filter((t) => t.serviceId === service.id);
    if (serviceTx.length > 0) {
      setConfirmDialog({
        isOpen: true,
        title: 'Layanan Memiliki Transaksi Terkait',
        message: `Layanan "${service.name}" digunakan oleh ${serviceTx.length} transaksi dalam sistem.`,
        isBlocked: true,
        blockedReason:
          'Anda disarankan untuk menonaktifkan layanan ini agar tidak dapat dipilih lagi, daripada menghapusnya.',
        onConfirm: () => {},
        onClose: () => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
      });
      return;
    }

    setConfirmDialog({
      isOpen: true,
      title: 'Hapus Layanan?',
      message: `Apakah Anda yakin ingin menghapus layanan "${service.name}" dari katalog?`,
      confirmText: 'Ya, Hapus Layanan',
      isBlocked: false,
      onConfirm: async () => {
        try {
          const res = await serviceApi.remove(service.id);
          setServices((prev) => prev.filter((s) => s.id !== service.id));
          notify(res.message || `Layanan "${service.name}" berhasil dihapus`);
        } catch (err) {
          notify(err.message || 'Gagal menghapus layanan', 'error');
        }
      },
      onClose: () => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
    });
  };

  const filteredTxCustomers = useMemo(() => {
    const q = txCustomerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.phone && c.phone.toLowerCase().includes(q))
    );
  }, [customers, txCustomerSearch]);

  // Transaction Creation Handlers
  const handleOpenTransaction = () => {
    const activeService = services.find((s) => s.active) || services[0];

    setTxCustomerSearch('');
    setTxCustomerDropdownOpen(false);
    setTxForm({
      customerId: '',
      serviceId: activeService ? String(activeService.id) : '',
      quantity: '1',
      paymentStatus: 'Belum Bayar',
      paymentMethod: 'Tunai',
      note: ''
    });
    setModal('transaction');
  };

  const currentSelectedService = serviceById(txForm.serviceId);
  const currentCalculatedTotal =
    Math.max(0, Number(txForm.quantity) || 0) * (currentSelectedService?.price || 0);
  const currentEstimatedHours = currentSelectedService?.durationHours || 48;
  const currentEstimatedDate = new Date(Date.now() + currentEstimatedHours * 3600000);

  const handleCreateTransaction = async (e) => {
    e.preventDefault();
    if (!txForm.customerId) {
      notify('Pilih pelanggan terlebih dahulu', 'error');
      return;
    }
    if (!txForm.serviceId) {
      notify('Pilih layanan laundry', 'error');
      return;
    }
    const qty = Number(txForm.quantity);
    if (isNaN(qty) || qty <= 0) {
      notify('Jumlah atau berat cucian harus lebih besar dari 0', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await transactionApi.create({
        customerId: Number(txForm.customerId),
        serviceId: Number(txForm.serviceId),
        quantity: qty,
        paymentStatus: txForm.paymentStatus,
        paymentMethod: txForm.paymentMethod,
        note: txForm.note.trim()
      });

      const createdTx = res.data;
      setModal(null);
      notify(res.message || `Transaksi ${createdTx?.code || ''} berhasil dicatat`);

      await refreshDashboardAndTransactions();
      if (createdTx) {
        setSelectedTxForReceipt(createdTx);
      }
    } catch (err) {
      notify(err.message || 'Gagal mencatat transaksi baru', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Receipt with fresh detail
  const handleOpenReceipt = async (tx) => {
    setSelectedTxForReceipt(tx);
    if (tx?.id && !tx.statusHistory) {
      try {
        const res = await transactionApi.detail(tx.id);
        if (res.data) setSelectedTxForReceipt(res.data);
      } catch {
        // fallback to existing tx object
      }
    }
  };

  // Status & Payment Updates
  const handleSaveStatusModal = async ({ status, note }) => {
    if (!selectedTxForStatus) return;
    setSubmitting(true);
    try {
      const res = await transactionApi.updateStatus(selectedTxForStatus.id, { status, note });
      const updated = res.data;
      notify(res.message || `Status ${selectedTxForStatus.code} diperbarui: ${status}`);
      setSelectedTxForStatus(null);

      await refreshDashboardAndTransactions();
      if (trackedTx && trackedTx.id === selectedTxForStatus.id && updated) {
        setTrackedTx(updated);
      }
    } catch (err) {
      notify(err.message || 'Gagal memperbarui status cucian', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavePaymentModal = async ({ paymentStatus, paymentMethod }) => {
    if (!selectedTxForPayment) return;
    setSubmitting(true);
    try {
      const res = await transactionApi.updatePayment(selectedTxForPayment.id, {
        paymentStatus,
        paymentMethod
      });
      const updated = res.data;
      notify(
        res.message ||
          `Status pembayaran ${selectedTxForPayment.code} diubah menjadi ${paymentStatus}`
      );
      setSelectedTxForPayment(null);

      await refreshDashboardAndTransactions();
      if (trackedTx && trackedTx.id === selectedTxForPayment.id && updated) {
        setTrackedTx({ ...trackedTx, ...updated });
      }
    } catch (err) {
      notify(err.message || 'Gagal memperbarui status pembayaran', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Internal Tracking Lookup
  const performInternalTracking = async (codeToLookup) => {
    const trimmed = String(codeToLookup || '').trim();
    if (!trimmed) {
      setTrackedTx(null);
      return;
    }

    setTrackingLoading(true);
    try {
      const localMatch = transactions.find(
        (t) => t.code.toLowerCase() === trimmed.toLowerCase()
      );
      if (localMatch?.id) {
        const res = await transactionApi.detail(localMatch.id);
        setTrackedTx(res.data || localMatch);
      } else {
        const res = await trackingApi.lookup(trimmed);
        setTrackedTx(res.data || null);
      }
    } catch (err) {
      setTrackedTx(null);
      notify(err.message || `Nomor nota "${trimmed}" tidak ditemukan`, 'error');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleJumpToTracking = (code) => {
    setTrackCode(code);
    setPage('Tracking Cucian');
    performInternalTracking(code);
  };

  // Preset report date filters
  const setQuickPeriod = (days) => {
    const end = new Date();
    const start = new Date(end.getTime() - days * 86400000);
    setReportStart(start.toISOString().slice(0, 10));
    setReportEnd(end.toISOString().slice(0, 10));
  };

  const handleExportExcel = () => {
    try {
      const filename = exportReportToExcel({
        transactions: reportTransactions,
        customers,
        services,
        summary: reportData?.summary || null,
        storeSettings,
        startDate: reportStart,
        endDate: reportEnd,
        printedBy: username
      });
      notify(`Laporan Excel (${filename}) berhasil diunduh`);
    } catch (err) {
      notify(err.message || 'Gagal mengekspor laporan Excel', 'error');
    }
  };

  // ==========================================
  // RENDER: INITIAL AUTH CHECK / PUBLIC PORTAL / LOGIN
  // ==========================================
  if (authChecking) {
    return (
      <div className="auth-checking-screen">
        <div className="brand-mark">
          <Waves size={24} />
        </div>
        <p>Memverifikasi sesi pengguna...</p>
      </div>
    );
  }

  if (showPublicTracking) {
    const handleClosePublicTracking = () => {
      setShowPublicTracking(false);
      setInitialPublicTrackCode('');
      try {
        if (window.location.search) {
          window.history.replaceState({}, '', window.location.pathname);
        }
      } catch {
        // ignore history error
      }
    };

    return (
      <>
        <PublicTrackingModal
          initialCode={initialPublicTrackCode}
          transactions={transactions}
          services={services}
          onClose={handleClosePublicTracking}
          onOpenReceipt={handleOpenReceipt}
        />
        {selectedTxForReceipt && (
          <ReceiptModal
            transaction={selectedTxForReceipt}
            customer={customerById(selectedTxForReceipt.customerId)}
            service={serviceById(selectedTxForReceipt.serviceId)}
            storeSettings={storeSettings}
            onClose={() => setSelectedTxForReceipt(null)}
            onNotify={notify}
          />
        )}
        <Toast toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  if (!logged) {
    return (
      <div className="login-screen">
        {/* Left Side: Futuristic Visual Showcase */}
        <div className="login-art">
          <div className="login-brand">
            <div className="brand-mark">
              <Waves size={23} />
            </div>
            <span>
              TETEH<span className="brand-light">OS</span>
            </span>
          </div>

          <div className="art-copy">
            <span className="pill-label">
              <Sparkles size={13} /> SISTEM INFORMASI MANAJEMEN &amp; TRACKING LAUNDRY
            </span>
            <h1>
              Operasional Rapi.<br />
              <em>Visibilitas Real-time.</em>
            </h1>
            <p>
              Kelola pencatatan cucian, katalog layanan, pembaruan status pengerjaan, tracking nota pelanggan, dan pembayaran dalam satu platform terpadu.
            </p>

            <div className="art-stats">
              <div>
                <strong>01</strong>
                <span>Penerimaan &amp; Nota</span>
              </div>
              <div className="art-line" />
              <div>
                <strong>02</strong>
                <span>Pengerjaan Multi-tahap</span>
              </div>
              <div className="art-line" />
              <div>
                <strong>03</strong>
                <span>Siap Diambil &amp; Lunas</span>
              </div>
            </div>
          </div>

          <div className="art-orb orb-one" />
          <div className="art-orb orb-two" />

          <div className="login-foot">
            <span>&copy; 2026 Teteh Laundry</span>
          </div>
        </div>

        {/* Right Side: Real API Login Form */}
        <div className="login-panel">
          <div className="login-panel-inner">
            <div className="mobile-login-brand">
              <div className="brand-mark">
                <Waves size={22} />
              </div>
              <b>Teteh OS</b>
            </div>

            <div className="login-heading">
              <span className="eyebrow">
                WORKSPACE LOGIN TETEH LAUNDRY &bull;{' '}
                {apiStatus === 'online'
                  ? 'API TERHUBUNG'
                  : apiStatus === 'offline'
                  ? 'API OFFLINE'
                  : 'MENGECEK API...'}
              </span>
              <h2>Akses Sistem Laundry</h2>
              <p>Masuk menggunakan akun Admin atau Staff yang terdaftar di server.</p>
            </div>

            {/* Quick Credential Presets */}
            <div className="quick-samples mb-16">
              <span className="qs-label">Isi Kredensial Cepat:</span>
              <button
                type="button"
                className={`sample-chip ${loginName === 'admin' ? 'active font-bold' : ''}`}
                onClick={() => applyDemoPreset('Admin')}
              >
                <Shield size={12} /> Akun Admin
              </button>
              <button
                type="button"
                className={`sample-chip ${loginName === 'pegawai' ? 'active font-bold' : ''}`}
                onClick={() => applyDemoPreset('Pegawai')}
              >
                <UserCheck size={12} /> Akun Staff
              </button>
            </div>

            <form onSubmit={handleLogin}>
              <label>
                Username atau Email
                <input
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="admin atau admin@tetehlaundry.local"
                  autoComplete="username"
                  required
                />
              </label>

              <label>
                Kata Sandi
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  required
                />
              </label>

              <div className="forgot-password-row">
                <button
                  type="button"
                  className="inline-link forgot-link-btn"
                  onClick={() => setShowForgotPassword(true)}
                >
                  Lupa Password?
                </button>
              </div>

              {loginError && <p className="form-error">{loginError}</p>}

              <button
                className="btn btn-primary login-submit"
                type="submit"
                disabled={loginSubmitting}
              >
                {loginSubmitting ? (
                  'Memverifikasi...'
                ) : (
                  <>
                    Masuk ke Workspace <ArrowRight size={17} />
                  </>
                )}
              </button>
            </form>

            {/* Customer Public Tracking Shortcut Card */}
            <div className="public-portal-card">
              <div>
                <strong>Lacak Cucian Mandiri (Pelanggan)</strong>
                <p>Cari status cucian tanpa perlu login sebagai admin/pegawai.</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary public-portal-btn"
                onClick={() => setShowPublicTracking(true)}
              >
                <ScanSearch size={14} /> Buka Tracking Publik
              </button>
            </div>

            <div className="demo-note">
              <div className="note-icon">
                <CircleHelp size={17} />
              </div>
              <div>
                <b>WARNING</b>
                <p>
                  Peringatan sistem ini hanya untuk pegawai resmi. Akses tidak sah dilarang keras dan dapat dituntut secara hukum.
                </p>
              </div>
            </div>
          </div>
        </div>
        {showForgotPassword && (
          <ForgotPasswordModal
            initialEmail={loginName.includes('@') ? loginName : ''}
            onClose={() => setShowForgotPassword(false)}
            onSuccessReturn={(recoveredEmail) => {
              if (recoveredEmail) setLoginName(recoveredEmail);
              setPassword('');
              setLoginError('');
            }}
            onNotify={notify}
          />
        )}
        <Toast toast={toast} onClose={() => setToast(null)} />
      </div>
    );
  }

  // ==========================================
  // RENDER: MAIN APPLICATION WORKSPACE
  // ==========================================
  const activeTxForTracking =
    trackedTx ||
    transactions.find((t) => t.code.toLowerCase() === trackCode.trim().toLowerCase()) ||
    (!trackCode ? transactions[0] : null);

  return (
    <div className="app-shell">
      {/* Sidebar Navigation */}
      <Sidebar
        page={page}
        setPage={setPage}
        role={role}
        username={username}
        mobileNav={mobileNav}
        setMobileNav={setMobileNav}
        activeCount={activeCount}
        storeSettings={storeSettings}
        onLogout={handleLogout}
        onShowHelp={() => setModal('help')}
      />

      {/* Main Content Area */}
      <main className="main-area">
        {/* Top Header / Breadcrumbs */}
        <Header
          page={page}
          username={username}
          role={role}
          apiStatus={apiStatus}
          notifications={notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          onClearNotifications={handleClearNotifications}
          setMobileNav={setMobileNav}
          onLogout={handleLogout}
        />

        <div className="content-wrap">
          {/* Page Heading & Primary Action */}
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                MONITORING &amp; OPERASIONAL <span className="eyebrow-dot">&bull;</span> {role.toUpperCase()} MODE
              </div>
              <h1>
                {page === 'Dashboard'
                  ? 'Ringkasan Operasional Laundry'
                  : page}
              </h1>
              <p>
                {
                  {
                    Dashboard: 'Pantau metrik utama, cucian aktif, dan aktivitas harian laundry.',
                    Pelanggan: 'Kelola direktori pelanggan, kontak, dan riwayat pesanan.',
                    'Layanan & Harga': 'Atur katalog layanan, tarif per kg/item, dan estimasi durasi.',
                    Transaksi: 'Pencatatan cucian masuk, nomor nota otomatis, dan status pengerjaan.',
                    'Tracking Cucian': 'Lacak perjalanan cucian dari status Menunggu hingga Diserahkan.',
                    Laporan: 'Rekapitulasi transaksi, filter tanggal, dan ekspor laporan Excel (.xlsx).',
                    'Kelola Akun': 'Manajemen akun Admin & Staff, hak akses, dan status aktif.',
                    'Pengaturan Outlet': 'Kelola profil outlet, alamat, kontak, dan footer struk nota.'
                  }[page]
                }
              </p>
            </div>

            {/* Contextual Primary Action Button */}
            {page === 'Dashboard' && (
              <button className="btn btn-primary" onClick={handleOpenTransaction}>
                <Plus size={17} /> Catat Transaksi Baru
              </button>
            )}
            {page === 'Pelanggan' && (
              <button className="btn btn-primary" onClick={() => handleOpenCustomer()}>
                <Plus size={17} /> Tambah Pelanggan
              </button>
            )}
            {page === 'Layanan & Harga' && isAdmin && (
              <button className="btn btn-primary" onClick={() => handleOpenService()}>
                <Plus size={17} /> Tambah Layanan
              </button>
            )}
            {page === 'Transaksi' && (
              <button className="btn btn-primary" onClick={handleOpenTransaction}>
                <Plus size={17} /> Transaksi Masuk Baru
              </button>
            )}
          </div>

          {workspaceError && (
            <div className="blocked-notice mb-16">
              <AlertCircle size={16} />
              <span>{workspaceError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm ml-auto"
                onClick={loadWorkspaceData}
              >
                <RefreshCw size={13} /> Muat Ulang
              </button>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 1: DASHBOARD                                     */}
          {/* ==================================================== */}
          {page === 'Dashboard' && (
            <>
              {/* Welcome Banner */}
              <div className="welcome-strip">
                <div className="welcome-symbol">
                  <Sparkles size={21} />
                </div>
                <div>
                  <b>
                    Selamat bekerja, {username} <span>✦</span>
                  </b>
                  <p>
                    {activeCount} cucian sedang dalam proses pengerjaan, dan {readyCount} siap diambil oleh pelanggan.
                  </p>
                </div>
                <div className="welcome-right">
                  <span className="online-dot" />{' '}
                  {workspaceLoading
                    ? 'MENYINKRONKAN...'
                    : apiStatus === 'online'
                    ? 'TERHUBUNG MYSQL API'
                    : 'MODE OFFLINE'}
                </div>
              </div>

              {/* 4 KPI Metrics */}
              <div className="kpi-grid">
                <article className="kpi-card">
                  <div className="kpi-top">
                    <span>Transaksi Hari Ini</span>
                    <span className="kpi-icon blue">
                      <ClipboardList size={18} />
                    </span>
                  </div>
                  <div className="kpi-value">
                    {String(todayCount).padStart(2, '0')} Nota
                  </div>
                  <div className="kpi-trend">
                    <span className="trend-symbol">
                      <TrendingUp size={13} />
                    </span>
                    Aktivitas pesanan hari ini
                  </div>
                  <div className="kpi-accent blue" />
                </article>

                <article className="kpi-card">
                  <div className="kpi-top">
                    <span>Pendapatan Lunas</span>
                    <span className="kpi-icon violet">
                      <Wallet size={18} />
                    </span>
                  </div>
                  <div className="kpi-value">{money(revenuePaid)}</div>
                  <div className="kpi-trend">
                    <span className="trend-symbol">
                      <TrendingUp size={13} />
                    </span>
                    Dari transaksi berstatus Lunas
                  </div>
                  <div className="kpi-accent violet" />
                </article>

                <article className="kpi-card">
                  <div className="kpi-top">
                    <span>Sedang Diproses</span>
                    <span className="kpi-icon amber">
                      <Clock3 size={18} />
                    </span>
                  </div>
                  <div className="kpi-value">
                    {String(activeCount).padStart(2, '0')} Pesanan
                  </div>
                  <div className="kpi-trend">
                    <span className="trend-symbol">
                      <RefreshCw size={13} />
                    </span>
                    Memerlukan perhatian staf
                  </div>
                  <div className="kpi-accent amber" />
                </article>

                <article className="kpi-card">
                  <div className="kpi-top">
                    <span>Siap Diambil</span>
                    <span className="kpi-icon green">
                      <PackageCheck size={18} />
                    </span>
                  </div>
                  <div className="kpi-value">
                    {String(readyCount).padStart(2, '0')} Pesanan
                  </div>
                  <div className="kpi-trend">
                    <span className="trend-symbol">
                      <CheckCircle2 size={13} />
                    </span>
                    Menunggu pengambilan
                  </div>
                  <div className="kpi-accent green" />
                </article>
              </div>

              {/* Dashboard Split: Recent Transactions + Workflow Distribution */}
              <div className="dashboard-grid">
                {/* Recent Transactions Panel */}
                <section className="panel recent-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Transaksi Terbaru</h3>
                      <p>Daftar nota cucian yang baru masuk</p>
                    </div>
                    <button className="text-action" onClick={() => setPage('Transaksi')}>
                      Buka Semua Transaksi <ArrowRight size={15} />
                    </button>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>KODE NOTA</th>
                          <th>PELANGGAN</th>
                          <th>TOTAL BIAYA</th>
                          <th>STATUS</th>
                          <th className="align-right">AKSI</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(dashboardSummary?.recentTransactions || transactions.slice(0, 5)).map((t) => {
                          const customer = t.customer || customerById(t.customerId);
                          const customerName = t.customerName || customer?.name || 'Pelanggan';
                          return (
                            <tr key={t.id}>
                              <td>
                                <button
                                  type="button"
                                  className="code-link"
                                  onClick={() => handleJumpToTracking(t.code)}
                                >
                                  {t.code}
                                </button>
                                <small className="cell-sub">{dateTime(t.createdAt)}</small>
                              </td>
                              <td>
                                <div className="customer-cell">
                                  <div className="mini-avatar">
                                    {customerName.slice(0, 1)}
                                  </div>
                                  <span>{customerName}</span>
                                </div>
                              </td>
                              <td className="amount">{money(t.total)}</td>
                              <td>
                                <Badge>{t.status}</Badge>
                              </td>
                              <td>
                                <div className="table-actions">
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    title="Lacak Status"
                                    onClick={() => handleJumpToTracking(t.code)}
                                  >
                                    <Eye size={16} />
                                  </button>
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    title="Cetak Nota"
                                    onClick={() => handleOpenReceipt(t)}
                                  >
                                    <Printer size={16} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="panel-footer">
                    <span>
                      Menampilkan {Math.min(5, transactions.length)} dari {transactions.length} pesanan
                    </span>
                    <button type="button" onClick={() => setPage('Transaksi')}>
                      Ke Halaman Transaksi <ArrowRight size={14} />
                    </button>
                  </div>
                </section>

                {/* Status Breakdown Workflow Panel */}
                <section className="panel workflow-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Alur Pengerjaan Cucian</h3>
                      <p>Distribusi status {transactions.length} cucian</p>
                    </div>
                    <span className="tiny-live">
                      <i /> LIVE API
                    </span>
                  </div>

                  <div className="workflow-total">
                    <strong>{transactions.length}</strong>
                    <span>Total seluruh pesanan cucian tercatat</span>
                  </div>

                  <div className="workflow-list">
                    {STATUSES.map((s) => {
                      const breakdownMatch = dashboardSummary?.workflowBreakdown?.find(
                        (w) => w.status === s
                      );
                      const count = breakdownMatch
                        ? breakdownMatch.count
                        : transactions.filter((t) => t.status === s).length;
                      const pct = transactions.length
                        ? Math.max((count / transactions.length) * 100, count ? 10 : 0)
                        : 0;
                      return (
                        <div className="workflow-row" key={s}>
                          <div className="workflow-label">
                            <span className={`workflow-dot ${statusClass(s)}`} />
                            <span>{s}</span>
                            <b>{count}</b>
                          </div>
                          <div className="progress-track">
                            <div
                              className={`progress-fill ${statusClass(s)}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="outline-full"
                    onClick={() => setPage('Tracking Cucian')}
                  >
                    Buka Halaman Tracking <ArrowRight size={15} />
                  </button>
                </section>
              </div>

              {/* Bottom Operational Status Bar */}
              <section className="bottom-info">
                <div className="bottom-info-icon">
                  <CheckCircle2 size={19} />
                </div>
                <div>
                  <b>Workspace Terhubung dengan Server API</b>
                  <p>
                    Seluruh data pelanggan, layanan, transaksi, dan riwayat status tersimpan persisten di database MySQL.
                  </p>
                </div>
                <span className="bottom-info-time">Pukul {timeOnly(new Date())}</span>
              </section>
            </>
          )}

          {/* ==================================================== */}
          {/* TAB 2: PELANGGAN                                     */}
          {/* ==================================================== */}
          {page === 'Pelanggan' && (
            <section className="panel list-panel">
              <div className="list-toolbar">
                <div className="searchbox">
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari berdasarkan nama, nomor telepon, atau alamat..."
                    autoFocus
                  />
                  {query && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setQuery('')}
                      aria-label="Hapus pencarian"
                    >
                      <XCircle size={15} />
                    </button>
                  )}
                </div>
                <span className="result-count">{filteredCustomers.length} pelanggan ditemukan</span>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>PELANGGAN</th>
                      <th>NOMOR TELEPON</th>
                      <th>ALAMAT</th>
                      <th>RIWAYAT PESANAN</th>
                      <th className="align-right">AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.map((c) => {
                      const txCount =
                        c.transactionCount ??
                        transactions.filter((t) => t.customerId === c.id).length;
                      return (
                        <tr key={c.id}>
                          <td>
                            <div className="customer-cell">
                              <div className="mini-avatar">{c.name.slice(0, 1)}</div>
                              <div>
                                <b>{c.name}</b>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="subtle-text">
                              <Phone size={13} /> {c.phone}
                            </span>
                          </td>
                          <td>
                            <span className="address-cell">
                              <MapPin size={13} /> {c.address || '-'}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="count-pill clickable-pill"
                              onClick={() => handleOpenCustomerDetail(c)}
                              title="Klik untuk melihat riwayat transaksi lengkap"
                            >
                              <ClipboardList size={12} /> {txCount} Transaksi
                            </button>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                title="Lihat Profil & Riwayat"
                                onClick={() => handleOpenCustomerDetail(c)}
                              >
                                <Eye size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Edit Pelanggan"
                                onClick={() => handleOpenCustomer(c)}
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn danger-icon"
                                title="Hapus Pelanggan"
                                onClick={() => handleDeleteCustomer(c)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {filteredCustomers.length === 0 && (
                  <div className="empty-state">
                    <div>
                      <Search size={22} />
                    </div>
                    <b>Pelanggan Tidak Ditemukan</b>
                    <span>Coba gunakan kata kunci pencarian nama atau nomor telepon yang berbeda.</span>
                    <button
                      type="button"
                      className="btn btn-secondary mt-8"
                      onClick={() => handleOpenCustomer()}
                    >
                      <Plus size={15} /> Tambah Pelanggan Baru
                    </button>
                  </div>
                )}
              </div>

              <div className="panel-footer">
                <span>Manajemen database pelanggan MySQL</span>
                <span>Menampilkan {filteredCustomers.length} dari {customers.length} data</span>
              </div>
            </section>
          )}

          {/* ==================================================== */}
          {/* TAB 3: LAYANAN & HARGA (Admin Access)                */}
          {/* ==================================================== */}
          {page === 'Layanan & Harga' && (
            <>
              {!isAdmin ? (
                <div className="panel empty-state">
                  <Shield size={32} className="text-amber" />
                  <b>Akses Terbatas: Khusus Admin / Pemilik</b>
                  <span>
                    Sebagai Pegawai, Anda memiliki wewenang untuk transaksi dan tracking, namun pengaturan tarif layanan hanya dapat dikelola oleh Admin.
                  </span>
                </div>
              ) : (
                <>
                  <div className="service-intro">
                    <div>
                      <div className="eyebrow">KATALOG TARIF OPERASIONAL</div>
                      <h2>Daftar Layanan Laundry</h2>
                      <p>Tarif dasar per kilogram atau per satuan item beserta estimasi durasi pengerjaan.</p>
                    </div>
                    <div className="service-stat">
                      <span>LAYANAN AKTIF</span>
                      <b>{services.filter((s) => s.active).length.toString().padStart(2, '0')} Paket</b>
                    </div>
                  </div>

                  <div className="service-grid">
                    {filteredServices.map((s, i) => (
                      <article className="service-card" key={s.id}>
                        <div className={`service-icon service-tone-${i % 4}`}>
                          <Shirt size={22} />
                        </div>
                        <div className="service-card-top">
                          <button
                            type="button"
                            className="badge-toggle-btn"
                            onClick={() => handleToggleServiceActive(s)}
                            title="Klik untuk ubah status aktif/nonaktif"
                          >
                            <Badge kind={s.active ? 'done' : 'wait'}>
                              {s.active ? 'Aktif' : 'Nonaktif'}
                            </Badge>
                          </button>
                        </div>

                        <h3>{s.name}</h3>
                        <p>Estimasi standar pengerjaan ~{s.durationHours} jam</p>

                        <div className="service-price">
                          <strong>{money(s.price)}</strong>
                          <span> / {s.unit === 'kg' ? 'Kilogram (kg)' : 'Item Pcs'}</span>
                        </div>

                        <div className="service-card-bottom">
                          <span>
                            <Clock3 size={14} /> {s.durationHours} Jam
                          </span>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="text-action mr-8"
                              onClick={() => handleOpenService(s)}
                            >
                              Edit <ArrowRight size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger-icon"
                              title="Hapus Layanan"
                              onClick={() => handleDeleteService(s)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}

                    <button
                      type="button"
                      className="add-service-card"
                      onClick={() => handleOpenService()}
                    >
                      <span>
                        <Plus size={22} />
                      </span>
                      <b>Tambah Layanan Baru</b>
                      <small>Tambahkan pilihan paket cuci atau satuan baru</small>
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {/* ==================================================== */}
          {/* TAB 4: TRANSAKSI                                     */}
          {/* ==================================================== */}
          {page === 'Transaksi' && (
            <section className="panel list-panel">
              {/* Search Toolbar */}
              <div className="list-toolbar">
                <div className="searchbox">
                  <Search size={17} />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nomor nota, nama pelanggan, atau layanan..."
                  />
                  {query && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setQuery('')}
                      aria-label="Bersihkan"
                    >
                      <XCircle size={15} />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOpenTransaction}
                >
                  <Plus size={16} /> Transaksi Masuk
                </button>
              </div>

              {/* Status Filter Pills */}
              <div className="filter-pills">
                <span className="qs-label">Filter Status:</span>
                {['Semua', ...STATUSES].map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`filter-pill ${statusFilter === st ? 'active' : ''}`}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {/* Transactions Table */}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>KODE NOTA / TANGGAL</th>
                      <th>PELANGGAN</th>
                      <th>LAYANAN &amp; QTY</th>
                      <th>TOTAL BIAYA</th>
                      <th>STATUS CUCIAN</th>
                      <th>PEMBAYARAN</th>
                      <th className="align-right">AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.map((t) => {
                      const customer = t.customer || customerById(t.customerId);
                      const service = t.service || serviceById(t.serviceId);

                      return (
                        <tr key={t.id}>
                          <td>
                            <button
                              type="button"
                              className="code-link"
                              onClick={() => handleOpenReceipt(t)}
                              title="Klik untuk membuka nota"
                            >
                              {t.code}
                            </button>
                            <small className="cell-sub">{dateTime(t.createdAt)}</small>
                          </td>
                          <td>
                            <div className="customer-cell">
                              <b>{customer?.name || t.customerName || 'Pelanggan'}</b>
                            </div>
                            <small className="cell-sub">{customer?.phone || '-'}</small>
                          </td>
                          <td>
                            <b>{service?.name || t.serviceName || '-'}</b>
                            <small className="cell-sub">
                              {t.quantity} {service?.unit || t.unit || 'kg'} &times; {money(t.unitPrice)}
                            </small>
                          </td>
                          <td className="amount">{money(t.total)}</td>
                          <td>
                            {/* Status Modal Trigger */}
                            <button
                              type="button"
                              className="status-chip-btn"
                              onClick={() => setSelectedTxForStatus(t)}
                              title="Klik untuk ubah status pengerjaan"
                            >
                              <Badge>{t.status}</Badge>
                            </button>
                          </td>
                          <td>
                            {/* Payment Status Modal Trigger */}
                            <button
                              type="button"
                              className="payment-chip-btn"
                              onClick={() => setSelectedTxForPayment(t)}
                              title="Klik untuk perbarui status pembayaran"
                            >
                              <Badge type="payment">{t.paymentStatus}</Badge>
                              <small className="cell-sub">{t.paymentMethod || 'Tunai'}</small>
                            </button>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                title="Perbarui Status Cucian"
                                onClick={() => setSelectedTxForStatus(t)}
                              >
                                <RefreshCw size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Lacak di Halaman Tracking"
                                onClick={() => handleJumpToTracking(t.code)}
                              >
                                <ScanSearch size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Kirim Notifikasi WhatsApp"
                                onClick={() => setSelectedTxForWhatsapp(t)}
                              >
                                <MessageSquare size={15} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                title="Cetak Nota Transaksi"
                                onClick={() => handleOpenReceipt(t)}
                              >
                                <Printer size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {filteredTransactions.length === 0 && (
                  <div className="empty-state">
                    <div>
                      <ClipboardList size={22} />
                    </div>
                    <b>Transaksi Tidak Ditemukan</b>
                    <span>
                      {query || statusFilter !== 'Semua'
                        ? 'Tidak ada pesanan cucian yang cocok dengan filter aktif.'
                        : 'Belum ada transaksi tercatat dalam sistem.'}
                    </span>
                    {(query || statusFilter !== 'Semua') && (
                      <button
                        type="button"
                        className="btn btn-secondary mt-8"
                        onClick={() => {
                          setQuery('');
                          setStatusFilter('Semua');
                        }}
                      >
                        Reset Filter Pencarian
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="panel-footer">
                <span>Manajemen Transaksi Kasir Teteh OS</span>
                <span>
                  Menampilkan {filteredTransactions.length} dari {transactions.length} pesanan
                </span>
              </div>
            </section>
          )}

          {/* ==================================================== */}
          {/* TAB 5: TRACKING STATUS CUCIAN                        */}
          {/* ==================================================== */}
          {page === 'Tracking Cucian' && (
            <>
              {/* Search Bar for Tracking */}
              <section className="tracking-search panel">
                <div className="tracking-search-icon">
                  <ScanSearch size={24} />
                </div>
                <div className="tracking-copy">
                  <h3>Pelacakan Status &amp; Riwayat Cucian</h3>
                  <p>Masukkan nomor nota transaksi untuk memantau tahapan proses cuci hingga selesai.</p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    performInternalTracking(trackCode);
                  }}
                >
                  <div className="searchbox tracking-input">
                    <Search size={17} />
                    <input
                      value={trackCode}
                      onChange={(e) => setTrackCode(e.target.value)}
                      placeholder="Contoh: LDR-20261011-001"
                      autoFocus
                    />
                  </div>
                  <button className="btn btn-primary" type="submit" disabled={trackingLoading}>
                    {trackingLoading ? 'Mencari...' : 'Lacak Cucian'} <ArrowRight size={16} />
                  </button>
                </form>
              </section>

              {/* Sample Chips */}
              <div className="quick-samples mb-16">
                <span className="qs-label">Pilih Nota Contoh:</span>
                {transactions.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`sample-chip ${trackCode === t.code ? 'active font-bold' : ''}`}
                    onClick={() => {
                      setTrackCode(t.code);
                      performInternalTracking(t.code);
                    }}
                  >
                    {t.code} ({t.status})
                  </button>
                ))}
              </div>

              {/* Tracking Result View */}
              {activeTxForTracking ? (
                (() => {
                  const t = activeTxForTracking;
                  const customer = t.customer || customerById(t.customerId);
                  const service = t.service || serviceById(t.serviceId);
                  const customerName = t.customerName || customer?.name || 'Pelanggan';
                  const serviceName = t.serviceName || service?.name || 'Layanan';
                  const serviceUnit = t.unit || service?.unit || 'kg';

                  return (
                    <div className="tracking-result-grid">
                      {/* Left: Journey Timeline */}
                      <section className="panel tracking-result">
                        <div className="panel-heading">
                          <div>
                            <span className="eyebrow">RIWAYAT &amp; STATUS PROGRES</span>
                            <h3>{t.code}</h3>
                            <p>Diterima pada {dateTime(t.createdAt)}</p>
                          </div>
                          <Badge>{t.status}</Badge>
                        </div>

                        {/* Customer & Service Strip */}
                        <div className="track-customer">
                          <div className="mini-avatar">
                            {customerName.slice(0, 1)}
                          </div>
                          <div>
                            <b>{customerName}</b>
                            <span>
                              {serviceName} &bull; {t.quantity} {serviceUnit}
                            </span>
                          </div>
                          <strong>{money(t.total)}</strong>
                        </div>

                        {/* ETA Highlight */}
                        <div className="eta-card">
                          <div className="eta-icon">
                            <Clock3 size={20} />
                          </div>
                          <div>
                            <span>ESTIMASI WAKTU SELESAI</span>
                            <b>{dateFmt(t.estimatedAt)}</b>
                            <small>
                              {t.status === 'Selesai/Diserahkan'
                                ? 'Pesanan telah selesai dan diserahkan ke pelanggan.'
                                : 'Estimasi dapat disesuaikan menurut antrean dan kondisi cuaca.'}
                            </small>
                          </div>
                        </div>

                        {/* Vertical Status Timeline */}
                        <h4 className="section-mini-title">Perjalanan Pengerjaan Cucian</h4>
                        <div className="status-timeline">
                          {(t.statusHistory || []).map((h, i, arr) => (
                            <div className="timeline-item" key={i}>
                              <div className="timeline-rail">
                                <span className={`timeline-marker ${statusClass(h.status)}`}>
                                  {i === arr.length - 1 ? <Check size={12} /> : null}
                                </span>
                                {i < arr.length - 1 && <i />}
                              </div>
                              <div className="timeline-copy">
                                <b>{h.status}</b>
                                <p>{h.note || 'Pembaruan operasional'}</p>
                                <small>{dateTime(h.at)}</small>
                              </div>
                              {i === arr.length - 1 && (
                                <span className="current-label">TERKINI</span>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="modal-actions px-20 mt-16">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => setSelectedTxForStatus(t)}
                          >
                            <RefreshCw size={15} /> Perbarui Status Pengerjaan
                          </button>
                        </div>
                      </section>

                      {/* Right: Order Summary Sidebar */}
                      <section className="panel track-side">
                        <div className="panel-heading">
                          <div>
                            <h3>Informasi Nota</h3>
                            <p>Rincian data transaksi</p>
                          </div>
                          <FileText size={19} className="muted-icon" />
                        </div>

                        <div className="info-list">
                          <div className="info-row">
                            <span>Nomor Transaksi</span>
                            <b>{t.code}</b>
                          </div>
                          <div className="info-row">
                            <span>Pelanggan</span>
                            <b>{customerName}</b>
                          </div>
                          <div className="info-row">
                            <span>Nomor Telepon</span>
                            <b>{customer?.phone || '-'}</b>
                          </div>
                          <div className="info-row">
                            <span>Status Pembayaran</span>
                            <Badge type="payment">{t.paymentStatus}</Badge>
                          </div>
                          <div className="info-row">
                            <span>Metode Pembayaran</span>
                            <b>{t.paymentMethod || 'Tunai'}</b>
                          </div>
                          <div className="info-row">
                            <span>Total Biaya</span>
                            <b className="text-primary font-bold">{money(t.total)}</b>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="outline-full"
                          onClick={() => handleOpenReceipt(t)}
                        >
                          <Printer size={16} /> Cetak Nota Transaksi
                        </button>

                        <button
                          type="button"
                          className="outline-full mt-8"
                          onClick={() => setSelectedTxForWhatsapp(t)}
                        >
                          <MessageSquare size={16} /> Kirim Update ke WhatsApp
                        </button>

                        <div className="support-note">
                          <CircleHelp size={17} />
                          <span>
                            Pelanggan juga dapat melacak nomor nota ini melalui portal tracking mandiri publik tanpa perlu login.
                          </span>
                        </div>
                      </section>
                    </div>
                  );
                })()
              ) : (
                <div className="panel tracking-empty">
                  <div className="empty-illustration">
                    <ScanSearch size={30} />
                  </div>
                  <h3>Nomor Transaksi Tidak Ditemukan</h3>
                  <p>Pastikan kode nota yang dimasukkan sesuai dengan format (contoh: LDR-20261011-001).</p>
                  <span>
                    Tips: Coba gunakan salah satu nomor transaksi contoh di atas.
                  </span>
                </div>
              )}
            </>
          )}

          {/* ==================================================== */}
          {/* TAB 6: LAPORAN (Admin Access)                        */}
          {/* ==================================================== */}
          {page === 'Laporan' && (
            <>
              {!isAdmin ? (
                <div className="panel empty-state">
                  <Shield size={32} className="text-amber" />
                  <b>Akses Terbatas: Laporan Khusus Admin / Pemilik</b>
                  <span>
                    Laporan keuangan dan ekspor CSV hanya dapat diakses oleh pemilik atau administrator toko laundry.
                  </span>
                </div>
              ) : (
                <>
                  {/* Period Filter Card */}
                  <section className="panel report-filter">
                    <div>
                      <h3>Filter Periode Laporan</h3>
                      <p>Pilih rentang tanggal untuk menganalisis pendapatan dan ekspor rekapitulasi.</p>
                      <div className="quick-samples mt-8">
                        <span className="qs-label">Pintasan Periode:</span>
                        <button
                          type="button"
                          className="sample-chip"
                          onClick={() => setQuickPeriod(0)}
                        >
                          Hari Ini
                        </button>
                        <button
                          type="button"
                          className="sample-chip"
                          onClick={() => setQuickPeriod(7)}
                        >
                          7 Hari Terakhir
                        </button>
                        <button
                          type="button"
                          className="sample-chip"
                          onClick={() => setQuickPeriod(30)}
                        >
                          30 Hari Terakhir
                        </button>
                        <button
                          type="button"
                          className="sample-chip"
                          onClick={() => {
                            setReportStart('');
                            setReportEnd('');
                          }}
                        >
                          Semua Periode
                        </button>
                      </div>
                    </div>

                    <div className="date-filters">
                      <label>
                        Dari Tanggal
                        <input
                          type="date"
                          value={reportStart}
                          onChange={(e) => setReportStart(e.target.value)}
                        />
                      </label>
                      <label>
                        Sampai Tanggal
                        <input
                          type="date"
                          value={reportEnd}
                          onChange={(e) => setReportEnd(e.target.value)}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => {
                          setReportStart('');
                          setReportEnd('');
                        }}
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleExportExcel}
                        disabled={reportLoading}
                      >
                        <Download size={16} /> Unduh Excel (.xlsx)
                      </button>
                    </div>
                  </section>

                  {/* Summary KPIs for selected report period */}
                  <div className="report-kpis">
                    <article className="kpi-card">
                      <div className="kpi-top">
                        <span>Total Transaksi Periode</span>
                        <span className="kpi-icon blue">
                          <ClipboardList size={18} />
                        </span>
                      </div>
                      <div className="kpi-value">
                        {reportData?.summary?.totalTransactions ?? reportTransactions.length} Pesanan
                      </div>
                      <div className="kpi-trend">Berdasarkan filter tanggal aktif</div>
                      <div className="kpi-accent blue" />
                    </article>

                    <article className="kpi-card">
                      <div className="kpi-top">
                        <span>Pendapatan Lunas</span>
                        <span className="kpi-icon violet">
                          <Wallet size={18} />
                        </span>
                      </div>
                      <div className="kpi-value">
                        {money(
                          reportData?.summary?.paidRevenue ??
                            reportTransactions
                              .filter((t) => t.paymentStatus === 'Lunas')
                              .reduce((sum, t) => sum + t.total, 0)
                        )}
                      </div>
                      <div className="kpi-trend">Dana terkonfirmasi masuk</div>
                      <div className="kpi-accent violet" />
                    </article>

                    <article className="kpi-card">
                      <div className="kpi-top">
                        <span>Piutang / Belum Lunas</span>
                        <span className="kpi-icon amber">
                          <CreditCard size={18} />
                        </span>
                      </div>
                      <div className="kpi-value">
                        {money(
                          reportData?.summary?.unpaidReceivable ??
                            reportTransactions
                              .filter((t) => t.paymentStatus !== 'Lunas')
                              .reduce((sum, t) => sum + t.total, 0)
                        )}
                      </div>
                      <div className="kpi-trend">Status Belum Bayar atau DP</div>
                      <div className="kpi-accent amber" />
                    </article>
                  </div>

                  {/* Filtered Report Table */}
                  <section className="panel list-panel">
                    <div className="panel-heading report-table-heading">
                      <div>
                        <h3>Rincian Transaksi Laporan</h3>
                        <p>
                          {reportLoading
                            ? 'Memuat data laporan dari server...'
                            : reportStart || reportEnd
                            ? `Periode: ${reportStart || 'Awal'} s.d. ${reportEnd || 'Sekarang'}`
                            : 'Seluruh riwayat transaksi tersimpan di database'}
                        </p>
                      </div>
                    </div>

                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>KODE NOTA</th>
                            <th>TANGGAL MASUK</th>
                            <th>PELANGGAN</th>
                            <th>TOTAL</th>
                            <th>STATUS CUCIAN</th>
                            <th>STATUS BAYAR</th>
                            <th>METODE</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportTransactions.map((t) => {
                            const c = t.customer || customerById(t.customerId);
                            const cName = t.customerName || c?.name || '-';
                            return (
                              <tr key={t.id}>
                                <td>
                                  <strong className="code-text">{t.code}</strong>
                                </td>
                                <td>{dateFmt(t.createdAt)}</td>
                                <td>{cName}</td>
                                <td className="amount">{money(t.total)}</td>
                                <td>
                                  <Badge>{t.status}</Badge>
                                </td>
                                <td>
                                  <Badge type="payment">{t.paymentStatus}</Badge>
                                </td>
                                <td>{t.paymentMethod || 'Tunai'}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      {reportTransactions.length === 0 && (
                        <div className="empty-state">
                          <div>
                            <CalendarDays size={22} />
                          </div>
                          <b>Tidak Ada Transaksi Pada Periode Ini</b>
                          <span>Silakan sesuaikan tanggal mulai dan tanggal selesai filter.</span>
                        </div>
                      )}
                    </div>

                    <div className="panel-footer">
                      <span>{reportTransactions.length} transaksi tercatat pada periode ini</span>
                      <span>
                        Total Akumulasi Transaksi:{' '}
                        <b>{money(reportTransactions.reduce((s, t) => s + t.total, 0))}</b>
                      </span>
                    </div>
                  </section>
                </>
              )}
            </>
          )}
          {/* ==================================================== */}
          {/* TAB 7: KELOLA AKUN (Admin Only)                      */}
          {/* ==================================================== */}
          {page === 'Kelola Akun' && (
            <AccountPage currentUser={currentUser} onNotify={notify} />
          )}

          {/* ==================================================== */}
          {/* TAB 8: PENGATURAN OUTLET (Admin Only)                */}
          {/* ==================================================== */}
          {page === 'Pengaturan Outlet' && (
            <StoreSettingsPage
              isAdmin={isAdmin}
              initialSettings={storeSettings}
              onSettingsUpdated={setStoreSettings}
              onNotify={notify}
            />
          )}
        </div>

        {/* Global Footer */}
        <footer className="app-footer">
          <span>
            &copy; 2026 Teteh LaundryOS <i />
          </span>
          <span>
            BUILT FOR OPERATIONAL EXCELLENCE <Waves size={13} />
          </span>
        </footer>
      </main>

      {/* ==================================================== */}
      {/* MODALS & DIALOGS                                     */}
      {/* ==================================================== */}

      {/* 1. Modal Tambah / Edit Pelanggan */}
      {modal === 'customer' && (
        <Modal
          title={editingItem ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}
          eyebrow="DATABASE PELANGGAN"
          onClose={() => setModal(null)}
        >
          <form className="modal-form" onSubmit={handleSaveCustomer}>
            <label>
              Nama Lengkap Pelanggan *
              <input
                autoFocus
                value={customerForm.name}
                onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
                placeholder="Contoh: Nadia Putri"
                required
              />
            </label>

            <label>
              Nomor Telepon (WhatsApp) *
              <input
                value={customerForm.phone}
                onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                placeholder="Contoh: 081298761234"
                required
              />
            </label>

            <label>
              Alamat Lengkap
              <textarea
                rows="3"
                value={customerForm.address}
                onChange={(e) => setCustomerForm({ ...customerForm, address: e.target.value })}
                placeholder="Contoh: Jl. Melati No. 18, Jakarta Selatan"
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting
                  ? 'Menyimpan...'
                  : editingItem
                  ? 'Simpan Perubahan'
                  : 'Tambah Pelanggan'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 2. Modal Tambah / Edit Layanan */}
      {modal === 'service' && (
        <Modal
          title={editingItem ? 'Edit Layanan Laundry' : 'Tambah Layanan Baru'}
          eyebrow="KATALOG &amp; HARGA"
          onClose={() => setModal(null)}
        >
          <form className="modal-form" onSubmit={handleSaveService}>
            <label>
              Nama Paket Layanan *
              <input
                autoFocus
                value={serviceForm.name}
                onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                placeholder="Contoh: Cuci Kilat Express"
                required
              />
            </label>

            <div className="form-two-col">
              <label>
                Satuan Hitung Tarif
                <select
                  value={serviceForm.unit}
                  onChange={(e) => setServiceForm({ ...serviceForm, unit: e.target.value })}
                >
                  <option value="kg">Per Kilogram (kg)</option>
                  <option value="item">Per Satuan Item (pcs)</option>
                </select>
              </label>

              <label>
                Harga / Tarif (Rp) *
                <input
                  type="number"
                  min="500"
                  step="500"
                  value={serviceForm.price}
                  onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })}
                  placeholder="10000"
                  required
                />
              </label>
            </div>

            <label>
              Estimasi Durasi Pengerjaan (Jam) *
              <input
                type="number"
                min="1"
                value={serviceForm.durationHours}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, durationHours: e.target.value })
                }
                placeholder="48"
                required
              />
            </label>

            <label className="check-label">
              <input
                type="checkbox"
                checked={serviceForm.active}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, active: e.target.checked })
                }
              />
              Layanan aktif dan dapat dipilih saat mencatat transaksi cucian baru
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModal(null)}
              >
                Batal
              </button>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting
                  ? 'Menyimpan...'
                  : editingItem
                  ? 'Simpan Perubahan'
                  : 'Tambahkan Layanan'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 3. Modal Transaksi Masuk Baru */}
      {modal === 'transaction' && (
        <Modal
          title="Catat Cucian Masuk Baru"
          eyebrow="FORM TRANSAKSI KASIR"
          onClose={() => setModal(null)}
          wide
        >
          <form className="modal-form" onSubmit={handleCreateTransaction}>
            <div className="form-two-col">
              <label className="tx-customer-autocomplete">
                Pilih Pelanggan *
                <div className="tx-autocomplete-wrap">
                  <input
                    type="text"
                    value={txCustomerSearch}
                    onFocus={() => setTxCustomerDropdownOpen(true)}
                    onBlur={() => setTimeout(() => setTxCustomerDropdownOpen(false), 150)}
                    onChange={(e) => {
                      setTxCustomerSearch(e.target.value);
                      setTxCustomerDropdownOpen(true);
                      setTxForm((prev) => ({ ...prev, customerId: '' }));
                    }}
                    placeholder="Ketik nama atau no. HP pelanggan..."
                    autoComplete="off"
                    required
                  />
                  {txCustomerSearch && (
                    <button
                      type="button"
                      className="tx-autocomplete-clear"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setTxCustomerSearch('');
                        setTxForm((prev) => ({ ...prev, customerId: '' }));
                        setTxCustomerDropdownOpen(true);
                      }}
                      aria-label="Hapus pilihan pelanggan"
                    >
                      <XCircle size={15} />
                    </button>
                  )}

                  {txCustomerDropdownOpen && (
                    <div className="tx-autocomplete-list" role="listbox">
                      {filteredTxCustomers.length === 0 ? (
                        <div className="tx-autocomplete-empty">
                          Pelanggan tidak ditemukan
                        </div>
                      ) : (
                        filteredTxCustomers.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            className={`tx-autocomplete-item ${
                              String(txForm.customerId) === String(c.id) ? 'active' : ''
                            }`}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setTxForm((prev) => ({ ...prev, customerId: String(c.id) }));
                              setTxCustomerSearch(`${c.name} • ${c.phone}`);
                              setTxCustomerDropdownOpen(false);
                            }}
                          >
                            <strong>{c.name}</strong>
                            <span>{c.phone}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </label>

              <label>
                Pilih Paket Layanan *
                <select
                  value={txForm.serviceId}
                  onChange={(e) => setTxForm({ ...txForm, serviceId: e.target.value })}
                  required
                >
                  {services
                    .filter((s) => s.active)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} &mdash; {money(s.price)} / {s.unit} (~{s.durationHours} jam)
                      </option>
                    ))}
                </select>
              </label>
            </div>

            <div className="form-two-col">
              <label>
                Berat / Kuantitas ({currentSelectedService?.unit === 'item' ? 'Item Pcs' : 'Kilogram kg'}) *
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={txForm.quantity}
                  onChange={(e) => setTxForm({ ...txForm, quantity: e.target.value })}
                  required
                />
              </label>

              <label>
                Catatan Khusus Cucian
                <input
                  value={txForm.note}
                  onChange={(e) => setTxForm({ ...txForm, note: e.target.value })}
                  placeholder="Contoh: Pewangi lavender, noda kerah kemeja"
                />
              </label>
            </div>

            {/* Live Calculation Banner */}
            <div className="transaction-total">
              <div>
                <span>Estimasi Selesai (Otomatis)</span>
                <b>{dateFmt(currentEstimatedDate)} &bull; {timeOnly(currentEstimatedDate)} WIB</b>
                <small className="rc-sub">Durasi paket: ~{currentEstimatedHours} jam</small>
              </div>
              <div>
                <span>Total Biaya Transaksi</span>
                <strong>{money(currentCalculatedTotal)}</strong>
                <small className="rc-sub">
                  {txForm.quantity || 0} &times; {money(currentSelectedService?.price || 0)}
                </small>
              </div>
            </div>

            <div className="form-two-col">
              <label>
                Status Pembayaran Awal
                <select
                  value={txForm.paymentStatus}
                  onChange={(e) => setTxForm({ ...txForm, paymentStatus: e.target.value })}
                >
                  <option value="Belum Bayar">Belum Bayar</option>
                  <option value="DP">DP (Uang Muka)</option>
                  <option value="Lunas">Lunas</option>
                </select>
              </label>

              <label>
                Metode Pembayaran
                <select
                  value={txForm.paymentMethod}
                  onChange={(e) => setTxForm({ ...txForm, paymentMethod: e.target.value })}
                >
                  <option value="Tunai">Tunai</option>
                  <option value="Transfer">Transfer Bank</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </label>
            </div>

            <p className="helper-note">
              <AlertCircle size={15} /> Nomor nota akan dibuat secara otomatis dengan format <code>LDR-YYYYMMDD-XXX</code>.
            </p>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModal(null)}
                disabled={submitting}
              >
                Batal
              </button>
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                <Plus size={16} />{' '}
                {submitting ? 'Menyimpan...' : 'Buat Transaksi & Terbitkan Nota'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 4. Modal Panduan Operasional & Bantuan */}
      {modal === 'help' && (
        <Modal
          title="Panduan Operasional Teteh OS"
          eyebrow="BANTUAN &amp; DOKUMENTASI SISTEM"
          onClose={() => setModal(null)}
          wide
        >
          <div className="customer-detail-content">
            <div className="info-list">
              <div className="info-row">
                <span>1. Hak Akses Admin &amp; Staff</span>
                <b>Hak akses dikelola otomatis oleh server. Admin dapat mengelola Layanan &amp; Harga, Laporan Excel, Kelola Akun, serta Pengaturan Outlet, sedangkan Staff fokus pada Dashboard, Pelanggan, Transaksi, dan Tracking Cucian.</b>
              </div>
              <div className="info-row">
                <span>2. Pencatatan Transaksi &amp; Cari Pelanggan</span>
                <b>Gunakan kolom pencarian nama atau nomor HP pelanggan saat membuat transaksi baru. Total biaya, nomor nota (LDR-YYYYMMDD-XXX), dan estimasi selesai dihitung otomatis sesuai layanan yang dipilih.</b>
              </div>
              <div className="info-row">
                <span>3. Status Cucian &amp; Pembayaran</span>
                <b>Klik badge status cucian (Menunggu hingga Selesai/Diserahkan) untuk mencatat progres dan catatan operasional. Klik badge pembayaran untuk memperbarui status Belum Bayar, DP, atau Lunas (Tunai / Transfer / QRIS).</b>
              </div>
              <div className="info-row">
                <span>4. Cetak Nota &amp; QR Code Tracking</span>
                <b>Klik ikon printer pada transaksi untuk mencetak struk thermal 58mm atau nota A4. Setiap struk dilengkapi QR Code yang langsung mengarah ke halaman tracking publik cucian pelanggan.</b>
              </div>
              <div className="info-row">
                <span>5. Tracking Publik &amp; WhatsApp</span>
                <b>Pelanggan dapat memindai QR Code pada struk atau membuka menu Tracking Publik di halaman login untuk memantau progres cucian tanpa login. Kasir dan Admin juga dapat mengirim pembaruan status ke WhatsApp pelanggan.</b>
              </div>
              <div className="info-row">
                <span>6. Laporan Keuangan (Excel .xlsx)</span>
                <b>Khusus Admin: filter periode transaksi pada halaman Laporan lalu klik &quot;Ekspor Excel (.xlsx)&quot; untuk mengunduh rekap keuangan rapi lengkap dengan kop outlet, ringkasan KPI, dan rumus total otomatis.</b>
              </div>
              <div className="info-row">
                <span>7. Akun, Lupa Password &amp; Notifikasi</span>
                <b>Admin dapat menambah akun serta mereset password akun Staff melalui Kelola Akun. Pemulihan password mandiri tersedia lewat &quot;Lupa Password?&quot; (OTP Email) di halaman login. Seluruh riwayat aktivitas tercatat pada ikon lonceng di bagian atas.</b>
              </div>
            </div>

            <div className="modal-actions mt-16">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setModal(null)}
              >
                Mengerti &amp; Tutup Panduan
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* 5. Modal Cetak Nota / Struk Transaksi */}
      {selectedTxForReceipt && (
        <ReceiptModal
          transaction={selectedTxForReceipt}
          customer={customerById(selectedTxForReceipt.customerId)}
          service={serviceById(selectedTxForReceipt.serviceId)}
          storeSettings={storeSettings}
          onClose={() => setSelectedTxForReceipt(null)}
          onTrackTransaction={(code) => {
            setSelectedTxForReceipt(null);
            handleJumpToTracking(code);
          }}
          onSendWhatsapp={(tx) => {
            setSelectedTxForReceipt(null);
            setSelectedTxForWhatsapp(tx);
          }}
          onNotify={notify}
        />
      )}

      {/* 6. Modal Perbarui Pembayaran */}
      {selectedTxForPayment && (
        <PaymentModal
          transaction={selectedTxForPayment}
          customer={customerById(selectedTxForPayment.customerId)}
          submitting={submitting}
          onClose={() => setSelectedTxForPayment(null)}
          onSave={handleSavePaymentModal}
        />
      )}

      {/* 7. Modal Perbarui Status Cucian */}
      {selectedTxForStatus && (
        <StatusModal
          transaction={selectedTxForStatus}
          submitting={submitting}
          onClose={() => setSelectedTxForStatus(null)}
          onSave={handleSaveStatusModal}
        />
      )}

      {/* 8. Modal Detail & Riwayat Transaksi Pelanggan */}
      {selectedCustomerForDetail && (
        <CustomerDetailModal
          customer={selectedCustomerForDetail}
          transactions={transactions}
          services={services}
          loading={customerDetailLoading}
          onClose={() => setSelectedCustomerForDetail(null)}
          onOpenReceipt={handleOpenReceipt}
          onTrackTransaction={handleJumpToTracking}
        />
      )}

      {/* 9. Modal Kirim WhatsApp (Fonnte) */}
      {selectedTxForWhatsapp && (
        <WhatsAppModal
          transaction={selectedTxForWhatsapp}
          customer={customerById(selectedTxForWhatsapp.customerId)}
          onClose={() => setSelectedTxForWhatsapp(null)}
          onNotify={notify}
        />
      )}

      {/* 9. In-app Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        isBlocked={confirmDialog.isBlocked}
        blockedReason={confirmDialog.blockedReason}
        onConfirm={confirmDialog.onConfirm}
        onClose={confirmDialog.onClose}
      />

      {/* 10. Global Toast Notifications */}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
