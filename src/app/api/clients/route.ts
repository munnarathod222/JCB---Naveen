import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createClientSchema = z.object({
  name: z.string().min(1, "Client name is required"),
  companyName: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  gstNumber: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const clients = await prisma.client.findMany({
      include: {
        tripLogs: {
          select: { totalRevenue: true, paidAmount: true, paymentStatus: true },
        },
        payments: {
          select: { amount: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const enriched = clients.map((c) => {
      const totalBilled = c.tripLogs.reduce((s, t) => s + t.totalRevenue, 0);
      const totalPaid = c.tripLogs.reduce((s, t) => s + t.paidAmount, 0);
      const balanceDue = Math.max(0, totalBilled - totalPaid);
      const dueTripsCount = c.tripLogs.filter((t) => t.paymentStatus !== "PAID").length;
      return {
        id: c.id,
        name: c.name,
        companyName: c.companyName,
        phone: c.phone,
        address: c.address,
        gstNumber: c.gstNumber,
        totalBilled,
        totalPaid,
        balanceDue,
        dueTripsCount,
        tripCount: c.tripLogs.length,
      };
    });

    return NextResponse.json(enriched);
  } catch (err) {
    console.error("GET /api/clients error:", err);
    return NextResponse.json({ error: "Failed to load clients" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createClientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid client data" },
        { status: 400 }
      );
    }
    const client = await prisma.client.create({
      data: {
        name: parsed.data.name,
        companyName: parsed.data.companyName || null,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
        gstNumber: parsed.data.gstNumber || null,
      },
    });
    return NextResponse.json(client, { status: 201 });
  } catch (err) {
    console.error("POST /api/clients error:", err);
    return NextResponse.json({ error: "Failed to create client" }, { status: 500 });
  }
}
