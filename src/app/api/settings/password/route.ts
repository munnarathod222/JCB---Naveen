import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hashPassword, verifyPassword } from "@/lib/auth";
import { z } from "zod";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
  newUsername: z.string().min(3).optional(),
  newName: z.string().min(1).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || !verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashPassword(parsed.data.newPassword),
        ...(parsed.data.newUsername
          ? { username: parsed.data.newUsername.trim().toLowerCase() }
          : {}),
        ...(parsed.data.newName ? { name: parsed.data.newName.trim() } : {}),
      },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("POST /api/settings/password error:", err);
    return NextResponse.json({ error: "Failed to update password" }, { status: 500 });
  }
}
