import { pool } from '@/lib/db';
import type {
  AnalyticsData,
  KpiSummary,
  StudioRatioStat,
  TopPackageStat,
} from '@/types/booking';
import type { RowDataPacket } from 'mysql2/promise';

function shiftDateIso(dateStr: string, deltaDays: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getPreviousFullMonthRange(
  startDate: string,
  endDate: string
): { prevStart: string; prevEnd: string } | null {
  const startParts = startDate.split('-').map(Number);
  const endParts = endDate.split('-').map(Number);
  if (startParts.length !== 3 || endParts.length !== 3) return null;

  const [sy, sm, sd] = startParts;
  const [ey, em, ed] = endParts;
  if (sy !== ey || sm !== em || sd !== 1) return null;

  const lastDayOfMonth = new Date(Date.UTC(sy, sm, 0)).getUTCDate();
  if (ed !== lastDayOfMonth) return null;

  const prevYear = sm === 1 ? sy - 1 : sy;
  const prevMonth = sm === 1 ? 12 : sm - 1;
  const prevLastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  const mm = String(prevMonth).padStart(2, '0');
  const dd = String(prevLastDay).padStart(2, '0');

  return {
    prevStart: `${prevYear}-${mm}-01`,
    prevEnd: `${prevYear}-${mm}-${dd}`,
  };
}

/**
 * Mengambil ringkasan 4 kartu metrik utama (KPI Scorecards) dari basis data (PRD Bab 4.2 & 5.2).
 * Kueri mengecualikan transaksi yang dibatalkan (`status_booking != 'batal'`).
 * Akumulasi DP hanya menghitung transaksi yang sudah dibayar (`status_pembayaran != 'belum_dibayar'`).
 *
 * @param startDate Filter tanggal mulai pemotretan opsional (YYYY-MM-DD)
 * @param endDate Filter tanggal akhir pemotretan opsional (YYYY-MM-DD)
 * @returns Promise<KpiSummary> Total booking, tren real, total akumulasi DP, terkonfirmasi, dan menunggu pelunasan
 */
export async function getKpiSummary(
  startDate?: string,
  endDate?: string
): Promise<KpiSummary> {
  const conditions: string[] = ["status_booking != 'batal'"];
  const params: string[] = [];

  if (startDate) {
    conditions.push('tanggal_booking >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('tanggal_booking <= ?');
    params.push(endDate);
  }

  const sql = `
    SELECT 
      COUNT(id_booking) AS total_booking,
      COALESCE(SUM(CASE WHEN status_pembayaran != 'belum_dibayar' THEN nominal_dp ELSE 0 END), 0) AS total_dp_masuk,
      COUNT(CASE WHEN status_booking = 'terkonfirmasi' THEN 1 END) AS booking_terkonfirmasi,
      COUNT(CASE WHEN status_pembayaran = 'dp_diterima' THEN 1 END) AS menunggu_pelunasan
    FROM test.bookings
    WHERE ${conditions.join(' AND ')};
  `;

  const [rows] = await pool.query<RowDataPacket[]>(sql, params);
  const result = rows[0] || {};
  const totalBooking = Number(result.total_booking || 0);

  let totalBookingTrendPct: number | null = null;

  if (startDate && endDate) {
    const prevFullMonth = getPreviousFullMonthRange(startDate, endDate);
    let prevStart: string | null = null;
    let prevEnd: string | null = null;

    if (prevFullMonth) {
      prevStart = prevFullMonth.prevStart;
      prevEnd = prevFullMonth.prevEnd;
    } else {
      const [sy, sm, sd] = startDate.split('-').map(Number);
      const [ey, em, ed] = endDate.split('-').map(Number);
      const rangeDays =
        Math.round(
          (Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86400000
        ) + 1;

      if (rangeDays > 0) {
        prevStart = shiftDateIso(startDate, -rangeDays);
        prevEnd = shiftDateIso(startDate, -1);
      }
    }

    if (prevStart && prevEnd) {
      const [prevRows] = await pool.query<RowDataPacket[]>(
        `
          SELECT COUNT(id_booking) AS prev_booking
          FROM test.bookings
          WHERE status_booking != 'batal'
            AND tanggal_booking >= ?
            AND tanggal_booking <= ?;
        `,
        [prevStart, prevEnd]
      );

      const prevBooking = Number(prevRows[0]?.prev_booking || 0);
      if (prevBooking > 0) {
        totalBookingTrendPct = Number(
          (((totalBooking - prevBooking) / prevBooking) * 100).toFixed(1)
        );
      }
    }
  } else if (!startDate && !endDate) {
    const [trendRows] = await pool.query<RowDataPacket[]>(
      `
        SELECT
          COUNT(CASE WHEN DATE_FORMAT(tanggal_booking, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m') THEN 1 END) AS current_month_booking,
          COUNT(CASE WHEN DATE_FORMAT(tanggal_booking, '%Y-%m') = DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m') THEN 1 END) AS prev_month_booking
        FROM test.bookings
        WHERE status_booking != 'batal';
      `
    );

    const currentMonthBooking = Number(
      trendRows[0]?.current_month_booking || 0
    );
    const prevMonthBooking = Number(trendRows[0]?.prev_month_booking || 0);

    if (prevMonthBooking > 0) {
      totalBookingTrendPct = Number(
        (
          ((currentMonthBooking - prevMonthBooking) / prevMonthBooking) *
          100
        ).toFixed(1)
      );
    }
  }

  return {
    totalBooking,
    totalBookingTrendPct,
    totalDpMasuk: Number(result.total_dp_masuk || 0),
    bookingTerkonfirmasi: Number(result.booking_terkonfirmasi || 0),
    menungguPelunasan: Number(result.menunggu_pelunasan || 0),
  };
}

/**
 * Mengambil data peringkat paket foto terlaris untuk grafik batang (PRD Bab 5.3).
 *
 * @param startDate Filter tanggal mulai opsional
 * @param endDate Filter tanggal akhir opsional
 * @returns Promise<TopPackageStat[]> Nama paket dan total jumlah sesi terjual
 */
export async function getTopSellingPackages(
  startDate?: string,
  endDate?: string
): Promise<TopPackageStat[]> {
  const conditions: string[] = ["b.status_booking != 'batal'"];
  const params: string[] = [];

  if (startDate) {
    conditions.push('b.tanggal_booking >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('b.tanggal_booking <= ?');
    params.push(endDate);
  }

  const sql = `
    SELECT 
      p.nama_paket,
      COUNT(b.id_booking) AS total_terjual
    FROM test.bookings b
    JOIN test.paket_layanan p ON b.id_paket = p.id_paket
    WHERE ${conditions.join(' AND ')}
    GROUP BY p.nama_paket
    ORDER BY total_terjual DESC;
  `;

  const [rows] = await pool.query<RowDataPacket[]>(sql, params);

  return rows.map((row) => ({
    namaPaket: String(row.nama_paket),
    totalTerjual: Number(row.total_terjual || 0),
  }));
}

/**
 * Mengambil data rasio pemakaian ruangan Studio 1 vs Studio 2 untuk diagram donat (PRD Bab 5.3).
 *
 * @param startDate Filter tanggal mulai opsional
 * @param endDate Filter tanggal akhir opsional
 * @returns Promise<StudioRatioStat[]> Nama studio, total sesi, dan persentase penggunaan
 */
export async function getStudioUtilizationRatio(
  startDate?: string,
  endDate?: string
): Promise<StudioRatioStat[]> {
  const conditions: string[] = ["b.status_booking != 'batal'"];
  const params: string[] = [];

  if (startDate) {
    conditions.push('b.tanggal_booking >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('b.tanggal_booking <= ?');
    params.push(endDate);
  }

  const sql = `
    SELECT 
      l.id_lokasi,
      l.nama_lokasi AS studio,
      COUNT(b.id_booking) AS total_sesi
    FROM test.bookings b
    JOIN test.lokasi l ON b.id_lokasi = l.id_lokasi
    WHERE ${conditions.join(' AND ')}
    GROUP BY l.id_lokasi, l.nama_lokasi
    ORDER BY l.id_lokasi ASC;
  `;

  const [rows] = await pool.query<RowDataPacket[]>(sql, params);

  const totalAllSessions = rows.reduce(
    (sum, row) => sum + Number(row.total_sesi || 0),
    0
  );

  return rows.map((row) => {
    const totalSesi = Number(row.total_sesi || 0);
    const persentase =
      totalAllSessions > 0
        ? Number(((totalSesi / totalAllSessions) * 100).toFixed(1))
        : 0;

    return {
      studio: String(row.studio),
      totalSesi,
      persentase,
    };
  });
}

/**
 * Mengambil agregasi lengkap analitik bisnis (KPI + Grafik Batang + Diagram Donat) secara efisien dan paralel.
 *
 * @param startDate Filter tanggal mulai opsional
 * @param endDate Filter tanggal akhir opsional
 * @returns Promise<AnalyticsData> Seluruh data analitik siap saji untuk dashboard
 */
export async function getAnalyticsOverview(
  startDate?: string,
  endDate?: string
): Promise<AnalyticsData> {
  const [kpi, topPackages, studioRatio] = await Promise.all([
    getKpiSummary(startDate, endDate),
    getTopSellingPackages(startDate, endDate),
    getStudioUtilizationRatio(startDate, endDate),
  ]);

  return {
    kpi,
    topPackages,
    studioRatio,
  };
}
