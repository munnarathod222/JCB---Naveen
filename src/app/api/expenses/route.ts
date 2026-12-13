import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const CATEGORY_SUBCATEGORIES: Record<string, string[]> = {
  REGULAR: ["FUEL", "MAINTENANCE", "MISCELLANEOUS", "OTHER"],
  DRIVER: ["DRIVER_ADVANCE", "DRIVER_SALARY"],
  EMI: ["TRUCK_EMI"],
};

const createExpenseSchema = z.object({
  category: z.enum(["REGULAR", "DRIVER", "EMI"]),
  subcategory: z.string().min(1),
  amount: z.coerce.number().positive("Amount must be > 0"),
  date: z.string().min(1),
  jcbId: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  receiptUrl: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const category = req.nextUrl.searchParams.get("category") || undefined;
    const limitParam = Number(req.nextUrl.searchParams.get("limit") || 50);
    const take = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 200) : 50;

    const [expenses, allForTotals] = await Promise.all([
      prisma.expense.findMany({
        where: category ? { category } : undefined,
        include: {
          jcb: { select: { id: true, name: true } },
          employee: { select: { id: true, name: true } },
        },
        orderBy: { date: "desc" },
        take,
      }),
      prisma.expense.findMany({
        select: { category: true, amount: true },
      }),
    ]);

    const totals = {
      ALL: 0,
      REGULAR: 0,
      DRIVER: 0,
      EMI: 0,
    };
    for (const e of allForTotals) {
      totals.ALL += e.amount;
      if (e.category === "REGULAR") totals.REGULAR += e.amount;
      if (e.category === "DRIVER") totals.DRIVER += e.amount;
      if (e.category === "EMI") totals.EMI += e.amount;
    }

    return NextResponse.json({ expenses, totals });
  } catch (err) {
    console.error("GET /api/expenses error:", err);
    return NextResponse.json({ error: "Failed to load expenses" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const validSubs = CATEGORY_SUBCATEGORIES[d.category] ?? [];
    if (!validSubs.includes(d.subcategory)) {
      return NextResponse.json(
        { error: `Invalid subcategory ${d.subcategory} for ${d.category}` },
        { status: 400 }
      );
    }

    const expense = await prisma.expense.create({
      data: {
        category: d.category,
        subcategory: d.subcategory,
        amount: d.amount,
        date: new Date(d.date),
        jcbId: d.jcbId || null,
        employeeId: d.employeeId || null,
        description: d.description || null,
        receiptUrl: d.receiptUrl || null,
      },
      include: {
        jcb: { select: { id: true, name: true } },
        employee: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(expense, { status: 201 });
  } catch (err) {
    console.error("POST /api/expenses error:", err);
    return NextResponse.json({ error: "Failed to save expense" }, { status: 500 });
  }
}
