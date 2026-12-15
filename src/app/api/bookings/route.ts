import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const bookingSchema = z.object({
  bookingDate: z.string().min(1, "Booking date is required"),
  jcbId: z.string().min(1, "JCB is required"),
  clientId: z.string().optional().nullable(),
  clientName: z.string().min(1, "Client name is required"),
  clientPhone: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  workLocation: z.string().optional().nullable(),
  estimatedHours: z.coerce.number().min(0.5).default(8),
  ratePerHour: z.coerce.number().min(0).default(1200),
  notes: z.string().optional().nullable(),
});

function getMonthBounds(month: string) {
  const [yStr, mStr] = month.split("-");
  const year = Number(yStr);
  const mon = Number(mStr);
  const start = new Date(Date.UTC(year, mon - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, mon, 1, 0, 0, 0));
  return { start, end };
}

export async function GET(req: NextRequest) {
  try {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const month = req.nextUrl.searchParams.get("month") || defaultMonth;
    const { start, end } = getMonthBounds(month);

    const bookings = await prisma.booking.findMany({
      where: { bookingDate: { gte: start, lt: end } },
      include: {
        jcb: { select: { id: true, name: true, registrationNumber: true } },
      },
      orderBy: { bookingDate: "asc" },
    });

    return NextResponse.json(bookings);
  } catch (err) {
    console.error("GET /api/bookings error:", err);
    return NextResponse.json({ error: "Failed to load bookings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid booking data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.booking.create({
      data: {
        bookingDate: new Date(d.bookingDate),
        jcbId: d.jcbId,
        clientId: d.clientId || null,
        clientName: d.clientName.trim(),
        clientPhone: d.clientPhone?.trim() || null,
        employeeId: d.employeeId || null,
        workLocation: d.workLocation?.trim() || null,
        estimatedHours: d.estimatedHours,
        ratePerHour: d.ratePerHour,
        notes: d.notes?.trim() || null,
      },
      include: {
        jcb: { select: { id: true, name: true, registrationNumber: true } },
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/bookings error:", err);
    return NextResponse.json({ error: "Failed to create booking" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

    if (body.action === "COMPLETE_TO_TRIP") {
      const b = await prisma.booking.findUnique({ where: { id } });
      if (!b) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

      const workedHours = Number(body.workedHours || b.estimatedHours || 1);
      const ratePerHour = Number(body.ratePerHour ?? b.ratePerHour ?? 1200);

      const result = await prisma.$transaction(async (tx) => {
        let clientId = b.clientId;
        if (!clientId) {
          const newClient = await tx.client.create({
            data: { name: b.clientName, phone: b.clientPhone || null },
          });
          clientId = newClient.id;
        }
        const trip = await tx.tripLog.create({
          data: {
            jcbId: b.jcbId,
            employeeId: b.employeeId || null,
            clientId,
            date: b.bookingDate,
            workLocation: b.workLocation || null,
            workedHours,
            ratePerHour,
            totalRevenue: Math.round(workedHours * ratePerHour * 100) / 100,
            paymentStatus: "DUE",
            notes: b.notes || "Completed from scheduled booking",
          },
        });
        await tx.jcb.update({
          where: { id: b.jcbId },
          data: { runningHours: { increment: workedHours } },
        });
        const updated = await tx.booking.update({
          where: { id },
          data: { status: "COMPLETED", clientId },
        });
        return { trip, booking: updated };
      });
      return NextResponse.json(result);
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: {
        ...(body.status ? { status: String(body.status) } : {}),
        ...(body.bookingDate ? { bookingDate: new Date(body.bookingDate) } : {}),
        ...(body.workLocation !== undefined ? { workLocation: body.workLocation || null } : {}),
        ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/bookings error:", err);
    return NextResponse.json({ error: "Failed to update booking" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    await prisma.booking.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/bookings error:", err);
    return NextResponse.json({ error: "Failed to delete booking" }, { status: 500 });
  }
}
