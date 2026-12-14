import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncDueEmisToExpenses } from "@/lib/emiSync";
import { z } from "zod";

const loanSchema = z.object({
  jcbId: z.string().min(1, "JCB is required"),
  lenderName: z.string().optional().nullable(),
  loanAmount: z.coerce.number().positive("Loan amount must be > 0"),
  interestRate: z.coerce.number().min(0),
  tenureMonths: z.coerce.number().int().positive("Tenure must be > 0"),
  emiAmount: z.coerce.number().positive("EMI amount must be > 0"),
  emiDay: z.coerce.number().int().min(1).max(31),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  autoPostExpense: z.boolean().default(true),
});

export async function GET() {
  try {
    await syncDueEmisToExpenses();
    const loans = await prisma.jcbLoan.findMany({
      include: {
        jcb: { select: { id: true, name: true, registrationNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(loans);
  } catch (err) {
    console.error("GET /api/emi error:", err);
    return NextResponse.json({ error: "Failed to load EMI loans" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid EMI data" },
        { status: 400 }
      );
    }

    const d = parsed.data;

    const loan = await prisma.$transaction(async (tx) => {
      const saved = await tx.jcbLoan.upsert({
        where: { jcbId: d.jcbId },
        update: {
          lenderName: d.lenderName || null,
          loanAmount: d.loanAmount,
          interestRate: d.interestRate,
          tenureMonths: d.tenureMonths,
          emiAmount: d.emiAmount,
          emiDay: d.emiDay,
          startDate: new Date(d.startDate),
          endDate: new Date(d.endDate),
          autoPostExpense: d.autoPostExpense,
        },
        create: {
          jcbId: d.jcbId,
          lenderName: d.lenderName || null,
          loanAmount: d.loanAmount,
          interestRate: d.interestRate,
          tenureMonths: d.tenureMonths,
          emiAmount: d.emiAmount,
          emiDay: d.emiDay,
          startDate: new Date(d.startDate),
          endDate: new Date(d.endDate),
          autoPostExpense: d.autoPostExpense,
        },
      });

      // Keep Jcb.emiAmount and emiDueDay in sync for ROI & Alerts
      await tx.jcb.update({
        where: { id: d.jcbId },
        data: { emiAmount: d.emiAmount, emiDueDay: d.emiDay },
      });

      return saved;
    });

    await syncDueEmisToExpenses();
    return NextResponse.json(loan, { status: 201 });
  } catch (err) {
    console.error("POST /api/emi error:", err);
    return NextResponse.json({ error: "Failed to save EMI schedule" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    await prisma.jcbLoan.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/emi error:", err);
    return NextResponse.json({ error: "Failed to delete EMI schedule" }, { status: 500 });
  }
}
