import { prisma } from "@/lib/prisma";

export async function ensureSeededBankAccounts() {
  const existing = await prisma.bankAccount.findMany({
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
  if (existing.length > 0) return existing;

  const setting = await prisma.appSetting.findUnique({ where: { id: "default" } });
  if (
    setting &&
    (setting.bankName ||
      setting.accountNumber ||
      setting.upiId ||
      setting.upiNumber ||
      setting.upiQrUrl)
  ) {
    const seeded = await prisma.bankAccount.create({
      data: {
        label: setting.bankName || "Primary Account",
        companyName: setting.companyName || null,
        address: setting.address || null,
        upiId: setting.upiId || null,
        upiNumber: setting.upiNumber || null,
        upiQrUrl: setting.upiQrUrl || null,
        bankName: setting.bankName || null,
        accountHolder: setting.accountHolder || null,
        accountNumber: setting.accountNumber || null,
        ifscCode: setting.ifscCode || null,
        isDefault: true,
      },
    });
    return [seeded];
  }
  return [];
}
