import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ensureSeededBankAccounts } from "@/lib/bankAccounts";
import { z } from "zod";

const bankAccountSchema = z.object({
  label: z.string().min(1, "Account label is required"),
  companyName: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  upiId: z.string().optional().nullable(),
  upiNumber: z.string().optional().nullable(),
  upiQrUrl: z.string().optional().nullable(),
  bankName: z.string().optional().nullable(),
  branchName: z.string().optional().nullable(),
  accountHolder: z.string().optional().nullable(),
  accountNumber: z.string().optional().nullable(),
  ifscCode: z.string().optional().nullable(),
  isDefault: z.boolean().optional(),
});

// Seed helper imported from @/lib/bankAccounts

async function syncDefaultToSetting(
  tx: Prisma.TransactionClient,
  acc: {
    upiId: string | null;
    upiNumber: string | null;
    upiQrUrl: string | null;
    bankName: string | null;
    accountHolder: string | null;
    accountNumber: string | null;
    ifscCode: string | null;
  }
) {
  await tx.appSetting.updateMany({
    where: { id: "default" },
    data: {
      upiId: acc.upiId,
      upiNumber: acc.upiNumber,
      upiQrUrl: acc.upiQrUrl,
      bankName: acc.bankName,
      accountHolder: acc.accountHolder,
      accountNumber: acc.accountNumber,
      ifscCode: acc.ifscCode,
    },
  });
}

export async function GET() {
  try {
    const accounts = await ensureSeededBankAccounts();
    return NextResponse.json(accounts);
  } catch (err) {
    console.error("GET /api/bank-accounts error:", err);
    return NextResponse.json({ error: "Failed to load bank accounts" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = bankAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid bank account data" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const count = await prisma.bankAccount.count();
    const makeDefault = Boolean(d.isDefault) || count === 0;

    const created = await prisma.$transaction(async (tx) => {
      if (makeDefault) {
        await tx.bankAccount.updateMany({ data: { isDefault: false } });
      }
      const acc = await tx.bankAccount.create({
        data: {
          label: d.label.trim(),
          companyName: d.companyName?.trim() || null,
          address: d.address?.trim() || null,
          upiId: d.upiId?.trim() || null,
          upiNumber: d.upiNumber?.trim() || null,
          upiQrUrl: d.upiQrUrl || null,
          bankName: d.bankName?.trim() || null,
          branchName: d.branchName?.trim() || null,
          accountHolder: d.accountHolder?.trim() || null,
          accountNumber: d.accountNumber?.trim() || null,
          ifscCode: d.ifscCode?.trim() || null,
          isDefault: makeDefault,
        },
      });
      if (makeDefault) {
        await syncDefaultToSetting(tx, acc);
      }
      return acc;
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/bank-accounts error:", err);
    return NextResponse.json({ error: "Failed to create bank account" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

    if (body.action === "SET_DEFAULT") {
      const updated = await prisma.$transaction(async (tx) => {
        await tx.bankAccount.updateMany({ data: { isDefault: false } });
        const acc = await tx.bankAccount.update({
          where: { id },
          data: { isDefault: true },
        });
        await syncDefaultToSetting(tx, acc);
        return acc;
      });
      return NextResponse.json(updated);
    }

    const parsed = bankAccountSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid bank account update" }, { status: 400 });
    }
    const d = parsed.data;

    const updated = await prisma.$transaction(async (tx) => {
      if (d.isDefault) {
        await tx.bankAccount.updateMany({ data: { isDefault: false } });
      }
      const acc = await tx.bankAccount.update({
        where: { id },
        data: {
          ...(d.label !== undefined ? { label: d.label.trim() } : {}),
          ...(d.companyName !== undefined ? { companyName: d.companyName?.trim() || null } : {}),
          ...(d.address !== undefined ? { address: d.address?.trim() || null } : {}),
          ...(d.upiId !== undefined ? { upiId: d.upiId?.trim() || null } : {}),
          ...(d.upiNumber !== undefined ? { upiNumber: d.upiNumber?.trim() || null } : {}),
          ...(d.upiQrUrl !== undefined ? { upiQrUrl: d.upiQrUrl || null } : {}),
          ...(d.bankName !== undefined ? { bankName: d.bankName?.trim() || null } : {}),
          ...(d.branchName !== undefined ? { branchName: d.branchName?.trim() || null } : {}),
          ...(d.accountHolder !== undefined
            ? { accountHolder: d.accountHolder?.trim() || null }
            : {}),
          ...(d.accountNumber !== undefined
            ? { accountNumber: d.accountNumber?.trim() || null }
            : {}),
          ...(d.ifscCode !== undefined ? { ifscCode: d.ifscCode?.trim() || null } : {}),
          ...(d.isDefault !== undefined ? { isDefault: d.isDefault } : {}),
        },
      });
      if (acc.isDefault) {
        await syncDefaultToSetting(tx, acc);
      }
      return acc;
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/bank-accounts error:", err);
    return NextResponse.json({ error: "Failed to update bank account" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

    await prisma.$transaction(async (tx) => {
      const existing = await tx.bankAccount.findUnique({ where: { id } });
      if (!existing) return;
      await tx.bankAccount.delete({ where: { id } });
      if (existing.isDefault) {
        const nextAcc = await tx.bankAccount.findFirst({ orderBy: { createdAt: "asc" } });
        if (nextAcc) {
          const promoted = await tx.bankAccount.update({
            where: { id: nextAcc.id },
            data: { isDefault: true },
          });
          await syncDefaultToSetting(tx, promoted);
        }
      }
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/bank-accounts error:", err);
    return NextResponse.json({ error: "Failed to delete bank account" }, { status: 500 });
  }
}
