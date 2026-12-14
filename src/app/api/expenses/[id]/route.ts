import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const patchExpenseSchema = z.object({
  receiptUrl: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = patchExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid expense update" }, { status: 400 });
    }
    const updated = await prisma.expense.update({
      where: { id },
      data: {
        ...(parsed.data.receiptUrl !== undefined ? { receiptUrl: parsed.data.receiptUrl } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/expenses/[id] error:", err);
    return NextResponse.json({ error: "Failed to update expense" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const existing = await prisma.expense.delete({ where: { id } });
    await logAudit({
      action: "DELETE",
      entityType: "Expense",
      entityId: id,
      summary: `Deleted ${existing.subcategory} expense of ₹${existing.amount}`,
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/expenses/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
