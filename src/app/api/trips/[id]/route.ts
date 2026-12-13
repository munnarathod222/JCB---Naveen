import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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
