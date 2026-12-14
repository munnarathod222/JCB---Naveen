import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createTripSchema = z.object({
  jcbId: z.string().min(1),
  employeeId: z.string().optional().nullable(),
  clientId: z.string().min(1),
  date: z.string().min(1),
  workLocation: z.string().optional().nullable(),
  startReading: z.coerce.number().optional().nullable(),
  endReading: z.coerce.number().optional().nullable(),
  workedHours: z.coerce.number().positive("Worked hours must be > 0"),
  ratePerHour: z.coerce.number().min(0),
  driverBhatta: z.coerce.number().min(0).default(0),
  brokerName: z.string().optional().nullable(),
  brokerCommission: z.coerce.number().min(0).default(0),
  paymentStatus: z.enum(["PAID", "PARTIAL", "DUE"]).default("DUE"),
  paidAmount: z.coerce.number().min(0).default(0),
  dueDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const jcbId = req.nextUrl.searchParams.get("jcbId") || undefined;
    const clientId = req.nextUrl.searchParams.get("clientId") || undefined;
    const status = req.nextUrl.searchParams.get("status") || undefined;
    const limitParam = Number(req.nextUrl.searchParams.get("limit") || 50);
    const take = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 200) : 50;

    const trips = await prisma.tripLog.findMany({
      where: {
        ...(jcbId ? { jcbId } : {}),
        ...(clientId ? { clientId } : {}),
        ...(status ? { paymentStatus: status } : {}),
      },
      include: {
        jcb: { select: { id: true, name: true, registrationNumber: true } },
        employee: { select: { id: true, name: true } },
        client: { select: { id: true, name: true, phone: true } },
      },
      orderBy: { date: "desc" },
      take,
    });

    return NextResponse.json(trips);
  } catch (err) {
    console.error("GET /api/trips error:", err);
    return NextResponse.json({ error: "Failed to load trip logs" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createTripSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid trip data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const totalRevenue = Math.round(d.workedHours * d.ratePerHour * 100) / 100;
    const paidAmount =
      d.paymentStatus === "PAID"
        ? totalRevenue
        : d.paymentStatus === "PARTIAL"
        ? Math.min(totalRevenue, d.paidAmount)
        : 0;

    const result = await prisma.$transaction(async (tx) => {
      // Check if client has an Advance Retainer Wallet balance to auto-apply
      const client = await tx.client.findUnique({ where: { id: d.clientId } });
      let walletUsed = 0;
      let finalPaidAmount = paidAmount;
      let finalStatus = d.paymentStatus;

      if (client && client.advanceBalance > 0 && finalPaidAmount < totalRevenue) {
        const needed = Math.max(0, totalRevenue - finalPaidAmount);
        walletUsed = Math.min(client.advanceBalance, needed);
        finalPaidAmount = Math.round((finalPaidAmount + walletUsed) * 100) / 100;
        finalStatus =
          finalPaidAmount >= totalRevenue - 0.01
            ? "PAID"
            : finalPaidAmount > 0
            ? "PARTIAL"
            : "DUE";

        await tx.client.update({
          where: { id: d.clientId },
          data: { advanceBalance: { decrement: walletUsed } },
        });
      }

      const trip = await tx.tripLog.create({
        data: {
          jcbId: d.jcbId,
          employeeId: d.employeeId || null,
          clientId: d.clientId,
          date: new Date(d.date),
          workLocation: d.workLocation || null,
          startReading: d.startReading ?? null,
          endReading: d.endReading ?? null,
          workedHours: d.workedHours,
          ratePerHour: d.ratePerHour,
          totalRevenue,
          driverBhatta: d.driverBhatta,
          brokerName: d.brokerName || null,
          brokerCommission: d.brokerCommission,
          paymentStatus: finalStatus,
          paidAmount: finalPaidAmount,
          dueDate: d.dueDate ? new Date(d.dueDate) : null,
          notes: d.notes || null,
        },
        include: {
          jcb: true,
          employee: true,
          client: true,
        },
      });

      // Increment JCB running hours
      await tx.jcb.update({
        where: { id: d.jcbId },
        data: { runningHours: { increment: d.workedHours } },
      });

      // If paid or partial upfront, create a Payment record so the Client Ledger stays accurate
      if (paidAmount > 0) {
        const payment = await tx.payment.create({
          data: {
            clientId: d.clientId,
            amount: paidAmount,
            date: new Date(d.date),
            mode: "CASH",
            notes: `Upfront payment on trip (${trip.jcb.name})`,
          },
        });
        await tx.paymentAllocation.create({
          data: {
            paymentId: payment.id,
            tripLogId: trip.id,
            amount: paidAmount,
          },
        });
      }

      return trip;
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/trips error:", err);
    return NextResponse.json({ error: "Failed to log trip" }, { status: 500 });
  }
}
