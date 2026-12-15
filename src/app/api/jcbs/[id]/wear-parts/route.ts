import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createWearPartSchema = z.object({
  partCategory: z.enum([
    "REAR_TYRE",
    "FRONT_TYRE",
    "BUCKET_TOOTH",
    "HYDRAULIC_HOSE",
    "PIN_BUSH",
    "OTHER",
  ]),
  partName: z.string().min(1, "Part name is required"),
  supplierName: z.string().min(1, "Supplier name is required"),
  cost: z.coerce.number().min(0).default(0),
  warrantyInfo: z.string().optional().nullable(),
  installedDate: z.string().optional(),
  installedHmr: z.coerce.number().min(0),
  billUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  postExpense: z.boolean().optional().default(true),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const jcb = await prisma.jcb.findUnique({
      where: { id },
      select: { id: true, runningHours: true },
    });
    if (!jcb) return NextResponse.json({ error: "JCB not found" }, { status: 404 });

    const parts = await prisma.wearPartLog.findMany({
      where: { jcbId: id },
      orderBy: [{ status: "asc" }, { installedDate: "desc" }],
    });

    const enriched = parts.map((p) => {
      const endHmr = p.status === "REPLACED" && p.replacedHmr != null ? p.replacedHmr : jcb.runningHours;
      const hoursLasted = Math.max(0, Math.round((endHmr - p.installedHmr) * 10) / 10);
      const costPerHour = hoursLasted > 0 ? Math.round((p.cost / hoursLasted) * 100) / 100 : null;
      return { ...p, hoursLasted, costPerHour };
    });

    // Group by supplier + category for comparison
    const supplierMap = new Map<
      string,
      { supplierName: string; partCategory: string; totalCost: number; totalHours: number; count: number }
    >();
    for (const p of enriched) {
      const key = `${p.supplierName}::${p.partCategory}`;
      const prev = supplierMap.get(key) || {
        supplierName: p.supplierName,
        partCategory: p.partCategory,
        totalCost: 0,
        totalHours: 0,
        count: 0,
      };
      prev.totalCost += p.cost;
      prev.totalHours += p.hoursLasted;
      prev.count += 1;
      supplierMap.set(key, prev);
    }

    const supplierComparison = Array.from(supplierMap.values())
      .map((s) => ({
        ...s,
        avgCostPerHour: s.totalHours > 0 ? Math.round((s.totalCost / s.totalHours) * 100) / 100 : null,
      }))
      .sort((a, b) => (a.avgCostPerHour ?? 999999) - (b.avgCostPerHour ?? 999999));

    return NextResponse.json({ parts: enriched, supplierComparison });
  } catch (err) {
    console.error("GET /api/jcbs/[id]/wear-parts error:", err);
    return NextResponse.json({ error: "Failed to load wear parts" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = createWearPartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid part data" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const created = await prisma.$transaction(async (tx) => {
      const part = await tx.wearPartLog.create({
        data: {
          jcbId: id,
          partCategory: d.partCategory,
          partName: d.partName,
          supplierName: d.supplierName,
          cost: d.cost,
          warrantyInfo: d.warrantyInfo || null,
          installedDate: d.installedDate ? new Date(d.installedDate) : new Date(),
          installedHmr: d.installedHmr,
          billUrl: d.billUrl || null,
          notes: d.notes || null,
        },
      });

      if (d.postExpense && d.cost > 0) {
        await tx.expense.create({
          data: {
            category: "REGULAR",
            subcategory: "MAINTENANCE",
            amount: d.cost,
            vendorName: d.supplierName,
            receiptUrl: d.billUrl || null,
            date: d.installedDate ? new Date(d.installedDate) : new Date(),
            jcbId: id,
            description: `Wear Part: ${d.partName} (${d.partCategory.replace(/_/g, " ")})`,
          },
        });
      }
      return part;
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/jcbs/[id]/wear-parts error:", err);
    return NextResponse.json({ error: "Failed to save wear part" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.partId || "");
    if (!id) return NextResponse.json({ error: "partId is required" }, { status: 400 });

    const updated = await prisma.wearPartLog.update({
      where: { id },
      data: {
        status: "REPLACED",
        replacedDate: body.replacedDate ? new Date(body.replacedDate) : new Date(),
        replacedHmr: body.replacedHmr != null ? Number(body.replacedHmr) : undefined,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/jcbs/[id]/wear-parts error:", err);
    return NextResponse.json({ error: "Failed to update wear part" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const partId = req.nextUrl.searchParams.get("partId");
    if (!partId) return NextResponse.json({ error: "partId is required" }, { status: 400 });
    await prisma.wearPartLog.delete({ where: { id: partId } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/jcbs/[id]/wear-parts error:", err);
    return NextResponse.json({ error: "Failed to delete wear part" }, { status: 500 });
  }
}
