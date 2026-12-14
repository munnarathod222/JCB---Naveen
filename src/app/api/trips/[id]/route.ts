import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const patchTripSchema = z.object({
  jcbId: z.string().min(1).optional(),
  employeeId: z.string().optional().nullable(),
  clientId: z.string().min(1).optional(),
  date: z.string().optional(),
  workLocation: z.string().optional().nullable(),
  startReading: z.coerce.number().optional().nullable(),
  endReading: z.coerce.number().optional().nullable(),
  workedHours: z.coerce.number().positive().optional(),
  ratePerHour: z.coerce.number().min(0).optional(),
  driverBhatta: z.coerce.number().min(0).optional(),
  brokerName: z.string().optional().nullable(),
  brokerCommission: z.coerce.number().min(0).optional(),
  paymentStatus: z.enum(["PAID", "PARTIAL", "DUE"]).optional(),
  paidAmount: z.coerce.number().min(0).optional(),
  dueDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = patchTripSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid trip update" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.tripLog.findUnique({ where: { id } });
      if (!existing) throw new Error("Trip not found");

      const newHours = d.workedHours ?? existing.workedHours;
      const newRate = d.ratePerHour ?? existing.ratePerHour;
      const totalRevenue = Math.round(newHours * newRate * 100) / 100;
      const newJcbId = d.jcbId ?? existing.jcbId;

      if (newJcbId === existing.jcbId) {
        const delta = newHours - existing.workedHours;
        if (delta !== 0) {
          await tx.jcb.update({
            where: { id: existing.jcbId },
            data: { runningHours: { increment: delta } },
          });
        }
      } else {
        await tx.jcb.update({
          where: { id: existing.jcbId },
          data: { runningHours: { decrement: existing.workedHours } },
        });
        await tx.jcb.update({
          where: { id: newJcbId },
          data: { runningHours: { increment: newHours } },
        });
      }

      const newStatus = d.paymentStatus ?? existing.paymentStatus;
      const newPaidAmount =
        newStatus === "PAID"
          ? totalRevenue
          : newStatus === "DUE"
          ? 0
          : Math.min(totalRevenue, d.paidAmount ?? existing.paidAmount);

      return tx.tripLog.update({
        where: { id },
        data: {
          jcbId: newJcbId,
          employeeId: d.employeeId !== undefined ? d.employeeId : existing.employeeId,
          clientId: d.clientId ?? existing.clientId,
          date: d.date ? new Date(d.date) : existing.date,
          workLocation: d.workLocation !== undefined ? d.workLocation : existing.workLocation,
          startReading: d.startReading !== undefined ? d.startReading : existing.startReading,
          endReading: d.endReading !== undefined ? d.endReading : existing.endReading,
          workedHours: newHours,
          ratePerHour: newRate,
          totalRevenue,
          driverBhatta: d.driverBhatta ?? existing.driverBhatta,
          brokerName: d.brokerName !== undefined ? d.brokerName : existing.brokerName,
          brokerCommission: d.brokerCommission ?? existing.brokerCommission,
          paymentStatus: newStatus,
          paidAmount: newPaidAmount,
          dueDate:
            d.dueDate !== undefined
              ? d.dueDate
                ? new Date(d.dueDate)
                : null
              : existing.dueDate,
          notes: d.notes !== undefined ? d.notes : existing.notes,
        },
      });
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/trips/[id] error:", err);
    return NextResponse.json({ error: "Failed to update trip" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.$transaction(async (tx) => {
      const trip = await tx.tripLog.findUnique({ where: { id } });
      if (!trip) return;
      await tx.jcb.update({
        where: { id: trip.jcbId },
        data: { runningHours: { decrement: trip.workedHours } },
      });
      await tx.tripLog.delete({ where: { id } });
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/trips/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete trip" }, { status: 500 });
  }
}
