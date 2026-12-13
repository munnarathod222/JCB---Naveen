import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const docs = await prisma.employeeDocument.findMany({
      include: {
        employee: { select: { id: true, name: true, role: true } },
      },
      orderBy: [{ expiryDate: "asc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(docs);
  } catch (err) {
    console.error("GET /api/employee-docs error:", err);
    return NextResponse.json({ error: "Failed to load employee documents" }, { status: 500 });
  }
}
