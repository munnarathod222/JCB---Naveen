import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const recordPaymentSchema = z.object({
  clientId: z.string().min(1),
  tripLogId: z.string().optional().nullable(),
  amount: z.coerce.number().positive("Amount must be > 0"),
  date: z.string().optional(),
  mode: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).default("CASH"),
  referenceNo: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const [dueTrips, recentPayments] = await Promise.all([
      prisma.tripLog.findMany({
        where: { paymentStatus: { in: ["DUE", "PARTIAL"] } },
        include: {
          client: { select: { id: true, name: true, phone: true } },
          jcb: { select: { id: true, name: true } },
        },
        orderBy: [{ dueDate: "asc" }, { date: "asc" }],
      }),
      prisma.payment.findMany({
        include: { client: { select: { id: true, name: true } } },
        orderBy: { date: "desc" },
        take: 25,
      }),
    ]);

    return NextResponse.json({ dueTrips, recentPayments });
  } catch (err) {
    console.error("GET /api/payments error:", err);
    return NextResponse.json({ error: "Failed to load payments" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = recordPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment data" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          clientId: d.clientId,
          amount: d.amount,
          date: d.date ? new Date(d.date) : new Date(),
          mode: d.mode,
          referenceNo: d.referenceNo || null,
          notes: d.notes || null,
        },
      });

      let remaining = d.amount;

      // If a specific trip was selected, allocate to it first
      const candidateTrips = await tx.tripLog.findMany({
        where: {
          clientId: d.clientId,
          paymentStatus: { in: ["DUE", "PARTIAL"] },
        },
        orderBy: { date: "asc" },
      });

      const orderedTrips = d.tripLogId
        ? [
            ...candidateTrips.filter((t) => t.id === d.tripLogId),
            ...candidateTrips.filter((t) => t.id !== d.tripLogId),
          ]
        : candidateTrips;

      for (const trip of orderedTrips) {
        if (remaining <= 0) break;
        const tripDue = Math.max(0, trip.totalRevenue - trip.paidAmount);
        if (tripDue <= 0) continue;

        const allocate = Math.min(remaining, tripDue);
        const newPaid = Math.round((trip.paidAmount + allocate) * 100) / 100;
        const newStatus = newPaid >= trip.totalRevenue - 0.01 ? "PAID" : "PARTIAL";

        await tx.tripLog.update({
          where: { id: trip.id },
          data: { paidAmount: newPaid, paymentStatus: newStatus },
        });

        await tx.paymentAllocation.create({
          data: {
            paymentId: created.id,
            tripLogId: trip.id,
            amount: allocate,
          },
        });

        remaining = Math.round((remaining - allocate) * 100) / 100;
      }

      // Any surplus beyond unpaid trips goes into the client's Advance Retainer Wallet
      if (remaining > 0.01) {
        await tx.client.update({
          where: { id: d.clientId },
          data: { advanceBalance: { increment: remaining } },
        });
      }

      return created;
    });

    return NextResponse.json(payment, { status: 201 });
  } catch (err) {
    console.error("POST /api/payments error:", err);
    return NextResponse.json({ error: "Failed to record payment" }, { status: 500 });
  }
}
