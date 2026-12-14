import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function logAudit(params: {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  userId?: string | null;
  username?: string;
}) {
  try {
    let userId = params.userId ?? null;
    let username = params.username;
    if (!username) {
      const session = await getSessionUser();
      userId = session?.userId ?? null;
      username = session?.username ?? "system";
    }
    await prisma.auditLog.create({
      data: {
        userId,
        username,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary,
      },
    });
  } catch (err) {
    console.error("Audit log failed:", err);
  }
}
