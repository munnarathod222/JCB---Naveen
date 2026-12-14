import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updatePaymentSchema = z.object({
  amount: z.coerce.number().positive("Amount must be > 0"),
  date: z.string().optional(),
  mode: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]),
  referenceNo: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

async function recalculateClientAllocations(
  tx: Prisma.TransactionClient,
  clientId: string
) {
  const [trips, payments] = await Promise.all([
    tx.tripLog.findMany({
      where: { clientId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    tx.payment.findMany({
      where: { clientId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const tripIds = trips.map((t) => t.id);
  if (tripIds.length > 0) {
    await tx.paymentAllocation.deleteMany({
      where: { tripLogId: { in: tripIds } },
    });
  }

  const tripPaidMap = new Map<string, number>();
  for (const t of trips) {
    tripPaidMap.set(t.id, 0);
  }

  let surplusAdvance = 0;

  for (const p of payments) {
    let remaining = p.amount;
    for (const trip of trips) {
      if (remaining <= 0.005) break;
      const alreadyPaid = tripPaidMap.get(trip.id) ?? 0;
      const tripDue = Math.max(0, trip.totalRevenue - alreadyPaid);
      if (tripDue <= 0.005) continue;

      const allocate = Math.min(remaining, tripDue);
      tripPaidMap.set(trip.id, Math.round((alreadyPaid + allocate) * 100) / 100);

      await tx.paymentAllocation.create({
        data: {
          paymentId: p.id,
          tripLogId: trip.id,
          amount: allocate,
        },
      });

      remaining = Math.round((remaining - allocate) * 100) / 100;
    }

    if (remaining > 0.01) {
      surplusAdvance = Math.round((surplusAdvance + remaining) * 100) / 100;
    }
  }

  for (const trip of trips) {
    const newPaid = tripPaidMap.get(trip.id) ?? 0;
    const newStatus =
      newPaid >= trip.totalRevenue - 0.01
        ? "PAID"
        : newPaid > 0.01
        ? "PARTIAL"
        : "DUE";

    await tx.tripLog.update({
      where: { id: trip.id },
      data: {
        paidAmount: newPaid,
        paymentStatus: newStatus,
      },
    });
  }

  await tx.client.update({
    where: { id: clientId },
    data: { advanceBalance: surplusAdvance },
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = updatePaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment data" },
        { status: 400 }
      );
    }

    const existing = await prisma.payment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const d = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id },
        data: {
          amount: d.amount,
          ...(d.date ? { date: new Date(d.date) } : {}),
          mode: d.mode,
          referenceNo: d.referenceNo?.trim() || null,
          notes: d.notes?.trim() || null,
        },
      });
      await recalculateClientAllocations(tx, existing.clientId);
      return p;
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/payments/[id] error:", err);
    return NextResponse.json({ error: "Failed to update payment" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const existing = await prisma.payment.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id } });
      await recalculateClientAllocations(tx, existing.clientId);
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/payments/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete payment" }, { status: 500 });
  }
}
