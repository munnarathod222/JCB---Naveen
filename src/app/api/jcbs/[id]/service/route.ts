import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const serviceSchema = z.object({
  interval: z.union([z.literal(50), z.literal(250), z.literal(500), z.literal(1000)]),
  cost: z.coerce.number().min(0).optional().default(0),
  vendorName: z.string().optional().nullable(),
  billUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = serviceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid service interval" }, { status: 400 });
    }

    const { interval, cost, vendorName, billUrl, notes } = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      const jcb = await tx.jcb.findUnique({ where: { id } });
      if (!jcb) throw new Error("JCB not found");

      const fieldMap = {
        50: { lastGreaseHrs: jcb.runningHours },
        250: { lastService250Hrs: jcb.runningHours },
        500: { lastService500Hrs: jcb.runningHours },
        1000: { lastService1000Hrs: jcb.runningHours },
      }[interval];

      const res = await tx.jcb.update({
        where: { id },
        data: fieldMap,
      });

      let expenseId: string | null = null;
      if (cost > 0) {
        const exp = await tx.expense.create({
          data: {
            category: "REGULAR",
            subcategory: "MAINTENANCE",
            amount: cost,
            vendorName: vendorName?.trim() || null,
            receiptUrl: billUrl || null,
            date: new Date(),
            jcbId: id,
            description:
              notes?.trim() ||
              `${interval === 50 ? "Pin & Bush Greasing" : `${interval} hr HMR Service`} at ${jcb.runningHours} hrs`,
          },
        });
        expenseId = exp.id;
      }

      await tx.serviceLog.create({
        data: {
          jcbId: id,
          intervalType: interval === 50 ? "GREASE" : String(interval),
          hmrAtService: jcb.runningHours,
          vendorName: vendorName?.trim() || null,
          cost,
          billUrl: billUrl || null,
          expenseId,
          notes: notes?.trim() || null,
        },
      });

      return res;
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("POST /api/jcbs/[id]/service error:", err);
    return NextResponse.json({ error: "Failed to record service" }, { status: 500 });
  }
}
