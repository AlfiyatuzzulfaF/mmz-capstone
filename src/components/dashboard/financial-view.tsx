'use client';

import { StatusBadge } from '@/components/ui/status-badge';
import { formatIndonesianDate, formatRupiah } from '@/lib/utils';
import type { BookingListItem } from '@/types/booking';
import { FileSpreadsheet, Printer, Wallet } from 'lucide-react';
import React, { useMemo } from 'react';
import * as XLSX from 'xlsx';

export interface FinancialViewProps {
  bookings: BookingListItem[];
  onSettlePayment: (idBooking: number) => Promise<void>;
}

const PAYMENT_LABEL_MAP: Record<string, string> = {
  lunas: 'Lunas',
  dp_diterima: 'DP Diterima',
  belum_dibayar: 'Belum Dibayar',
};

const BOOKING_LABEL_MAP: Record<string, string> = {
  menunggu_dp: 'Menunggu DP',
  terkonfirmasi: 'Terkonfirmasi',
  selesai: 'Selesai',
  reschedule: 'Reschedule',
  batal: 'Batal',
};

/**
 * Menghitung pemasukan aktual per transaksi:
 * - Lunas -> 100% Harga Paket
 * - DP Diterima -> Nominal DP
 * - Belum Dibayar atau Batal -> Rp 0
 */
function calculateBookingIncome(b: BookingListItem): number {
  if (b.statusBooking === 'batal' || b.statusPembayaran === 'belum_dibayar') {
    return 0;
  }
  if (b.statusPembayaran === 'lunas') {
    return Number(b.hargaPaket || 0);
  }
  return Number(b.nominalDp || 0);
}

export function FinancialView({
  bookings,
  onSettlePayment,
}: FinancialViewProps) {
  const financialStats = useMemo(() => {
    let totalPemasukan = 0;
    let totalDariLunas = 0;
    let totalDariDp = 0;
    let countLunas = 0;
    let countDp = 0;

    for (const b of bookings) {
      if (b.statusBooking === 'batal' || b.statusPembayaran === 'belum_dibayar') {
        continue;
      }

      if (b.statusPembayaran === 'lunas') {
        const amount = Number(b.hargaPaket || 0);
        totalDariLunas += amount;
        totalPemasukan += amount;
        countLunas += 1;
      } else if (b.statusPembayaran === 'dp_diterima') {
        const amount = Number(b.nominalDp || 0);
        totalDariDp += amount;
        totalPemasukan += amount;
        countDp += 1;
      }
    }

    return {
      totalPemasukan,
      totalDariLunas,
      totalDariDp,
      countLunas,
      countDp,
    };
  }, [bookings]);

  const handleExportExcel = () => {
    const rows = bookings.map((b, idx) => {
      const pemasukan = calculateBookingIncome(b);
      return {
        No: idx + 1,
        'ID Booking': `#${b.idBooking}`,
        'Tanggal Sesi': b.tanggalBooking,
        'Jam Sesi': `${b.jamBooking.slice(0, 5)} - ${b.jamSelesai.slice(0, 5)}`,
        'Nama Pelanggan': b.namaCustomer,
        'No WhatsApp': b.noWhatsapp,
        'Paket Foto': b.namaPaket,
        Lokasi: b.studio,
        'Harga Paket (Rp)': Number(b.hargaPaket || 0),
        'Nominal DP (Rp)': Number(b.nominalDp || 0),
        'Pemasukan Tercatat (Rp)': pemasukan,
        'Status Pembayaran':
          PAYMENT_LABEL_MAP[b.statusPembayaran] || b.statusPembayaran,
        'Status Sesi': BOOKING_LABEL_MAP[b.statusBooking] || b.statusBooking,
      };
    });

    rows.push({
      No: '' as unknown as number,
      'ID Booking': '',
      'Tanggal Sesi': '',
      'Jam Sesi': '',
      'Nama Pelanggan': '',
      'No WhatsApp': '',
      'Paket Foto': '',
      Lokasi: 'TOTAL PEMASUKAN',
      'Harga Paket (Rp)': '' as unknown as number,
      'Nominal DP (Rp)': '' as unknown as number,
      'Pemasukan Tercatat (Rp)': financialStats.totalPemasukan,
      'Status Pembayaran': `${financialStats.countLunas} Lunas, ${financialStats.countDp} DP`,
      'Status Sesi': '',
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 5 },
      { wch: 12 },
      { wch: 14 },
      { wch: 14 },
      { wch: 22 },
      { wch: 16 },
      { wch: 22 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
      { wch: 22 },
      { wch: 18 },
      { wch: 15 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Laporan Keuangan');

    const now = new Date();
    const dateStamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;

    XLSX.writeFile(workbook, `Laporan-Keuangan-MMZ-${dateStamp}.xlsx`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Ringkasan Jumlah Pemasukan & Tombol Export/Cetak */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100/90 shadow-[0_4px_20px_-2px_rgba(0,0,0,0.03)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 block">
              Jumlah Pemasukan
            </span>
            <div className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 font-mono mt-0.5">
              {formatRupiah(financialStats.totalPemasukan)}
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              Lunas: <strong className="text-emerald-700 font-mono">{formatRupiah(financialStats.totalDariLunas)}</strong> ({financialStats.countLunas} sesi)
              <span className="mx-1.5 text-neutral-300">·</span>
              DP Masuk: <strong className="text-amber-700 font-mono">{formatRupiah(financialStats.totalDariDp)}</strong> ({financialStats.countDp} sesi)
            </p>
          </div>
        </div>

        {/* Tombol Export Excel & Cetak */}
        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={bookings.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50 disabled:pointer-events-none"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={bookings.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-neutral-900 hover:bg-neutral-800 active:scale-95 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-50 disabled:pointer-events-none"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* Tabel Rincian Keuangan Pemesanan */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-neutral-100/90 shadow-[0_4px_20px_-2px_rgba(0,0,0,0.03)]">
        <div className="mb-4">
          <h3 className="text-base font-bold text-neutral-900 tracking-tight">
            Catatan Finansial Transaksi
          </h3>
          <p className="text-xs text-neutral-500">
            Rincian harga paket, nominal DP, pemasukan tercatat, dan pelunasan kasir per reservasi
          </p>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-neutral-100 text-neutral-400 font-semibold uppercase text-[11px] tracking-wider">
                <th className="py-3 px-3">ID &amp; Tanggal</th>
                <th className="py-3 px-3">Nama Pelanggan</th>
                <th className="py-3 px-3">Paket Foto</th>
                <th className="py-3 px-3">Lokasi</th>
                <th className="py-3 px-3 text-right">Harga Paket</th>
                <th className="py-3 px-3 text-right">Nominal DP</th>
                <th className="py-3 px-3 text-right">Pemasukan</th>
                <th className="py-3 px-3">Pembayaran</th>
                <th className="py-3 px-3 text-right no-print">Aksi Kasir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100/70">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-neutral-400">
                    Belum ada riwayat transaksi finansial tercatat.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => {
                  const isPaid = b.statusPembayaran === 'lunas';
                  const isCanceled = b.statusBooking === 'batal';
                  const pemasukan = calculateBookingIncome(b);

                  return (
                    <tr
                      key={b.idBooking}
                      className="hover:bg-neutral-50/70 transition-colors"
                    >
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-neutral-800">
                        #{b.idBooking} · {formatIndonesianDate(b.tanggalBooking)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-medium text-neutral-900">
                        {b.namaCustomer}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-neutral-700">
                        {b.namaPaket}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge variant="studio" status={b.idLokasi} />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-right font-mono text-neutral-600">
                        {formatRupiah(b.hargaPaket)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-right font-mono text-neutral-600">
                        {formatRupiah(b.nominalDp)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-right font-semibold font-mono text-neutral-900">
                        {formatRupiah(pemasukan)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <StatusBadge variant="payment" status={b.statusPembayaran} />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-right no-print">
                        {!isPaid && !isCanceled ? (
                          <button
                            type="button"
                            onClick={() => onSettlePayment(b.idBooking)}
                            className="px-3 py-1 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-medium transition-all shadow-sm"
                          >
                            Tandai Lunas
                          </button>
                        ) : (
                          <span className="text-[11px] text-neutral-400 font-medium">
                            {isCanceled ? 'Dibatalkan' : 'Terverifikasi Lunas'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {bookings.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-neutral-200 bg-neutral-50/70 font-bold text-neutral-900">
                  <td colSpan={6} className="py-3.5 px-3 text-right uppercase text-[11px] tracking-wider text-neutral-600">
                    Total Pemasukan Tercatat
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono text-sm text-emerald-700 whitespace-nowrap">
                    {formatRupiah(financialStats.totalPemasukan)}
                  </td>
                  <td colSpan={2} className="py-3.5 px-3 text-[11px] text-neutral-500 font-medium">
                    {financialStats.countLunas} Lunas · {financialStats.countDp} DP
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
