'use client';

import { StatusBadge } from '@/components/ui/status-badge';
import { useNavigation } from '@/context/navigation-context';
import { formatDisplayPhone, formatIndonesianDate, formatRupiah } from '@/lib/utils';
import type { BookingListItem, BookingStatus, PaymentStatus } from '@/types/booking';
import { normalizeIndonesianPhone } from '@/validations/booking.schema';
import {
  Calendar,
  CalendarX2,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MessageCircle,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

export interface OperationalTableProps {
  bookings: BookingListItem[];
  isLoading?: boolean;
  onUpdateStatus?: (
    idBooking: number,
    updates: { statusPembayaran?: PaymentStatus; statusBooking?: BookingStatus }
  ) => Promise<void>;
  onReschedule?: (booking: BookingListItem) => void;
  onCancel?: (booking: BookingListItem) => void;
}

const PAYMENT_SELECT_STYLES: Record<PaymentStatus, string> = {
  lunas: 'bg-emerald-50 border-emerald-200/80 text-emerald-700',
  dp_diterima: 'bg-amber-50 border-amber-200/80 text-amber-700',
  belum_dibayar: 'bg-neutral-100 border-neutral-200 text-neutral-600',
};

const RESCHEDULE_TAG = '[Dijadwal Ulang]';

function getLocalTodayIso(): string {
  const now = new Date();
  const y = String(now.getFullYear());
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function OperationalTable({
  bookings,
  isLoading = false,
  onUpdateStatus,
  onReschedule,
  onCancel,
}: OperationalTableProps) {
  const { globalSearchQuery, setGlobalSearchQuery } = useNavigation();
  const [updatingIds, setUpdatingIds] = useState<Record<number, boolean>>({});

  // Filter client-side berdasarkan pencarian nama pelanggan, paket, nomor whatsapp, atau ID booking
  const filteredBookings = useMemo(() => {
    if (!globalSearchQuery.trim()) return bookings;
    const raw = globalSearchQuery.toLowerCase().trim();
    const cleanIdQuery = raw.startsWith('#') ? raw.slice(1) : raw;
    return bookings.filter(
      (b) =>
        b.namaCustomer.toLowerCase().includes(raw) ||
        b.namaPaket.toLowerCase().includes(raw) ||
        b.noWhatsapp.includes(raw) ||
        String(b.idBooking).includes(cleanIdQuery) ||
        (b.backgroundDetail && b.backgroundDetail.toLowerCase().includes(raw))
    );
  }, [bookings, globalSearchQuery]);

  const handleStatusChange = async (
    idBooking: number,
    updates: { statusPembayaran?: PaymentStatus; statusBooking?: BookingStatus }
  ) => {
    if (!onUpdateStatus || updatingIds[idBooking]) return;
    try {
      setUpdatingIds((prev) => ({ ...prev, [idBooking]: true }));
      await onUpdateStatus(idBooking, updates);
    } finally {
      setUpdatingIds((prev) => {
        const next = { ...prev };
        delete next[idBooking];
        return next;
      });
    }
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return '';
    return timeStr.slice(0, 5);
  };

  const todayStr = getLocalTodayIso();

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-6 border border-neutral-100/90 shadow-[0_4px_20px_-2px_rgba(0,0,0,0.03)] mt-6">
      {/* Table Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900 tracking-tight">
            Jadwal Sesi Operasional
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Daftar reservasi terkonfirmasi dan antrean kasir studio
          </p>
        </div>

        {/* Micro Search Input Pill */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={globalSearchQuery}
            onChange={(e) => setGlobalSearchQuery(e.target.value)}
            placeholder="Cari pelanggan / paket / #ID..."
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-neutral-100/70 border border-neutral-200/60 rounded-full focus:outline-none focus:ring-2 focus:ring-neutral-900/10 focus:bg-white focus:border-neutral-300 transition-all placeholder:text-neutral-400 text-neutral-800"
          />
          {globalSearchQuery && (
            <button
              type="button"
              onClick={() => setGlobalSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/70 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Table Element & Responsive Horizontal Scroll Container */}
      <div className="overflow-x-auto -mx-4 sm:-mx-6 px-4 sm:px-6">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-100 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              <th className="py-3 px-3">Jadwal &amp; Lokasi</th>
              <th className="py-3 px-3">Pelanggan</th>
              <th className="py-3 px-3">Paket &amp; Catatan</th>
              <th className="py-3 px-3">Pembayaran</th>
              <th className="py-3 px-3">Status Sesi</th>
              <th className="py-3 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100/70 text-sm">
            {isLoading ? (
              // Loading Skeleton Shimmer
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-3.5 px-3">
                    <div className="h-4 w-24 bg-neutral-100 rounded mb-1.5" />
                    <div className="h-4 w-32 bg-neutral-100 rounded-full" />
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="h-4 w-24 bg-neutral-100 rounded mb-1" />
                    <div className="h-3 w-28 bg-neutral-100 rounded" />
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="h-4 w-32 bg-neutral-100 rounded mb-1" />
                    <div className="h-3 w-36 bg-neutral-100 rounded" />
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="h-4 w-20 bg-neutral-100 rounded mb-1.5" />
                    <div className="h-6 w-28 bg-neutral-100 rounded-full" />
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="h-6 w-28 bg-neutral-100 rounded-full" />
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    <div className="h-7 w-16 bg-neutral-100 rounded-full ml-auto" />
                  </td>
                </tr>
              ))
            ) : filteredBookings.length === 0 ? (
              // Empty State
              <tr>
                <td colSpan={6} className="py-12 text-center">
                  <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                    <div className="w-12 h-12 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400 mb-3">
                      <CalendarX2 className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-neutral-800">
                      Belum ada jadwal pemotretan pada rentang tanggal ini.
                    </p>
                    <p className="text-xs text-neutral-400 mt-1">
                      {globalSearchQuery
                        ? 'Coba ubah kata kunci pencarian Anda.'
                        : 'Pilih rentang tanggal lain atau tambahkan pemesanan walk-in baru.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              // Booking Rows
              filteredBookings.map((booking) => {
                const isUpdating = Boolean(updatingIds[booking.idBooking]);
                const isCanceled = booking.statusBooking === 'batal';
                const isCompleted = booking.statusBooking === 'selesai';
                const waPhone = normalizeIndonesianPhone(booking.noWhatsapp);
                const waLink = `https://wa.me/${waPhone}`;

                // Pastikan label Lunas hanya tampil jika bukan kondisi tidak valid (DP 0 + menunggu_dp)
                const effectivePaymentStatus: PaymentStatus =
                  booking.statusBooking === 'menunggu_dp' &&
                  booking.nominalDp === 0 &&
                  booking.statusPembayaran === 'lunas'
                    ? 'belum_dibayar'
                    : booking.statusPembayaran;

                const isUnpaid = effectivePaymentStatus === 'belum_dibayar';
                const isPaidFull = effectivePaymentStatus === 'lunas';
                const isPastDate = booking.tanggalBooking < todayStr;
                const isConfirmed =
                  booking.statusBooking === 'terkonfirmasi' ||
                  booking.statusBooking === 'reschedule';
                const canComplete =
                  !isCanceled && !isCompleted && !isUnpaid && isConfirmed && !isUpdating;
                const canCancel =
                  !isCanceled && !isCompleted && !isPaidFull && !isPastDate && !isUpdating;
                const canReschedule = !isCanceled && !isCompleted && !isPastDate && !isUpdating;

                const isRescheduled =
                  !isCanceled &&
                  !isCompleted &&
                  (booking.statusBooking === 'reschedule' ||
                    Boolean(booking.backgroundDetail?.includes(RESCHEDULE_TAG)));
                const cleanedNote = booking.backgroundDetail
                  ? booking.backgroundDetail.replace(RESCHEDULE_TAG, '').trim()
                  : '';

                // Nilai dropdown status verifikasi aktif: menunggu_dp atau terkonfirmasi
                const activeVerifyStatus: 'menunggu_dp' | 'terkonfirmasi' =
                  booking.statusBooking === 'menunggu_dp' ? 'menunggu_dp' : 'terkonfirmasi';

                const completeDisabledReason = isCompleted
                  ? 'Sesi pemotretan sudah selesai'
                  : isCanceled
                  ? 'Pemesanan sudah dibatalkan'
                  : isUnpaid
                  ? 'Ubah pembayaran ke DP Diterima atau Lunas terlebih dulu'
                  : !isConfirmed
                  ? 'Konfirmasi booking dulu setelah cek bukti transfer / m-banking'
                  : 'Tandai Sesi Selesai (otomatis Lunas)';

                const cancelDisabledReason = isCanceled
                  ? 'Pemesanan sudah dibatalkan'
                  : isCompleted
                  ? 'Pemesanan sudah selesai'
                  : isPaidFull
                  ? 'Pemesanan sudah Lunas tidak dapat dibatalkan'
                  : isPastDate
                  ? 'Tanggal sesi sudah lewat, tidak dapat dibatalkan'
                  : 'Batalkan Booking';

                const rescheduleDisabledReason = isCanceled
                  ? 'Pemesanan sudah dibatalkan'
                  : isCompleted
                  ? 'Pemesanan sudah selesai'
                  : isPastDate
                  ? 'Tanggal sesi sudah lewat, tidak dapat diatur ulang'
                  : 'Reschedule Jadwal';

                return (
                  <tr
                    key={booking.idBooking}
                    className="hover:bg-neutral-50/70 transition-colors group"
                  >
                    {/* 1. Gabungan Jadwal & Studio */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-neutral-900">
                        {formatTime(booking.jamBooking)} - {formatTime(booking.jamSelesai)}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-xs text-neutral-500">
                          {formatIndonesianDate(booking.tanggalBooking)}
                        </span>
                        <StatusBadge
                          variant="studio"
                          status={booking.idLokasi}
                          className="text-[10px] px-2 py-0"
                        />
                      </div>
                    </td>

                    {/* 2. Pelanggan & WA Link */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="font-medium text-neutral-900">{booking.namaCustomer}</div>
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium transition-colors mt-0.5"
                        title="Hubungi via WhatsApp"
                      >
                        <MessageCircle className="w-3 h-3 fill-emerald-600/10" />
                        <span>{formatDisplayPhone(booking.noWhatsapp)}</span>
                      </a>
                    </td>

                    {/* 3. Paket & Catatan */}
                    <td className="py-3.5 px-3 max-w-[220px]">
                      <div className="font-medium text-neutral-900 truncate" title={booking.namaPaket}>
                        {booking.namaPaket}
                      </div>
                      <div
                        className="text-xs text-neutral-500 truncate mt-0.5"
                        title={cleanedNote || '-'}
                      >
                        {cleanedNote ? `Catatan: ${cleanedNote}` : '-'}
                      </div>
                    </td>

                    {/* 4. Gabungan Nominal DP & Dropdown Status Pembayaran */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="text-xs font-semibold text-neutral-900 mb-1">
                        DP: {formatRupiah(booking.nominalDp)}
                      </div>
                      <div className="relative inline-flex items-center">
                        <select
                          aria-label={`Status pembayaran ${booking.namaCustomer}`}
                          value={effectivePaymentStatus}
                          disabled={isCanceled || isCompleted || isUpdating}
                          onChange={(e) =>
                            handleStatusChange(booking.idBooking, {
                              statusPembayaran: e.target.value as PaymentStatus,
                            })
                          }
                          className={`appearance-none pl-2.5 pr-6 py-0.5 rounded-full text-xs font-medium border cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-900/10 transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                            PAYMENT_SELECT_STYLES[effectivePaymentStatus]
                          }`}
                        >
                          <option value="belum_dibayar">Belum Dibayar</option>
                          <option value="dp_diterima">DP Diterima</option>
                          <option value="lunas">Lunas</option>
                        </select>
                        {isUpdating ? (
                          <Loader2 className="w-3 h-3 animate-spin absolute right-2 pointer-events-none opacity-70" />
                        ) : (
                          <ChevronDown className="w-3 h-3 absolute right-2 pointer-events-none opacity-70" />
                        )}
                      </div>
                    </td>

                    {/* 5. Status Sesi Foto: Dropdown Verifikasi (Menunggu DP / Terkonfirmasi) saat aktif, Badge Bersih saat Selesai / Batal */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        {isCanceled || isCompleted ? (
                          <StatusBadge
                            variant="booking"
                            status={isCanceled ? 'batal' : 'selesai'}
                          />
                        ) : (
                          <div className="relative inline-flex items-center">
                            <select
                              aria-label={`Status konfirmasi ${booking.namaCustomer}`}
                              value={activeVerifyStatus}
                              disabled={isUpdating}
                              onChange={(e) =>
                                handleStatusChange(booking.idBooking, {
                                  statusBooking: e.target.value as BookingStatus,
                                })
                              }
                              className={`appearance-none pl-2.5 pr-6 py-1 rounded-full text-xs font-medium border cursor-pointer focus:outline-none focus:ring-2 focus:ring-neutral-900/10 transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
                                activeVerifyStatus === 'terkonfirmasi'
                                  ? 'bg-blue-50 border-blue-200/80 text-blue-700'
                                  : !isUnpaid
                                  ? 'bg-amber-50 border-amber-200/80 text-amber-700'
                                  : 'bg-neutral-100 border-neutral-200 text-neutral-600'
                              }`}
                            >
                              <option value="menunggu_dp">
                                {!isUnpaid ? 'Menunggu Verifikasi' : 'Menunggu DP'}
                              </option>
                              <option value="terkonfirmasi" disabled={isUnpaid}>
                                Terkonfirmasi
                              </option>
                            </select>
                            {isUpdating ? (
                              <Loader2 className="w-3 h-3 animate-spin absolute right-2 pointer-events-none opacity-70" />
                            ) : (
                              <ChevronDown className="w-3 h-3 absolute right-2 pointer-events-none opacity-70" />
                            )}
                          </div>
                        )}

                        {isRescheduled && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200/80">
                            Dijadwal Ulang
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 6. Aksi Ringkas (Tandai Selesai, Reschedule, Batalkan) */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title={completeDisabledReason}
                          disabled={!canComplete}
                          onClick={() =>
                            handleStatusChange(booking.idBooking, {
                              statusBooking: 'selesai',
                              statusPembayaran: 'lunas',
                            })
                          }
                          className="p-1.5 rounded-full text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >
                          {isUpdating ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4" />
                          )}
                        </button>

                        <button
                          type="button"
                          title={rescheduleDisabledReason}
                          disabled={!canReschedule}
                          onClick={() => onReschedule?.(booking)}
                          className="p-1.5 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >
                          <Calendar className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          title={cancelDisabledReason}
                          disabled={!canCancel}
                          onClick={() => onCancel?.(booking)}
                          className="p-1.5 rounded-full text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
