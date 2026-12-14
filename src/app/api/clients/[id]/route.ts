import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        tripLogs: {
          include: { jcb: true, employee: true },
          orderBy: { date: "asc" },
        },
        payments: {
          orderBy: { date: "asc" },
        },
      },
    });
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }

    type LedgerEntry = {
      id: string;
      date: string;
      type: "TRIP" | "PAYMENT";
      description: string;
      debit: number;
      credit: number;
      balance: number;
      status?: string;
      mode?: string;
      referenceNo?: string | null;
      notes?: string | null;
    };

    const rawEntries: Omit<LedgerEntry, "balance">[] = [
      ...client.tripLogs.map((t) => ({
        id: t.id,
        date: t.date.toISOString(),
        type: "TRIP" as const,
        description: `${t.jcb.name} • ${t.workedHours} hrs @ ₹${t.ratePerHour}/hr${
          t.driverBhatta > 0 ? ` (Bhatta ₹${t.driverBhatta} paid by client)` : ""
        }`,
        debit: t.totalRevenue,
        credit: t.paymentStatus === "PAID" && t.paidAmount > 0 ? 0 : 0,
        status: t.paymentStatus,
      })),
      ...client.payments.map((p) => ({
        id: p.id,
        date: p.date.toISOString(),
        type: "PAYMENT" as const,
        description: `Payment (${p.mode})${p.referenceNo ? ` • Ref: ${p.referenceNo}` : ""}${
          p.notes ? ` • ${p.notes}` : ""
        }`,
        debit: 0,
        credit: p.amount,
        mode: p.mode,
        referenceNo: p.referenceNo,
        notes: p.notes,
      })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let running = 0;
    const ledger: LedgerEntry[] = rawEntries.map((entry) => {
      running += entry.debit - entry.credit;
      return { ...entry, balance: running };
    });

    const totalBilled = client.tripLogs.reduce((s, t) => s + t.totalRevenue, 0);
    const totalPaid = client.tripLogs.reduce((s, t) => s + t.paidAmount, 0);

    return NextResponse.json({
      client: {
        id: client.id,
        name: client.name,
        companyName: client.companyName,
        phone: client.phone,
        address: client.address,
        gstNumber: client.gstNumber,
        creditLimit: client.creditLimit,
        advanceBalance: client.advanceBalance,
      },
      summary: {
        totalBilled,
        totalPaid,
        balanceDue: Math.max(0, totalBilled - totalPaid),
        advanceBalance: client.advanceBalance,
        creditLimit: client.creditLimit,
      },
      tripLogs: client.tripLogs,
      payments: client.payments,
      ledger,
    });
  } catch (err) {
    console.error("GET /api/clients/[id] error:", err);
    return NextResponse.json({ error: "Failed to load client ledger" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const updated = await prisma.client.update({
      where: { id },
      data: {
        ...(body.name ? { name: String(body.name) } : {}),
        companyName: body.companyName ?? null,
        phone: body.phone ?? null,
        address: body.address ?? null,
        gstNumber: body.gstNumber ?? null,
        ...(body.creditLimit !== undefined ? { creditLimit: Number(body.creditLimit) } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/clients/[id] error:", err);
    return NextResponse.json({ error: "Failed to update client" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await prisma.client.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/clients/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete client" }, { status: 500 });
  }
}
