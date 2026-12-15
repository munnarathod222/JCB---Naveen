import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDefaultUserAndSettings, getSessionUser } from "@/lib/auth";
import { ensureSeededBankAccounts } from "@/lib/bankAccounts";
import { z } from "zod";

const updateSettingsSchema = z.object({
  companyName: z.string().min(1),
  ownerName: z.string().min(1),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  gstNumber: z.string().optional().nullable(),
  defaultHourlyRate: z.coerce.number().min(0),
  docAlertDays: z.coerce.number().int().min(1).max(365),
  upiId: z.string().optional().nullable(),
  upiNumber: z.string().optional().nullable(),
  upiQrUrl: z.string().optional().nullable(),
  bankName: z.string().optional().nullable(),
  accountHolder: z.string().optional().nullable(),
  accountNumber: z.string().optional().nullable(),
  ifscCode: z.string().optional().nullable(),
});

export async function GET() {
  try {
    await ensureDefaultUserAndSettings();
    const [settings, session, bankAccounts] = await Promise.all([
      prisma.appSetting.findUnique({ where: { id: "default" } }),
      getSessionUser(),
      ensureSeededBankAccounts(),
    ]);
    return NextResponse.json({ settings, user: session, bankAccounts });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings" },
        { status: 400 }
      );
    }
    const updated = await prisma.appSetting.upsert({
      where: { id: "default" },
      update: {
        companyName: parsed.data.companyName,
        ownerName: parsed.data.ownerName,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
        gstNumber: parsed.data.gstNumber || null,
        defaultHourlyRate: parsed.data.defaultHourlyRate,
        docAlertDays: parsed.data.docAlertDays,
        upiId: parsed.data.upiId || null,
        upiNumber: parsed.data.upiNumber || null,
        upiQrUrl: parsed.data.upiQrUrl || null,
        bankName: parsed.data.bankName || null,
        accountHolder: parsed.data.accountHolder || null,
        accountNumber: parsed.data.accountNumber || null,
        ifscCode: parsed.data.ifscCode || null,
      },
      create: {
        id: "default",
        companyName: parsed.data.companyName,
        ownerName: parsed.data.ownerName,
        phone: parsed.data.phone || null,
        address: parsed.data.address || null,
        gstNumber: parsed.data.gstNumber || null,
        defaultHourlyRate: parsed.data.defaultHourlyRate,
        docAlertDays: parsed.data.docAlertDays,
        upiId: parsed.data.upiId || null,
        upiNumber: parsed.data.upiNumber || null,
        upiQrUrl: parsed.data.upiQrUrl || null,
        bankName: parsed.data.bankName || null,
        accountHolder: parsed.data.accountHolder || null,
        accountNumber: parsed.data.accountNumber || null,
        ifscCode: parsed.data.ifscCode || null,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/settings error:", err);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
