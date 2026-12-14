import { prisma } from "@/lib/prisma";

export async function syncDueEmisToExpenses() {
  try {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const todayDay = now.getDate();

    const loans = await prisma.jcbLoan.findMany({
      where: {
        autoPostExpense: true,
        OR: [{ lastPostedMonth: null }, { lastPostedMonth: { not: currentMonth } }],
      },
      include: { jcb: { select: { id: true, name: true } } },
    });

    for (const loan of loans) {
      if (now < loan.startDate || now > loan.endDate) continue;
      if (todayDay < loan.emiDay) continue;

      const emiDate = new Date(
        Date.UTC(now.getFullYear(), now.getMonth(), Math.min(loan.emiDay, 28), 12, 0, 0)
      );

      await prisma.$transaction(async (tx) => {
        // Double check inside tx to avoid race duplicates
        const fresh = await tx.jcbLoan.findUnique({ where: { id: loan.id } });
        if (!fresh || fresh.lastPostedMonth === currentMonth) return;

        await tx.expense.create({
          data: {
            category: "EMI",
            subcategory: "TRUCK_EMI",
            amount: loan.emiAmount,
            paymentMode: "Bank",
            date: emiDate,
            jcbId: loan.jcbId,
            description: `Auto EMI (${currentMonth})${loan.lenderName ? ` — ${loan.lenderName}` : ""}`,
          },
        });

        await tx.jcbLoan.update({
          where: { id: loan.id },
          data: { lastPostedMonth: currentMonth },
        });
      });
    }
  } catch (err) {
    console.error("syncDueEmisToExpenses error:", err);
  }
}
