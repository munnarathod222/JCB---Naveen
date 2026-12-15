import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createEntrySchema = z.object({
  date: z.string().optional(),
  type: z.enum(["IN", "OUT"]),
  mode: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CHEQUE"]).default("CASH"),
  category: z.enum(["OPENING_BALANCE", "OWNER_DRAWING", "DEPOSIT", "OTHER"]).default("OTHER"),
  amount: z.coerce.number().positive("Amount must be > 0"),
  description: z.string().min(1, "Description is required"),
  notes: z.string().optional().nullable(),
});

function normalizeMode(raw: string | null | undefined): string {
  const m = (raw || "CASH").toUpperCase();
  if (m === "BANK" || m === "BANK_TRANSFER") return "BANK_TRANSFER";
  if (m === "UPI") return "UPI";
  if (m === "CHEQUE") return "CHEQUE";
  return "CASH";
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const month = sp.get("month") || ""; // YYYY-MM or "all"
    const modeFilter = (sp.get("mode") || "ALL").toUpperCase();
    const typeFilter = (sp.get("type") || "ALL").toUpperCase();

    let startDate: Date | null = null;
    let endDate: Date | null = null;
    if (month && month !== "all" && /^\d{4}-\d{2}$/.test(month)) {
      const [y, m] = month.split("-").map(Number);
      startDate = new Date(y, m - 1, 1, 0, 0, 0, 0);
      endDate = new Date(y, m, 0, 23, 59, 59, 999);
    }

    const [payments, expenses, manualEntries] = await Promise.all([
      prisma.payment.findMany({
        include: { client: { select: { name: true } } },
        orderBy: { date: "asc" },
      }),
      prisma.expense.findMany({
        include: {
          jcb: { select: { name: true } },
          customCategory: { select: { name: true } },
        },
        orderBy: { date: "asc" },
      }),
      prisma.cashbookEntry.findMany({
        orderBy: { date: "asc" },
      }),
    ]);

    type CashRow = {
      id: string;
      source: "PAYMENT" | "EXPENSE" | "MANUAL";
      date: string;
      type: "IN" | "OUT";
      mode: string;
      category: string;
      particulars: string;
      inAmount: number;
      outAmount: number;
      balance: number;
      deletable: boolean;
    };

    const allRows: Omit<CashRow, "balance">[] = [
      ...payments.map((p) => ({
        id: p.id,
        source: "PAYMENT" as const,
        date: p.date.toISOString(),
        type: "IN" as const,
        mode: normalizeMode(p.mode),
        category: "Client Payment",
        particulars: `${p.client.name}${p.referenceNo ? ` • Ref: ${p.referenceNo}` : ""}${
          p.notes ? ` • ${p.notes}` : ""
        }`,
        inAmount: p.amount,
        outAmount: 0,
        deletable: false,
      })),
      ...expenses.map((e) => ({
        id: e.id,
        source: "EXPENSE" as const,
        date: e.date.toISOString(),
        type: "OUT" as const,
        mode: normalizeMode(e.paymentMode),
        category: e.customCategory?.name || e.subcategory || e.category,
        particulars: `${e.jcb?.name ? `${e.jcb.name} • ` : ""}${
          e.vendorName ? `${e.vendorName} • ` : ""
        }${e.description || e.subcategory}`,
        inAmount: 0,
        outAmount: e.amount,
        deletable: false,
      })),
      ...manualEntries.map((m) => ({
        id: m.id,
        source: "MANUAL" as const,
        date: m.date.toISOString(),
        type: (m.type === "OUT" ? "OUT" : "IN") as "IN" | "OUT",
        mode: normalizeMode(m.mode),
        category: m.category.replace(/_/g, " "),
        particulars: `${m.description}${m.notes ? ` • ${m.notes}` : ""}`,
        inAmount: m.type === "IN" ? m.amount : 0,
        outAmount: m.type === "OUT" ? m.amount : 0,
        deletable: true,
      })),
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const modeMatches = (m: string) => modeFilter === "ALL" || m === modeFilter;

    let openingBalance = 0;
    const periodRows: Omit<CashRow, "balance">[] = [];

    for (const r of allRows) {
      if (!modeMatches(r.mode)) continue;
      const d = new Date(r.date);
      if (startDate && d < startDate) {
        openingBalance += r.inAmount - r.outAmount;
      } else if (!endDate || d <= endDate) {
        periodRows.push(r);
      }
    }

    let running = openingBalance;
    const ledger: CashRow[] = periodRows
      .filter((r) => typeFilter === "ALL" || r.type === typeFilter)
      .map((r) => {
        running += r.inAmount - r.outAmount;
        return { ...r, balance: Math.round(running * 100) / 100 };
      });

    const totalIn = periodRows.reduce((s, r) => s + r.inAmount, 0);
    const totalOut = periodRows.reduce((s, r) => s + r.outAmount, 0);
    const closingBalance = Math.round((openingBalance + totalIn - totalOut) * 100) / 100;

    // Cash vs Bank/UPI overall net split (across all time for quick awareness)
    let cashHand = 0;
    let bankUpi = 0;
    for (const r of allRows) {
      const net = r.inAmount - r.outAmount;
      if (r.mode === "CASH") cashHand += net;
      else bankUpi += net;
    }

    return NextResponse.json({
      summary: {
        openingBalance: Math.round(openingBalance * 100) / 100,
        totalIn: Math.round(totalIn * 100) / 100,
        totalOut: Math.round(totalOut * 100) / 100,
        closingBalance,
        cashInHand: Math.round(cashHand * 100) / 100,
        bankAndUpi: Math.round(bankUpi * 100) / 100,
      },
      entries: ledger.reverse(),
    });
  } catch (err) {
    console.error("GET /api/cashbook error:", err);
    return NextResponse.json({ error: "Failed to load cashbook" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid entry data" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const created = await prisma.cashbookEntry.create({
      data: {
        date: d.date ? new Date(d.date) : new Date(),
        type: d.type,
        mode: d.mode,
        category: d.category,
        amount: d.amount,
        description: d.description,
        notes: d.notes || null,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/cashbook error:", err);
    return NextResponse.json({ error: "Failed to save cashbook entry" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    await prisma.cashbookEntry.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/cashbook error:", err);
    return NextResponse.json({ error: "Failed to delete entry" }, { status: 500 });
  }
}
