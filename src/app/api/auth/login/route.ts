import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  ensureDefaultUserAndSettings,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

// Simple in-memory brute-force protection: max 5 failed attempts per 15 min
const attempts = new Map<string, { count: number; resetAt: number }>();
let authInitialized = false;

function getRateKey(req: NextRequest, username: string) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${ip}:${username.toLowerCase()}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
        { status: 400 }
      );
    }

    const username = parsed.data.username.trim().toLowerCase();
    const key = getRateKey(req, username);
    const now = Date.now();
    const entry = attempts.get(key);

    if (entry && entry.resetAt > now && entry.count >= 5) {
      const minsLeft = Math.ceil((entry.resetAt - now) / 60000);
      return NextResponse.json(
        { error: `Too many failed login attempts. Try again in ${minsLeft} min.` },
        { status: 429 }
      );
    }

    let user = await prisma.user.findUnique({ where: { username } });
    if (!user && !authInitialized) {
      await ensureDefaultUserAndSettings();
      authInitialized = true;
      user = await prisma.user.findUnique({ where: { username } });
    } else {
      authInitialized = true;
    }

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      const nextCount = entry && entry.resetAt > now ? entry.count + 1 : 1;
      attempts.set(key, { count: nextCount, resetAt: now + 15 * 60 * 1000 });
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }

    attempts.delete(key);

    const token = createSessionToken({
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    });

    // Non-blocking audit log so login returns immediately
    void logAudit({
      action: "LOGIN",
      entityType: "User",
      entityId: user.id,
      summary: `User ${user.username} signed in`,
      userId: user.id,
      username: user.username,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
      },
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
