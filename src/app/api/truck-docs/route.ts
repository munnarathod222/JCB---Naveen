import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const docs = await prisma.jcbDocument.findMany({
      include: {
        jcb: { select: { id: true, name: true, registrationNumber: true } },
      },
      orderBy: [{ expiryDate: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(docs);
  } catch (err) {
    console.error("GET /api/truck-docs error:", err);
    return NextResponse.json({ error: "Failed to load truck documents" }, { status: 500 });
  }
}
