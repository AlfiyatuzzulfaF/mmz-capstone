'use client';

import { StatusBadge } from '@/components/ui/status-badge';
import { formatIndonesianDate } from '@/lib/utils';
import type { BookingListItem } from '@/types/booking';
import { normalizeIndonesianPhone } from '@/validations/booking.schema';
import {
  Calendar,
  CalendarClock,
  Clock,
  MessageCircle,
  Plus,
} from 'lucide-react';
import React, { useMemo } from 'react';

export interface UpcomingSessionsBarProps {
  bookings: BookingListItem[];
  isLoading?: boolean;
  onReschedule?: (booking: BookingListItem) => void;
  onOpenWalkinModal?: () => void;
}

const ACTIVE_UPCOMING_STATUSES = new Set([
  'terkonfirmasi',
  'menunggu_dp',
  'reschedule',
]);

function getLocalTodayIso(): string {
  const now = new Date();
  const y = String(now.getFullYear());
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDayOffsetLabel(
  dateStr: string,
  todayStr: string
): { label: string; className: string } {
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [by, bm, bd] = dateStr.split('-').map(Number);
  const diffDays = Math.round(
    (Date.UTC(by, bm - 1, bd) - Date.UTC(ty, tm - 1, td)) / 86400000
  );

  if (diffDays <= 0) {
    return {
      label: 'Hari Ini',
      className: 'bg-orange-500 text-white shadow-xs',
    };
  }
  if (diffDays === 1) {
    return {
      label: 'Besok',
      className: 'bg-blue-600 text-white shadow-xs',
    };
  }
  if (diffDays <= 7) {
    return {
      label: `${diffDays} hari lagi`,
      className: 'bg-neutral-900 text-white',
    };
  }
  return {
    label: formatIndonesianDate(dateStr),
    className: 'bg-neutral-100 text-neutral-700',
  };
}

/**
 * Strip/bar horizontal "Jadwal Foto Upcoming" bergaya Zentra Clean SaaS.
 * Menampilkan antrean sesi aktif terdekat dari hari ini ke depan, diurutkan dari waktu paling dekat.
 */
export function UpcomingSessionsBar({
  bookings,
  isLoading = false,
  onReschedule,
  onOpenWalkinModal,
}: UpcomingSessionsBarProps) {
  const todayStr = getLocalTodayIso();

  const upcomingSessions = useMemo(() => {
    return bookings
      .filter(
        (b) =>
          ACTIVE_UPCOMING_STATUSES.has(b.statusBooking) &&
          b.tanggalBooking >= todayStr
      )
      .sort((a, b) => {
        if (a.tanggalBooking !== b.tanggalBooking) {
          return a.tanggalBooking.localeCompare(b.tanggalBooking);
        }
        return a.jamBooking.localeCompare(b.jamBooking);
      });
  }, [bookings, todayStr]);

  const formatTime = (timeStr: string) => (timeStr ? timeStr.slice(0, 5) : '');

  return (
    <section className="bg-white rounded-3xl p-4 sm:p-5 border border-neutral-100/90 shadow-[0_4px_20px_-2px_rgba(0,0,0,0.03)] mb-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-orange-500" />
          </span>
          <h2 className="text-sm sm:text-base font-semibold text-neutral-900 tracking-tight">
            Jadwal Foto Upcoming
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700 text-[11px] font-semibold font-mono">
            {isLoading ? '...' : `${upcomingSessions.length} sesi`}
          </span>
        </div>

        <p className="text-[11px] text-neutral-400">
          Antrean sesi aktif terdekat mulai hari ini
        </p>
      </div>

      {/* Konten Horizontal Scrollable Cards */}
      {isLoading ? (
        <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="min-w-[260px] sm:min-w-[280px] rounded-2xl p-4 border border-neutral-100 bg-neutral-50/70 animate-pulse space-y-2.5"
            >
              <div className="flex justify-between">
                <div className="h-5 w-20 bg-neutral-200 rounded-full" />
                <div className="h-5 w-16 bg-neutral-200 rounded-full" />
              </div>
              <div className="h-4 w-36 bg-neutral-200 rounded" />
              <div className="h-3 w-44 bg-neutral-100 rounded" />
            </div>
          ))}
        </div>
      ) : upcomingSessions.length === 0 ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-neutral-50/80 border border-dashed border-neutral-200 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white border border-neutral-200/80 text-neutral-400">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-neutral-800">
                Belum ada jadwal foto mendatang mulai hari ini
              </p>
              <p className="text-[11px] text-neutral-500">
                Booking baru dari Bot WA (n8n) atau Walk-in untuk hari ini ke depan akan otomatis tampil di sini.
              </p>
            </div>
          </div>

          {onOpenWalkinModal && (
            <button
              type="button"
              onClick={onOpenWalkinModal}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition-all active:scale-95 shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Booking Walk-in</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-1.5 no-scrollbar">
          {upcomingSessions.map((session) => {
            const countdown = getDayOffsetLabel(
              session.tanggalBooking,
              todayStr
            );
            const waPhone = normalizeIndonesianPhone(session.noWhatsapp);
            const waLink = `https://wa.me/${waPhone}`;

            return (
              <div
                key={session.idBooking}
                className="min-w-[265px] max-w-[290px] shrink-0 rounded-2xl p-3.5 border border-neutral-200/70 bg-neutral-50/50 hover:bg-white hover:border-neutral-300/80 hover:shadow-sm transition-all flex flex-col justify-between gap-2.5"
              >
                {/* Baris Atas: Countdown Badge + Lokasi */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${countdown.className}`}
                  >
                    {countdown.label}
                  </span>
                  <StatusBadge
                    variant="studio"
                    status={session.idLokasi}
                    className="text-[10px] px-2 py-0"
                  />
                </div>

                {/* Waktu & Tanggal */}
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-900">
                    <Clock className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span>
                      {formatTime(session.jamBooking)} –{' '}
                      {formatTime(session.jamSelesai)}
                    </span>
                    <span className="text-[11px] font-normal text-neutral-400">
                      · {formatIndonesianDate(session.tanggalBooking)}
                    </span>
                  </div>

                  <p
                    className="text-xs font-semibold text-neutral-800 truncate mt-1.5"
                    title={session.namaCustomer}
                  >
                    {session.namaCustomer}
                  </p>
                  <p
                    className="text-[11px] text-neutral-500 truncate"
                    title={session.namaPaket}
                  >
                    {session.namaPaket}
                  </p>
                </div>

                {/* Baris Bawah: Status + Aksi Cepat */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-200/60">
                  {session.statusBooking === 'menunggu_dp' &&
                  session.statusPembayaran !== 'belum_dibayar' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap text-[10px] px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200/80">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Menunggu Verifikasi
                    </span>
                  ) : (
                    <StatusBadge
                      variant="booking"
                      status={session.statusBooking}
                      className="text-[10px] px-2 py-0.5"
                    />
                  )}

                  <div className="flex items-center gap-1">
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Chat WhatsApp ${session.namaCustomer}`}
                      className="p-1.5 rounded-full text-emerald-600 hover:bg-emerald-50 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>

                    {onReschedule && (
                      <button
                        type="button"
                        onClick={() => onReschedule(session)}
                        title="Reschedule Jadwal"
                        className="p-1.5 rounded-full text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/70 transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
