'use client';

import { StudioRatioChart } from '@/components/charts/studio-ratio-chart';
import { TopPackagesChart } from '@/components/charts/top-packages-chart';
import { CancelDialog } from '@/components/dashboard/cancel-dialog';
import { CustomersView } from '@/components/dashboard/customers-view';
import { FinancialView } from '@/components/dashboard/financial-view';
import { GlobalFilterBar } from '@/components/dashboard/global-filter-bar';
import { KpiScorecards } from '@/components/dashboard/kpi-scorecards';
import { OperationalTable } from '@/components/dashboard/operational-table';
import { OwnerInsightCard } from '@/components/dashboard/owner-insight-card';
import { PackagesView } from '@/components/dashboard/packages-view';
import { RescheduleModal } from '@/components/dashboard/reschedule-modal';
import { UpcomingSessionsBar } from '@/components/dashboard/upcoming-sessions-bar';
import { WalkinModal } from '@/components/dashboard/walkin-modal';
import { useNavigation } from '@/context/navigation-context';
import type {
  BookingFilterParams,
  BookingListItem,
  BookingStatus,
  KpiSummary,
  PaymentStatus,
  StudioRatioStat,
  TopPackageStat,
} from '@/types/booking';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function HomePage() {
  const { activeTab } = useNavigation();

  const [filters, setFilters] = useState<BookingFilterParams>({
    studioId: 'all',
    paymentStatus: 'all',
  });

  const [kpi, setKpi] = useState<KpiSummary>({
    totalBooking: 0,
    totalDpMasuk: 0,
    bookingTerkonfirmasi: 0,
    menungguPelunasan: 0,
  });

  const [topPackages, setTopPackages] = useState<TopPackageStat[]>([]);
  const [studioRatio, setStudioRatio] = useState<StudioRatioStat[]>([]);
  const [bookings, setBookings] = useState<BookingListItem[]>([]);
  const [upcomingBookings, setUpcomingBookings] = useState<BookingListItem[]>([]);

  const [isLoadingKpi, setIsLoadingKpi] = useState(true);
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(true);
  const [isLoadingBookings, setIsLoadingBookings] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // State Modal Dialog
  const [isWalkinModalOpen, setIsWalkinModalOpen] = useState(false);
  const [walkinDefaultPackageId, setWalkinDefaultPackageId] = useState<number | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<BookingListItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<BookingListItem | null>(null);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Mengambil data analitik KPI, grafik performa, dan daftar pemesanan dari backend API
  useEffect(() => {
    let isCancelled = false;

    async function loadDashboardData() {
      try {
        // Parameter URL untuk analitik & bookings
        const queryParams = new URLSearchParams();
        if (filters.startDate) queryParams.set('startDate', filters.startDate);
        if (filters.endDate) queryParams.set('endDate', filters.endDate);
        if (filters.studioId && filters.studioId !== 'all') {
          queryParams.set('studioId', String(filters.studioId));
        }
        if (filters.paymentStatus && filters.paymentStatus !== 'all') {
          queryParams.set('paymentStatus', filters.paymentStatus);
        }

        const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';

        // Tanggal hari ini lokal (YYYY-MM-DD) untuk jadwal foto upcoming (independen dari filter bulan)
        const now = new Date();
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

        // Mengambil KPI/grafik analitik, jadwal operasional, dan jadwal upcoming secara paralel
        const [kpiRes, bookingsRes, upcomingRes] = await Promise.all([
          fetch(`/api/analytics${queryString}`),
          fetch(`/api/bookings${queryString}`),
          fetch(`/api/bookings?startDate=${todayIso}`),
        ]);

        const [kpiJson, bookingsJson, upcomingJson] = await Promise.all([
          kpiRes.json(),
          bookingsRes.json(),
          upcomingRes.json(),
        ]);

        if (!isCancelled) {
          if (kpiJson.success && kpiJson.data) {
            if (kpiJson.data.kpi) {
              setKpi(kpiJson.data.kpi);
            }
            if (Array.isArray(kpiJson.data.topPackages)) {
              setTopPackages(kpiJson.data.topPackages);
            }
            if (Array.isArray(kpiJson.data.studioRatio)) {
              setStudioRatio(kpiJson.data.studioRatio);
            }
          }
          if (bookingsJson.success && Array.isArray(bookingsJson.data)) {
            setBookings(bookingsJson.data);
          }
          if (upcomingJson.success && Array.isArray(upcomingJson.data)) {
            setUpcomingBookings(upcomingJson.data);
          }
        }
      } catch (err) {
        console.error('Gagal memuat data dasbor:', err);
      } finally {
        if (!isCancelled) {
          setIsLoadingKpi(false);
          setIsLoadingAnalytics(false);
          setIsLoadingBookings(false);
          setIsRefreshing(false);
        }
      }
    }

    loadDashboardData();

    return () => {
      isCancelled = true;
    };
  }, [filters.startDate, filters.endDate, filters.studioId, filters.paymentStatus, isRefreshing]);

  // Otomatis menutup notifikasi toast setelah 4 detik
  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => {
      setNotification(null);
    }, 4000);
    return () => clearTimeout(timer);
  }, [notification]);

  const handleFilterChange = (newFilters: Partial<BookingFilterParams>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
  };

  const handleOpenWalkin = (packageId?: number) => {
    setWalkinDefaultPackageId(typeof packageId === 'number' ? packageId : null);
    setIsWalkinModalOpen(true);
  };

  const handleWalkinSuccess = (message: string) => {
    setNotification({
      type: 'success',
      message,
    });
    handleRefresh();
  };

  const handleRescheduleSuccess = (message: string) => {
    setNotification({
      type: 'success',
      message,
    });
    handleRefresh();
  };

  const handleCancelSuccess = (message: string) => {
    setNotification({
      type: 'success',
      message,
    });
    handleRefresh();
  };

  // Pelunasan kasir dengan pembaruan UI optimistik
  const handleSettlePayment = async (idBooking: number) => {
    // Simpan salinan state sebelumnya untuk rollback jika request gagal
    const previousBookings = [...bookings];
    const previousKpi = { ...kpi };

    // 1. Pembaruan UI Optimistik seketika
    setBookings((prev) =>
      prev.map((item) =>
        item.idBooking === idBooking
          ? { ...item, statusPembayaran: 'lunas' }
          : item
      )
    );

    setKpi((prev) => ({
      ...prev,
      menungguPelunasan: Math.max(0, prev.menungguPelunasan - 1),
    }));

    try {
      const response = await fetch(`/api/bookings/${idBooking}/settle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Gagal memperbarui status pelunasan.');
      }

      setNotification({
        type: 'success',
        message: `Pembayaran reservasi #${idBooking} berhasil diverifikasi Lunas.`,
      });
    } catch (error: unknown) {
      // 2. Rollback ke state sebelumnya jika terjadi kegagalan jaringan / server
      setBookings(previousBookings);
      setKpi(previousKpi);

      const errorMessage =
        error instanceof Error ? error.message : 'Terjadi kendala saat memproses pelunasan.';
      setNotification({
        type: 'error',
        message: errorMessage,
      });
    }
  };

  // Pembaruan status pembayaran dan/atau status sesi foto via dropdown tabel
  const handleUpdateStatus = async (
    idBooking: number,
    updates: { statusPembayaran?: PaymentStatus; statusBooking?: BookingStatus }
  ) => {
    const previousBookings = [...bookings];
    const previousKpi = { ...kpi };

    // Optimistic UI update (admin konfirmasi manual setelah cek mutasi m-banking)
    setBookings((prev) =>
      prev.map((item) => {
        if (item.idBooking !== idBooking) return item;
        let nextPayment = updates.statusPembayaran ?? item.statusPembayaran;
        let nextBooking = updates.statusBooking ?? item.statusBooking;
        if (
          updates.statusPembayaran === 'belum_dibayar' &&
          updates.statusBooking === undefined &&
          nextBooking !== 'batal'
        ) {
          nextBooking = 'menunggu_dp';
        }
        if (nextBooking === 'selesai' && nextPayment === 'dp_diterima') {
          nextPayment = 'lunas';
        }
        return {
          ...item,
          statusPembayaran: nextPayment,
          statusBooking: nextBooking,
        };
      })
    );

    try {
      const response = await fetch(`/api/bookings/${idBooking}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(updates.statusPembayaran !== undefined
            ? { status_pembayaran: updates.statusPembayaran }
            : {}),
          ...(updates.statusBooking !== undefined
            ? { status_booking: updates.statusBooking }
            : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Gagal memperbarui status reservasi.');
      }

      setNotification({
        type: 'success',
        message: `Status reservasi #${idBooking} berhasil diperbarui.`,
      });
      handleRefresh();
    } catch (error: unknown) {
      setBookings(previousBookings);
      setKpi(previousKpi);
      const errorMessage =
        error instanceof Error
          ? error.message
          : 'Terjadi kendala saat memperbarui status reservasi.';
      setNotification({
        type: 'error',
        message: errorMessage,
      });
    }
  };

  const handleReschedule = (booking: BookingListItem) => {
    setRescheduleTarget(booking);
  };

  const handleCancel = (booking: BookingListItem) => {
    setCancelTarget(booking);
  };

  return (
    <div className="flex flex-col">
      {/* Toast Notifikasi Feedback Operasional */}
      {notification && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-medium shadow-lg transition-all animate-in fade-in slide-in-from-bottom-2 ${
            notification.type === 'success'
              ? 'bg-neutral-900 text-white border border-neutral-800'
              : 'bg-rose-600 text-white border border-rose-700'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-white shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Tampilan Dinamis Berdasarkan Tab Aktif */}
      {activeTab === 'overview' && (
        <>
          {/* Kontrol Filter Global Bar */}
          <GlobalFilterBar
            filters={filters}
            onFilterChange={handleFilterChange}
            onRefresh={handleRefresh}
            onOpenWalkinModal={handleOpenWalkin}
            isRefreshing={isRefreshing}
          />

          {/* 4 Kartu Metrik Ringkasan Operasional (KPI Scorecards) */}
          <KpiScorecards
            summary={kpi}
            studioRatio={studioRatio}
            isLoading={isLoadingKpi}
          />

          {/* Strip/Bar Jadwal Foto Upcoming */}
          <UpcomingSessionsBar
            bookings={upcomingBookings}
            isLoading={isLoadingBookings}
            onReschedule={handleReschedule}
            onOpenWalkinModal={handleOpenWalkin}
          />

          {/* Baris Analitik Performa Studio & Owner Insight */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-6">
            <OwnerInsightCard
              kpi={kpi}
              topPackages={topPackages}
              studioRatio={studioRatio}
              isLoading={isLoadingAnalytics}
            />
            <TopPackagesChart
              data={topPackages}
              isLoading={isLoadingAnalytics}
            />
            <StudioRatioChart
              data={studioRatio}
              isLoading={isLoadingAnalytics}
            />
          </div>

          {/* Tabel Operasional Jadwal Pemotretan */}
          <OperationalTable
            bookings={bookings}
            isLoading={isLoadingBookings}
            onUpdateStatus={handleUpdateStatus}
            onReschedule={handleReschedule}
            onCancel={handleCancel}
          />
        </>
      )}

      {activeTab === 'jadwal' && (
        <>
          {/* Filter Bar Fokus Jadwal Operasional */}
          <GlobalFilterBar
            filters={filters}
            onFilterChange={handleFilterChange}
            onRefresh={handleRefresh}
            onOpenWalkinModal={handleOpenWalkin}
            isRefreshing={isRefreshing}
          />

          {/* Strip/Bar Jadwal Foto Upcoming */}
          <UpcomingSessionsBar
            bookings={upcomingBookings}
            isLoading={isLoadingBookings}
            onReschedule={handleReschedule}
            onOpenWalkinModal={handleOpenWalkin}
          />

          {/* Tabel Operasional Jadwal Penuh */}
          <OperationalTable
            bookings={bookings}
            isLoading={isLoadingBookings}
            onUpdateStatus={handleUpdateStatus}
            onReschedule={handleReschedule}
            onCancel={handleCancel}
          />
        </>
      )}

      {activeTab === 'pelanggan' && (
        <CustomersView
          bookings={bookings}
          onOpenWalkinModal={handleOpenWalkin}
        />
      )}

      {activeTab === 'paket' && (
        <PackagesView onOpenWalkinModal={handleOpenWalkin} />
      )}

      {activeTab === 'keuangan' && (
        <>
          <div className="no-print">
            <GlobalFilterBar
              filters={filters}
              onFilterChange={handleFilterChange}
              onRefresh={handleRefresh}
              onOpenWalkinModal={() => handleOpenWalkin()}
              isRefreshing={isRefreshing}
            />
          </div>
          <FinancialView
            bookings={bookings}
            onSettlePayment={handleSettlePayment}
          />
        </>
      )}

      {/* Modal Dialogs (Tersedia Global di Seluruh Tab) */}
      <WalkinModal
        isOpen={isWalkinModalOpen}
        defaultPackageId={walkinDefaultPackageId}
        onClose={() => {
          setIsWalkinModalOpen(false);
          setWalkinDefaultPackageId(null);
        }}
        onSuccess={handleWalkinSuccess}
      />

      <RescheduleModal
        booking={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSuccess={handleRescheduleSuccess}
      />

      <CancelDialog
        booking={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSuccess={handleCancelSuccess}
      />
    </div>
  );
}
