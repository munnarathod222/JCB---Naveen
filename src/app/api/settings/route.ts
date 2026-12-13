import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDefaultUserAndSettings, getSessionUser } from "@/lib/auth";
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
});

export async function GET() {
  try {
    await ensureDefaultUserAndSettings();
    const [settings, session] = await Promise.all([
      prisma.appSetting.findUnique({ where: { id: "default" } }),
      getSessionUser(),
    ]);
    return NextResponse.json({ settings, user: session });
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
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/settings error:", err);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
