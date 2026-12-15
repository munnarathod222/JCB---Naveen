import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const quoteSchema = z.object({
  clientId: z.string().optional().nullable(),
  clientName: z.string().min(1, "Client name is required"),
  clientPhone: z.string().optional().nullable(),
  jcbId: z.string().optional().nullable(),
  workLocation: z.string().optional().nullable(),
  scopeOfWork: z.string().optional().nullable(),
  estimatedHours: z.coerce.number().min(0).default(0),
  ratePerHour: z.coerce.number().min(0).default(1200),
  mobilizationFee: z.coerce.number().min(0).default(0),
  gstPercent: z.coerce.number().min(0).max(28).default(0),
  validUntil: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "SENT", "APPROVED", "CONVERTED"]).optional(),
  notes: z.string().optional().nullable(),
});

function calcTotal(hours: number, rate: number, mob: number, gst: number): number {
  const base = hours * rate + mob;
  return Math.round(base * (1 + gst / 100) * 100) / 100;
}

export async function GET() {
  try {
    const [quotes, clients, jcbs, settings] = await Promise.all([
      prisma.quote.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.client.findMany({
        select: { id: true, name: true, phone: true },
        orderBy: { name: "asc" },
      }),
      prisma.jcb.findMany({
        select: { id: true, name: true, registrationNumber: true, defaultHourlyRate: true },
        orderBy: { name: "asc" },
      }),
      prisma.appSetting.findUnique({ where: { id: "default" } }),
    ]);
    return NextResponse.json({ quotes, clients, jcbs, settings });
  } catch (err) {
    console.error("GET /api/quotes error:", err);
    return NextResponse.json({ error: "Failed to load quotes" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid quote data" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const totalAmount = calcTotal(d.estimatedHours, d.ratePerHour, d.mobilizationFee, d.gstPercent);
    const quoteNumber = `QT-${new Date().getFullYear().toString().slice(-2)}${String(
      new Date().getMonth() + 1
    ).padStart(2, "0")}-${Math.floor(1000 + Math.random() * 9000)}`;

    const created = await prisma.quote.create({
      data: {
        quoteNumber,
        clientId: d.clientId || null,
        clientName: d.clientName,
        clientPhone: d.clientPhone || null,
        jcbId: d.jcbId || null,
        workLocation: d.workLocation || null,
        scopeOfWork: d.scopeOfWork || null,
        estimatedHours: d.estimatedHours,
        ratePerHour: d.ratePerHour,
        mobilizationFee: d.mobilizationFee,
        gstPercent: d.gstPercent,
        totalAmount,
        validUntil: d.validUntil ? new Date(d.validUntil) : null,
        status: d.status || "DRAFT",
        notes: d.notes || null,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/quotes error:", err);
    return NextResponse.json({ error: "Failed to create quote" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    // Special action: Convert Quote -> Trip Log
    if (body.action === "CONVERT") {
      const q = await prisma.quote.findUnique({ where: { id } });
      if (!q) return NextResponse.json({ error: "Quote not found" }, { status: 404 });
      if (!q.jcbId) {
        return NextResponse.json(
          { error: "Please assign a JCB machine to this quote before converting." },
          { status: 400 }
        );
      }
      const hours = q.estimatedHours > 0 ? q.estimatedHours : 1;

      const result = await prisma.$transaction(async (tx) => {
        let clientId = q.clientId;
        if (!clientId) {
          const newClient = await tx.client.create({
            data: { name: q.clientName, phone: q.clientPhone || null },
          });
          clientId = newClient.id;
        }
        const trip = await tx.tripLog.create({
          data: {
            jcbId: q.jcbId!,
            clientId,
            workLocation: q.workLocation || null,
            workedHours: hours,
            ratePerHour: q.ratePerHour,
            totalRevenue: Math.round(hours * q.ratePerHour * 100) / 100,
            paymentStatus: "DUE",
            notes: `Converted from ${q.quoteNumber}${q.scopeOfWork ? ` • ${q.scopeOfWork}` : ""}`,
          },
        });
        await tx.jcb.update({
          where: { id: q.jcbId! },
          data: { runningHours: { increment: hours } },
        });
        const updatedQuote = await tx.quote.update({
          where: { id },
          data: { status: "CONVERTED", clientId },
        });
        return { trip, quote: updatedQuote };
      });
      return NextResponse.json(result);
    }

    const parsed = quoteSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update data" }, { status: 400 });
    }
    const existing = await prisma.quote.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Quote not found" }, { status: 404 });

    const d = parsed.data;
    const hours = d.estimatedHours ?? existing.estimatedHours;
    const rate = d.ratePerHour ?? existing.ratePerHour;
    const mob = d.mobilizationFee ?? existing.mobilizationFee;
    const gst = d.gstPercent ?? existing.gstPercent;
    const totalAmount = calcTotal(hours, rate, mob, gst);

    const updated = await prisma.quote.update({
      where: { id },
      data: {
        ...(d.clientId !== undefined ? { clientId: d.clientId || null } : {}),
        ...(d.clientName !== undefined ? { clientName: d.clientName } : {}),
        ...(d.clientPhone !== undefined ? { clientPhone: d.clientPhone || null } : {}),
        ...(d.jcbId !== undefined ? { jcbId: d.jcbId || null } : {}),
        ...(d.workLocation !== undefined ? { workLocation: d.workLocation || null } : {}),
        ...(d.scopeOfWork !== undefined ? { scopeOfWork: d.scopeOfWork || null } : {}),
        estimatedHours: hours,
        ratePerHour: rate,
        mobilizationFee: mob,
        gstPercent: gst,
        totalAmount,
        ...(d.validUntil !== undefined
          ? { validUntil: d.validUntil ? new Date(d.validUntil) : null }
          : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.notes !== undefined ? { notes: d.notes || null } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/quotes error:", err);
    return NextResponse.json({ error: "Failed to update quote" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    await prisma.quote.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/quotes error:", err);
    return NextResponse.json({ error: "Failed to delete quote" }, { status: 500 });
  }
}
