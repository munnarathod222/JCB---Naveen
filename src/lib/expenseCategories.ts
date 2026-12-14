import { prisma } from "@/lib/prisma";

const DEFAULT_CATEGORIES = [
  { name: "Fuel (Diesel)", slug: "FUEL", color: "amber", isSystem: true, sortOrder: 1 },
  { name: "Maintenance & Repairs", slug: "MAINTENANCE", color: "purple", isSystem: true, sortOrder: 2 },
  { name: "Driver", slug: "DRIVER", color: "indigo", isSystem: true, sortOrder: 3 },
  { name: "Other / EMI & Permits", slug: "OTHER_EMI", color: "slate", isSystem: true, sortOrder: 4 },
];

export async function ensureDefaultExpenseCategories() {
  const count = await prisma.expenseCategory.count();
  if (count === 0) {
    await prisma.expenseCategory.createMany({
      data: DEFAULT_CATEGORIES,
      skipDuplicates: true,
    });
  }
}
