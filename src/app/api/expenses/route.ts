import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDefaultExpenseCategories } from "@/lib/expenseCategories";
import { syncDueEmisToExpenses } from "@/lib/emiSync";
import { z } from "zod";

const CATEGORY_SUBCATEGORIES: Record<string, string[]> = {
  REGULAR: ["FUEL", "MAINTENANCE", "MISCELLANEOUS", "OTHER"],
  DRIVER: ["DRIVER_ADVANCE", "DRIVER_SALARY"],
  EMI: ["TRUCK_EMI"],
};

function getMonthBounds(month: string) {
  const [yStr, mStr] = month.split("-");
  const year = Number(yStr);
  const mon = Number(mStr);
  const start = new Date(Date.UTC(year, mon - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, mon, 1, 0, 0, 0));
  return { start, end };
}

function matchesTileSlug(
  e: { category: string; subcategory: string; customCategoryId: string | null },
  cat: { id: string; slug: string }
): boolean {
  if (e.customCategoryId === cat.id) return true;
  if (e.customCategoryId) return false;
  if (cat.slug === "FUEL") return e.category === "REGULAR" && e.subcategory === "FUEL";
  if (cat.slug === "MAINTENANCE")
    return e.category === "REGULAR" && e.subcategory === "MAINTENANCE";
  if (cat.slug === "DRIVER") return e.category === "DRIVER";
  if (cat.slug === "OTHER_EMI") {
    return (
      e.category === "EMI" ||
      (e.category === "REGULAR" && ["MISCELLANEOUS", "OTHER"].includes(e.subcategory))
    );
  }
  return false;
}

const createExpenseSchema = z.object({
  category: z.enum(["REGULAR", "DRIVER", "EMI"]),
  subcategory: z.string().min(1),
  customCategoryId: z.string().optional().nullable(),
  amount: z.coerce.number().positive("Amount must be > 0"),
  liters: z.coerce.number().min(0).optional().nullable(),
  paymentMode: z.string().default("UPI"),
  vendorName: z.string().optional().nullable(),
  date: z.string().min(1),
  jcbId: z.string().optional().nullable(),
  employeeId: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  receiptUrl: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    await ensureDefaultExpenseCategories();
    await syncDueEmisToExpenses();

    const month = req.nextUrl.searchParams.get("month") || "";
    const jcbId = req.nextUrl.searchParams.get("jcbId") || "";
    const tileId = req.nextUrl.searchParams.get("tileId") || "";
    const limitParam = Number(req.nextUrl.searchParams.get("limit") || 50);
    const take = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 200) : 50;

    const dateFilter = month ? getMonthBounds(month) : null;

    const [categories, monthExpenses] = await Promise.all([
      prisma.expenseCategory.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      }),
      prisma.expense.findMany({
        where: {
          ...(dateFilter ? { date: { gte: dateFilter.start, lt: dateFilter.end } } : {}),
          ...(jcbId && jcbId !== "ALL" ? { jcbId } : {}),
        },
        include: {
          jcb: { select: { id: true, name: true } },
          employee: { select: { id: true, name: true } },
          customCategory: { select: { id: true, name: true, slug: true, color: true } },
        },
        orderBy: { date: "desc" },
      }),
    ]);

    const totalMonthly = monthExpenses.reduce((s, e) => s + e.amount, 0);

    const tileSummaries = categories.map((cat) => {
      const matched = monthExpenses.filter((e) => matchesTileSlug(e, cat));
      const amount = matched.reduce((s, e) => s + e.amount, 0);
      const liters = matched.reduce((s, e) => s + (e.liters ?? 0), 0);
      const count = matched.length;
      const pct = totalMonthly > 0 ? Math.round((amount / totalMonthly) * 100) : 0;
      return {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        color: cat.color,
        amount,
        liters: Math.round(liters * 10) / 10,
        count,
        pct,
      };
    });

    const activeCat = tileId ? categories.find((c) => c.id === tileId) : null;
    const filteredExpenses = activeCat
      ? monthExpenses.filter((e) => matchesTileSlug(e, activeCat))
      : monthExpenses;

    return NextResponse.json({
      expenses: filteredExpenses.slice(0, take),
      totalMonthly,
      tileSummaries,
    });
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
        customCategoryId: d.customCategoryId || null,
        amount: d.amount,
        liters: d.liters ?? null,
        paymentMode: d.paymentMode || "UPI",
        vendorName: d.vendorName || null,
        date: new Date(d.date),
        jcbId: d.jcbId || null,
        employeeId: d.employeeId || null,
        description: d.description || null,
        receiptUrl: d.receiptUrl || null,
      },
      include: {
        jcb: { select: { id: true, name: true } },
        employee: { select: { id: true, name: true } },
        customCategory: { select: { id: true, name: true, slug: true, color: true } },
      },
    });

    return NextResponse.json(expense, { status: 201 });
  } catch (err) {
    console.error("POST /api/expenses error:", err);
    return NextResponse.json({ error: "Failed to save expense" }, { status: 500 });
  }
}
