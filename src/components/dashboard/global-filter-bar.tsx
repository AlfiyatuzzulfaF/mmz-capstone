'use client';

import { useNavigation } from '@/context/navigation-context';
import type { BookingFilterParams, PaymentStatus } from '@/types/booking';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface GlobalFilterBarProps {
  filters: BookingFilterParams;
  onFilterChange: (newFilters: Partial<BookingFilterParams>) => void;
  onRefresh: () => void;
  onOpenWalkinModal: () => void;
  isRefreshing?: boolean;
}

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const MONTH_FULL_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/**
 * Helper memformat tanggal lokal (tanpa pergeseran zona waktu UTC/WIB) ke YYYY-MM-DD.
 */
function formatLocalDate(year: number, monthIndex: number, day: number): string {
  const y = String(year);
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Helper untuk mendapatkan tanggal hari ini (zona waktu lokal) dalam format YYYY-MM-DD.
 */
function getTodayString(): string {
  const now = new Date();
  return formatLocalDate(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Helper untuk mendapatkan rentang 1 bulan kalender penuh (tanggal 1 s.d. hari terakhir) dalam format YYYY-MM-DD.
 */
function getMonthRange(
  year: number,
  monthIndex: number
): { start: string; end: string } {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return {
    start: formatLocalDate(year, monthIndex, 1),
    end: formatLocalDate(year, monthIndex, lastDay),
  };
}

/**
 * Mendeteksi apakah rentang tanggal mewakili tepat 1 bulan kalender penuh.
 */
function parseFullMonthRange(
  startDate?: string,
  endDate?: string
): { year: number; monthIndex: number } | null {
  if (!startDate || !endDate) return null;
  const startParts = startDate.split('-').map(Number);
  const endParts = endDate.split('-').map(Number);
  if (startParts.length !== 3 || endParts.length !== 3) return null;

  const [sy, sm, sd] = startParts;
  const [ey, em, ed] = endParts;
  if (sy !== ey || sm !== em || sd !== 1) return null;

  const expectedLastDay = new Date(sy, sm, 0).getDate();
  if (ed !== expectedLastDay) return null;

  return { year: sy, monthIndex: sm - 1 };
}

/**
 * Komponen Bar Filter Global dengan kontrol berbentuk kapsul (Pill Controls).
 * Mengatur filter tanggal, studio, status pembayaran, tombol refresh, dan aksi walk-in booking.
 */
export function GlobalFilterBar({
  filters,
  onFilterChange,
  onRefresh,
  onOpenWalkinModal,
  isRefreshing = false,
}: GlobalFilterBarProps) {
  const { activeTabLabel } = useNavigation();
  const [openDropdown, setOpenDropdown] = useState<
    'date' | 'studio' | 'payment' | null
  >(null);
  const [pickerYear, setPickerYear] = useState<number>(() =>
    new Date().getFullYear()
  );

  const containerRef = useRef<HTMLDivElement>(null);

  // Menutup dropdown jika pengguna mengklik di luar area komponen
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenDropdown(null);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIndex = now.getMonth();
  const todayStr = getTodayString();
  const currentMonthRange = getMonthRange(currentYear, currentMonthIndex);

  const selectedMonth = parseFullMonthRange(filters.startDate, filters.endDate);
  const isAllTime = !filters.startDate && !filters.endDate;
  const isToday =
    Boolean(filters.startDate) &&
    filters.startDate === filters.endDate &&
    filters.startDate === todayStr;
  const isCurrentMonth =
    selectedMonth !== null &&
    selectedMonth.year === currentYear &&
    selectedMonth.monthIndex === currentMonthIndex;

  // Menentukan label aktif tanggal
  let activeDateLabel = 'Semua Waktu';
  if (isToday) {
    activeDateLabel = 'Hari Ini';
  } else if (selectedMonth) {
    activeDateLabel = `${MONTH_FULL_NAMES[selectedMonth.monthIndex]} ${selectedMonth.year}`;
  } else if (filters.startDate && filters.endDate) {
    activeDateLabel = `${filters.startDate} – ${filters.endDate}`;
  }

  // Menentukan label aktif lokasi
  let activeStudioLabel = 'Semua Lokasi';
  if (filters.studioId === 1) activeStudioLabel = 'Indoor';
  if (filters.studioId === 2) activeStudioLabel = 'Outdoor';

  // Menentukan label aktif status pembayaran
  let activePaymentLabel = 'Semua Status';
  if (filters.paymentStatus === 'lunas') activePaymentLabel = 'Lunas';
  if (filters.paymentStatus === 'dp_diterima') activePaymentLabel = 'DP Diterima';
  if (filters.paymentStatus === 'belum_dibayar')
    activePaymentLabel = 'Menunggu Pembayaran';

  const handleToggleDateDropdown = () => {
    const nextOpen = openDropdown === 'date' ? null : 'date';
    if (nextOpen === 'date') {
      setPickerYear(selectedMonth ? selectedMonth.year : currentYear);
    }
    setOpenDropdown(nextOpen);
  };

  return (
    <div
      ref={containerRef}
      className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
    >
      {/* Judul Tampilan Halaman */}
      <div className="flex items-center gap-3">
        <h1 className="font-semibold text-2xl sm:text-3xl tracking-tight text-neutral-900">
          {activeTabLabel}
        </h1>
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-neutral-200/80 text-xs font-medium text-neutral-600 shadow-sm">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Sesi Aktif</span>
        </div>
      </div>

      {/* Kontrol Bar Kapsul (Pill Filters & Action Buttons) */}
      <div className="flex flex-wrap items-center gap-2 relative">
        {/* 1. Date Range & Per-Month Picker Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={handleToggleDateDropdown}
            className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-full border border-neutral-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-xs font-medium text-neutral-700 hover:border-neutral-300 transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 text-neutral-400" />
            <span>{activeDateLabel}</span>
            <ChevronDown className="w-3 h-3 text-neutral-400 ml-0.5" />
          </button>

          {openDropdown === 'date' && (
            <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-white p-2 shadow-xl border border-neutral-100 z-50 animate-in fade-in zoom-in-95 duration-100">
              {/* Preset Cepat */}
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onFilterChange({ startDate: undefined, endDate: undefined });
                    setOpenDropdown(null);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs rounded-xl font-medium transition-colors ${
                    isAllTime
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  Semua Waktu
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onFilterChange({ startDate: todayStr, endDate: todayStr });
                    setOpenDropdown(null);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs rounded-xl font-medium transition-colors ${
                    isToday
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  Hari Ini
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onFilterChange({
                      startDate: currentMonthRange.start,
                      endDate: currentMonthRange.end,
                    });
                    setOpenDropdown(null);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs rounded-xl font-medium transition-colors ${
                    isCurrentMonth
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  Bulan Ini ({MONTH_SHORT_NAMES[currentMonthIndex]} {currentYear})
                </button>
              </div>

              {/* Pemisah & Pemilih Per Bulan */}
              <div className="my-2 border-t border-neutral-100" />

              <div className="px-1 pb-1">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold text-neutral-500">
                    Pilih Bulan
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Tahun sebelumnya"
                      onClick={() => setPickerYear((y) => y - 1)}
                      className="p-1 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-bold text-neutral-800 w-10 text-center font-mono">
                      {pickerYear}
                    </span>
                    <button
                      type="button"
                      aria-label="Tahun berikutnya"
                      onClick={() => setPickerYear((y) => y + 1)}
                      className="p-1 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {MONTH_SHORT_NAMES.map((monthShort, monthIdx) => {
                    const isSelected =
                      selectedMonth !== null &&
                      selectedMonth.year === pickerYear &&
                      selectedMonth.monthIndex === monthIdx;
                    const isNowMonth =
                      pickerYear === currentYear &&
                      monthIdx === currentMonthIndex;

                    return (
                      <button
                        key={monthShort}
                        type="button"
                        onClick={() => {
                          const range = getMonthRange(pickerYear, monthIdx);
                          onFilterChange({
                            startDate: range.start,
                            endDate: range.end,
                          });
                          setOpenDropdown(null);
                        }}
                        className={`py-1.5 px-2 rounded-xl text-xs font-medium transition-colors ${
                          isSelected
                            ? 'bg-neutral-900 text-white shadow-sm'
                            : isNowMonth
                            ? 'bg-orange-50 text-orange-700 border border-orange-200/80 hover:bg-orange-100/70'
                            : 'text-neutral-700 hover:bg-neutral-100'
                        }`}
                      >
                        {monthShort}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. Studio Selector Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenDropdown(openDropdown === 'studio' ? null : 'studio')
            }
            className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-full border border-neutral-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-xs font-medium text-neutral-700 hover:border-neutral-300 transition-colors"
          >
            {filters.studioId === 1 && (
              <span className="w-2 h-2 rounded-full bg-blue-600" />
            )}
            {filters.studioId === 2 && (
              <span className="w-2 h-2 rounded-full bg-emerald-600" />
            )}
            {(!filters.studioId || filters.studioId === 'all') && (
              <span className="w-2 h-2 rounded-full bg-neutral-400" />
            )}
            <span>{activeStudioLabel}</span>
            <ChevronDown className="w-3 h-3 text-neutral-400 ml-0.5" />
          </button>

          {openDropdown === 'studio' && (
            <div className="absolute left-0 mt-2 w-44 rounded-2xl bg-white p-1.5 shadow-lg border border-neutral-100 z-50 animate-in fade-in zoom-in-95 duration-100">
              <button
                type="button"
                onClick={() => {
                  onFilterChange({ studioId: 'all' });
                  setOpenDropdown(null);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded-xl font-medium transition-colors ${
                  !filters.studioId || filters.studioId === 'all'
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-neutral-400" />
                <span>Semua Lokasi</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onFilterChange({ studioId: 1 });
                  setOpenDropdown(null);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded-xl font-medium transition-colors ${
                  filters.studioId === 1
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                <span>Indoor (Studio)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onFilterChange({ studioId: 2 });
                  setOpenDropdown(null);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded-xl font-medium transition-colors ${
                  filters.studioId === 2
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                <span>Outdoor</span>
              </button>
            </div>
          )}
        </div>

        {/* 3. Payment Status Filter Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={() =>
              setOpenDropdown(openDropdown === 'payment' ? null : 'payment')
            }
            className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-full border border-neutral-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-xs font-medium text-neutral-700 hover:border-neutral-300 transition-colors"
          >
            <span>{activePaymentLabel}</span>
            <ChevronDown className="w-3 h-3 text-neutral-400 ml-0.5" />
          </button>

          {openDropdown === 'payment' && (
            <div className="absolute left-0 mt-2 w-52 rounded-2xl bg-white p-1.5 shadow-lg border border-neutral-100 z-50 animate-in fade-in zoom-in-95 duration-100">
              {[
                { value: 'all', label: 'Semua Status' },
                {
                  value: 'lunas' as PaymentStatus,
                  label: 'Lunas',
                  dot: 'bg-emerald-500',
                },
                {
                  value: 'dp_diterima' as PaymentStatus,
                  label: 'DP Diterima',
                  dot: 'bg-amber-500',
                },
                {
                  value: 'belum_dibayar' as PaymentStatus,
                  label: 'Menunggu Pembayaran',
                  dot: 'bg-neutral-400',
                },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    onFilterChange({
                      paymentStatus: item.value as PaymentStatus | 'all',
                    });
                    setOpenDropdown(null);
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-xs rounded-xl font-medium transition-colors ${
                    (item.value === 'all' &&
                      (!filters.paymentStatus ||
                        filters.paymentStatus === 'all')) ||
                    filters.paymentStatus === item.value
                      ? 'bg-neutral-900 text-white'
                      : 'text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  {item.dot && (
                    <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                  )}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 4. Action: Refresh Data Pill */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-1.5 bg-white px-3.5 py-1.5 rounded-full border border-neutral-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.03)] text-xs font-medium text-neutral-700 hover:bg-neutral-50 active:scale-95 transition-all disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-neutral-500 ${
              isRefreshing ? 'animate-spin text-orange-500' : ''
            }`}
          />
          <span>{isRefreshing ? 'Memuat...' : 'Perbarui'}</span>
        </button>

        {/* 5. Action: Add Walk-in Booking Button */}
        <button
          type="button"
          onClick={onOpenWalkinModal}
          className="flex items-center gap-1.5 bg-neutral-900 hover:bg-neutral-800 active:scale-95 text-white px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium shadow-sm transition-all ml-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Booking Walk-in</span>
        </button>
      </div>
    </div>
  );
}
