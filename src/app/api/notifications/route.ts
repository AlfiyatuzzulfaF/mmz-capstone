import { pool } from '@/lib/db';
import type { BookingStatus, PaymentStatus } from '@/types/booking';
import type { RowDataPacket } from 'mysql2/promise';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export interface NotificationBookingItem {
  idBooking: number;
  namaCustomer: string;
  namaPaket: string;
  studio: string;
  tanggalBooking: string;
  jamBooking: string;
  nominalDp: number;
  statusPembayaran: PaymentStatus;
  statusBooking: BookingStatus;
  source: 'n8n' | 'walkin';
  createdAt: string;
}

/**
 * GET /api/notifications
 * Mengambil 10 pemesanan terbaru yang masuk ke sistem (diprioritaskan untuk memantau
 * booking baru dari bot WhatsApp n8n maupun aktivitas booking terbaru).
 */
export async function GET() {
  try {
    const sql = `
      SELECT
        b.id_booking,
        b.id_admin,
        c.nama_customer,
        p.nama_paket,
        l.nama_lokasi AS studio,
        b.tanggal_booking,
        b.jam_booking,
        b.nominal_dp,
        b.status_pembayaran,
        b.status_booking,
        b.created_at
      FROM test.bookings b
      JOIN test.customers c ON b.id_customer = c.id_customer
      JOIN test.paket_layanan p ON b.id_paket = p.id_paket
      JOIN test.lokasi l ON b.id_lokasi = l.id_lokasi
      WHERE b.status_booking != 'batal'
      ORDER BY b.created_at DESC, b.id_booking DESC
      LIMIT 10;
    `;

    const [rows] = await pool.query<RowDataPacket[]>(sql);

    const items: NotificationBookingItem[] = rows.map((row) => {
      const dateStr =
        typeof row.tanggal_booking === 'string'
          ? row.tanggal_booking.split('T')[0]
          : new Date(row.tanggal_booking).toISOString().split('T')[0];

      const createdStr =
        typeof row.created_at === 'string'
          ? row.created_at
          : new Date(row.created_at).toISOString();

      return {
        idBooking: Number(row.id_booking),
        namaCustomer: String(row.nama_customer),
        namaPaket: String(row.nama_paket),
        studio: String(row.studio),
        tanggalBooking: dateStr,
        jamBooking: String(row.jam_booking).slice(0, 5),
        nominalDp: Number(row.nominal_dp || 0),
        statusPembayaran: row.status_pembayaran as PaymentStatus,
        statusBooking: row.status_booking as BookingStatus,
        // Booking dari bot WhatsApp n8n tidak memiliki id_admin (NULL), sedangkan walk-in diisi id_admin
        source: row.id_admin === null || row.id_admin === undefined ? 'n8n' : 'walkin',
        createdAt: createdStr,
      };
    });

    return NextResponse.json({
      success: true,
      data: items,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Gagal mengambil notifikasi booking';
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}
