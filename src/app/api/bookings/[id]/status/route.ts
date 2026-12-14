import { BookingDomainError, updateBookingStatus } from '@/services/booking.service';
import { updateBookingStatusSchema } from '@/validations/booking.schema';
import { type NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * PATCH /api/bookings/[id]/status
 * Memperbarui status pembayaran dan/atau status sesi foto dari dropdown tabel operasional.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const bookingId = Number(id);

    if (isNaN(bookingId) || bookingId <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'ID reservasi tidak valid',
        },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = updateBookingStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Payload status tidak valid',
        },
        { status: 400 }
      );
    }

    const updatedBooking = await updateBookingStatus(bookingId, parsed.data);

    return NextResponse.json({
      success: true,
      data: updatedBooking,
      message: 'Status reservasi berhasil diperbarui.',
    });
  } catch (error: unknown) {
    if (error instanceof BookingDomainError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code,
        },
        { status: error.statusCode }
      );
    }

    const message =
      error instanceof Error ? error.message : 'Gagal memperbarui status reservasi.';
    return NextResponse.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}
